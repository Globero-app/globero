/* Progreso: series CTL/ATL/TSB, PRs de potencia y estado de umbrales.
   Solo servidor. */

import {
  estimateActivityTss,
  estimatePlanTss,
  isoDate,
  madridTodayISO,
  previousMonthDateISO,
  weekStart,
} from "./training-load.server";

const DAY = 86400000;

export interface ProgressPoint {
  date: string;
  tss: number;
  ctl: number;
  atl: number;
  tsb: number;
  projected?: boolean;
}

export interface AnnualActivityTotals {
  year: number;
  distance_km: number;
  elevation_m: number;
  activities: number;
}

/** Totales del año natural de Madrid; no confunde récords individuales con acumulados. */
export function annualActivityTotals(activities: any[], todayISO: string): AnnualActivityTotals {
  const year = Number(todayISO.slice(0, 4));
  const prefix = `${year}-`;
  let distanceM = 0;
  let elevationM = 0;
  let count = 0;
  for (const activity of activities) {
    if (!String(activity?.start_date ?? "").startsWith(prefix)) continue;
    const distance = Number(activity?.distance);
    const elevation = Number(activity?.total_elevation_gain);
    if (Number.isFinite(distance) && distance > 0) distanceM += distance;
    if (Number.isFinite(elevation) && elevation > 0) elevationM += elevation;
    count += 1;
  }
  return {
    year,
    distance_km: Math.round(distanceM / 100) / 10,
    elevation_m: Math.round(elevationM),
    activities: count,
  };
}

export interface MonthlyActivityTotals {
  month: string;
  distance_km: number;
  elevation_m: number;
}

/** Barras mensuales del año natural usando las actividades ya cargadas para Progreso. */
export function monthlyActivityTotals(activities: any[], todayISO: string): MonthlyActivityTotals[] {
  const year = Number(todayISO.slice(0, 4));
  const currentMonth = Number(todayISO.slice(5, 7));
  const rows = Array.from({ length: currentMonth }, (_, index) => ({
    month: `${year}-${String(index + 1).padStart(2, "0")}`,
    distanceM: 0,
    elevationM: 0,
  }));
  for (const activity of activities) {
    const date = String(activity?.start_date ?? "");
    if (!date.startsWith(`${year}-`)) continue;
    const month = Number(date.slice(5, 7));
    if (month < 1 || month > currentMonth) continue;
    const row = rows[month - 1]!;
    const distance = Number(activity?.distance);
    const elevation = Number(activity?.total_elevation_gain);
    if (Number.isFinite(distance) && distance > 0) row.distanceM += distance;
    if (Number.isFinite(elevation) && elevation > 0) row.elevationM += elevation;
  }
  return rows.map((row) => ({
    month: row.month,
    distance_km: Math.round(row.distanceM / 100) / 10,
    elevation_m: Math.round(row.elevationM),
  }));
}

export interface PowerPr {
  key: string;
  label: string;
  watts: number;
  wkg: number | null;
  date: string;
  activity: string;
}

const PR_BUCKETS: Array<{ key: string; label: string; minSeconds: number }> = [
  { key: "20m", label: "≥ 20 min", minSeconds: 20 * 60 },
  { key: "45m", label: "≥ 45 min", minSeconds: 45 * 60 },
  { key: "1h", label: "≥ 1 h", minSeconds: 60 * 60 },
  { key: "2h", label: "≥ 2 h", minSeconds: 120 * 60 },
  { key: "3h", label: "≥ 3 h", minSeconds: 180 * 60 },
];

