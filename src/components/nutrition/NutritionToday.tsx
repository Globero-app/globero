import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bike, ChevronRight, Droplet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { activeLang, tr } from "@/lib/i18n";
import { getTodayWorkout } from "@/lib/adjust.functions";
import { buildFuelPlan, estimateIF, type GutTolerance } from "@/lib/fueling";
import { dailyHydration } from "@/lib/hydration";
import { mealPhotoUrl } from "@/lib/meal-photos";
import { dayMacros, useTodayMenu } from "@/lib/use-today-menu";
import { Donut } from "@/components/ui/donut";

const MEALS = [
{ key: "desayuno", label: "Desayuno" },
{ key: "media_manana", label: "Media mañana" },
{ key: "comida", label: "Comida" },
{ key: "merienda", label: "Merienda" },
{ key: "cena", label: "Cena" }] as
const;

const liters = (ml: number) => (ml / 1000).toLocaleString(activeLang(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Nutrición de hoy: kcal y macros del menú, platos con foto, hidratación y carbohidratos en ruta. Solo lectura. */
export function NutritionToday() {
  const { user, loading } = useAuth();
  const menu = useTodayMenu();
  const getToday = useServerFn(getTodayWorkout);
  const workout = useQuery({
    queryKey: ["today-workout", user?.id],
    queryFn: () => getToday({ data: {} } as any),
    enabled: !loading && !!user,
    retry: false,
    staleTime: 60_000
  });
  const profile = useQuery({
    queryKey: ["profile-hydration", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle();
      return data as any;
    },
    enabled: !!user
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
  const day = menu.data?.day;
  const macros = day ? dayMacros(day) : null;

  return (
    <div className="nutrition-bento grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4 [&>*]:min-w-0" data-testid="nutrition-today">
      {macros &&
      <div className="col-span-2 lg:col-span-4 order-0 flex items-center justify-between gap-4 bg-surface border rounded-3xl p-5 sm:p-6">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-muted-foreground">{tr("Hoy")}</p>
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
        { value: macros.fat * 9, color: "var(--brand)" }]}>
            <span className="text-xs font-semibold">{macros.carbsPct}%<span className="block text-[9px] font-normal text-muted-foreground">CH</span></span>
          </Donut>
        </div>
      }

      <div className={`${fuel ? "" : "col-span-2"} order-2 bg-surface border rounded-3xl p-4 sm:p-5`} data-testid="hydration-card">
        <p className="flex items-center gap-2 text-sm font-semibold"><Droplet className="size-4 shrink-0 text-primary" /> {tr("Hidratación")}</p>
        <p className="mt-2 font-display text-2xl sm:text-3xl font-bold leading-tight">{liters(water.totalMl)} <span className="text-base font-semibold text-muted-foreground">L</span></p>
        <p className="mt-1 text-xs text-muted-foreground">
          {tr("Objetivo de hoy")}: {liters(water.baseMl)} L {hasWeight ? tr("por tu peso") : "(70 kg)"}{water.rideMl > 0 ? ` + ${liters(water.rideMl)} L ${tr("del entreno")}` : ""}.
        </p>
        {profile.isSuccess && !hasWeight && <Link to="/perfil" search={{ tab: undefined }} className="mt-3 block rounded-xl border border-primary/40 bg-primary/10 p-3 text-xs font-medium leading-relaxed text-foreground" data-testid="hydration-weight-notice">{tr("Calculado con 70 kg: indica tu peso en Perfil para afinarlo.")} <ChevronRight className="inline size-3.5" /></Link>}
      </div>

      {fuel &&
      <Link to="/menus" search={{ view: "fueling" }} className="order-2 block bg-surface border rounded-3xl p-4 sm:p-5 hover:border-primary/50 transition-colors">
          <p className="flex items-center gap-2 text-sm font-semibold"><Bike className="size-4 shrink-0 text-primary" /> <span className="min-w-0 flex-1 truncate">{tr("Durante la salida")}</span><ChevronRight className="size-4 shrink-0 text-muted-foreground" /></p>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-bold leading-tight">{fuel.carbsPerHour} <span className="text-base font-semibold text-muted-foreground">g CH/h</span></p>
          <p className="mt-1 text-xs text-muted-foreground">{fuel.fluidPerHour} ml/h · {minutes} min</p>
        </Link>
      }

      {day &&
      <div className="order-1 col-span-2 lg:col-span-4 grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4 [&>*]:min-w-0">
      {MEALS.map((m) => {
        const meal = day[m.key];
        if (!meal) return null;
        return (
          <div key={m.key} className="flex flex-col overflow-hidden bg-surface border rounded-3xl">
            <div className="p-4 sm:p-5">
              <p className="text-sm font-bold text-primary">{tr(m.label)}</p>
              <p className="mt-2 line-clamp-2 text-sm font-semibold min-h-10">{meal.nombre}</p>
              <p className="mt-2 font-display text-2xl font-bold">{Math.round(meal.macros?.calorias_kcal ?? 0)} <span className="text-xs font-normal text-muted-foreground">kcal</span></p>
            </div>
            <img src={mealPhotoUrl(m.key, meal.nombre, meal.ingredientes)} alt="" loading={m.key === "desayuno" ? undefined : "lazy"} fetchPriority={m.key === "desayuno" ? "high" : undefined} width={720} height={540} className="mt-auto h-36 sm:h-44 w-full object-cover" />
          </div>);
      })}
      </div>
      }
    </div>);
}
