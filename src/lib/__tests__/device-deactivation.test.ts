import { afterEach, describe, expect, it, vi } from "vitest";
import { garminTokenFor, pullDeviceActivities, storeGarminActivities } from "../devices.server";
import { activeDeviceUser, authenticatedDeviceUser } from "../garmin-ciq.server";

function admin(inactive: boolean) {
  const write = vi.fn();
  const queries: Array<{ table: string; active: boolean }> = [];
  return {
    write,
    queries,
    from(table: string) {
      const state = { table, active: false };
      queries.push(state);
      const q: any = {
        select: () => q, eq: () => q,
        is: (column: string, value: unknown) => {
          if (column === "deactivated_at" && value === null) state.active = true;
          return q;
        },
        maybeSingle: async () => ({ data: table === "garmin_devices" ? { user_id: "u1" }
          : inactive && state.active ? null : { id: "u1", wahoo_access_token: "fake", garmin_access_token: "fake" } }),
        upsert: write,
      };
      return q;
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("importaciones de cuentas dadas de baja", () => {
  it("Wahoo no solicita ni guarda actividades", async () => {
    const db = admin(true), fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect(await pullDeviceActivities(db, "u1")).toBe(0);
    expect(db.queries).toContainEqual({ table: "profiles", active: true });
    expect(fetcher).not.toHaveBeenCalled();
    expect(db.write).not.toHaveBeenCalled();
  });
  it("Garmin no guarda actividades", async () => {
    const db = admin(true);
    expect(await storeGarminActivities(db, "g1", [{}])).toBe(0);
    expect(db.queries).toContainEqual({ table: "profiles", active: true });
    expect(db.write).not.toHaveBeenCalled();
  });
  it("Garmin no usa ni renueva credenciales", async () => {
    const db = admin(true), fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect(await garminTokenFor(db, "g1")).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("dispositivo Garmin y estado de cuenta", () => {
  it("rechaza dispositivos de cuentas dadas de baja", async () => {
    const db = admin(true);
    expect(await activeDeviceUser(db, "d1")).toBeNull();
    expect(await authenticatedDeviceUser(db, new Request("https://example.test", {
      headers: { "x-device-secret": "a".repeat(64) },
    }), "d1")).toBeNull();
  });
  it("conserva el acceso del dispositivo de una cuenta activa", async () => {
    const db = admin(false);
    expect(await activeDeviceUser(db, "d1")).toBe("u1");
    expect(await authenticatedDeviceUser(db, new Request("https://example.test", {
      headers: { "x-device-secret": "a".repeat(64) },
    }), "d1")).toBe("u1");
  });
});