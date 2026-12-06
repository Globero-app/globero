import { fetchDailyWeather, adviseForWorkout } from "./weather-daily.server";
import type { WeatherDay } from "./weather";

import { callAI } from "./ai-call.server";
import { assertAIShape, assertPlanDates } from "./ai-response";
import { getNextActiveCompetition } from "./competition-target";
import { loadWorkoutContinuity } from "./workout-continuity.server";
import { validateContinuityReferences } from "./workout-continuity";

export const StepSchema = {
  type: "object",
  properties: {
    name: { type: "string", description: "Nombre corto del bloque (≤15 chars), ej 'Calentamiento'" },
    description: { type: "string", maxLength: 120, description: "Una instrucción operativa y técnica por bloque; sin prosa accesoria ni explicaciones redundantes" },
    duration_type: { type: "string", enum: ["time", "open"] },
    duration_seconds: { type: "number", description: "Segundos si duration_type=time" },
    target: { type: "string", enum: ["power", "hr", "cadence", "open"] },
    target_low: { type: "number", description: "Vatios, bpm o rpm (mínimo). 0 si open." },
    target_high: { type: "number", description: "Vatios, bpm o rpm (máximo). 0 si open." },
    intensity: { type: "string", enum: ["warmup", "active", "interval", "recovery", "rest", "cooldown"] },
  },
  required: ["name", "description", "duration_type", "target", "target_low", "target_high", "intensity"],
};

export const WorkoutSchema = {
  type: "object",
  properties: {
    name: { type: "string", description: "Nombre del entrenamiento (≤15 chars para FIT)" },
    title: { type: "string", description: "Título largo descriptivo" },
    summary: { type: "string", maxLength: 240, description: "Instrucción técnica de la sesión: objetivo, estructura, base de prescripción y ajustes aplicables; sin prosa accesoria ni explicaciones redundantes" },
    focus: { type: "string", enum: ["resistencia", "intervalos", "fuerza", "mixto"] },
    session_goal: {
      type: "string",
      enum: ["vo2max", "umbral", "tempo", "resistencia", "neuromuscular", "fuerza_resistencia", "recuperacion"],
      description: "Objetivo fisiológico principal de ESTA sesión (obligatorio, nunca mixto)",
    },
    energy_system: {
      type: "string",
      enum: ["aerobico", "umbral", "vo2", "anaerobico", "neuromuscular"],
      description: "Sistema energético dominante de la sesión",
    },
    why: { type: "string", maxLength: 180, description: "Justificación técnica del encaje en fase y calendario; con competición, solo fecha, distancia o desnivel relevantes; sin prosa accesoria ni redundancias" },
    continuity_note: { type: "string", maxLength: 240, description: "Nota breve por sesión: fecha y título de sesiones realizadas u omitidas relevantes y cómo influyen en esta prescripción. Sin histórico relevante, indícalo; no inventes sesiones ni fatiga." },
    continuity_references: { type: "array", items: { type: "object", properties: { fecha: { type: "string" }, estado: { type: "string", enum: ["realizado", "omitido", "no_realizado"] } }, required: ["fecha", "estado"] } },
    estimated_tss: { type: "number" },
    scheduled_date: { type: "string", description: "Fecha planificada YYYY-MM-DD" },
    steps: { type: "array", items: StepSchema, minItems: 3 },
  },
  required: ["name", "title", "summary", "focus", "session_goal", "energy_system", "why", "continuity_note", "continuity_references", "steps"],
};


const PlanSchema = {
  type: "object",
  properties: { workouts: { type: "array", items: WorkoutSchema } },
  required: ["workouts"],
};

const DAY_NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/** Genera las próximas fechas (YYYY-MM-DD) que caen en los días permitidos, empezando mañana (o desde `from`). */
export function buildSchedule(days: number[], count: number, maxDate?: string, from?: Date, excludedDates: string[] = []): { date: string; dow: number }[] {
  const allowed = new Set(days);
  const out: { date: string; dow: number }[] = [];
  const cursor = from ? new Date(from) : new Date();
  cursor.setUTCHours(12, 0, 0, 0);
  for (let i = 0; i < 730 && out.length < count; i++) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const iso = cursor.toISOString().slice(0, 10);
    if (maxDate && iso > maxDate) break;
    if (allowed.has(cursor.getUTCDay()) && !excludedDates.includes(iso)) out.push({ date: iso, dow: cursor.getUTCDay() });
  }
  return out;
}

