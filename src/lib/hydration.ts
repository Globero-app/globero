/** Daily fluid target: 35 ml per kg of body weight plus the fluid planned for the day's ride. No data is stored. */
import { buildFuelPlan } from "./fueling";

export const BASE_ML_PER_KG = 35;
const DEFAULT_WEIGHT_KG = 70;

export interface HydrationTarget { baseMl: number; rideMl: number; totalMl: number; liters: number }

export function dailyHydration(opts: { weightKg?: number | null; rideMinutes?: number | null; intensityFactor?: number; indoor?: boolean }): HydrationTarget {
  const w = Number(opts.weightKg);
  const weight = Number.isFinite(w) && w > 0 ? w : DEFAULT_WEIGHT_KG;
  const minutes = Math.max(0, Number(opts.rideMinutes) || 0);
  const baseMl = Math.round(weight * BASE_ML_PER_KG);
  const rideMl = minutes > 0
    ? Math.round(buildFuelPlan(minutes, opts.intensityFactor ?? 0.65, "medium", !!opts.indoor).fluidPerHour * (minutes / 60))
    : 0;
  const totalMl = baseMl + rideMl;
  return { baseMl, rideMl, totalMl, liters: Math.round(totalMl / 100) / 10 };
}
