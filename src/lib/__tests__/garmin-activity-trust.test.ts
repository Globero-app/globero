import { describe, expect, it, vi } from "vitest";
import { canUseActivityForTraining } from "../activity-trust";
import { linkCompetitionActivity, linkWorkoutActivity } from "../activity-link.server";
import { filterDuplicateActivities } from "../activity-dedupe.server";
import { chooseReportActivity } from "../workout-report.helpers";
import { rejectUnauthenticatedGarminWebhook } from "../garmin-webhook-auth";
import { buildGamification } from "../gamification.server";
import { processFtpTestWorkout } from "../ftp-test-auto.server";

describe("actividad Connect IQ no verificada", () => {
  it("no crea nuevos logros ni resultados de test a partir de un enlace antiguo", async () => {
    const q: any = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: {
      id: "w", plan: { is_ftp_test: true, strava_activity_id: "garminciq_d_a" },
    } }) };
    const db = { from: vi.fn(() => q) };
    expect(await buildGamification(db, "u", "w")).toBeNull();
    expect(await processFtpTestWorkout(db, "u", "w")).toBeNull();
    expect(db.from.mock.calls).toEqual([["workouts"], ["workouts"]]);
  });
  it("no puede usarse para completar entrenamientos aunque declare Garmin", () => {
    expect(canUseActivityForTraining("garminciq_device_activity")).toBe(false);
    for (const id of ["garmin_1", "wahoo_1", "strava_1", "hammerhead_1", "i123"]) {
      expect(canUseActivityForTraining(id)).toBe(true);
    }
  });
  it("rechaza la asignación antes de escribir, calcular carga o enviar avisos", async () => {
    const db = { from: vi.fn() };
    await expect(linkWorkoutActivity(db, "u", "w", "garminciq_device_activity", true)).rejects.toThrow("no está verificada");
    await expect(linkCompetitionActivity(db, "u", "c", "garminciq_device_activity", true)).rejects.toThrow("no está verificada");
    expect(db.from).not.toHaveBeenCalled();
  });
  it("la recuperación de informes prefiere la actividad oficial", () => {
    const common = { start_date: "2026-12-31T10:00:00Z", moving_time: 3600 };
    expect(chooseReportActivity([{ id: "garminciq_d_a", ...common }, { id: "garmin_123", ...common }],
      "2026-12-31", 60, new Set())?.id).toBe("garmin_123");
  });
  it("un envío directo no suprime la posterior importación oficial", async () => {
    const common = { start_date: "2026-12-31T10:00:00Z", moving_time: 3600 };
    const q: any = { select: () => q, eq: () => q, gte: () => q, lte: () => q,
      then: (resolve: any) => Promise.resolve({ data: [{ id: "garminciq_d_a", ...common }] }).then(resolve) };
    const verified = { id: "garmin_123", ...common };
    expect(await filterDuplicateActivities({ from: () => q }, "u", [verified])).toEqual([verified]);
  });
});

describe("autenticación de avisos Garmin", () => {
  const request = (auth?: string) => new Request("https://example.test/api/public/garmin/webhook", {
    method: "POST", headers: auth ? { authorization: auth } : {},
  });
  it("sin configuración no procesa avisos", () => {
    expect(rejectUnauthenticatedGarminWebhook(request(), undefined)?.status).toBe(503);
  });
  it("sin credencial válida rechaza al emisor", () => {
    expect(rejectUnauthenticatedGarminWebhook(request(), "fixture-secret")?.status).toBe(401);
    expect(rejectUnauthenticatedGarminWebhook(request("Bearer incorrect"), "fixture-secret")?.status).toBe(401);
  });
  it("admite únicamente la credencial configurada", () => {
    expect(rejectUnauthenticatedGarminWebhook(request("Bearer fixture-secret"), "fixture-secret")).toBeNull();
  });
});