export type GenCoreInput = {
  bike_type: string;
  duration_minutes: number;
  competition_id?: string | null;
  target_basis?: "power" | "hr";
  training_days: number[];
  long_ride_day?: number | null;
  /** Fecha base: se planifica a partir del día siguiente. */
  from?: Date;
  /** Fecha límite (inclusive) YYYY-MM-DD: no se planifica más allá. */
  until?: string | null;
  /** Tope de sesiones (por defecto, tantas como días de entreno). */
  max_count?: number;
  /** Dates already covered by existing sessions must remain untouched. */
  excluded_dates?: string[];
  /** Objetivo del plan nutricional para adaptar los entrenamientos. */
  nutrition_goal?: string | null;
};

const NUTRITION_TRAINING_RULES: Record<string, string> = {
  perdida_peso:
    "OBJETIVO PÉRDIDA DE PESO: prioriza volumen aeróbico Z2 y sesiones algo más largas a intensidad moderada para maximizar oxidación de grasas; incluye 1 sesión de calidad por semana (no más) y bloques de fuerza a baja cadencia; evita acumular sesiones muy intensas seguidas.",
  mantenimiento:
    "OBJETIVO MANTENIMIENTO: equilibrio clásico 80/20 entre volumen aeróbico e intensidad, manteniendo la carga estable respecto a semanas anteriores.",
  masa_muscular:
    "OBJETIVO GANAR MASA MUSCULAR: enfatiza fuerza específica sobre la bici (cadencia 50-60 rpm, Z3-Z4, series de 5-10 min), sprints y esfuerzos neuromusculares cortos; reduce el volumen puramente aeróbico y deja recuperación suficiente entre sesiones de fuerza.",
};

