import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Apple, Bike, ChevronRight, Coffee, Cookie, Droplet, Moon, Utensils } from "lucide-react";
import { format } from "date-fns";
import { es, ca, fr, enGB, de } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { activeLang, tr } from "@/lib/i18n";
import { getTodayWorkout } from "@/lib/adjust.functions";
import { buildFuelPlan, estimateIF, type GutTolerance } from "@/lib/fueling";
import { dailyHydration } from "@/lib/hydration";
import { mealPhotoUrl } from "@/lib/meal-photos";
import { dayMacros, madridToday, useTodayMenu } from "@/lib/use-today-menu";
import { Donut } from "@/components/ui/donut";

const MEALS = [
  { key: "desayuno", label: "Desayuno", icon: Coffee },
  { key: "media_manana", label: "Media mañana", icon: Apple },
  { key: "comida", label: "Comida", icon: Utensils },
  { key: "merienda", label: "Merienda", icon: Cookie },
  { key: "cena", label: "Cena", icon: Moon },
] as const;
const LOCALES = { es, ca, fr, en: enGB, de } as const;
const liters = (ml: number) => (ml / 1000).toLocaleString(activeLang(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function MealCard({ mealKey, label, icon: Icon, meal }: { mealKey: string; label: string; icon: typeof Coffee; meal: any }) {
  return (
    <details className="group min-w-0 overflow-hidden rounded-3xl border bg-surface" data-testid={`meal-${mealKey}`}>
      <summary className="cursor-pointer list-none p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary"><Icon className="size-4" /></span>
          <p className="min-w-0 flex-1 truncate text-sm font-bold">{tr(label)}</p>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
        </div>
        <p className="mt-3 line-clamp-2 min-h-10 text-sm font-semibold">{meal.nombre}</p>
        <p className="mt-2 font-display text-2xl font-bold">{Math.round(meal.macros?.calorias_kcal ?? 0)} <span className="text-xs font-normal text-muted-foreground">kcal</span></p>
      </summary>
      <div className="border-t px-4 py-3 text-xs sm:px-5">
        <p className="font-semibold text-primary">{tr("Ingredientes")}</p>
        <ul className="mt-1 list-inside list-disc space-y-0.5 text-muted-foreground">
          {(meal.ingredientes ?? []).map((ing: string, index: number) => <li key={index}>{ing}</li>)}
        </ul>
        {meal.preparacion && <p className="mt-2 leading-relaxed text-muted-foreground">{meal.preparacion}</p>}
        <p className="mt-2 font-mono text-[10px] text-muted-foreground">
          {Math.round(meal.macros?.calorias_kcal ?? 0)} {tr("kcal · CHO")} {Math.round(meal.macros?.carbohidratos_g ?? 0)}{tr("g · P")} {Math.round(meal.macros?.proteinas_g ?? 0)}{tr("g · G")} {Math.round(meal.macros?.grasas_g ?? 0)}{tr("g")}
        </p>
      </div>
      <img
        src={mealPhotoUrl(mealKey, meal.nombre, meal.ingredientes)}
        alt={meal.nombre}
        loading={mealKey === "desayuno" ? undefined : "lazy"}
        fetchPriority={mealKey === "desayuno" ? "high" : undefined}
        width={720}
        height={540}
        className="h-36 w-full object-cover sm:h-44"
      />
    </details>
  );
}

function HydrationCard({ water, hasWeight, showNotice }: { water: { totalMl: number; baseMl: number; rideMl: number }; hasWeight: boolean; showNotice: boolean }) {
  return (
    <div className="relative min-w-0 overflow-hidden rounded-3xl border bg-surface p-4 sm:p-5" data-testid="hydration-card">
      <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full text-primary" viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true" data-testid="hydration-wave">
        <path d="M0 42 C55 12 90 66 150 38 C210 10 250 60 310 32 C350 14 380 26 400 20 L400 80 L0 80 Z" fill="currentColor" opacity="0.12" />
        <path d="M0 58 C60 30 100 74 165 50 C225 28 270 70 330 45 C360 32 385 40 400 34 L400 80 L0 80 Z" fill="currentColor" opacity="0.18" />
      </svg>
      <div className="relative">
        <p className="flex items-center gap-2 text-sm font-semibold"><Droplet className="size-4 shrink-0 text-primary" /> {tr("Hidratación")}</p>
        <p className="mt-2 font-display text-2xl font-bold leading-tight sm:text-3xl">{liters(water.totalMl)} <span className="text-base font-semibold text-muted-foreground">L</span></p>
        <p className="mt-1 text-xs text-muted-foreground">
          {tr("Objetivo de hoy")}: {liters(water.baseMl)} L {hasWeight ? tr("por tu peso") : "(70 kg)"}{water.rideMl > 0 ? ` + ${liters(water.rideMl)} L ${tr("del entreno")}` : ""}.
        </p>
        {showNotice && <Link to="/perfil" search={{ tab: undefined }} className="mt-3 block rounded-xl border border-primary/40 bg-primary/10 p-3 text-xs font-medium leading-relaxed text-foreground" data-testid="hydration-weight-notice">{tr("Calculado con 70 kg: indica tu peso en Perfil para afinarlo.")} <ChevronRight className="inline size-3.5" /></Link>}
      </div>
    </div>
  );
}

/** Nutrición del día elegido: menú semanal, recetas, hidratación y carbohidratos en ruta. Solo lectura. */
export function NutritionToday() {
  const { user, loading } = useAuth();
  const menu = useTodayMenu();
  const getToday = useServerFn(getTodayWorkout);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const workout = useQuery({
    queryKey: ["today-workout", user?.id],
    queryFn: () => getToday({ data: {} } as any),
    enabled: !loading && !!user,
    retry: false,
    staleTime: 60_000,
  });
  const profile = useQuery({
    queryKey: ["profile-hydration", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle();
      return data as any;
    },
    enabled: !!user,
  });

  const w: any = workout.data;
  const minutes = Number(w?.duration_minutes) || 0;
  const indoor = !!w && (w.bike_type === "rodillo" || !!w.plan?.indoor);
  const intensity = w ? estimateIF({ minutes, plannedTss: w.planned_tss, steps: w.plan?.steps, ftp: profile.data?.ftp }) : 0.65;
  const tolerance: GutTolerance = ["low", "medium", "high"].includes(profile.data?.gut_tolerance) ? profile.data.gut_tolerance : "medium";
  const fuel = minutes > 0 ? buildFuelPlan(minutes, intensity, tolerance, indoor) : null;
  const weight = Number(profile.data?.weight_kg) || 0;
  const hasWeight = Number.isFinite(weight) && weight > 0;
  const water = dailyHydration({ weightKg: weight, rideMinutes: minutes, intensityFactor: intensity, indoor });
  const today = madridToday();
  const days = (menu.data?.days ?? []) as any[];
  const day = days.find((item) => item.fecha === selectedDate) ?? menu.data?.day ?? null;
  const macros = day ? dayMacros(day) : null;
  const availableMeals = day ? MEALS.filter((item) => day[item.key]) : [];
  const firstMeal = availableMeals[0];
  const side = (
    <div className="flex min-w-0 flex-col gap-3" data-testid="nutrition-side-column">
      <HydrationCard water={water} hasWeight={hasWeight} showNotice={profile.isSuccess && !hasWeight} />
      {fuel && (
        <Link to="/menus" search={{ view: "fueling" }} className="block min-w-0 rounded-3xl border bg-surface p-4 transition-colors hover:border-primary/50 sm:p-5" data-testid="fueling-card">
          <p className="flex items-center gap-2 text-sm font-semibold"><Bike className="size-4 shrink-0 text-primary" /> <span className="min-w-0 flex-1 truncate">{tr("Durante la salida")}</span><ChevronRight className="size-4 shrink-0 text-muted-foreground" /></p>
          <p className="mt-2 font-display text-2xl font-bold leading-tight sm:text-3xl">{fuel.carbsPerHour} <span className="text-base font-semibold text-muted-foreground">g CH/h</span></p>
          <p className="mt-1 text-xs text-muted-foreground">{fuel.fluidPerHour} ml/h · {minutes} min</p>
        </Link>
      )}
    </div>
  );

  return (
    <div className="nutrition-bento grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4 [&>*]:min-w-0" data-testid="nutrition-today">
      {days.length > 0 && (
        <div className="col-span-2 flex min-w-0 gap-1 overflow-x-auto rounded-2xl border bg-surface p-1 lg:col-span-4" role="group" aria-label={tr("Día de la semana")} data-testid="day-selector">
          {days.map((item) => {
            const date = new Date(`${item.fecha}T12:00:00Z`);
            const selected = day?.fecha === item.fecha;
            return (
              <button
                key={item.fecha}
                type="button"
                aria-pressed={selected}
                aria-label={`${item.dia_semana} ${format(date, "d MMM", { locale: LOCALES[activeLang()] })}`}
                onClick={() => setSelectedDate(item.fecha)}
                className={`min-w-0 flex-1 rounded-xl px-2 py-2 text-center text-xs font-semibold transition-colors ${selected ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
              >
                <span className="block capitalize">{format(date, "EEE", { locale: LOCALES[activeLang()] })}</span>
                <span className="mt-0.5 block text-sm">{format(date, "d")}</span>
              </button>
            );
          })}
        </div>
      )}

      {macros && (
        <div className="order-0 col-span-2 flex items-center justify-between gap-4 rounded-3xl border bg-surface p-5 sm:p-6 lg:col-span-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-muted-foreground">{day?.fecha === today ? tr("Hoy") : day?.dia_semana}</p>
            <p className="font-display text-4xl font-bold leading-tight">{macros.kcal.toLocaleString(activeLang())} <span className="text-lg font-semibold text-muted-foreground">kcal</span></p>
            <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
              <li><span className="mr-1.5 inline-block size-2 rounded-full bg-primary" />{tr("Carbohidratos")} {macros.carbs} g</li>
              <li><span className="mr-1.5 inline-block size-2 rounded-full bg-primary-glow" />{tr("Proteína")} {macros.protein} g</li>
              <li><span className="mr-1.5 inline-block size-2 rounded-full bg-brand" />{tr("Grasas")} {macros.fat} g</li>
            </ul>
          </div>
          <Donut size={104} stroke={14} segments={[
            { value: macros.carbs * 4, color: "var(--primary)" },
            { value: macros.protein * 4, color: "var(--primary-glow)" },
            { value: macros.fat * 9, color: "var(--brand)" },
          ]}>
            <span className="text-xs font-semibold">{macros.carbsPct}%<span className="block text-[9px] font-normal text-muted-foreground">CH</span></span>
          </Donut>
        </div>
      )}

      {firstMeal ? (
        <>
          <MealCard mealKey={firstMeal.key} label={firstMeal.label} icon={firstMeal.icon} meal={day[firstMeal.key]} />
          {side}
          {availableMeals.slice(1).map((item) => <MealCard key={item.key} mealKey={item.key} label={item.label} icon={item.icon} meal={day[item.key]} />)}
        </>
      ) : (
        <div className="col-span-2 lg:col-span-4">{side}</div>
      )}
    </div>
  );
}
