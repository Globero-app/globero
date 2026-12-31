import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { actSubtitle, isActivityDismissed } from "./activity-match.helpers";
import { canUseActivityForTraining } from "./activity-trust";

export type ActivityMatch = {
  activity_id: string;
  activity_name: string;
  activity_subtitle: string;
  date: string; // YYYY-MM-DD
  target_kind: "workout" | "competition";
  target_id: string;
  target_title: string;
  target_subtitle: string;
};

/** Actividades de Intervals.icu recientes que coinciden en fecha con un entreno o competición pendiente */
export const getActivityMatches = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ActivityMatch[]> => {
    const { supabase, userId } = context;
    const since = new Date(Date.now() - 14 * 24 * 3600 * 1000);
    const sinceDay = since.toISOString().slice(0, 10);

    const [aRes, wRes, cRes] = await Promise.all([
      supabase
        .from("intervals_activities")
        .select("id, name, type, distance, moving_time, total_elevation_gain, start_date")
        .eq("user_id", userId)
        .gte("start_date", since.toISOString())
        .order("start_date", { ascending: false }),
      supabase
        .from("workouts")
        .select("id, training_type, duration_minutes, status, plan, created_at, completed_at")
        .eq("user_id", userId),
      supabase
        .from("competitions")
        .select("id, name, date, type, intensity, distance_km, elevation_m, race_feedback")
        .eq("user_id", userId)
        .gte("date", sinceDay),
    ]);

    const activities = aRes.data ?? [];
    if (!activities.length) return [];

    // fechas ya enlazadas
    const linkedActivityIds = new Set<string>();
    for (const w of wRes.data ?? []) {
      const id = (w.plan as any)?.strava_activity_id;
      if (id) linkedActivityIds.add(String(id));
    }
    for (const c of cRes.data ?? []) {
      const id = (c.race_feedback as any)?.strava_activity_id;
      if (id) linkedActivityIds.add(String(id));
    }

    const matches: ActivityMatch[] = [];

    for (const a of activities) {
      const actId = String(a.id);
      if (!canUseActivityForTraining(actId)) continue;
      if (linkedActivityIds.has(actId)) continue;
      const day = String(a.start_date).slice(0, 10);

      // competición primero (prioridad)
      const comp = (cRes.data ?? []).find((c) => {
        const fb = (c.race_feedback as any) ?? {};
        return c.intensity === "competicion" && c.date === day && !fb.strava_activity_id && !isActivityDismissed(fb, actId);
      });
      if (comp) {
        matches.push({
          activity_id: actId,
          activity_name: a.name ?? a.type ?? "Actividad",
          activity_subtitle: actSubtitle(a),
          date: day,
          target_kind: "competition",
          target_id: comp.id,
          target_title: comp.name,
          target_subtitle: [comp.type, comp.distance_km ? `${comp.distance_km} km` : null].filter(Boolean).join(" · "),
        });
        continue;
      }

      const wk = (wRes.data ?? []).find((w) => {
        const plan = (w.plan as any) ?? {};
        if (plan.strava_activity_id || isActivityDismissed(plan, actId)) return false;
        if (w.status === "completed") return false;
        const d = plan.scheduled_date ?? String(w.created_at).slice(0, 10);
        return d === day;
      });
      if (wk) {
        const plan = (wk.plan as any) ?? {};
        matches.push({
          activity_id: actId,
          activity_name: a.name ?? a.type ?? "Actividad",
          activity_subtitle: actSubtitle(a),
          date: day,
          target_kind: "workout",
          target_id: wk.id,
          target_title: plan.title ?? plan.name ?? wk.training_type ?? "Entrenamiento",
          target_subtitle: `${wk.duration_minutes ?? 60} min · ${wk.training_type ?? ""}`.trim(),
        });
      }
    }

    return matches;
  });

/** Asigna (o descarta) una actividad de Intervals.icu al entreno/competición de ese día */
export const linkActivityToTarget = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ activity_id: z.string().min(1), target_kind: z.enum(["workout", "competition"]), target_id: z.string().uuid(), accept: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { linkWorkoutActivity, linkCompetitionActivity } = await import("./activity-link.server");
    if (data.target_kind === "workout") {
      return await linkWorkoutActivity(supabase, userId, data.target_id, data.activity_id, data.accept);
    }
    return await linkCompetitionActivity(supabase, userId, data.target_id, data.activity_id, data.accept);
  });

