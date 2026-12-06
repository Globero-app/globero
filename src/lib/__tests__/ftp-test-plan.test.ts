import { describe, expect, it } from "vitest";
import { buildFtpTestPlan, decideAutoFtpTest, ftpTestBasis, pickFtpTestIndex, type AutoFtpTestInput } from "../ftp-test-plan";

const base: AutoFtpTestInput = {
  weeksSinceTest: 2, isFirstGeneration: false, weekMode: "standard", isDeload: false, blockFocus: "base",
  hasPendingTest: false, ftp: 250, estimatedFtp: 250, lthr: 165, sustainedHr: 150,
};

describe("test de umbral automático", () => {
  it("se añade cuando han pasado 6 semanas o más desde el último test", () => {
    expect(decideAutoFtpTest({ ...base, weeksSinceTest: 5 })).toBeNull();
    expect(decideAutoFtpTest({ ...base, weeksSinceTest: 6 })).toBe("interval");
    expect(decideAutoFtpTest({ ...base, weeksSinceTest: null })).toBe("interval");
  });

  it("se adelanta si los esfuerzos recientes superan claramente el umbral", () => {
    expect(decideAutoFtpTest({ ...base, weeksSinceTest: 4, estimatedFtp: 263 })).toBe("improvement");
    expect(decideAutoFtpTest({ ...base, weeksSinceTest: 4, estimatedFtp: 258 })).toBeNull();
    expect(decideAutoFtpTest({ ...base, weeksSinceTest: 2, estimatedFtp: 300 })).toBeNull();
    expect(decideAutoFtpTest({ ...base, weeksSinceTest: 4, ftp: null, sustainedHr: 176 })).toBe("improvement");
  });

  it("no se añade si ya hay un test pendiente ni en semanas de descarga, recuperación o tapering", () => {
    const due = { ...base, weeksSinceTest: 8 };
    expect(decideAutoFtpTest({ ...due, hasPendingTest: true })).toBeNull();
    expect(decideAutoFtpTest({ ...due, isDeload: true })).toBeNull();
    expect(decideAutoFtpTest({ ...due, weekMode: "recovery" })).toBeNull();
    expect(decideAutoFtpTest({ ...due, blockFocus: "tapering" })).toBeNull();
  });

  it("usa potencia si el perfil tiene FTP y frecuencia cardíaca si no", () => {
    expect(ftpTestBasis({ ftp: 240 })).toBe("power");
    expect(ftpTestBasis({ ftp: null })).toBe("hr");
    const hr = buildFtpTestPlan("hr", 200, 160);
    expect(hr.plan.is_ftp_test).toBe(true);
    expect(hr.plan.target_basis).toBe("hr");
    expect(hr.plan.steps.some((s: any) => s.duration_seconds === 1200 && s.target === "open")).toBe(true);
  });

  it("no ocupa la tirada larga cuando hay otro día disponible", () => {
    expect(pickFtpTestIndex([{ dow: 1 }, { dow: 3 }, { dow: 0 }], 0)).toBe(1);
    expect(pickFtpTestIndex([{ dow: 1 }, { dow: 0 }], 0)).toBe(0);
    expect(pickFtpTestIndex([{ dow: 0 }], 0)).toBe(0);
  });
});
