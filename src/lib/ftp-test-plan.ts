/* Test de umbral (FTP o FC) como entrenamiento: protocolo fijo y decisión de
   cuándo añadirlo automáticamente a la semana. Módulo puro. */

export type FtpTestBasis = "power" | "hr";

export const FTP_TEST_INTERVAL_WEEKS = 6;
/** Mejora mínima de los esfuerzos recientes sobre el umbral para adelantar el test. */
export const FTP_TEST_IMPROVEMENT_RATIO = 1.05;
/** Semanas mínimas entre tests aunque se detecte mejora. */
export const FTP_TEST_MIN_GAP_WEEKS = 3;
export const FTP_TEST_TSS = 60;

/** Potencia si el perfil tiene FTP; si no, frecuencia cardíaca. */
export function ftpTestBasis(profile: { ftp?: number | null } | null | undefined): FtpTestBasis {
  return Number(profile?.ftp) > 0 ? "power" : "hr";
}

export function ftpTestHrRef(profile: { lthr?: number | null; max_hr?: number | null } | null | undefined): number {
  const lthr = Number(profile?.lthr) || 0;
  const maxHr = Number(profile?.max_hr) || 0;
  return lthr > 0 ? lthr : maxHr > 0 ? Math.round(maxHr * 0.88) : 165;
}

export function buildFtpTestSteps(basis: FtpTestBasis, ftp: number, hrRef: number) {
  const p = (pct: number) => Math.round((pct / 100) * ftp);
  const h = (pct: number) => Math.round((pct / 100) * hrRef);
  const v = (pctPower: number, pctHr: number) =>
    basis === "hr"
      ? { target: "hr", target_low: h(pctHr), target_high: h(pctHr + 6) }
      : { target: "power", target_low: p(pctPower), target_high: p(pctPower + 15) };

  const steps: any[] = [
    { name: "Calentamiento", description: "Z1-Z2, cadencia 85-95 rpm", duration_type: "time", duration_seconds: 600, intensity: "warmup", ...v(45, 60) },
  ];
  for (let i = 0; i < 3; i++) {
    steps.push({ name: `Acel ${i + 1}`, description: "1 min alta cadencia 100-110 rpm", duration_type: "time", duration_seconds: 60, intensity: "interval", ...v(75, 82) });
    steps.push({ name: "Recuperacion", description: "1 min suave", duration_type: "time", duration_seconds: 60, intensity: "recovery", ...v(50, 65) });
  }
  steps.push({ name: "Rodaje", description: "Baja pulsaciones antes del bloque duro", duration_type: "time", duration_seconds: 300, intensity: "active", ...v(45, 62) });
  steps.push({
    name: "Test 20 min",
    description: basis === "hr"
      ? "Máximo esfuerzo sostenible 20 min. Apunta la FC media (LTHR ≈ 95% de esa media)."
      : "Máximo esfuerzo sostenible 20 min. Apunta la potencia media (FTP ≈ 95% de esa media).",
    duration_type: "time", duration_seconds: 1200, intensity: "interval", target: "open", target_low: 0, target_high: 0,
  });
  steps.push({ name: "Vuelta calma", description: "Z1 muy suave", duration_type: "time", duration_seconds: 600, intensity: "cooldown", ...v(40, 55) });
  return steps;
}

/** Campos del plan de un test de umbral (sin fecha). */
export function buildFtpTestPlan(basis: FtpTestBasis, ftp: number, hrRef: number) {
  const steps = buildFtpTestSteps(basis, ftp, hrRef);
  const totalSec = steps.reduce((acc, s) => acc + (Number(s.duration_seconds) || 0), 0);
  return {
    minutes: Math.round(totalSec / 60),
    plan: {
      name: "Test FTP",
      title: basis === "hr" ? "Test de umbral 20 min (FC)" : "Test de FTP 20 min (potencia)",
      summary: basis === "hr"
        ? `Protocolo de 20 min para estimar tu LTHR por frecuencia cardíaca. Referencia actual: ${hrRef} ppm. LTHR ≈ 95% de la FC media de los 20 min.`
        : `Protocolo Coggan de 20 min para estimar tu FTP. Referencia actual: ${ftp} W. FTP ≈ 95% de la potencia media de los 20 min.`,
      focus: "intervalos",
      steps,
      target_basis: basis,
      is_ftp_test: true,
    },
  };
}

export interface AutoFtpTestInput {
  /** Semanas desde el último test hasta el lunes de la semana planificada; null si no consta ninguno. */
  weeksSinceTest: number | null;
  isFirstGeneration: boolean;
  weekMode: string;
  isDeload: boolean;
  blockFocus: string;
  /** Ya hay un test pendiente programado. */
  hasPendingTest: boolean;
  ftp: number | null;
  /** FTP estimado con los mejores esfuerzos recientes. */
  estimatedFtp: number | null;
  lthr: number | null;
  /** Mayor FC media sostenida ≥20 min en salidas recientes. */
  sustainedHr: number | null;
}

export type AutoFtpTestReason = "first" | "interval" | "improvement";

/** Decide si la semana generada debe incluir un test de umbral y por qué. */
export function decideAutoFtpTest(i: AutoFtpTestInput): AutoFtpTestReason | null {
  if (i.hasPendingTest) return null;
  if (i.weekMode === "recovery" || i.isDeload || i.blockFocus === "tapering") return null;
  if (i.isFirstGeneration) return "first";
  if (i.weeksSinceTest === null || i.weeksSinceTest >= FTP_TEST_INTERVAL_WEEKS) return "interval";
  if (i.weeksSinceTest < FTP_TEST_MIN_GAP_WEEKS) return null;
  const ftp = Number(i.ftp) || 0;
  if (ftp > 0) {
    return Number(i.estimatedFtp) >= ftp * FTP_TEST_IMPROVEMENT_RATIO ? "improvement" : null;
  }
  const lthr = Number(i.lthr) || 0;
  return lthr > 0 && Number(i.sustainedHr) > lthr * 1.06 ? "improvement" : null;
}

/** Sesión que se convierte en test: nunca la tirada larga si hay alternativa; la segunda si es posible. */
export function pickFtpTestIndex(slots: { dow: number }[], longDay: number | null): number {
  const free = slots.map((s, i) => ({ s, i })).filter(({ s }) => longDay === null || s.dow !== longDay).map(({ i }) => i);
  if (!free.length) return 0;
  return free.find((i) => i >= 1) ?? free[0]!;
}
