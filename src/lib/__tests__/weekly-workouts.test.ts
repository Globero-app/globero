import { beforeEach, describe, expect, it, vi } from "vitest";
import { isTransientWeeklyError, weeklyWorkoutParams, weeklyWorkoutWindow } from "../weekly-workout-window";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), generate: vi.fn(), nutrition: vi.fn(), sync: vi.fn(), summary: vi.fn(),
  profiles: [] as any[], existing: new Set<string>(), queries: [] as any[],
  partial: new Map<string, any[]>(),
}));
vi.mock("@/lib/cron-auth.server", () => ({ verifyCronRequest: mocks.auth }));
vi.mock("@/lib/workouts-gen.server", () => ({ generateWorkoutsCore: mocks.generate }));
vi.mock("@/lib/nutrition-gen.server", () => ({ generateWeeklyNutritionCore: mocks.nutrition }));
vi.mock("@/lib/intervals.server", () => ({ syncWorkoutEvent: mocks.sync }));
vi.mock("@/lib/weekly-summary.server", () => ({ sendWeeklySummary: mocks.summary }));
vi.mock("@/lib/competition-target", () => ({ getNextActiveCompetition: vi.fn().mockResolvedValue(null) }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from(table: string) {
      const filters: [string, unknown][] = [];
      let cap = Infinity;
      let update = false;
      const query: any = {
        select: () => query,
        eq: (key: string, value: unknown) => { filters.push([key, value]); return query; },
        is: () => query,
        order: () => query,
        gte: (key: string, value: string) => { filters.push([key, value]); return query; },
        lte: (key: string, value: string) => { filters.push([key, value]); return query; },
        limit: (n: number) => { cap = n; return query; },
        update: () => { update = true; return query; },
        then(resolve: (value: unknown) => unknown) {
          mocks.queries.push({ table, filters, update });
          const rows = table === "profiles"
            ? mocks.profiles.filter((p) => filters.every(([k, v]) => p[k] === v))
            : mocks.partial.get(String(filters.find(([k]) => k === "user_id")?.[1])) ??
              (mocks.existing.has(String(filters.find(([k]) => k === "user_id")?.[1]))
                ? ["2026-11-09", "2026-11-11", "2026-11-13"].map((date) => ({ id: date, status: "pending", plan: { scheduled_date: date } })) : []);
          return Promise.resolve({ data: rows.slice(0, cap), error: null }).then(resolve);
        },
      };
      return query;
    },
  },
}));
import { Route } from "../../routes/api/public/hooks/weekly-workouts";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const run = (query = "") => {
  const handlers = Route.options.server?.handlers;
  const handler = typeof handlers === "function" ? undefined : handlers?.POST;
  if (typeof handler !== "function") throw new Error("POST handler missing");
  return handler({ request: new Request(`http://localhost/api/public/hooks/weekly-workouts${query}`, { method: "POST" }) } as Parameters<typeof handler>[0]) as Promise<Response>;
};
/** Advances the fake clock through retry waits until the request ends. */
const runWithRetries = async (query = "") => {
  let done = false;
  const response = run(query).finally(() => { done = true; });
  while (!done) await vi.advanceTimersByTimeAsync(1000);
  return (await response).json();
};
const updatedUsers = () => mocks.queries.filter((q) => q.update).map((q) => q.filters.find(([k]: [string, unknown]) => k === "id")?.[1]);
const monday = (status = "pending") => ({ id: "2026-11-09", status, plan: { scheduled_date: "2026-11-09" } });
const transient = () => new Error("AI 503: upstream unavailable");

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-09T08:00:00Z"));
  mocks.auth.mockResolvedValue(true);
  mocks.generate.mockResolvedValue([{ id: "generated" }]);
  mocks.nutrition.mockReset().mockResolvedValue(undefined);
  mocks.summary.mockResolvedValue(true);
  mocks.sync.mockResolvedValue(true);
  mocks.profiles = [1, 2, 3, 4].map((n) => ({
    id: id(n), weekly_auto_enabled: true, weekly_training_days: [1, 3, 5],
    nutrition_plan_enabled: true, weekly_last_generated_at: "2026-11-09T07:00:00Z",
  }));
  mocks.existing.clear();
  mocks.partial.clear();
  mocks.queries = [];
});

