import { diabetesPrompt } from "@/lib/diabetes";
import { callAI } from "./ai-call.server";
import { assertAIShape, assertPlanDates } from "./ai-response";

export const NUTRITION_GOALS = ["perdida_peso", "mantenimiento", "masa_muscular"] as const;
export type NutritionGoal = (typeof NUTRITION_GOALS)[number];

export const GOAL_LABEL: Record<string, string> = {
  perdida_peso: "Pérdida de peso",
  mantenimiento: "Mantenimiento",
  masa_muscular: "Ganar masa muscular",
};

const GOAL_RULES: Record<string, string> = {
  perdida_peso:
    "Déficit calórico moderado (-15/-20% sobre el gasto), proteína alta (1,8-2,2 g/kg), carbohidratos concentrados alrededor del entreno, grasas moderadas. Nunca bajar de ~1.500 kcal/día.",
  mantenimiento:
    "Calorías en equilibrio con el gasto del día, proteína 1,6-1,8 g/kg, carbohidratos periodizados según carga del entrenamiento del día.",
  masa_muscular:
    "Superávit ligero (+10/+15%), proteína 2,0-2,2 g/kg repartida en las 5 tomas, carbohidratos altos alrededor del entreno y una toma proteica en la cena.",
};

import { condensePrompt } from "./workouts-gen.server";
import { INGREDIENT_WEIGHT_RULE } from "./nutrition-rules";

const MealSchema = {
  type: "object",
  properties: {
    nombre: { type: "string", maxLength: 60, description: "Nombre corto del plato" },
    ingredientes: { type: "array", maxItems: 8, items: { type: "string", maxLength: 50 }, description: "Ingrediente (en crudo|cocido si aplica) + gramos" },
    preparacion: { type: "string", maxLength: 140, description: "Pasos operativos, 1 frase, sin prosa" },
    macros: {
      type: "object",
      properties: {
        carbohidratos_g: { type: "number" },
        proteinas_g: { type: "number" },
        grasas_g: { type: "number" },
        calorias_kcal: { type: "number" },
      },
      required: ["carbohidratos_g", "proteinas_g", "grasas_g", "calorias_kcal"],
    },
  },
  required: ["nombre", "ingredientes", "preparacion", "macros"],
};

const DaySchema = {
  type: "object",
  properties: {
    fecha: { type: "string", description: "YYYY-MM-DD" },
    dia_semana: { type: "string", description: "lunes, martes, miércoles…" },
    entrenamiento: { type: "string", maxLength: 60, description: "Tipo+duración del entreno o 'Descanso'" },
    objetivo_calorias_kcal: { type: "number" },
    objetivo_carbohidratos_g: { type: "number" },
    objetivo_proteinas_g: { type: "number" },
    desayuno: MealSchema,
    media_manana: MealSchema,
    comida: MealSchema,
    merienda: MealSchema,
    cena: MealSchema,
  },
  required: ["fecha", "dia_semana", "entrenamiento", "objetivo_calorias_kcal", "objetivo_carbohidratos_g", "objetivo_proteinas_g", "desayuno", "media_manana", "comida", "merienda", "cena"],
};

const WeekSchema = {
  type: "object",
  properties: {
    dias: { type: "array", items: DaySchema, minItems: 7, maxItems: 7 },
    resumen: { type: "string", maxLength: 200, description: "Claves técnicas de la semana, sin prosa" },
  },
  required: ["dias", "resumen"],
};

const DAY_NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/** Lunes de la semana que contiene `from` (o el próximo lunes si `next`). */
export function weekStartISO(from = new Date(), next = false): string {
  const d = new Date(from);
  d.setUTCHours(12, 0, 0, 0);
  const dow = d.getUTCDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setUTCDate(d.getUTCDate() + diff + (next ? 7 : 0));
  return d.toISOString().slice(0, 10);
}

