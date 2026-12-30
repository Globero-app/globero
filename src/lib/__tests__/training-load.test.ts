import { describe, it, expect } from "vitest";
import {
  weekStart,
  estimateActivityTss,
  estimatePlanTss,
  computeCtlAtl,
  computeTrainingLoad,
  previousMonthDateISO,
  prescribeWeek,
  baseWeeklyTss,
  type TrainingLoadSummary,
} from "@/lib/training-load.server";

describe("weekStart", () => {
  it("devuelve el lunes de la semana", () => {
    expect(weekStart("2026-08-29")).toBe("2026-08-24"); // sábado -> lunes
    expect(weekStart("2026-08-24")).toBe("2026-08-24");
    expect(weekStart("2026-08-30")).toBe("2026-08-24"); // domingo -> lunes previo
  });
});

describe("estimateActivityTss", () => {
  it("prioriza la carga real de Intervals.icu", () => {
    expect(estimateActivityTss({ icu_training_load: 87, moving_time: 3600 }, 250, null, null)).toBe(87);
  });

  it("estima por potencia cuando hay FTP", () => {
    // 1h a 250W con FTP 250 => IF 1.0 => 100 TSS
    expect(estimateActivityTss({ moving_time: 3600, average_watts: 250 }, 250, null, null)).toBe(100);
  });

  it("estima por FC cuando no hay potencia", () => {
    // 1h a LTHR => ~100 TSS
    expect(estimateActivityTss({ moving_time: 3600, average_heartrate: 160 }, null, 160, null)).toBe(100);
  });

  it("usa el fallback de 50 TSS/h sin datos", () => {
    expect(estimateActivityTss({ moving_time: 7200 }, null, null, null)).toBe(100);
  });

  it("devuelve 0 sin duración", () => {
    expect(estimateActivityTss({ moving_time: 0 }, 250, null, null)).toBe(0);
  });

  it("normaliza milisegundos en estimaciones por potencia, pulso y fallback", () => {
    expect(estimateActivityTss({ moving_time: 3600000, average_watts: 250 }, 250, null, null)).toBe(100);
    expect(estimateActivityTss({ moving_time: 3600000, average_heartrate: 160 }, null, 160, null)).toBe(100);
    expect(estimateActivityTss({ moving_time: 3600000 }, null, null, null)).toBe(50);
  });

  it("mantiene segundos hasta 86400 y normaliza valores mayores", () => {
    expect(estimateActivityTss({ moving_time: 86400 }, null, null, null)).toBe(1200);
    expect(estimateActivityTss({ moving_time: 86401 }, null, null, null)).toBe(1);
    expect(estimateActivityTss({ moving_time: 38557999 }, null, null, null)).toBe(536);
  });
});

describe("ajustes TSS real", () => {
  it("prioriza la potencia normalizada sobre los watts medios", () => {
    expect(estimateActivityTss({ moving_time: 3600, average_watts: 180, normalized_watts: 250 }, 250, null, null)).toBe(100);
  });
  it("estima LTHR al 88% de la FCmáx", () => {
    // FCmáx 200 -> LTHR 176
    expect(estimateActivityTss({ moving_time: 3600, average_heartrate: 176 }, null, null, 200)).toBe(100);
  });
});

describe("baseWeeklyTss", () => {
  it("excluye la semana de descarga de la media", () => {
    expect(baseWeeklyTss([300, 300, 300, 180, 0])).toBe(300);
  });
  it("usa las 3 últimas semanas normales", () => {
    expect(baseWeeklyTss([200, 300, 330, 360])).toBe(330);
  });
});

describe("estimatePlanTss", () => {
  it("calcula el TSS desde los steps por potencia", () => {
    const plan = {
      steps: [
        { duration_seconds: 3600, target: "power", target_low: 250, target_high: 250 },
      ],
    };
    expect(estimatePlanTss(plan, 250, null, null)).toBe(100);
  });

  it("usa el fallback por minutos si no hay steps", () => {
    expect(estimatePlanTss({ steps: [] }, 250, null, null, 60)).toBe(55);
  });

  it("limita intensidades absurdas", () => {
    const plan = { steps: [{ duration_seconds: 3600, target: "power", target_low: 2000, target_high: 2000 }] };
    // cap a IF 1.6 => 256
    expect(estimatePlanTss(plan, 250, null, null)).toBe(256);
  });
});