export async function buildProgress(supabase: any, userId: string, profile: any) {
  const today = madridTodayISO();
  const todayMs = new Date(`${today}T12:00:00Z`).getTime();
  const since365 = isoDate(new Date(todayMs - 365 * DAY));
  const projectionDays = 42;
  const projectionEnd = isoDate(new Date(todayMs + projectionDays * DAY));

  const ftp: number | null = profile?.ftp ?? null;
  const lthr: number | null = profile?.lthr ?? null;
  const maxHr: number | null = profile?.max_hr ?? null;
  const weight: number | null = profile?.weight_kg ? Number(profile.weight_kg) : null;

  // Historial de tests de FTP (para marcar los saltos de umbral en las gráficas)
  const { data: ftpTests } = await supabase
    .from("ftp_tests")
    .select("test_date,ftp,lthr,avg_watts_20min,source")
    .eq("user_id", userId)
    .gte("test_date", since365)
    .order("test_date", { ascending: true })
    .limit(50);
  const ftp_history = ((ftpTests ?? []) as any[]).map((t) => ({
    date: String(t.test_date),
    ftp: t.ftp ?? null,
    lthr: t.lthr ?? null,
    avg_watts_20min: t.avg_watts_20min ? Number(t.avg_watts_20min) : null,
    source: t.source ?? "manual",
  }));

  const [{ data: acts }, { data: workouts }] = await Promise.all([
    supabase
      .from("intervals_activities")
      .select("name,start_date,moving_time,distance,total_elevation_gain,average_watts,average_heartrate,icu_training_load")
      .eq("user_id", userId)
      .gte("start_date", `${since365}T00:00:00Z`)
      .order("start_date", { ascending: false })
      .limit(1000),
    supabase
      .from("workouts")
      .select("status,plan,completed_at,planned_tss,actual_tss,duration_minutes,compliance")
      .eq("user_id", userId)
      .limit(1000),
  ]);

  const activities = (acts ?? []) as any[];

  // ── Serie diaria de TSS ────────────────────────────────────────────
  const dailyMap = new Map<string, number>();
  for (const a of activities) {
    const d = String(a.start_date ?? "").slice(0, 10);
    if (!d) continue;
    dailyMap.set(d, (dailyMap.get(d) ?? 0) + estimateActivityTss(a, ftp, lthr, maxHr));
  }
  if (!dailyMap.size) {
    for (const w of (workouts ?? []) as any[]) {
      if (w.status !== "completed") continue;
      const d = String(w.completed_at ?? w.plan?.scheduled_date ?? "").slice(0, 10);
      if (!d) continue;
      const tss = Number(w.actual_tss) || Number(w.planned_tss) ||
        estimatePlanTss(w.plan, ftp, lthr, maxHr, w.duration_minutes);
      dailyMap.set(d, (dailyMap.get(d) ?? 0) + tss);
    }
  }

  const kC = 1 - Math.exp(-1 / 42);
  const kA = 1 - Math.exp(-1 / 7);
  let ctl = 0;
  let atl = 0;
  const series: ProgressPoint[] = [];
  const start = todayMs - 365 * DAY;
  for (let t = start; t <= todayMs; t += DAY) {
    const iso = isoDate(new Date(t));
    const tss = dailyMap.get(iso) ?? 0;
    ctl += (tss - ctl) * kC;
    atl += (tss - atl) * kA;
    series.push({
      date: iso,
      tss,
      ctl: Math.round(ctl * 10) / 10,
      atl: Math.round(atl * 10) / 10,
      tsb: Math.round((ctl - atl) * 10) / 10,
    });
  }

  // ── Proyección PMC (6 semanas) ─────────────────────────────────────
  const plannedDailyMap = new Map<string, number>();
  for (const w of (workouts ?? []) as any[]) {
    if (w.status === "completed" || w.status === "skipped") continue;
    const date = String(w.plan?.scheduled_date ?? "").slice(0, 10);
    if (!date || date <= today || date > projectionEnd) continue;
    const tss = Number(w.planned_tss) || estimatePlanTss(w.plan, ftp, lthr, maxHr, w.duration_minutes);
    plannedDailyMap.set(date, (plannedDailyMap.get(date) ?? 0) + tss);
  }
  const current = series[series.length - 1];
  if (current) current.projected = false;
  for (let offset = 1; offset <= projectionDays; offset++) {
    const date = isoDate(new Date(todayMs + offset * DAY));
    const tss = plannedDailyMap.get(date) ?? 0;
    ctl += (tss - ctl) * kC;
    atl += (tss - atl) * kA;
    series.push({
      date,
      tss,
      ctl: Math.round(ctl * 10) / 10,
      atl: Math.round(atl * 10) / 10,
      tsb: Math.round((ctl - atl) * 10) / 10,
      projected: true,
    });
  }

  // ── TSS semanal (últimas 16 semanas) ──────────────────────────────
  const weekMap = new Map<string, number>();
  for (const [d, tss] of dailyMap) weekMap.set(weekStart(d), (weekMap.get(weekStart(d)) ?? 0) + tss);
  const weekly = [...weekMap.entries()]
    .map(([week_start, tss]) => ({ week_start, tss: Math.round(tss) }))
    .sort((a, b) => a.week_start.localeCompare(b.week_start))
    .slice(-16);

  // ── Prescrito vs ejecutado por semana ─────────────────────────────
  type AdhRow = { week_start: string; planned_tss: number; actual_tss: number; planned: number; done: number };
  const adhMap = new Map<string, AdhRow>();
  for (const w of (workouts ?? []) as any[]) {
    const d = String(w.plan?.scheduled_date ?? w.completed_at ?? "").slice(0, 10);
    if (!d) continue;
    const ws = weekStart(d);
    const row = adhMap.get(ws) ?? { week_start: ws, planned_tss: 0, actual_tss: 0, planned: 0, done: 0 };
    const planned = Number(w.planned_tss) || estimatePlanTss(w.plan, ftp, lthr, maxHr, w.duration_minutes);
    row.planned_tss += planned;
    row.planned += 1;
    if (w.status === "completed") {
      row.done += 1;
      row.actual_tss += Number(w.actual_tss) || planned;
    }
    adhMap.set(ws, row);
  }
  const adherence = [...adhMap.values()]
    .sort((a, b) => a.week_start.localeCompare(b.week_start))
    .slice(-12)
    .map((r) => ({
      week_start: r.week_start,
      planned_tss: Math.round(r.planned_tss),
      actual_tss: Math.round(r.actual_tss),
      planned: r.planned,
      done: r.done,
      compliance: r.planned ? Math.round((r.done / r.planned) * 100) : 0,
    }));

  // ── Tiempo en zonas (entrenos completados, últimas 8 semanas) ─────
  const zoneSeconds = [0, 0, 0, 0, 0, 0, 0];
  const zoneSince = isoDate(new Date(todayMs - 56 * DAY));
  for (const w of (workouts ?? []) as any[]) {
    if (w.status !== "completed") continue;
    const d = String(w.plan?.scheduled_date ?? w.completed_at ?? "").slice(0, 10);
    if (!d || d < zoneSince) continue;
    for (const s of (w.plan?.steps ?? []) as any[]) {
      const secs = Number(s.duration_seconds) || 0;
      if (secs <= 0) continue;
      const mid = (Number(s.target_low) + Number(s.target_high)) / 2;
      let pct = 0;
      if (s.target === "power" && ftp) pct = mid / ftp;
      else if (s.target === "hr" && lthr) pct = mid / lthr / 0.95;
      else pct = 0.6;
      const z = pct < 0.56 ? 1 : pct < 0.76 ? 2 : pct < 0.9 ? 3 : pct < 1.05 ? 4 : pct < 1.2 ? 5 : 6;
      zoneSeconds[z] += secs;
    }
  }
  const totalZone = zoneSeconds.reduce((a, b) => a + b, 0);
  const zones = [1, 2, 3, 4, 5, 6].map((z) => ({
    zone: `Z${z}`,
    minutes: Math.round(zoneSeconds[z]! / 60),
    pct: totalZone ? Math.round((zoneSeconds[z]! / totalZone) * 100) : 0,
  }));

  // ── Readiness medio por semana ────────────────────────────────────
  const { data: readiness } = await supabase
    .from("readiness_entries")
    .select("entry_date,score")
    .eq("user_id", userId)
    .gte("entry_date", isoDate(new Date(todayMs - 120 * DAY)))
    .order("entry_date", { ascending: true });
  const rMap = new Map<string, { sum: number; n: number }>();
  for (const r of (readiness ?? []) as any[]) {
    const ws = weekStart(String(r.entry_date));
    const cur = rMap.get(ws) ?? { sum: 0, n: 0 };
    cur.sum += Number(r.score) || 0;
    cur.n += 1;
    rMap.set(ws, cur);
  }
  const readinessWeekly = [...rMap.entries()]
    .map(([week_start, v]) => ({ week_start, score: Math.round((v.sum / v.n) * 10) / 10 }))
    .sort((a, b) => a.week_start.localeCompare(b.week_start))
    .slice(-12);



  // ── PRs de potencia ───────────────────────────────────────────────
  const prs: PowerPr[] = [];
  for (const b of PR_BUCKETS) {
    let best: any = null;
    for (const a of activities) {
      const w = Number(a.average_watts) || 0;
      if (w <= 0) continue;
      if ((Number(a.moving_time) || 0) < b.minSeconds) continue;
      if (!best || w > Number(best.average_watts)) best = a;
    }
    if (best) {
      const watts = Math.round(Number(best.average_watts));
      prs.push({
        key: b.key,
        label: b.label,
        watts,
        wkg: weight ? Math.round((watts / weight) * 100) / 100 : null,
        date: String(best.start_date ?? "").slice(0, 10),
        activity: best.name ?? "Actividad",
      });
    }
  }

  // Récords de volumen
  const longest = activities.reduce(
    (m: any, a: any) => (!m || Number(a.distance) > Number(m.distance) ? a : m),
    null,
  );
  const climbiest = activities.reduce(
    (m: any, a: any) => (!m || Number(a.total_elevation_gain) > Number(m.total_elevation_gain) ? a : m),
    null,
  );

  const todayPoint = series.find((point) => point.date === today);
  const previousMonthTsb = dailyMap.size
    ? series.find((point) => point.date === previousMonthDateISO(today))?.tsb ?? null
    : null;
  // ── ACWR (carga aguda 7d / crónica 28d, media móvil) ──────────────
  const realSeries = series.filter((p) => !p.projected);
  const acwr: { date: string; acwr: number | null; acute: number; chronic: number }[] = [];
  for (let i = 0; i < realSeries.length; i++) {
    if (i < 27) continue;
    let a = 0, c = 0;
    for (let j = i - 27; j <= i; j++) { const v = realSeries[j]!.tss || 0; c += v; if (j > i - 7) a += v; }
    const acute = a / 7, chronic = c / 28;
    acwr.push({ date: realSeries[i]!.date, acute: Math.round(acute), chronic: Math.round(chronic), acwr: chronic > 0 ? Math.round((acute / chronic) * 100) / 100 : null });
  }
  return {
    acwr: acwr.slice(-90),
    series: series.slice(-(180 + projectionDays)),
    projection_start: today,
    projection_end: projectionEnd,
    weekly,
    adherence,
    zones,
    readiness_weekly: readinessWeekly,

    prs,
    current: todayPoint ? { ctl: todayPoint.ctl, atl: todayPoint.atl, tsb: todayPoint.tsb } : { ctl: 0, atl: 0, tsb: 0 },
    ctl_30d_ago: series.find((point) => point.date === isoDate(new Date(todayMs - 30 * DAY)))?.ctl ?? null,
    tsb_previous_month: previousMonthTsb,
    tsb_month_delta: previousMonthTsb == null ? null : Math.round(((todayPoint?.tsb ?? 0) - previousMonthTsb) * 10) / 10,
    annual: annualActivityTotals(activities, today),
    annual_monthly: monthlyActivityTotals(activities, today),
    records: {
      longest_km: longest ? Math.round(Number(longest.distance) / 100) / 10 : null,
      longest_name: longest?.name ?? null,
      elevation_m: climbiest ? Math.round(Number(climbiest.total_elevation_gain)) : null,
      elevation_name: climbiest?.name ?? null,
      activities_12m: activities.length,
    },
    ftp,
    lthr,
    max_hr: maxHr,
    weight_kg: weight,
    ftp_history,
  };
}

