import { diabetesCoachContext } from "@/lib/diabetes";
/* Informe IA del entrenamiento realizado (planificado vs ejecutado).
   Solo servidor: no importar desde el cliente. */

import { buildTrainingLoad, madridTodayISO } from "./training-load.server";
import { canUseActivityForTraining } from "./activity-trust";

function fmtMin(sec?: number | null): string | null {
  if (!sec) return null;
  return `${Math.round(Number(sec) / 60)} min`;
}

/** Reúne datos y genera el texto del informe. Devuelve null si faltan datos clave. */
export async function buildWorkoutReport(
  supabase: any,
  userId: string,
  workoutId: string,
  regenerate = false,
): Promise<{ text: string; title: string } | null> {
  const [{ getUserLang, langInstruction }, { noMetricsReport, serverText }] = await Promise.all([
    import("./user-lang.server"),
    import("./server-i18n"),
  ]);
  const lang = await getUserLang(userId);
  const { data: w } = await supabase
    .from("workouts")
    .select("id,plan,planned_tss,actual_tss,actual_if,compliance,duration_minutes,bike_type,rpe,session_goal,completed_at")
    .eq("id", workoutId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!w) return null;

  const plan: any = w.plan ?? {};
  if (plan.report?.text && !regenerate) {
    return { text: String(plan.report.text), title: plan.title ?? plan.name ?? serverText(lang, "session") };
  }
  const rawActId = plan.strava_activity_id ?? plan.intervals_activity_id ?? null;
  if (rawActId && !canUseActivityForTraining(String(rawActId))) return null;
  const activityId: string | null = rawActId ? String(rawActId) : null;

  const [{ data: profile }, { data: activity }, { data: storedDaily }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    activityId
      ? supabase
          .from("intervals_activities")
          .select(
            "name,type,start_date,moving_time,distance,total_elevation_gain,average_speed,average_heartrate,max_heartrate,average_watts,icu_training_load,icu_intensity",
          )
          .eq("id", activityId)
          .eq("user_id", userId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    activityId
      ? supabase
          .from("daily_activities")
          .select("rpe,feel,date")
          .eq("user_id", userId)
          .eq("activity_id", activityId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const daily = storedDaily ?? plan.workout_feedback ?? null;

  const actual = activity;
  // A manually completed session can still be analysed from the plan and feedback.
  // Never substitute planned duration or metrics for missing measured data.
  const act = actual ?? {};

  // Sin potencia ni FC no hay análisis útil: informe determinista breve (sin IA).
  if (actual && !daily?.rpe && !daily?.feel && !Number(act.average_watts) && !Number(act.average_heartrate)) {
    const mins = Math.round(Number(act.moving_time ?? 0) / 60);
    const km = Number(act.distance ?? 0) / 1000;
    return {
      title: plan.title ?? plan.name ?? serverText(lang, "session"),
      text: noMetricsReport(lang, mins, km),
    };
  }

  let load: any = null;
  try {
    load = await buildTrainingLoad(supabase, userId, profile);
  } catch {
    /* opcional */
  }

  const today = madridTodayISO();
  const [{ data: block }, { data: readiness }] = await Promise.all([
    supabase
      .from("training_blocks")
      .select("focus,week_index,target_tss,start_date")
      .eq("user_id", userId)
      .order("start_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("readiness_entries")
      .select("score")
      .eq("user_id", userId)
      .eq("entry_date", daily?.date ?? today)
      .maybeSingle(),
  ]);

  const planTitle = plan.title ?? plan.name ?? serverText(lang, "session");
  const dateISO = (daily?.date ?? String(act.start_date ?? "").slice(0, 10)) || today;

  const facts: string[] = [];
  facts.push(`Entrenamiento planificado: "${planTitle}" del ${dateISO}`);
  if (plan.summary) facts.push(`Objetivo del plan: ${plan.summary}`);
  facts.push(`Duración planificada: ${w.duration_minutes} min · real: ${fmtMin(act.moving_time) ?? "n/d"}`);
  if (!actual) facts.push("No hay métricas de una actividad registrada. Analiza solo el plan y las sensaciones disponibles; no afirmes cumplimiento medido.");
  if (w.planned_tss) facts.push(`TSS previsto: ${Math.round(Number(w.planned_tss))}`);
  if (act.icu_training_load) facts.push(`Carga real (TSS): ${Math.round(Number(act.icu_training_load))}`);
  if (act.icu_intensity) facts.push(`Intensidad (IF): ${Number(act.icu_intensity).toFixed(2)}`);
  if (w.compliance) facts.push(`Cumplimiento de carga: ${w.compliance}%`);
  if (act.distance) facts.push(`Distancia: ${(Number(act.distance) / 1000).toFixed(1)} km`);
  if (act.total_elevation_gain) facts.push(`Desnivel positivo: ${Math.round(Number(act.total_elevation_gain))} m`);
  if (act.average_heartrate) facts.push(`FC media: ${Math.round(Number(act.average_heartrate))} ppm`);
  if (act.max_heartrate) facts.push(`FC máx: ${Math.round(Number(act.max_heartrate))} ppm`);
  if (act.average_watts) facts.push(`Potencia media: ${Math.round(Number(act.average_watts))} W`);
  if (daily?.rpe) facts.push(`RPE indicado por el ciclista: ${daily.rpe}/10`);
  if (daily?.feel) facts.push(`Sensaciones: ${daily.feel}/5`);
  if (plan.estimated_tss) facts.push(`RPE/esfuerzo esperado según el plan (TSS estimado): ${Math.round(Number(plan.estimated_tss))}`);
  if (profile?.ftp) facts.push(`FTP: ${profile.ftp} W`);
  if (profile?.lthr) facts.push(`LTHR: ${profile.lthr} ppm`);
  if (profile?.max_hr) facts.push(`FC máx perfil: ${profile.max_hr} ppm`);
  if (load) facts.push(`Forma: CTL ${Math.round(load.ctl)} · ATL ${Math.round(load.atl)} · TSB ${Math.round(load.tsb)}`);
  if (block) facts.push(`Fase actual: ${block.focus} (semana ${block.week_index})`);
  if (readiness?.score) facts.push(`Readiness del día: ${readiness.score}/5`);

  // ---- Comparativa con la última sesión del mismo objetivo y eficiencia ----
  const ef = Number(act.average_watts) && Number(act.average_heartrate)
    ? Number(act.average_watts) / Number(act.average_heartrate)
    : null;
  if (ef) facts.push(`Eficiencia (W/ppm) de esta sesión: ${ef.toFixed(2)}`);

  if ((w as any).session_goal) {
    const { data: prevList } = await supabase
      .from("workouts")
      .select("id,plan,actual_tss,duration_minutes,rpe,completed_at")
      .eq("user_id", userId)
      .eq("status", "completed")
      .eq("session_goal", (w as any).session_goal)
      .neq("id", workoutId)
      .order("completed_at", { ascending: false })
      .limit(5);
    const prevIds = ((prevList ?? []) as any[])
      .map((p) => p.plan?.intervals_activity_id ?? p.plan?.strava_activity_id)
      .filter(Boolean)
      .map(String)
      .filter(canUseActivityForTraining);
    if (prevIds.length) {
      const { data: prevActs } = await supabase
        .from("intervals_activities")
        .select("id,start_date,average_watts,average_heartrate,icu_training_load,moving_time")
        .eq("user_id", userId)
        .in("id", prevIds)
        .order("start_date", { ascending: false })
        .limit(1);
      const pa: any = prevActs?.[0] ?? null;
      if (pa) {
        const prevEf = Number(pa.average_watts) && Number(pa.average_heartrate)
          ? Number(pa.average_watts) / Number(pa.average_heartrate)
          : null;
        facts.push(
          `Última sesión del mismo objetivo (${(w as any).session_goal}, ${String(pa.start_date ?? "").slice(0, 10)}): ${pa.average_watts ? `${Math.round(Number(pa.average_watts))} W` : "sin potencia"}${pa.average_heartrate ? ` a ${Math.round(Number(pa.average_heartrate))} ppm` : ""}${prevEf ? ` · eficiencia ${prevEf.toFixed(2)} W/ppm` : ""}`,
        );
        if (ef && prevEf) {
          const diff = ((ef - prevEf) / prevEf) * 100;
          facts.push(`Variación de eficiencia frente a esa sesión: ${diff >= 0 ? "+" : ""}${diff.toFixed(1)}% (positivo = misma potencia con menos pulsaciones)`);
        }
      }
    }
  }

  const dia = diabetesCoachContext(profile as any);
  if (dia) facts.push(dia);
  const system = `${langInstruction(lang)} Eres el entrenador de ciclismo del usuario. Escribe un informe BREVE comparando lo planificado con lo ejecutado.
Formato exacto (sin markdown, sin emojis, sin negritas):
Línea 1: "He completado el análisis del entrenamiento planificado "<título>" del <DD/MM>."
Línea "Cumplimiento: <una o dos frases>."
Un párrafo corto (máx. 4 frases) con las desviaciones relevantes (duración, intensidad/IF, carga, RPE real vs esperado).
Bloque "Detalles adicionales:" con 2-4 viñetas que empiecen por "- " y solo con datos disponibles.
Si hay datos de la última sesión del mismo objetivo, incluye una frase comparándolas (mejor/peor eficiencia, misma potencia con menos pulsaciones).
Párrafo final (máx. 3 frases) con la conclusión en el contexto de la fase de entrenamiento, TSB y readiness.
Nunca inventes datos que no aparezcan. Máximo 200 palabras en total.`;

  const { callAI } = await import("./ai-call.server");
  const res = await callAI(
    [
      { role: "system", content: system },
      { role: "user", content: facts.join("\n") },
    ],
    undefined,
    { fn: "workout-report", userId },
  );
  const text = (typeof res === "string" ? res : String(res?.reply ?? res?.content ?? "")).trim();
  if (!text) return null;

  return { text, title: planTitle };
}

/** Genera el informe, lo guarda en workouts.plan.report y avisa por push/Telegram. */
export async function generateAndNotifyWorkoutReport(
  supabase: any,
  userId: string,
  workoutId: string,
  regenerate = false,
): Promise<boolean> {
  try {
    const { getUserLang } = await import("./user-lang.server");
    const userLang = await getUserLang(userId);
    let report: { text: string; title: string } | null = null;
    const { data: existing } = await supabase
      .from("workouts")
      .select("plan")
      .eq("id", workoutId)
      .eq("user_id", userId)
      .maybeSingle();
    const prevReport: any = (existing?.plan as any)?.report;
    if (prevReport?.text && !regenerate) {
      const ep: any = existing?.plan ?? {};
      report = { text: String(prevReport.text), title: ep.title ?? ep.name ?? "" };
    } else {
      try {
        const { processFtpTestWorkout } = await import("./ftp-test-auto.server");
        report = await processFtpTestWorkout(supabase, userId, workoutId);
      } catch (e) {
        console.error("[workout-report] ftp-test", e);
      }
      if (!report) report = await buildWorkoutReport(supabase, userId, workoutId, regenerate);
    }
    if (!report) return false;

    const { data: w } = await supabase
      .from("workouts")
      .select("plan")
      .eq("id", workoutId)
      .eq("user_id", userId)
      .maybeSingle();
    const plan: any = { ...(((w?.plan as any) ?? {}) as Record<string, unknown>) };
    plan.report = prevReport?.text && !regenerate ? prevReport : { text: report.text, created_at: new Date().toISOString() };

    let gamiText = "";
    try {
      const { buildGamification, gamificationText } = await import("./gamification.server");
      const g = await buildGamification(supabase, userId, workoutId);
      if (g) {
        plan.gamification = g;
        gamiText = gamificationText(g, userLang);
      }
    } catch (e) {
      console.error("[workout-report] gamification", e);
    }

    const { error: saveError } = await supabase
      .from("workouts")
      .update({ plan, updated_at: new Date().toISOString() })
      .eq("id", workoutId)
      .eq("user_id", userId);

    if (saveError) throw new Error(saveError.message);

    const { data: prof } = await supabase
      .from("profiles")
      .select("notify_channel,telegram_chat_id,language")
      .eq("id", userId)
      .maybeSingle();
    const channel = (prof?.notify_channel as string) || "push";
    const chatId = prof?.telegram_chat_id as string | null;
    const { normalizeUserLang } = await import("./user-lang.server");
    const { reportPushBody, serverText } = await import("./server-i18n");
    const lang = normalizeUserLang(prof?.language as string | undefined);

    // Telegram: informe completo
    if ((channel === "telegram" || channel === "both") && chatId) {
      try {
        const { telegramSend } = await import("./telegram.server");
        await telegramSend(chatId, `📊 ${serverText(lang, "workoutReport")}\n\n${report.text}${gamiText ? `\n\n${gamiText}` : ""}`);
      } catch (e) {
        console.error("[workout-report] telegram", e);
      }
    }

    // Push: solo aviso corto que abre la app
    if (channel !== "telegram") {
      try {
        const { notifyUserPushOnly } = await import("./web-push.server");
        await notifyUserPushOnly(userId, {
          title: `📊 ${serverText(lang, "reportReady")}`,
          body: reportPushBody(lang, report.title),
          tag: `workout-report-${workoutId}`,
          url: "/entrenamientos",
        });
      } catch (e) {
        console.error("[workout-report] push", e);
      }
    }

    return true;
  } catch (e) {
    console.error("[workout-report] error", e);
    return false;
  }
}