function addDaysISO(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Solo semanas afectadas dentro del horizonte inmediato; el resto lo genera el cron. */
export function immediateNutritionWeeks(dates: string[], todayISO: string): string[] {
  const current = weekStartISO(new Date(`${todayISO}T12:00:00Z`));
  const next = addDaysISO(current, 7);
  const weeks = [...new Set(dates.map((d) => weekStartISO(new Date(`${d}T12:00:00Z`))))];
  return dates.length ? weeks.filter((w) => w === current || w === next).sort() : [current];
}

const NUTRITION_SYSTEM_PROMPT = `Eres un nutricionista deportivo especializado en ciclismo. Crea el PLAN NUTRICIONAL SEMANAL (7 días).

REGLAS POR OBJETIVO (aplica solo el objetivo indicado por el usuario):
${Object.entries(GOAL_RULES).map(([goal, rule]) => `- ${GOAL_LABEL[goal]}: ${rule}`).join("\n")}

INSTRUCCIONES:
1. Devuelve EXACTAMENTE 7 días, en orden, con las fechas indicadas y su día de la semana en español.
2. Cada día con 5 tomas: desayuno, media mañana (media_manana), comida, merienda y cena.
3. Ajusta calorías y carbohidratos al entreno de cada día: más CHO en días de tirada larga/intensidad, menos en descanso, manteniendo siempre el objetivo indicado.
4. Dentro de los 5 días previos a una competición: carga progresiva de carbohidratos, digestión fácil, hidratación y sal, evitando exceso de fibra y grasas la víspera. Respeta SIEMPRE las preferencias / intolerancias.
5. Si hay competición ese día, prioriza energía disponible (CHO altos, digestión fácil).
6. Ingredientes SIEMPRE con cantidades en gramos. Preparación breve y directa: máximo 1-2 frases concisas por plato.
7. Macros realistas y coherentes con los objetivos diarios.
8. Recetas variadas, prácticas y fáciles. Incluye recetas favoritas o similares de vez en cuando; NO incluyas recetas rechazadas ni variantes muy parecidas. TODO en ESPAÑOL.
9. ${INGREDIENT_WEIGHT_RULE}`;

/** Genera (o regenera) el plan nutricional semanal adaptado a los entrenamientos de esa semana. */
export async function generateWeeklyNutritionCore(
  supabase: any,
  userId: string,
  opts: { goal: string; week_start?: string },
) {
  const { requireGenerationAccess } = await import("./subscription-access.server");
  await requireGenerationAccess(supabase, userId);
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (!profile) throw new Error("Perfil no encontrado");

  const weekStart = opts.week_start ?? weekStartISO(new Date());
  const start = new Date(`${weekStart}T12:00:00Z`);
  const days: { date: string; dow: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + i);
    days.push({ date: d.toISOString().slice(0, 10), dow: d.getUTCDay() });
  }
  const weekEnd = days[6].date;

  const { data: workouts } = await supabase
    .from("workouts")
    .select("training_type,duration_minutes,plan,status")
    .eq("user_id", userId)
    .gte("plan->>scheduled_date", weekStart)
    .lte("plan->>scheduled_date", weekEnd)
    .order("created_at", { ascending: false })
    .limit(120);

  const inWeek = (workouts ?? []).filter((w: any) => {
    const d = w.plan?.scheduled_date;
    return d && d >= weekStart && d <= weekEnd;
  });

  const { data: comps } = await supabase
    .from("competitions")
    .select("name,date,distance_km,elevation_m,intensity")
    .eq("user_id", userId)
    .gte("date", weekStart)
    .lte("date", addDaysISO(weekEnd, 5));

  const goal = opts.goal in GOAL_RULES ? opts.goal : "mantenimiento";

  const { data: fb } = await supabase.from("recipe_feedback").select("recipe_name,liked").eq("user_id", userId).order("updated_at", { ascending: false }).limit(80);
  const liked = (fb ?? []).filter((f: any) => f.liked).map((f: any) => f.recipe_name);
  const disliked = (fb ?? []).filter((f: any) => !f.liked).map((f: any) => f.recipe_name);
  const tasteBlock = `${liked.length ? `\nRECETAS QUE LE GUSTAN (inclúyelas o similares de vez en cuando): ${liked.join("; ")}` : ""}${disliked.length ? `\nRECETAS QUE NO LE GUSTAN (NO incluirlas ni variantes muy parecidas): ${disliked.join("; ")}` : ""}`;

  const upcoming = (comps ?? []).filter((c: any) => c.date > weekEnd);
  const preRaceBlock = upcoming.length
    ? `\nCOMPETICIONES PRÓXIMAS (adaptar los 5 días previos):\n${upcoming
        .map((c: any) => `- ${c.name} el ${c.date} (${c.distance_km} km, ${c.elevation_m} m, intensidad ${c.intensity ?? "n/a"})`)
        .join("\n")}`
    : "";

  const daysBlock = days
    .map((d) => {
      const w = inWeek.find((x: any) => x.plan?.scheduled_date === d.date);
      const c = (comps ?? []).find((x: any) => x.date === d.date);
      const desc = c
        ? `COMPETICIÓN: ${c.name} (${c.distance_km} km, ${c.elevation_m} m)`
        : w
          ? `${w.plan?.title ?? w.training_type} · ${w.duration_minutes} min${w.plan?.long_ride ? " · TIRADA LARGA" : ""}`
          : "Descanso";
      return `- ${d.date} (${DAY_NAMES[d.dow]}): ${desc}`;
    })
    .join("\n");

  const prompt = `PERFIL:
- Edad: ${profile.age ?? "n/a"} · Sexo: ${profile.gender ?? "n/a"} · Peso: ${profile.weight_kg ?? "n/a"} kg · Altura: ${profile.height_cm ?? "n/a"} cm
- FTP: ${profile.ftp ?? "n/a"} W · FC máx: ${profile.max_hr ?? "n/a"} ppm
- Preferencias / intolerancias (OBLIGATORIO respetarlas): ${profile.dietary_preferences || "ninguna"}${diabetesPrompt(profile as any)}

OBJETIVO DEL PLAN: ${GOAL_LABEL[goal]}

ENTRENAMIENTOS DE LA SEMANA (${weekStart} a ${weekEnd}):
${daysBlock}
${preRaceBlock}${tasteBlock}`;

  const result = await callAI([
    { role: "system", content: NUTRITION_SYSTEM_PROMPT },
    { role: "user", content: condensePrompt(prompt) },
  ], WeekSchema, { fn: "nutrition-week" });

  assertAIShape(result, WeekSchema);
  assertPlanDates(result, "dias", "fecha", days.map((day) => day.date));

  const { data: saved, error } = await supabase
    .from("weekly_nutrition_plans")
    .upsert(
      { user_id: userId, week_start: weekStart, goal, plan: result },
      { onConflict: "user_id,week_start" },
    )
    .select()
    .maybeSingle();
  if (error) throw new Error(error.message);
  return saved;
}