describe("Madrid weekly window", () => {
  it.each([
    ["2026-11-08T19:59:00Z", true], ["2026-11-08T20:00:00Z", true],
    ["2026-11-08T22:30:00Z", true], ["2026-11-08T23:00:00Z", true],
    ["2026-11-09T13:00:00Z", true], ["2026-11-09T13:01:00Z", false],
    ["2026-11-10T20:00:00Z", false], ["2026-11-13T20:59:00Z", false],
    ["2026-11-13T21:00:00Z", true], ["2026-11-14T10:00:00Z", true],
    ["2026-07-10T19:59:00Z", false], ["2026-07-10T20:00:00Z", true],
    ["2026-07-12T19:00:00Z", true], ["2026-07-13T12:01:00Z", false],
  ])("checks Friday 22:00 to Monday 14:00 for %s", (date, allowed) => {
    expect(weeklyWorkoutWindow(new Date(date)).allowed).toBe(allowed);
  });
  it.each(["2026-11-06T20:00:00Z", "2026-11-07T10:00:00Z", "2026-11-08T20:00:00Z", "2026-11-09T08:00:00Z"])("plans the same week from Friday–Monday %s", (date) => {
    const window = weeklyWorkoutWindow(new Date(date));
    expect(window.mondayISO).toBe("2026-11-09");
    expect(window.untilSunday).toBe("2026-11-15");
    expect(window.from.toISOString()).toBe("2026-11-08T12:00:00.000Z");
  });
  it("defaults to 100 and validates query parameters", () => {
    expect(weeklyWorkoutParams.parse({}).limit).toBe(100);
    expect(weeklyWorkoutParams.parse({ limit: "2", userId: id(1) }).limit).toBe(2);
    expect(weeklyWorkoutParams.safeParse({ limit: "0" }).success).toBe(false);
    expect(weeklyWorkoutParams.safeParse({ userId: "invalid" }).success).toBe(false);
  });
});

