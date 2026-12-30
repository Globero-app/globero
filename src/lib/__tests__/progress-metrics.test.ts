import { describe, expect, it } from "vitest";
import { annualActivityTotals, monthlyActivityTotals } from "@/lib/progress.server";

describe("totales anuales de actividades", () => {
  it("suma solo distancia y desnivel del año natural indicado", () => {
    expect(annualActivityTotals([
      { start_date: "2026-01-02T08:00:00Z", distance: 100000, total_elevation_gain: 1200 },
      { start_date: "2026-12-30T08:00:00Z", distance: 50500, total_elevation_gain: 600 },
      { start_date: "2025-12-31T23:00:00Z", distance: 999999, total_elevation_gain: 9999 },
    ], "2026-12-30")).toEqual({ year: 2026, distance_km: 150.5, elevation_m: 1800, activities: 2 });
  });

  it("ignora valores negativos o no numéricos y devuelve cero sin actividades", () => {
    expect(annualActivityTotals([
      { start_date: "2026-05-01", distance: -20, total_elevation_gain: "inválido" },
    ], "2026-12-30")).toEqual({ year: 2026, distance_km: 0, elevation_m: 0, activities: 1 });
    expect(annualActivityTotals([], "2026-12-30")).toEqual({ year: 2026, distance_km: 0, elevation_m: 0, activities: 0 });
  });
});

describe("series mensuales de Progreso", () => {
  it("suma distancia y desnivel por mes sin consultar datos nuevos", () => {
    expect(monthlyActivityTotals([
      { start_date: "2026-01-02T08:00:00Z", distance: 100000, total_elevation_gain: 1200 },
      { start_date: "2026-01-20T08:00:00Z", distance: 50000, total_elevation_gain: 300 },
      { start_date: "2026-02-02T08:00:00Z", distance: 25000, total_elevation_gain: 450 },
      { start_date: "2025-02-02T08:00:00Z", distance: 999999, total_elevation_gain: 9999 },
    ], "2026-02-15")).toEqual([
      { month: "2026-01", distance_km: 150, elevation_m: 1500 },
      { month: "2026-02", distance_km: 25, elevation_m: 450 },
    ]);
  });
});