export interface ThresholdStatus {
  stale: boolean;
  ftp_age_days: number | null;
  ftp: number | null;
  lthr: number | null;
  max_hr: number | null;
  suggested_ftp: number | null;
  suggested_lthr: number | null;
  reasons: string[];
  recommendation: string;
  suggested_test_date: string | null;
  suggested_basis: "power" | "hr";
  /** Fecha del test de umbral ya programado como entrenamiento, si lo hay. */
  scheduled_test_date: string | null;
  /** La generación semanal automática añadirá el test por sí sola. */
  auto_test: boolean;
}

/** Detecta si el FTP / LTHR están desactualizados y propone un test. */
export async function assessThresholds(supabase: any, userId: string, profile: any): Promise<ThresholdStatus> {
  const today = madridTodayISO();
  const todayMs = new Date(`${today}T12:00:00Z`).getTime();
  const since = isoDate(new Date(todayMs - 60 * DAY));

  const ftp: number | null = profile?.ftp ?? null;
  const lthr: number | null = profile?.lthr ?? null;
  const maxHr: number | null = profile?.max_hr ?? null;
  const lastTest: string | null = profile?.ftp_test_completed_at ?? null;

  const { data: acts } = await supabase
    .from("intervals_activities")
    .select("name,start_date,moving_time,average_watts,average_heartrate")
    .eq("user_id", userId)
    .gte("start_date", `${since}T00:00:00Z`)
    .order("start_date", { ascending: false })
    .limit(200);

  const reasons: string[] = [];
  const { data: lastRow } = await supabase
    .from("ftp_tests").select("test_date,created_at").eq("user_id", userId)
    .order("test_date", { ascending: false }).limit(1).maybeSingle();
  const candidates = [lastTest, lastRow?.test_date ? `${lastRow.test_date}T12:00:00Z` : null]
    .filter(Boolean).map((d) => new Date(d as string).getTime()).filter((n) => !isNaN(n));
  const lastMs = candidates.length ? Math.max(...candidates) : null;
  const ftp_age_days = lastMs !== null ? Math.max(0, Math.round((todayMs - lastMs) / DAY)) : null;
  const recentTest = ftp_age_days !== null && ftp_age_days <= 21;

  // Mejor esfuerzo largo reciente → FTP estimado (95% de un ≥20 min duro)
  let bestWatts = 0;
  let bestHr = 0;
  for (const a of (acts ?? []) as any[]) {
    if ((Number(a.moving_time) || 0) >= 20 * 60) {
      bestWatts = Math.max(bestWatts, Number(a.average_watts) || 0);
      bestHr = Math.max(bestHr, Number(a.average_heartrate) || 0);
    }
  }
  const suggested_ftp = !recentTest && bestWatts > 0 ? Math.round(bestWatts * 0.95) : null;
  const suggested_lthr = !recentTest && bestHr > 0 ? Math.round(bestHr * 0.98) : null;

  if (!ftp || ftp <= 0) reasons.push("No tienes un FTP definido en el perfil.");
  if (!lthr && !maxHr) reasons.push("No tienes umbral de FC (LTHR) ni FC máxima.");
  if (ftp_age_days === null && ftp) reasons.push("No consta ningún test de umbral realizado.");
  if (ftp_age_days !== null && ftp_age_days > 56) reasons.push(`Han pasado ${ftp_age_days} días desde tu último test (recomendado cada 6-8 semanas).`);
  if (!recentTest && ftp && suggested_ftp && suggested_ftp > ftp * 1.04) {
    reasons.push(`Tus salidas recientes sugieren un FTP cercano a ${suggested_ftp} W (actual ${ftp} W): probablemente te has quedado corto.`);
  }
  if (!recentTest && lthr && bestHr > lthr * 1.06) {
    reasons.push(`Has sostenido ${Math.round(bestHr)} ppm de media en salidas largas, por encima de tu LTHR actual (${lthr} ppm).`);
  }

  // Próximo día "razonable": dentro de 3-7 días
  const suggestedDate = isoDate(new Date(todayMs + 4 * DAY));

  const basis: "power" | "hr" = ftp && ftp > 0 ? "power" : "hr";
  const recommendation = reasons.length
    ? "Programa un test de 20 min antes de generar el próximo bloque: llega descansado (2 días suaves previos), realiza el protocolo a la misma hora del día y con el mismo material, y actualiza el resultado en tu perfil para que la IA recalcule tus zonas."
    : "Tus umbrales están actualizados. Repite el test dentro de 6-8 semanas o cuando notes que las series al umbral te resultan demasiado fáciles.";

  const { data: pendingTest } = await supabase
    .from("workouts").select("plan").eq("user_id", userId).eq("status", "pending")
    .eq("plan->>is_ftp_test", "true").gte("plan->>scheduled_date", today)
    .order("plan->>scheduled_date", { ascending: true }).limit(1).maybeSingle();

  return {
    scheduled_test_date: (pendingTest?.plan as any)?.scheduled_date ?? null,
    auto_test: !!profile?.weekly_auto_enabled,
    stale: reasons.length > 0,
    ftp_age_days,
    ftp,
    lthr,
    max_hr: maxHr,
    suggested_ftp,
    suggested_lthr,
    reasons,
    recommendation,
    suggested_test_date: reasons.length ? suggestedDate : null,
    suggested_basis: basis,
  };
}
