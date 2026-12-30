import { describe, expect, it } from "vitest";
import { zoneTimeDistribution } from "../zone-time";
import { dailyHydration } from "../hydration";
import { mealPhotoKey, MEAL_PHOTO_KEYS } from "../meal-photo-rules";

describe("weekly time per zone", () => {
  const refs = { ftp: 200, lthr: null, maxHr: null };
  const step = (minutes: number, watts: number) => ({ duration_seconds: minutes * 60, target: "power", target_low: watts, target_high: watts });

  it("sums the time of every workout of the week by zone Z1–Z5", () => {
    const week = [
      { plan: { steps: [step(10, 100), step(60, 130)] } }, // Z1 10', Z2 60'
      { plan: { steps: [step(20, 130), step(10, 200)] } }, // Z2 20', Z4 10'
    ];
    const d = zoneTimeDistribution(week, refs);
    expect(d.map((z) => z.seconds / 60)).toEqual([10, 80, 0, 10, 0]);
    expect(d.map((z) => z.pct)).toEqual([10, 80, 0, 10, 0]);
  });

  it("counts efforts above Z5 as Z5 and ignores steps without a target", () => {
    const d = zoneTimeDistribution([{ plan: { steps: [step(5, 320), { duration_seconds: 600 }] } }], refs);
    expect(d[4]?.seconds).toBe(300);
    expect(d.reduce((a, z) => a + z.seconds, 0)).toBe(300);
  });
});

describe("daily hydration target", () => {
  it("uses a 70 kg base when the profile has no weight", () => {
    expect(dailyHydration({}).baseMl).toBe(2450);
    expect(dailyHydration({ weightKg: null }).baseMl).toBe(2450);
    expect(dailyHydration({ weightKg: 0 }).baseMl).toBe(2450);
  });
  it("uses a 70 kg base for an invalid profile weight", () => {
    expect(dailyHydration({ weightKg: -10 }).baseMl).toBe(2450);
    expect(dailyHydration({ weightKg: NaN }).baseMl).toBe(2450);
  });
  it("uses body weight alone on a rest day", () => {
    expect(dailyHydration({ weightKg: 70 }).liters).toBe(2.5);
  });
  it("adds the fluid of the day's ride to the body-weight base", () => {
    const h = dailyHydration({ weightKg: 70, rideMinutes: 120, intensityFactor: 0.7 });
    expect(h.baseMl).toBe(2450);
    expect(h.rideMl).toBe(1000);
    expect(h.liters).toBe(3.5);
  });
});

describe("dish photo by recipe", () => {
  it("has between 15 and 25 fixed photos", () => {
    expect(MEAL_PHOTO_KEYS.length).toBeGreaterThanOrEqual(15);
    expect(MEAL_PHOTO_KEYS.length).toBeLessThanOrEqual(25);
  });
  it("picks the photo from the recipe name", () => {
    expect(mealPhotoKey("comida", "Arroz con pollo y verduras")).toBe("arroz");
    expect(mealPhotoKey("cena", "Salmón al horno con espárragos")).toBe("pescado");
    expect(mealPhotoKey("desayuno", "Tostada integral con huevo")).toBe("tostadas");
  });
  it("falls back to the ingredients, then to the meal of the day", () => {
    expect(mealPhotoKey("cena", "Bol del ciclista", ["Lentejas (en crudo) 80 g", "Zanahoria 50 g"])).toBe("legumbres");
    expect(mealPhotoKey("merienda", "Sorpresa", [])).toBe("yogur");
  });
});