const WORKOUTS_SYSTEM_PROMPT = `Eres un entrenador profesional de ciclismo. Diseña entrenamientos MIXTOS personalizados con los datos del usuario.

BASE DE PRESCRIPCIÓN (respeta la base indicada):
- FC: todos los steps con esfuerzo usan target='hr', target_low/target_high en PPM; nunca power. Zonas sobre LTHR: Z1 <81%, Z2 81-89%, Z3 90-93%, Z4 94-99%, Z5 100-102%, Z5b >102%. Si solo hay FC máx: Z1 <68%, Z2 69-83%, Z3 84-94%, Z4 95-105%. Sin FC máx estima 220-edad; sin LTHR estima 92% de FC máx.
- Potencia: todos los steps con esfuerzo usan target='power' y VATIOS calculados sobre FTP: Z2 56-75%, Z3 76-90%, Z4 91-105%, Z5 106-120%, Z6 121-150%. Solo sin FTP usa hr u open.
- Exterior: conserva rangos target_low<target_high. Rodillo (indoor=true): objetivo fijo target_low=target_high en vatios absolutos para ERG.
- Menciona la base de prescripción en summary.

PERIODIZACIÓN (respeta fase, semana, progresión y descarga decididas por el sistema):
- Base: Z2 dominante, fuerza a baja cadencia y tempo suave; poca intensidad alta.
- Construcción: Z3-Z4 (tempo y umbral), volumen sostenido y Z2 de base.
- Pico: Z5 (VO₂ máx), intensidad específica de competición y volumen reducido.
- Tapering: volumen mínimo con aceleraciones y bloques cortos a ritmo de carrera.
- Transición: Z1-Z2, recuperación activa.
- Descarga: reduce volumen e intensidad, máximo una sesión de calidad corta, resto Z1-Z2.
- Progresa volumen o densidad respecto a la semana anterior según el factor indicado.
- CONTINUIDAD ENTRE SEMANAS: usa fechas, sesiones realizadas, RPE y sensaciones del histórico; el lunes no reinicia la recuperación. Una sesión omitida, no realizada o sin confirmar NO genera fatiga ni justifica «recuperación después de tirada larga». Contrasta con actividades realmente registradas (pueden no estar vinculadas). Sin evidencia no supongas que se hizo lo prescrito. Recuperación solo por carga real, readiness o descarga programada, explicando su motivo real. No acumules ni traslades automáticamente sesiones perdidas; adapta la progresión a lo ejecutado.
- En continuity_note explica para CADA entrenamiento qué sesiones previas concretas influyeron y por qué (fecha, título y realizada/omitida). continuity_references debe citar exactamente sus fechas y estados del histórico sesiones; nunca sin_confirmar. Las omitidas ajustan progresión, no añaden fatiga. Si ninguna influye, indica que no hay sesiones previas relevantes y usa referencias vacías. No confundas sesiones de esta nueva planificación con histórico real.
- Con competición: base → construcción → pico → tapering; última sesión corta de activación.

AJUSTES POR PERFIL:
- Sprinter: neuromuscular, sprints y aceleraciones de 10-30 s con recuperaciones largas.
- Rodador: umbral/tempo sostenido, Z3-Z4 prolongada y aeróbico en llano.
- Escalador: Z2 largo, subidas de 2-10 min y fuerza a baja cadencia.
- Contrarrelojista: aeróbico constante, umbral y simulaciones de crono en posición.
- Mixto: equilibrio entre cualidades.

OBJETIVOS NUTRICIONALES (aplica solo el indicado):
${Object.entries(NUTRITION_TRAINING_RULES).map(([goal, rule]) => `- ${goal}: ${rule}`).join("\n")}
Adapta las sesiones al objetivo nutricional y menciónalo en summary.

CARGA Y TSS:
- Distribuye el TSS semanal objetivo (±10%) respetando el máximo de sesiones intensas y recuperación indicada.
- Semana recovery: 95% del tiempo Z1-Z2, como máximo un bloque corto de calidad. Resto: ~80% Z1-Z2 y ~20% Z4 o superior; evita Z3 prolongada.
- Cumplimiento repetido <85%: baja targets; >115%: súbelos. RPE medio >4: reduce intensidad; <2: auméntala.

BIBLIOTECA Y FORMATO:
- Cada sesión declara UNO de: vo2max, umbral, tempo, resistencia, neuromuscular, fuerza_resistencia, recuperacion; nunca mixto a nivel de sesión.
- Respeta exactamente estructura y nivel de biblioteca indicados; adapta calentamiento, vuelta a la calma y rodajes para cuadrar duración. No repitas objetivo dos días consecutivos.
- Trabajo/recuperación: vo2max 1:1, umbral 3:1 o 4:1, tempo continuo, neuromuscular 1:8.
- Devuelve exactamente la cantidad indicada, en el orden y fechas del calendario. Reparte carga y recuperación según los días reales.
- Suma duration_seconds para cumplir la duración objetivo salvo tirada larga o ajuste a rodillo. Incluye calentamiento y vuelta a la calma; duration_type='time' salvo descansos abiertos.
- Fuerza: cadencia 50-60 rpm, Z3-Z4. name máximo 15 caracteres; title puede ser largo. summary ≤240 caracteres, why ≤180 y description ≤120: contenido exclusivamente operativo y técnico, sin prosa accesoria ni explicaciones redundantes. Todo texto visible en el idioma indicado.
- Alterna resistencia, intervalos y fuerza; adapta al material y al histórico del ciclista.
- Primera sesión según readiness: 1 descanso/movilidad, 2 Z1-Z2 corto, 3 estándar, 4-5 permite subir carga.

METEOROLOGÍA:
- Con previsión y weather_auto_indoor activo: lluvia ≥5 mm, frío ≤2 °C, calor ≥35 °C, tormenta o viento muy fuerte → rodillo, indoor=true, 60-90 min.
- Viento fuerte sin precipitación extrema: permite reducir tirada larga o calidad corta. Templado sin viento: exterior.
- Indica ajustes meteorológicos en summary.`;

