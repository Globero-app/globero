/** Asignación de una actividad de Intervals.icu a un entreno o competición (compartido app + cron). */
import { dismissActivity } from "./activity-match.helpers";
import { requireTrainingActivity } from "./activity-trust";

export async function linkWorkoutActivity(
  supabase: any,
  userId: string,
  workoutId: string,
  activityId: string,
  accept: boolean,
): Promise<{ ok: boolean; completed: boolean }> {
  if (accept) requireTrainingActivity(activityId);
  const { data: w, error: e1 } = await supabase
    .from("workouts")
    .select("plan, planned_tss, duration_minutes")
    .eq("id", workoutId)
    .eq("user_id", userId)
    .maybeSingle();
  if (e1) throw new Error(e1.message);
  if (!w) throw new Error("Entrenamiento no encontrado");

  let plan: any = { ...(((w.plan as any) ?? {}) as Record<string, unknown>) };
  if (accept) plan.strava_activity_id = activityId;
  else plan = dismissActivity(plan, activityId);
  delete plan.strava_link_dismissed;

  const update: any = { plan, updated_at: new Date().toISOString() };
  if (accept) {
    update.status = "completed";
    update.completed_at = new Date().toISOString();
    try {
      const [{ data: profile }, { data: act }] = await Promise.all([
        supabase.from("profiles").select("ftp,lthr,max_hr").eq("id", userId).maybeSingle(),
        supabase
          .from("intervals_activities")
          .select("moving_time,average_watts,average_heartrate,icu_training_load")
          .eq("id", String(activityId))
          .eq("user_id", userId)
          .maybeSingle(),
      ]);
      if (act) {
        const { estimateActivityTss, estimatePlanTss } = await import("./training-load.server");
        const ftp = profile?.ftp ?? null;
        const lthr = profile?.lthr ?? null;
        const maxHr = profile?.max_hr ?? null;
        const actualTss = estimateActivityTss(act as any, ftp, lthr, maxHr);
        const planned = Number(w.planned_tss) || estimatePlanTss(plan, ftp, lthr, maxHr, w.duration_minutes ?? 60);
        update.actual_tss = actualTss;
        if (!w.planned_tss && planned) update.planned_tss = planned;
        if (ftp && act.average_watts) update.actual_if = Math.round((Number(act.average_watts) / ftp) * 100) / 100;
        if (planned > 0) update.compliance = Math.round((actualTss / planned) * 100);
      }
    } catch {
      /* métricas opcionales */
    }
  }

  // Al asignar: borrar los eventos planificados para no duplicar la actividad realizada
  if (accept && (plan.intervals_event_id || plan.wahoo_workout_id || plan.wahoo_plan_id || plan.garmin_workout_id)) {
    try {
      const { removeWorkoutEvent } = await import("./intervals.server");
      await removeWorkoutEvent(supabase, userId, { plan });
    } catch (e) {
      console.error("[activity-link] delete planned event", e);
    }
    plan.intervals_event_id = null;
    plan.wahoo_workout_id = null;
    plan.wahoo_plan_id = null;
    plan.garmin_workout_id = null;
    plan.garmin_schedule_id = null;
    plan.intervals_unlinked_at = new Date().toISOString();
    update.plan = plan;
  }

  const { error } = await supabase.from("workouts").update(update).eq("id", workoutId).eq("user_id", userId);
  if (error) throw new Error(error.message);

  if (accept) {
    const title = String(plan.title ?? plan.name ?? "").trim();
    if (title) {
      const { renameIntervalsActivity } = await import("./intervals-activities.server");
      try {
        await renameIntervalsActivity(supabase, userId, activityId, title);
      } catch (e) {
        console.error("[activity-link] rename", e);
      }
      try {
        const { renameStravaActivity } = await import("./strava.server");
        await renameStravaActivity(supabase, userId, activityId, title);
      } catch (e) {
        console.error("[activity-link] strava rename", e);
      }
    }

  }

  // Si la valoración (RPE/sensaciones) ya se hizo antes de asignar, generar el informe ahora
  if (accept) {
    try {
      const { data: fb } = await supabase
        .from("daily_activities")
        .select("rpe, feel, feedback_completed")
        .eq("user_id", userId)
        .eq("activity_id", String(activityId))
        .maybeSingle();
      if (!fb) {
        // Sin registro de valoración: crearlo pendiente para pedir RPE/sensaciones
        let day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
        try {
          const { data: a2 } = await supabase
            .from("intervals_activities")
            .select("start_date")
            .eq("id", String(activityId))
            .eq("user_id", userId)
            .maybeSingle();
          if (a2?.start_date) {
            day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date(a2.start_date));
          }
        } catch { /* fecha por defecto: hoy */ }
        await supabase.from("daily_activities").upsert(
          { user_id: userId, activity_id: String(activityId), date: day, feedback_completed: false },
          { onConflict: "user_id,activity_id", ignoreDuplicates: true },
        );
      } else if (fb.feedback_completed) {
        if (fb.rpe) {
          await supabase
            .from("workouts")
            .update({ rpe: Math.max(1, Math.min(5, Math.round(Number(fb.rpe) / 2))) })
            .eq("id", workoutId)
            .eq("user_id", userId);
        }
        const { generateAndNotifyWorkoutReport } = await import("./workout-report.server");
        await generateAndNotifyWorkoutReport(supabase, userId, workoutId);
      }
    } catch (e) {
      console.error("[activity-link] report", e);
    }
  }
  return { ok: true, completed: accept };
}

export async function linkCompetitionActivity(
  supabase: any,
  userId: string,
  competitionId: string,
  activityId: string,
  accept: boolean,
): Promise<{ ok: boolean; completed: boolean }> {
  if (accept) requireTrainingActivity(activityId);
  const { data: c, error: e2 } = await supabase
    .from("competitions")
    .select("race_feedback")
    .eq("id", competitionId)
    .eq("user_id", userId)
    .maybeSingle();
  if (e2) throw new Error(e2.message);
  if (!c) throw new Error("Competición no encontrada");
  let fb: any = { ...(((c.race_feedback as any) ?? {}) as Record<string, unknown>) };
  if (accept) fb.strava_activity_id = activityId;
  else fb = dismissActivity(fb, activityId);
  delete fb.strava_link_dismissed;
  const { error } = await supabase
    .from("competitions")
    .update({ race_feedback: fb, updated_at: new Date().toISOString() })
    .eq("id", competitionId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  return { ok: true, completed: accept };
}
