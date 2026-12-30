import { describe, expect, it } from "vitest";
import { isAllowedPushEndpoint } from "../push-endpoint";
import { requireActiveAdmin } from "../admin-auth.server";
import { intervalsEventId } from "../intervals-event-id";
import { isGarminActivityCallback } from "../garmin-callback";
import { randomCode, PAIRING_CODE_LENGTH } from "../garmin-ciq.server";

describe("intervalsEventId", () => {
  it("solo admite identificadores numéricos", () => {
    expect(intervalsEventId(12345)).toBe("12345");
    expect(intervalsEventId(" 987 ")).toBe("987");
    for (const v of ["../athlete/i1/events/5", "12/..", "12?x=1", "abc", "", null, undefined, {}]) expect(intervalsEventId(v)).toBeNull();
  });
});

describe("isGarminActivityCallback", () => {
  it("admite solo los servicios de actividades de Garmin", () => {
    expect(isGarminActivityCallback("https://apis.garmin.com/wellness-api/rest/activities?uploadStartTimeInSeconds=1&uploadEndTimeInSeconds=2")).toBe(true);
    expect(isGarminActivityCallback("https://apis.garmin.com/wellness-api/rest/activityDetails?token=x")).toBe(true);
    for (const u of ["https://apis.garmin.com/wellness-api/rest/user/registration", "https://apis.garmin.com/wellness-api/rest/activities/../user/id",
      "http://apis.garmin.com/wellness-api/rest/activities", "https://evil.example/wellness-api/rest/activities",
      "https://apis.garmin.com:8443/wellness-api/rest/activities", "https://u@apis.garmin.com/wellness-api/rest/activities", "nope", null]) {
      expect(isGarminActivityCallback(u)).toBe(false);
    }
  });
});

describe("código de vinculación Garmin", () => {
  it("tiene seis caracteres sin símbolos ambiguos", () => {
    expect(PAIRING_CODE_LENGTH).toBe(6);
    for (let i = 0; i < 50; i++) expect(randomCode()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });
});

describe("isAllowedPushEndpoint", () => {
  it("admite servicios push conocidos", () => {
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isAllowedPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
    expect(isAllowedPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
    expect(isAllowedPushEndpoint("https://wns2-par02p.notify.windows.com/w/?token=x")).toBe(true);
  });
  it("rechaza cualquier otra URL", () => {
    for (const u of ["https://evil.example/x", "http://fcm.googleapis.com/x", "https://fcm.googleapis.com.evil.io/x",
      "https://169.254.169.254/latest", "https://user@fcm.googleapis.com/x", "https://fcm.googleapis.com:8443/x", "nope"]) {
      expect(isAllowedPushEndpoint(u)).toBe(false);
    }
  });
});

const client = (role: unknown, profile: unknown) => ({
  from: (t: string) => {
    const q: any = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: t === "user_roles" ? role : profile, error: null }) };
    return q;
  },
});

describe("requireActiveAdmin", () => {
  it("admite a un administrador activo", async () => {
    await expect(requireActiveAdmin(client({ role: "admin" }, { deactivated_at: null }), "u")).resolves.toBeUndefined();
  });
  it("rechaza a un administrador dado de baja", async () => {
    await expect(requireActiveAdmin(client({ role: "admin" }, { deactivated_at: "2026-01-01T00:00:00Z" }), "u")).rejects.toThrow();
  });
  it("rechaza a quien no es administrador", async () => {
    await expect(requireActiveAdmin(client(null, { deactivated_at: null }), "u")).rejects.toThrow();
  });
});
