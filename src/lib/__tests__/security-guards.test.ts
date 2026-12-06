import { describe, expect, it } from "vitest";
import { isAllowedPushEndpoint } from "../push-endpoint";
import { requireActiveAdmin } from "../admin-auth.server";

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