/** Núcleo de generación de entrenamientos (siempre plan MIXTO). Reutilizable por el cron semanal. */
export async function generateWorkoutsCore(supabase: any, userId: string, input: GenCoreInput) {
  const { requireGenerationAccess } = await import("./subscription-access.server");
  await requireGenerationAccess(supabase, userId);
  const { buildTrainingLoad, prescribeWeek, loadPromptBlock, weekStart } = await import("./training-load.server");
  const { getUserLang, langInstruction } = await import("./user-lang.server");
  const { validateWorkout, enforceWeeklyTss, avoidBackToBackHard, enforcePolarized } = await import("./workout-validator.server");
  const { refreshAthleteProfile, athletePromptBlock, minutesForDay } = await import("./athlete-profile.server");
  type AthleteProfile = Awaited<ReturnType<typeof refreshAthleteProfile>>;


  const { data: profile } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (!profile) throw new Error("Perfil no encontrado");
  const userLang = await getUserLang(userId);
  const outputLanguage = langInstruction(userLang);


  const { data: recent } = await supabase
    .from("intervals_activities")
    .select("name,distance,moving_time,total_elevation_gain,average_watts,icu_training_load,start_date")
    .eq("user_id", userId)
    .order("start_date", { ascending: false })
    .limit(10);

  const { data: prevWorkouts } = await supabase
    .from("workouts")
    .select("training_type,duration_minutes,rpe,feedback_notes,plan,completed_at,planned_tss,actual_tss,compliance")
    .eq("user_id", userId)
    .eq("status", "completed")
    .order("completed_at", { ascending: false })
    .limit(12);

  const { data: pastRaces } = await supabase
    .from("competitions")
    .select("name,date,type,distance_km,elevation_m,race_feedback")
    .eq("user_id", userId)
    .not("race_feedback", "is", null)
    .order("date", { ascending: false })
    .limit(5);

  const { data: readinessRows } = await supabase
    .from("readiness_entries")
    .select("entry_date,score,note")
    .eq("user_id", userId)
    .order("entry_date", { ascending: false })
    .limit(14);
  const readinessArr = (readinessRows ?? []) as Array<{ entry_date: string; score: number; note: string | null }>;
  const madridToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const todayReadiness = readinessArr.find((h) => h.entry_date === madridToday) ?? null;
  const READINESS_TEXT: Record<number, string> = {
    1: "Nada preparado → NO planifiques sesión hoy: descanso total o movilidad suave",
    2: "Preparado para un paseo relajado → rodaje Z1-Z2 corto, sin intervalos",
    3: "Preparado para un entreno normal → sesión estándar planificada",
    4: "Preparado para un entreno exigente → puedes subir la carga o añadir calidad",
    5: "Preparado para dar lo máximo → sesión clave, máxima intensidad razonable",
  };
  const readinessStatus = todayReadiness
    ? `${todayReadiness.score}/5 — ${READINESS_TEXT[todayReadiness.score]}${todayReadiness.note ? ` (nota: ${todayReadiness.note})` : ""}`
    : "sin respuesta hoy";

  const ftp = profile.ftp ?? null;
  const weight = profile.weight_kg ?? 70;
  const maxHr: number | null = profile.max_hr ?? null;
  const lthr: number | null = profile.lthr ?? null;
  const basis: "power" | "hr" = input.target_basis === "hr" && !maxHr && !lthr && ftp ? "power" : (input.target_basis ?? "power");
  const basisBlock = `BASE DE PRESCRIPCIÓN: ${basis === "hr" ? "FRECUENCIA CARDÍACA" : "POTENCIA / FTP"}`;

  const competition = await getNextActiveCompetition(supabase, userId, madridToday);
  let competitionBlock = "";
  if (competition) {
    const comp = competition;
    const today = new Date(`${madridToday}T12:00:00Z`);
    const eventDate = new Date(`${comp.date}T12:00:00Z`);
    const daysUntil = Math.ceil((eventDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    const weeksUntil = Math.max(1, Math.ceil(daysUntil / 7));
    competitionBlock = `

COMPETICIÓN OBJETIVO:
- Nombre: ${comp.name}
- Fecha del evento: ${comp.date} (en ${daysUntil} días, ~${weeksUntil} semanas)
- Tipo: ${comp.type ?? "n/a"}
- Distancia: ${comp.distance_km ?? "n/a"} km · Desnivel: ${comp.elevation_m ?? "n/a"} m
- Duración estimada: ${comp.duration_hours ?? "n/a"} h · Intensidad: ${comp.intensity ?? "n/a"}
- Notas: ${comp.notes ?? "—"}`;
  }

  const chosenDays = input.training_days.slice().sort((a, b) => a - b);
  const maxCount = input.max_count ?? chosenDays.length;
  const compDate = competition && competition.date > madridToday ? competition.date : null;
  const limits = [compDate, input.until].filter(Boolean) as string[];
  const maxDate = limits.length ? limits.sort()[0] : undefined;
  const schedule = buildSchedule(chosenDays, maxCount, maxDate, input.from, input.excluded_dates);
  if (!schedule.length) throw new Error("No hay días de entrenamiento disponibles");
  const effectiveCount = schedule.length;
  const longDay = input.long_ride_day ?? null;
  const continuity = await loadWorkoutContinuity(supabase, userId, schedule[0].date, madridToday);

  // ---- Perfil tipológico y meteorología ----
  const cyclistType = (profile.cyclist_type as string) ?? "mixto";
  const strengths = (profile.strengths as string | null) ?? "";
  const weaknesses = (profile.weaknesses as string | null) ?? "";
  const locationCity = (profile.location_city as string | null) ?? "";
  const windThreshold = Number(profile.weather_wind_threshold_kmh ?? 25);
  const autoIndoor = (profile.weather_auto_indoor as boolean | null) ?? true;

  let weatherMap: Map<string, WeatherDay> | null = null;
  if (locationCity.trim()) {
    try {
      weatherMap = await fetchDailyWeather(locationCity, schedule.map((s) => s.date));
    } catch (e) {
      console.warn("[workouts-gen] weather fetch failed", e);
    }
  }

  const weatherAdvices = schedule.map((s) => {
    const w = weatherMap?.get(s.date);
    if (!w) return null;
    return adviseForWorkout(w, windThreshold, autoIndoor);
  });

  const profileBlock = `
PERFIL TIPOLÓGICO DEL CICLISTA:
- Tipo: ${cyclistType}
${strengths ? `- Fortalezas: ${strengths}` : ""}
${weaknesses ? `- Debilidades a trabajar: ${weaknesses}` : ""}`;

  const weatherBlock = weatherMap
    ? `
PREVISIÓN METEOROLÓGICA (${locationCity}):
${schedule.map((s, i) => {
      const w = weatherMap?.get(s.date);
      const a = weatherAdvices[i];
      if (!w) return `- ${s.date}: sin datos`;
      return `- ${s.date}: ${w.summary}, viento ${w.wind_kmh} km/h, ${w.precip_mm} mm de lluvia.${a ? ` Ajuste: ${a.note}` : ""}`;
    }).join("\n")}
weather_auto_indoor: ${autoIndoor} · umbral viento: ${windThreshold} km/h`
    : "";

  // ---- Bloque de 4 semanas (periodización) ----
  const planWeekStart = weekStart(schedule[0].date);
  const { data: lastBlock } = await supabase
    .from("training_blocks")
    .select("*")
    .eq("user_id", userId)
    .order("start_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { resolvePeriodization } = await import("./periodization.server");
  const periodization = resolvePeriodization({
    plan_week_start: planWeekStart,
    last_block: lastBlock ?? null,
    competition_date: competition?.date ?? null,
  });
  const blockFocus = periodization.focus;
  const weekIndex = periodization.week_index;
  const blockRow: any = lastBlock && weekIndex > 1 && lastBlock.focus === blockFocus ? lastBlock : null;

  // ---- Métricas de carga, ficha individual y prescripción de la semana ----
  const load = await buildTrainingLoad(supabase, userId, profile);
  let athlete: AthleteProfile | null = null;
  try {
    athlete = await refreshAthleteProfile(supabase, userId, profile);
  } catch (e) {
    console.warn("[workouts-gen] athlete profile failed", e);
  }
  const week = prescribeWeek(load, {
    sessions: effectiveCount,
    duration_minutes: input.duration_minutes,
    block_week_index: weekIndex,
    deload: periodization.is_deload || blockFocus === "tapering",
    progression_factor: periodization.progression_factor,
    personal: athlete
      ? {
          weekly_tss_ceiling: athlete.weekly_tss_ceiling,
          tsb_recovery_threshold: athlete.tsb_recovery_threshold,
          readiness_low_threshold: athlete.readiness_low_threshold,
          deload_every_weeks: athlete.deload_every_weeks,
        }
      : null,
  });

  const loadBlock = loadPromptBlock(load, week, userLang).trim().split("\n").slice(1, -1).join("\n") + `\nModo semanal: ${week.mode}`;
  const blockBlock = `PERIODIZACIÓN: fase ${blockFocus}, semana ${weekIndex}/${periodization.block_length}, descarga ${periodization.is_deload}, progresión ${periodization.progression_factor}, semanas hasta competición ${periodization.weeks_to_race ?? "n/a"}`;


  // ---- Biblioteca de sesiones con progresión personal ----
  const { SESSION_LIBRARY, progressionLevel, libraryPromptBlock } = await import("./session-library");
  const { data: goalRows } = await supabase
    .from("workouts")
    .select("session_goal")
    .eq("user_id", userId)
    .eq("status", "completed")
    .not("session_goal", "is", null)
    .limit(300);
  const goalCounts: Record<string, number> = {};
  for (const r of (goalRows ?? []) as any[]) {
    const g = String(r.session_goal);
    goalCounts[g] = (goalCounts[g] ?? 0) + 1;
  }
  const levels: Record<string, number> = {};
  for (const g of Object.keys(SESSION_LIBRARY)) levels[g] = progressionLevel(goalCounts[g] ?? 0);
  const libraryBlock = libraryPromptBlock(levels as any).split("REGLAS DE LA BIBLIOTECA:")[0];

  // ---- Test de forma periódico ----
  const { data: lastTest } = await supabase
    .from("ftp_tests")
    .select("test_date")
    .eq("user_id", userId)
    .order("test_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  const lastTestISO: string | null = lastTest?.test_date ?? (profile.ftp_test_completed_at ? String(profile.ftp_test_completed_at).slice(0, 10) : null);
  const weeksSinceTest = lastTestISO
    ? Math.floor((new Date(`${planWeekStart}T12:00:00Z`).getTime() - new Date(`${lastTestISO}T12:00:00Z`).getTime()) / (7 * 86400000))
    : null;
  const { count: prevWorkoutCount } = await supabase
    .from("workouts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  const { data: pendingTests } = await supabase
    .from("workouts")
    .select("plan")
    .eq("user_id", userId)
    .eq("status", "pending")
    .eq("plan->>is_ftp_test", "true")
    .limit(20);
  const hasPendingTest = ((pendingTests ?? []) as any[]).some((w) => String(w.plan?.scheduled_date ?? "") >= madridToday);
  const { recentThresholdEvidence } = await import("./power-peaks.server");
  // Sin evidencia disponible, el test sigue saliendo por calendario.
  const evidence = await recentThresholdEvidence(supabase, userId).catch(() => ({ estimatedFtp: null, sustainedHr: null }));
  const { decideAutoFtpTest, pickFtpTestIndex, buildFtpTestPlan, ftpTestBasis, ftpTestHrRef, FTP_TEST_TSS } = await import("./ftp-test-plan");
  const testReason = decideAutoFtpTest({
    weeksSinceTest,
    isFirstGeneration: !lastTestISO && !(prevWorkoutCount ?? 0),
    weekMode: week.mode,
    isDeload: !!periodization.is_deload,
    blockFocus,
    hasPendingTest,
    ftp,
    estimatedFtp: evidence.estimatedFtp,
    lthr,
    sustainedHr: evidence.sustainedHr,
  });
  const needsTest = testReason !== null;
  const testIndex = pickFtpTestIndex(schedule, longDay);
  const testBlock = needsTest
    ? `
TEST DE UMBRAL: la sesión ${testIndex + 1} (${schedule[testIndex]?.date}) será un test de 20 min con protocolo fijo que sustituye a lo que prescribas ese día. Trátala como sesión dura al repartir la carga del resto de la semana y deja el día anterior suave.`
    : "";

  const longRideStructure: Record<string, string> = {
    base: "rodaje continuo en Z2 con 2-3 bloques de 10 min de cadencia baja (55-60 rpm) en la parte central",
    construccion: "Z2 con 3 bloques de 15 min en tempo (Z3) repartidos en la segunda mitad",
    pico: "Z2 con 3-4 subidas o bloques de 8-10 min en Z4 en el último tercio, simulando el perfil de la competición",
    tapering: "Z2 continuo y corto, con 3-4 aceleraciones de 1 min para mantener sensaciones",
  };

  const scheduleBlock = `

CALENDARIO OBLIGATORIO (días elegidos por el ciclista: ${chosenDays.map((d) => DAY_NAMES[d]).join(", ")}):
${schedule.map((s, i) => `- Sesión ${i + 1}: ${s.date} (${DAY_NAMES[s.dow]})${longDay !== null && s.dow === longDay ? " → TIRADA LARGA" : ""}`).join("\n")}
- Devuelve EXACTAMENTE ${effectiveCount} entrenamientos, EN ESTE MISMO ORDEN, y pon en cada uno "scheduled_date" con la fecha indicada.
${longDay !== null ? `- Las sesiones marcadas como TIRADA LARGA (${DAY_NAMES[longDay]}) duran 1.5-2.5x la duración objetivo y tienen estructura propia según el bloque "${blockFocus}": ${longRideStructure[blockFocus] ?? longRideStructure.base}. Indícalo en el título y en el summary.` : ""}
- Reparte carga y recuperación entre sesiones consecutivas teniendo en cuenta los días reales del calendario.`;

  const prompt = `${outputLanguage}

PERFIL:
- Edad: ${profile.age ?? "n/a"}, Sexo: ${profile.gender ?? "n/a"}, Peso: ${weight}kg
- FTP: ${ftp ?? "no especificado"}W · FC máx: ${maxHr ?? "n/a"} ppm · LTHR: ${lthr ?? "n/a"} ppm
- Tipo de bici: ${input.bike_type}

${profileBlock}

${athletePromptBlock(athlete, cyclistType).split("OBJETIVO FISIOLÓGICO OBLIGATORIO:")[0]}


${basisBlock}

PETICIÓN:
- Foco: ${competition ? "preparación específica para la competición indicada, siempre con bloque MIXTO" : "MIXTO obligatorio: combina resistencia, intervalos y fuerza a lo largo del bloque"}
- Duración objetivo de CADA entrenamiento: ${input.duration_minutes} minutos (la tirada larga puede ser mayor)
- Cantidad: ${effectiveCount} entrenamiento(s) distintos
${input.nutrition_goal && NUTRITION_TRAINING_RULES[input.nutrition_goal] ? `\nOBJETIVO NUTRICIONAL: ${input.nutrition_goal}\n` : ""}
${competitionBlock}
${blockBlock}
${loadBlock}
${libraryBlock}
${testBlock}
${scheduleBlock}
${weatherBlock}

CONTINUIDAD CON LA SEMANA ANTERIOR (estado comprobado a ${madridToday}; min_prescritos NO implica ejecución): ${compactJson(continuity)}

ACTIVIDADES RECIENTES (Intervals.icu): ${recent && recent.length ? compactJson(recent) : "ninguna"}

ENTRENAMIENTOS YA REALIZADOS (prescrito vs ejecutado; RPE 1=fácil, 5=imposible): ${prevWorkouts && prevWorkouts.length ? compactJson(prevWorkouts.map((w: any) => ({ tipo: w.training_type, min: w.duration_minutes, rpe: w.rpe, notas: w.feedback_notes ? String(w.feedback_notes).slice(0, 120) : null, fecha: w.completed_at ? String(w.completed_at).slice(0, 10) : null, tss_prescrito: w.planned_tss, tss_real: w.actual_tss, cumplimiento_pct: w.compliance }))) : "sin histórico"}

CARRERAS PASADAS: ${pastRaces && pastRaces.length ? compactJson(pastRaces) : "sin carreras previas con feedback"}

READINESS DE HOY (${madridToday}): ${readinessStatus}
HISTÓRICO READINESS 14 días: ${readinessArr.length ? compactJson(readinessArr) : "sin registros"}`;

  const result = await callAI([
    { role: "system", content: WORKOUTS_SYSTEM_PROMPT },
    { role: "user", content: condensePrompt(prompt) },
  ], {
    ...PlanSchema,
    properties: { workouts: { ...PlanSchema.properties.workouts, minItems: effectiveCount, maxItems: effectiveCount } },
  }, { fn: "workouts-gen", userId });

  assertAIShape(result, PlanSchema);
  assertPlanDates(result, "workouts", "scheduled_date", schedule.map((slot) => slot.date));

  // ---- Validación y corrección determinista ----
  const items = (result.workouts as any[]).slice(0, effectiveCount).map((w, i) => {
    const slot = schedule[i];
    const isLong = !!slot && longDay !== null && slot.dow === longDay;
    const weather = weatherMap?.get(slot?.date ?? w.scheduled_date ?? "") ?? null;
    const advice = weatherAdvices[i] ?? (weather ? adviseForWorkout(weather, windThreshold, autoIndoor) : null);
    const ctx = {
      ftp,
      lthr,
      maxHr,
      basis,
      duration_minutes: slot ? minutesForDay(athlete, slot.dow, input.duration_minutes) : input.duration_minutes,
      long_ride: isLong,
    };

    const v = validateWorkout({ ...w, indoor: !!w.indoor || input.bike_type === "rodillo" }, ctx);
    const continuityReferences = validateContinuityReferences(w.continuity_references, continuity);
    return {
      focus: w.focus ?? "mixto",
      plan: v.plan,
      tss: v.tss,
      minutes: v.minutes,
      ctx,
      date: slot?.date ?? w.scheduled_date ?? null,
      isLong,
      weather,
      advice,
      // Una nota que cita sesiones no comprobadas (p. ej. pendientes del fin de semana) no se guarda.
      continuityNote: continuityReferences.length === (w.continuity_references ?? []).length ? w.continuity_note : null,
      continuityReferences,
    };
  });

  enforceWeeklyTss(items, week.target_tss);
  avoidBackToBackHard(items, Math.max(1, Math.round(athlete?.recovery_days_after_hard ?? 1)));
  enforcePolarized(items, week.mode === "recovery" ? 10 : 20);


  // El test de umbral usa un protocolo fijo: no depende de lo que haya devuelto la IA.
  const testItem = needsTest ? items[testIndex] : undefined;
  if (testItem) {
    const built = buildFtpTestPlan(ftpTestBasis(profile), ftp && ftp > 0 ? ftp : 200, ftpTestHrRef(profile));
    testItem.focus = "intervalos";
    testItem.plan = {
      ...built.plan,
      indoor: !!testItem.plan?.indoor,
      session_goal: "umbral",
      why: testReason === "improvement"
        ? "Tus salidas recientes están por encima de tus umbrales actuales: este test los actualiza para ajustar tus zonas."
        : testReason === "first"
          ? "Primer test para conocer tus umbrales y ajustar tus zonas."
          : "Han pasado al menos 6 semanas desde tu último test: toca actualizar tus umbrales y zonas.",
    };
    testItem.tss = FTP_TEST_TSS;
    testItem.minutes = built.minutes;
    testItem.isLong = false;
    testItem.continuityNote = null;
    testItem.continuityReferences = [];
  }

  const rationaleBase = `Carga actual CTL ${load.ctl} / TSB ${load.tsb}${load.readiness_7d !== null ? ` · readiness 7d ${load.readiness_7d}/5` : ""} · semana ${week.mode} (${week.reason}) · bloque ${blockFocus} s${weekIndex}/${periodization.block_length}${periodization.is_deload ? " (descarga)" : ""}`;

  const rows = items.map((it, idx) => ({
    user_id: userId,
    training_type: it.focus,
    bike_type: input.bike_type,
    duration_minutes: it.minutes,
    planned_tss: it.tss,
    session_goal: it.plan?.session_goal ?? null,
    energy_system: it.plan?.energy_system ?? null,

    plan: {
      ...it.plan,
      continuity_note: it.continuityNote,
      continuity_references: it.continuityReferences,
      target_basis: basis,
      competition_id: competition?.id ?? null,
      competition_name: competition?.name ?? null,
      scheduled_date: it.date,
      long_ride: it.isLong,
      block_focus: blockFocus,
      block_week: weekIndex,
      block_length: periodization.block_length,
      block_deload: periodization.is_deload,
      week_mode: week.mode,
      week_target_tss: week.target_tss,
      rationale: `${rationaleBase} · TSS previsto ${it.tss}`,
      weather: it.weather ? {
        date: it.weather.date,
        summary: it.weather.summary,
        temp_max_c: it.weather.temp_max_c,
        wind_kmh: it.weather.wind_kmh,
        precip_mm: it.weather.precip_mm,
      } : null,
      weather_advice: it.advice ? {
        indoor: it.advice.indoor,
        reason: it.advice.reason,
        note: it.advice.note,
      } : null,
      is_ftp_test: needsTest && idx === testIndex,
      ...(needsTest && idx === testIndex ? { target_basis: it.plan?.target_basis ?? basis } : {}),
    },
    status: "pending",
  }));

  // Protección: reemplaza sesiones pendientes en los mismos días antes de insertar
  const newDates = Array.from(new Set(rows.map((r: any) => r.plan?.scheduled_date).filter(Boolean)));
  if (newDates.length) {
    const { data: clash } = await supabase
      .from("workouts")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "pending")
      .in("plan->>scheduled_date", newDates);
    if (clash?.length) {
      const { removeWorkoutEvent } = await import("./intervals.server");
      for (const w of clash) {
        try { await removeWorkoutEvent(supabase, userId, w); } catch { /* noop */ }
      }
      await supabase.from("workouts").delete().in("id", clash.map((w: any) => w.id));
    }
  }

  const { data: inserted, error } = await supabase.from("workouts").insert(rows).select();
  if (error) throw new Error(error.message);

  // Persiste / avanza el bloque de entrenamiento
  const totalTss = items.reduce((a, i) => a + i.tss, 0);
  if (blockRow?.id) {
    await supabase
      .from("training_blocks")
      .update({ focus: blockFocus, week_index: weekIndex, target_tss: totalTss, competition_id: competition?.id ?? null })
      .eq("id", blockRow.id)
      .eq("user_id", userId);
  } else {
    await supabase.from("training_blocks").insert({
      user_id: userId,
      start_date: periodization.block_start,
      focus: blockFocus,
      week_index: weekIndex,
      target_tss: totalTss,
      competition_id: competition?.id ?? null,
      notes: week.reason,
    });
  }

  return inserted;
}


/** Serializa sin nulos/vacíos para ahorrar tokens de entrada. */
function compactJson(v: unknown): string {
  return JSON.stringify(v, (_k, x) => (x === null || x === undefined || x === "" ? undefined : x));
}

/** Colapsa líneas en blanco y espacios finales del prompt. */
export function condensePrompt(p: string): string {
  return p.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
}