describe("computeCtlAtl", () => {
  it("con carga constante ATL converge por encima de CTL", () => {
    const daily = [] as Array<{ date: string; tss: number }>;
    for (let i = 0; i < 90; i++) {
      const d = new Date(Date.UTC(2026, 5, 1) + i * 86400000).toISOString().slice(0, 10);
      daily.push({ date: d, tss: 50 });
    }
    const { ctl, atl } = computeCtlAtl(daily, "2026-08-29");
    expect(atl).toBeGreaterThan(ctl);
    expect(ctl).toBeGreaterThan(0);
  });

  it("sin datos devuelve 0", () => {
    expect(computeCtlAtl([], "2026-08-29")).toEqual({ ctl: 0, atl: 0 });
  });

  it("CTL y ATL son iguales con duración en segundos o milisegundos", () => {
    const seconds = [{ date: "2026-10-22", tss: estimateActivityTss({ moving_time: 4462 }, null, null, null) }];
    const milliseconds = [{ date: "2026-10-22", tss: estimateActivityTss({ moving_time: 4462000 }, null, null, null) }];
    expect(computeCtlAtl(milliseconds, "2026-10-23")).toEqual(computeCtlAtl(seconds, "2026-10-23"));
    expect(computeCtlAtl(milliseconds, "2026-10-23")).toEqual({ ctl: 1.4, atl: 7.2 });
  });
});

describe("comparación mensual de forma", () => {
  it("usa el mismo día del mes anterior y ajusta meses cortos", () => {
    expect(previousMonthDateISO("2026-12-30")).toBe("2026-11-30");
    expect(previousMonthDateISO("2026-03-31")).toBe("2026-02-28");
    expect(previousMonthDateISO("2027-01-15")).toBe("2026-12-15");
  });

  it("devuelve la diferencia absoluta de TSB sin usar porcentajes engañosos", () => {
    const daily = [{ date: "2026-11-30", tss: 120 }, { date: "2026-12-30", tss: 40 }];
    const result = computeTrainingLoad(daily, "2026-12-30");
    expect(result.tsb_previous_month).not.toBeNull();
    expect(result.tsb_month_delta).toBe(Math.round((result.tsb - result.tsb_previous_month!) * 10) / 10);
  });

  it("no inventa una comparativa cuando no hay historial", () => {
    const result = computeTrainingLoad([], "2026-12-30");
    expect(result.tsb_previous_month).toBeNull();
    expect(result.tsb_month_delta).toBeNull();
  });
});

function load(partial: Partial<TrainingLoadSummary>): TrainingLoadSummary {
  return {
    ctl: 50, atl: 50, tsb: 0, weekly: [], ramp_pct: null,
    avg_weekly_tss_3w: 300, adherence_pct: 90, planned_28d: 12, completed_28d: 11,
    avg_rpe: 3, readiness_7d: 3.5, readiness_14d: 3.5, readiness_trend: "flat",
    tsb_previous_month: null, tsb_month_delta: null, daily: [],
    ...partial,
  };
}

describe("prescribeWeek", () => {
  const opts = { sessions: 3, duration_minutes: 90 };

  it("entra en recuperación con TSB muy negativo", () => {
    const w = prescribeWeek(load({ tsb: -30 }), opts);
    expect(w.mode).toBe("recovery");
    expect(w.hard_sessions_max).toBe(1);
    expect(w.target_tss).toBeLessThan(300);
  });

  it("descarga en la semana 4 del bloque", () => {
    const w = prescribeWeek(load({}), { ...opts, block_week_index: 4 });
    expect(w.mode).toBe("recovery");
    expect(w.reason).toContain("descarga");
  });

  it("sobrecarga solo con RPE bajo, readiness alto y TSB > 25% del CTL", () => {
    const w = prescribeWeek(load({ tsb: 15, readiness_7d: 4.5, avg_rpe: 2 }), opts);
    expect(w.mode).toBe("overload");
    expect(w.target_tss).toBeGreaterThan(300);
  });

  it("no sobrecarga solo por TSB > 10 sin RPE bajo", () => {
    expect(prescribeWeek(load({ tsb: 15, readiness_7d: 4.5 }), opts).mode).not.toBe("overload");
  });

  it("no sobrecarga si el TSB no supera el 25% del CTL", () => {
    // CTL 80 -> umbral 20
    expect(prescribeWeek(load({ ctl: 80, tsb: 15, readiness_7d: 4.5, avg_rpe: 2 }), opts).mode).not.toBe("overload");
  });

  it("mantiene si el RPE medio es alto", () => {
    const w = prescribeWeek(load({ avg_rpe: 4.5 }), opts);
    expect(w.mode).toBe("maintain");
  });

  it("missing rides do not imply fatigue or progression debt", () => {
    const w = prescribeWeek(load({ adherence_pct: 40, tsb: 15, readiness_7d: 4.5 }), { ...opts, progression_factor: 1.2 });
    expect(w.mode).toBe("maintain");
    expect(w.target_tss).toBe(285);
    expect(w.hard_sessions_max).toBe(1);
  });

  it("real fatigue still requires recovery even when sessions were missed", () => {
    expect(prescribeWeek(load({ adherence_pct: 40, tsb: -30 }), opts).mode).toBe("recovery");
  });

  it("nunca baja de 40 TSS", () => {
    const w = prescribeWeek(load({ avg_weekly_tss_3w: 0, tsb: -40 }), { sessions: 1, duration_minutes: 20 });
    expect(w.target_tss).toBeGreaterThanOrEqual(40);
  });
});