describe("weekly cron", () => {
  it("fills Miguel's Wednesday, Friday and Sunday without regenerating completed Monday", async () => {
    vi.setSystemTime(new Date("2026-11-16T08:00:00Z"));
    mocks.profiles[0].weekly_training_days = [5, 0, 3, 1];
    mocks.partial.set(id(1), [{ status: "completed", plan: { scheduled_date: "2026-11-16" } }]);
    await run("?limit=1");
    expect(mocks.generate.mock.calls[0]?.[2]).toMatchObject({ max_count: 3, excluded_dates: ["2026-11-16"], until: "2026-11-22" });
  });
  it("preserves completed dates even on an explicitly forced repair", async () => {
    mocks.partial.set(id(1), [{ status: "completed", plan: { scheduled_date: "2026-11-09" } }]);
    await run(`?userId=${id(1)}`);
    expect(mocks.generate.mock.calls[0]?.[2]).toMatchObject({ max_count: 2, excluded_dates: ["2026-11-09"] });
  });
  it("rejects unauthenticated forced requests", async () => {
    mocks.auth.mockResolvedValue(false);
    expect((await run("?force=1")).status).toBe(401);
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("honors an explicit limit of three, ignores stale last-generated timestamps and aligns nutrition", async () => {
    const response = await (await run("?limit=3")).json();
    expect(response.processed).toBe(3);
    expect(mocks.generate).toHaveBeenCalledTimes(3);
    expect(response.window).toEqual({ mondayISO: "2026-11-09", untilSunday: "2026-11-15" });
    expect(mocks.generate.mock.calls[0]?.[2]).toMatchObject({ until: "2026-11-15", from: new Date("2026-11-08T12:00:00Z") });
    expect(mocks.nutrition.mock.calls[0]?.[2].week_start).toBe("2026-11-09");
    expect(mocks.summary).not.toHaveBeenCalled();
    expect(mocks.queries.filter((q) => q.update)).toHaveLength(3);
  });
  it("processes 100 users by default without exceeding three concurrent user pipelines", async () => {
    const template = mocks.profiles[0];
    if (!template) throw new Error("Missing profile fixture");
    mocks.profiles = Array.from({ length: 105 }, (_, n) => ({ ...template, id: id(n + 1) }));
    let active = 0;
    let peak = 0;
    const generated = new Set<string>();
    mocks.generate.mockImplementation(async (_db, user: string) => {
      active++;
      peak = Math.max(peak, active);
      await Promise.resolve();
      generated.add(user);
      return [{ id: "generated" }];
    });
    mocks.nutrition.mockImplementation(async (_db, user: string) => {
      expect(generated.has(user)).toBe(true);
      await Promise.resolve();
    });
    mocks.sync.mockImplementation(async () => { active--; return true; });
    const response = await (await run()).json();
    expect(response.processed).toBe(100);
    expect(mocks.generate).toHaveBeenCalledTimes(100);
    expect(mocks.nutrition).toHaveBeenCalledTimes(100);
    expect(new Set(mocks.generate.mock.calls.map((c) => c[1])).size).toBe(100);
    expect(peak).toBe(3);
    expect(active).toBe(0);
  });
  it("skips existing scheduled workouts without consuming a generation slot", async () => {
    mocks.existing.add(id(1));
    const response = await (await run("?limit=2")).json();
    expect(response.processed).toBe(2);
    expect(response.results[0]).toMatchObject({ user: id(1), skipped: true });
    expect(mocks.generate.mock.calls.map((c) => c[1])).toEqual([id(2), id(3)]);
    expect(mocks.queries.find((q) => q.table === "workouts").filters).toContainEqual(["plan->>scheduled_date", "2026-11-15"]);
  });
  it("explicit user forces only that account outside the time window, even with existing workouts", async () => {
    vi.setSystemTime(new Date("2026-11-09T15:00:00Z"));
    mocks.existing.add(id(2));
    mocks.profiles[1].weekly_auto_enabled = false;
    const response = await (await run(`?userId=${id(2)}`)).json();
    expect(response.processed).toBe(1);
    expect(mocks.generate.mock.calls.map((c) => c[1])).toEqual([id(2)]);
  });
  it("force=1 bypasses the time window and calendar idempotency", async () => {
    vi.setSystemTime(new Date("2026-11-09T15:00:00Z"));
    mocks.existing.add(id(1));
    expect((await (await run("?force=1&limit=1")).json()).processed).toBe(1);
    expect(mocks.generate.mock.calls[0]?.[1]).toBe(id(1));
  });
  it("returns window and empty results outside the permitted window", async () => {
    vi.setSystemTime(new Date("2026-11-09T15:00:00Z"));
    expect(await (await run()).json()).toMatchObject({ processed: 0, skipped: true, results: [] });
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("sends the weekly report only on the separate summary run, to every active user, without generating", async () => {
    mocks.profiles.push({ id: id(5), weekly_auto_enabled: false });
    const response = await (await run("?summary=1")).json();
    expect(response).toMatchObject({ summary: true, sent: mocks.profiles.length });
    expect(mocks.summary.mock.calls.map((c) => c[1]).sort()).toEqual(mocks.profiles.map((p: any) => p.id).sort());
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(mocks.nutrition).not.toHaveBeenCalled();
  });
  it("continues after a failed attempt without marking it generated", async () => {
    mocks.generate.mockRejectedValueOnce(new Error("failed"));
    const response = await (await run("?limit=2")).json();
    expect(response.processed).toBe(2);
    expect(response.results[0].error).toBe("failed");
    // El usuario fallido cede su hueco: dos usuarios quedan generados y marcados.
    expect(mocks.queries.filter((q) => q.update)).toHaveLength(2);
  });
});

describe("acceptance: user isolation", () => {
  it("keeps processing the queue when one user throws an unhandled error", async () => {
    mocks.profiles[0].weekly_training_days = 5; // malformed profile: not a list
    const response = await runWithRetries();
    expect(response.ok).toBe(true);
    expect(response.results[0]).toMatchObject({ user: id(1), error: expect.any(String) });
    expect(mocks.generate.mock.calls.map((c) => c[1])).toEqual([id(2), id(3), id(4)]);
    expect(updatedUsers()).toEqual([id(2), id(3), id(4)]);
  });
  it("skips a blocked user so the run still reaches as many users as its limit", async () => {
    mocks.generate.mockImplementation(async (_db, user: string) => {
      if (user === id(1)) throw new Error("blocked");
      return [{ id: `w-${user}` }];
    });
    const response = await runWithRetries("?limit=2");
    expect(response.results.find((r: any) => r.user === id(1))).toMatchObject({ error: "blocked" });
    expect(updatedUsers()).toEqual([id(2), id(3)]);
    expect(response.processed).toBe(2);
  });
  it("keeps generated workouts and other users when nutrition fails", async () => {
    mocks.nutrition.mockRejectedValueOnce(new Error("nutrition down"));
    const response = await runWithRetries("?limit=2");
    expect(response.results[0]).toMatchObject({ user: id(1), created: 1, nutrition_error: "nutrition down" });
    expect(response.results[0].error).toBeUndefined();
    expect(response.results[1]).toMatchObject({ user: id(2), created: 1 });
    expect(mocks.generate).toHaveBeenCalledTimes(2);
    expect(updatedUsers()).toEqual([id(1), id(2)]);
  });
  it("keeps generated workouts and other users when Intervals.icu sync fails", async () => {
    mocks.sync.mockRejectedValueOnce(new Error("intervals down"));
    const response = await runWithRetries("?limit=2");
    expect(response.results[0]).toMatchObject({ user: id(1), created: 1, intervals_synced: 0 });
    expect(response.results[0].error).toBeUndefined();
    expect(response.results[1]).toMatchObject({ user: id(2), created: 1, intervals_synced: 1 });
    expect(mocks.generate).toHaveBeenCalledTimes(2);
    expect(mocks.nutrition).toHaveBeenCalledTimes(2);
    expect(updatedUsers()).toEqual([id(1), id(2)]);
  });
});

describe("acceptance: transient retries", () => {
  it.each([
    [new Error("AI 503: upstream unavailable"), true],
    [new Error("Demasiadas peticiones a la IA. Espera unos segundos."), true],
    [new TypeError("fetch failed"), true],
    [Object.assign(new Error("x"), { status: 502 }), true],
    [new Error("AI 400: invalid request"), false],
    [new Error("Perfil no encontrado"), false],
    [new Error("Sin créditos de IA disponibles."), false],
  ])("classifies %s as transient=%s", (error, expected) => {
    expect(isTransientWeeklyError(error)).toBe(expected);
  });
  it("succeeds on the third attempt after two transient failures", async () => {
    mocks.generate.mockRejectedValueOnce(transient()).mockRejectedValueOnce(transient());
    const response = await runWithRetries("?limit=1");
    expect(mocks.generate).toHaveBeenCalledTimes(3);
    expect(response.processed).toBe(1);
    expect(response.results[0]).toMatchObject({ user: id(1), created: 1 });
    expect(updatedUsers()).toEqual([id(1)]);
  });
  it("marks the user failed after the initial attempt plus two retries", async () => {
    mocks.generate.mockImplementation(async (_db, user: string) => {
      if (user === id(1)) throw transient();
      return [{ id: "generated" }];
    });
    const response = await runWithRetries("?limit=2");
    expect(mocks.generate.mock.calls.filter((c) => c[1] === id(1))).toHaveLength(3);
    expect(response.results.find((r: any) => r.user === id(1)).error).toContain("AI 503");
    expect(response.results.find((r: any) => r.user === id(2))).toMatchObject({ created: 1 });
    expect(mocks.nutrition.mock.calls.map((c) => c[1])).not.toContain(id(1));
    expect(updatedUsers()).toEqual([id(2), id(3)]);
  });
  it("does not retry a non-transient failure", async () => {
    mocks.generate.mockRejectedValueOnce(new Error("Perfil no encontrado"));
    const response = await runWithRetries("?limit=1");
    expect(mocks.generate.mock.calls.filter((c) => c[1] === id(1))).toHaveLength(1);
    expect(response.results[0].error).toBe("Perfil no encontrado");
    expect(updatedUsers()).toEqual([id(2)]);
  });
});

describe("acceptance: recovery without duplicates", () => {
  it("generates only the missing configured dates when a user is processed again", async () => {
    mocks.generate.mockRejectedValue(transient());
    await runWithRetries("?limit=1");
    expect(updatedUsers()).toEqual([]);

    // Second run: Monday survived the previous cycle.
    mocks.generate.mockReset().mockResolvedValue([{ id: "generated" }]);
    mocks.partial.set(id(1), [monday()]);
    const response = await runWithRetries("?limit=1");
    expect(mocks.generate).toHaveBeenCalledTimes(1);
    expect(mocks.generate.mock.calls[0]?.[2]).toMatchObject({ max_count: 2, excluded_dates: ["2026-11-09"], training_days: [1, 3, 5] });
    expect(response.results[0]).toMatchObject({ user: id(1), created: 1 });
    expect(updatedUsers()).toEqual([id(1)]);
  });
  it("a retry never asks again for a date saved by the failed attempt, even when forced", async () => {
    mocks.generate.mockImplementationOnce(async () => {
      mocks.partial.set(id(1), [monday()]);
      throw transient();
    });
    await runWithRetries(`?userId=${id(1)}`);
    expect(mocks.generate).toHaveBeenCalledTimes(2);
    expect(mocks.generate.mock.calls[0]?.[2]).toMatchObject({ max_count: 3, excluded_dates: [] });
    expect(mocks.generate.mock.calls[1]?.[2]).toMatchObject({ max_count: 2, excluded_dates: ["2026-11-09"] });
    expect(updatedUsers()).toEqual([id(1)]);
  });
  it("does not regenerate or re-mark a user whose week is already complete", async () => {
    mocks.existing.add(id(1));
    const response = await runWithRetries("?limit=1");
    expect(response.results[0]).toMatchObject({ user: id(1), skipped: true, reason: "workouts_exist" });
    expect(mocks.generate.mock.calls.map((c) => c[1])).toEqual([id(2)]);
    expect(updatedUsers()).toEqual([id(2)]);
  });
  it("leaves weekly_last_generated_at untouched when the cycle fails", async () => {
    mocks.generate.mockRejectedValue(transient());
    const response = await runWithRetries("?limit=1");
    expect(response.results[0].error).toContain("AI 503");
    expect(updatedUsers()).toEqual([]);
    expect(mocks.nutrition).not.toHaveBeenCalled();
    expect(mocks.summary.mock.calls.map((c) => c[1])).not.toContain(id(1));
  });
});
