import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";

export function madridToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}

/** Kcal split by macro for a menu day; fat falls back to the remaining kcal when the plan has no fat target. */
export function dayMacros(day: any) {
  const kcal = Math.round(Number(day?.objetivo_calorias_kcal) || 0);
  const carbs = Math.round(Number(day?.objetivo_carbohidratos_g) || 0);
  const protein = Math.round(Number(day?.objetivo_proteinas_g) || 0);
  const fatRaw = Number(day?.objetivo_grasas_g);
  const fat = Number.isFinite(fatRaw) && fatRaw > 0 ? Math.round(fatRaw) : Math.max(0, Math.round((kcal - 4 * carbs - 4 * protein) / 9));
  const total = 4 * carbs + 4 * protein + 9 * fat;
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
  return { kcal, carbs, protein, fat, carbsPct: pct(4 * carbs), proteinPct: pct(4 * protein), fatPct: pct(9 * fat) };
}

/** Today's day of the current week's nutrition plan (Madrid calendar). */
export function useTodayMenu() {
  const { user } = useAuth();
  const today = madridToday();
  return useQuery({
    queryKey: ["menu-today", user?.id, today],
    queryFn: async () => {
      // Lunes de la semana en curso (Madrid): sólo cuenta un plan activo para esta semana.
      const now = new Date();
      const madrid = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
      const dow = madrid.getDay();
      madrid.setDate(madrid.getDate() + (dow === 0 ? -6 : 1 - dow));
      const weekStart = `${madrid.getFullYear()}-${String(madrid.getMonth() + 1).padStart(2, "0")}-${String(madrid.getDate()).padStart(2, "0")}`;
      const { data } = await supabase.
      from("weekly_nutrition_plans").
      select("plan, week_start").
      eq("user_id", user!.id).
      eq("week_start", weekStart).
      maybeSingle();
      const dias: any[] = (data?.plan as any)?.dias as any[] ?? [];
      return { hasPlan: !!data, day: dias.find((d) => d.fecha === today) ?? null, days: dias, weekStart };
    },
    enabled: !!user
  });
}
