import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ link: vi.fn(), notify: vi.fn(), handlers: [] as Array<(args: any) => Promise<any>> }));
vi.mock("../intervals-activities.server", () => ({ syncIntervalsActivities: vi.fn().mockResolvedValue(0) }));
vi.mock("../devices.server", () => ({ pullDeviceActivities: vi.fn().mockResolvedValue(0), pullHammerheadActivities: vi.fn().mockResolvedValue(0) }));
vi.mock("../strava.server", () => ({ pullStravaActivities: vi.fn().mockResolvedValue(0) }));
vi.mock("../activity-link.server", () => ({ linkWorkoutActivity: mocks.link }));
vi.mock("../web-push.server", () => ({ notifyUser: mocks.notify }));
vi.mock("../power-peaks.server", () => ({ detectPassiveFtp: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain: any = { middleware: () => chain, inputValidator: () => chain,
    handler: (handler: (args: any) => Promise<any>) => { mocks.handlers.push(handler); return vi.fn(); } };
  return chain;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import "../activity-match.functions";
import { detectAndAssign } from "../activity-detect.server";

const day = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
const ride = (id: string) => ({ id, name: "Ride", type: "Ride", moving_time: 3600,
  start_date: new Date().toISOString(), raw: { source: "garmin" } });

function database(activities: any[]) {
  const tables: Record<string, any[]> = {
    intervals_activities: activities,
    workouts: [{ id: "w1", status: "pending", duration_minutes: 60, plan: { scheduled_date: day(), indoor: false } }],
    competitions: [], daily_activities: [], safety_beacons: [],
  };
  return { from: (table: string) => {
    const q: any = { select: () => q, eq: () => q, gte: () => q, order: () => q, limit: () => q,
      in: () => q, update: () => q, upsert: () => q,
      maybeSingle: async () => ({ data: tables[table]?.[0] ?? null }),
      then: (resolve: any) => Promise.resolve({ data: tables[table] ?? [], error: null }).then(resolve) };
    return q;
  } };
}

beforeEach(() => { mocks.link.mockClear(); mocks.notify.mockClear(); mocks.link.mockResolvedValue({ completed: true }); });

describe("selección de actividades verificadas", () => {
  it("el detector no autocompleta ni notifica por datos Connect IQ", async () => {
    expect(await detectAndAssign(database([ride("garminciq_d_a")]), "u1", day())).toEqual({ auto: 0, asked: 0 });
    expect(mocks.link).not.toHaveBeenCalled();
    expect(mocks.notify).not.toHaveBeenCalled();
  });
  it("la importación oficial sigue autocompletando aunque exista una copia Connect IQ", async () => {
    expect(await detectAndAssign(database([ride("garminciq_d_a"), ride("garmin_123")]), "u1", day())).toMatchObject({ auto: 1 });
    expect(mocks.link).toHaveBeenCalledWith(expect.anything(), "u1", "w1", "garmin_123", true);
    expect(mocks.link).toHaveBeenCalledTimes(1);
  });
  it("la propuesta manual omite Connect IQ y conserva la actividad oficial", async () => {
    const handler = mocks.handlers[0];
    if (!handler) throw new Error("Missing matching handler");
    const matches = await handler({ context: { supabase: database([ride("garminciq_d_a"), ride("garmin_123")]), userId: "u1" } });
    expect(matches.map((m: any) => m.activity_id)).toEqual(["garmin_123"]);
  });
});