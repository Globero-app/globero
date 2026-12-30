/** Planned time per zone (Z1–Z5) from workout steps, using the shared step-zone resolver. */
import { describeStepZone, type ZoneRefsClient } from "./zones";

export const ZONE_KEYS = ["Z1", "Z2", "Z3", "Z4", "Z5"] as const;
export const ZONE_COLORS = ["#94a3b8", "#22c55e", "#eab308", "#f97316", "#ef4444"] as const;

export interface ZoneShare { zone: (typeof ZONE_KEYS)[number]; color: string; seconds: number; pct: number }

/** Sums step seconds per zone; zones above Z5 count as Z5 and steps without a resolvable target are ignored. */
export function zoneTimeDistribution(workouts: Array<{ plan?: any }>, refs: ZoneRefsClient): ZoneShare[] {
  const seconds = [0, 0, 0, 0, 0];
  for (const w of workouts) {
    const steps: any[] = Array.isArray(w?.plan?.steps) ? w.plan.steps : [];
    for (const step of steps) {
      const d = Number(step?.duration_seconds) || 0;
      if (d <= 0) continue;
      const z = describeStepZone(step, refs);
      if (!z) continue;
      const i = Math.min(5, Math.max(1, z.zone.id)) - 1;
      seconds[i] = (seconds[i] ?? 0) + d;
    }
  }
  const total = seconds.reduce((a, b) => a + b, 0);
  return ZONE_KEYS.map((zone, i) => ({
    zone, color: ZONE_COLORS[i]!, seconds: seconds[i] ?? 0,
    pct: total > 0 ? Math.round(((seconds[i] ?? 0) / total) * 100) : 0,
  }));
}

/** Monday 00:00 to next Monday 00:00 in local time, matching the Entrenamientos week tab. */
export function currentWeekRange(now = new Date()): [Date, Date] {
  const dow = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - (dow === 0 ? 6 : dow - 1));
  monday.setHours(0, 0, 0, 0);
  const next = new Date(monday);
  next.setDate(monday.getDate() + 7);
  return [monday, next];
}
