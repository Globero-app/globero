import { createFileRoute } from "@tanstack/react-router";
import { WEEKLY_RETRY_DELAYS_MS, isTransientWeeklyError, missingWeeklyDates, weeklyWorkoutParams, weeklyWorkoutWindow } from "@/lib/weekly-workout-window";
import { getNextActiveCompetition } from "@/lib/competition-target";

/**
 * Cron semanal (viernes 22:00–lunes 14:00 Europa/Madrid). Genera los entrenamientos mixtos
 * de la semana siguiente para cada usuario con generación automática activada,
 * según sus días de entreno, su día de tirada larga y su progreso previo.
 *
 * El informe semanal no se envía aquí: `?summary=1` lo envía a todos los usuarios activos (domingo noche).
 *
 * Auth: header `x-cron-secret` debe coincidir con CRON_SECRET.
 */
export const Route = createFileRoute("/api/public/hooks/weekly-workouts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { verifyCronRequest } = await import("@/lib/cron-auth.server");
        if (!(await verifyCronRequest(request))) return new Response("Unauthorized", { status: 401 });

        const url = new URL(request.url);
        const params = weeklyWorkoutParams.safeParse(Object.fromEntries(url.searchParams));
        if (!params.success) return Response.json({ error: "Invalid query parameters" }, { status: 400 });
        const { userId, limit } = params.data;
        const force = params.data.force === "1" || Boolean(userId);
        const { date: madrid, allowed, hour, mondayISO, untilSunday, from } = weeklyWorkoutWindow(new Date());
        const window = { mondayISO, untilSunday };
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // El informe semanal se envía aparte (domingo noche), nunca al generar.
        if (params.data.summary === "1") {
          const { sendWeeklySummary } = await import("@/lib/weekly-summary.server");
          let query = supabaseAdmin.from("profiles").select("id").is("deactivated_at", null);
          if (userId) query = query.eq("id", userId);
          const { data: recipients, error: recipientsError } = await query;
          if (recipientsError) return Response.json({ error: recipientsError.message }, { status: 500 });
          let next = 0;
          let sent = 0;
          await Promise.all(Array.from({ length: 3 }, async () => {
            for (let p = recipients?.[next++]; p; p = recipients?.[next++]) {
              if (await sendWeeklySummary(supabaseAdmin, p.id)) sent++;
            }
          }));
          return Response.json({ ok: true, date: madrid, summary: true, sent, window });
        }

        if (!force && !allowed) {
          return Response.json({ ok: true, skipped: true, hour, processed: 0, window, results: [] });
        }

        const { generateWorkoutsCore } = await import("@/lib/workouts-gen.server");

        let usersQuery = supabaseAdmin
          .from("profiles")
          .select("id, weekly_training_days, weekly_long_ride_day, weekly_bike_type, weekly_duration_minutes, weekly_target_basis, weekly_last_generated_at, nutrition_plan_enabled, nutrition_goal")
          .is("deactivated_at", null)
          .order("id");
        usersQuery = userId ? usersQuery.eq("id", userId) : usersQuery.eq("weekly_auto_enabled", true);
        const { data: users, error } = await usersQuery;
        if (error) {
          return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { "content-type": "application/json" } });
        }

        const results: any[] = [];
        // Comparte la misma carga del módulo entre trabajadores concurrentes.
        let nutritionModule: Promise<typeof import("@/lib/nutrition-gen.server")> | undefined;
        let intervalsModule: Promise<typeof import("@/lib/intervals.server")> | undefined;
        let processed = 0;
        let released = 0;
        const processUser = async (u: NonNullable<typeof users>[number]) => {
          let reserved = false;
          try {
            const days = ((u as any).weekly_training_days ?? []).map((d: any) => Number(d)).filter((d: number) => d >= 0 && d <= 6);
            if (!days.length) return;
            const competition = await getNextActiveCompetition(supabaseAdmin, u.id, madrid);
            let known: Set<string> | undefined;
            const inserted: any[] = [];
            // Cada intento relee el calendario: solo se piden las fechas que siguen vacantes.
            for (let attempt = 0; ; attempt++) {
              // Conserva fechas existentes; una sola sesión no cubre toda la semana.
              const { data: existing, error: existingError } = await supabaseAdmin
                .from("workouts")
                .select("id,status,plan")
                .eq("user_id", u.id)
                .gte("plan->>scheduled_date", mondayISO)
                .lte("plan->>scheduled_date", untilSunday);
              if (existingError) throw existingError;
              // Lo que guardó un intento fallido nunca se vuelve a pedir ni se reemplaza.
              const saved = known;
              known ??= new Set((existing ?? []).map((w) => String(w.id)));
              const excludedDates = (existing ?? [])
                .filter((w) => (saved && !saved.has(String(w.id))) || !force || w.status !== "pending")
                .map((w) => String((w.plan as any)?.scheduled_date ?? ""));
              const missing = missingWeeklyDates(days, mondayISO, untilSunday, excludedDates,
                competition?.date > madrid ? competition.date : null);
              if (!missing.length) {
                if (reserved) break;
                results.push({ user: u.id, skipped: true, reason: "workouts_exist" });
                return;
              }
              if (!reserved) {
                // Reserva síncrona tras las consultas: otros usuarios pueden haber agotado el límite.
                if (processed >= limit) return;
                processed++;
                reserved = true;
              }
              try {
                inserted.push(...((await generateWorkoutsCore(supabaseAdmin, u.id, {
                  bike_type: (u as any).weekly_bike_type ?? "carretera",
                  duration_minutes: (u as any).weekly_duration_minutes ?? 60,
                  target_basis: (u as any).weekly_target_basis === "hr" ? "hr" : "power",
                  training_days: days,
                  long_ride_day: (u as any).weekly_long_ride_day ?? null,
                  max_count: missing.length,
                  excluded_dates: excludedDates,
                  from,
                  until: untilSunday,
                  nutrition_goal: (u as any).nutrition_plan_enabled ? ((u as any).nutrition_goal ?? "mantenimiento") : null,
                })) ?? []));
                break;
              } catch (e) {
                const wait = WEEKLY_RETRY_DELAYS_MS[attempt];
                if (wait === undefined || !isTransientWeeklyError(e)) throw e;
                console.warn(`weekly-workouts ${u.id}: intento ${attempt + 1} fallido, reintento en ${wait}ms`);
                await new Promise((resolve) => setTimeout(resolve, wait));
              }
            }

            // Plan nutricional de la semana siguiente
            let nutritionError: string | undefined;
            if ((u as any).nutrition_plan_enabled) {
              try {
                nutritionModule ??= import("@/lib/nutrition-gen.server");
                const { generateWeeklyNutritionCore } = await nutritionModule;
                await generateWeeklyNutritionCore(supabaseAdmin, u.id, {
                  goal: (u as any).nutrition_goal ?? "mantenimiento",
                  week_start: mondayISO,
                });
              } catch (e: any) { nutritionError = e?.message ?? "error"; console.error("weekly-nutrition", e); }
            }

            // Subida automática a Intervals.icu si está conectado
            let synced = 0;
            try {
              intervalsModule ??= import("@/lib/intervals.server");
              const { syncWorkoutEvent } = await intervalsModule;
              for (const w of inserted) {
                try {
                  if (await syncWorkoutEvent(supabaseAdmin, u.id, w)) synced++;
                } catch { /* ignora errores por entrenamiento */ }
              }
            } catch (e) { console.error("weekly-intervals", e); }

            // Solo se marca el ciclo cuando la generación de entrenamientos terminó sin error.
            await supabaseAdmin
              .from("profiles")
              .update({ weekly_last_generated_at: new Date().toISOString() })
              .eq("id", u.id);

            results.push({ user: u.id, created: inserted.length, intervals_synced: synced, ...(nutritionError ? { nutrition_error: nutritionError } : {}) });
          } catch (e: any) {
            // Un usuario bloqueado se salta: su hueco pasa al siguiente (acotado para limitar la duración).
            if (reserved && released < limit) { released++; processed--; }
            results.push({ user: u.id, error: e?.message ?? "error" });
          }
        };
        let cursor = 0;
        // Tres trabajadores mantienen el orden entrenamiento → nutrición por usuario.
        await Promise.all(Array.from({ length: Math.min(3, limit, users?.length ?? 0) }, async () => {
          while (processed < limit) {
            const u = users?.[cursor++];
            if (!u) return;
            await processUser(u);
          }
        }));

        return new Response(JSON.stringify({ ok: true, date: madrid, users: processed, processed, window, results }), {
          headers: { "content-type": "application/json" },
        });
      },
    },
  },
});
