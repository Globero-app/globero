import { tr } from "@/lib/i18n";import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { discardTodayWorkout, saveReadiness } from "@/lib/readiness.functions";
import { HeartPulse, UtensilsCrossed, Check, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Donut } from "@/components/ui/donut";
import { activeLang } from "@/lib/i18n";
import { dayMacros, madridToday, useTodayMenu } from "@/lib/use-today-menu";

const LABELS: Record<number, string> = {
  1: "Nada preparado",
  2: "Paseo relajado",
  3: "Entreno normal",
  4: "Entreno exigente",
  5: "Dar lo máximo"
};

/** Bloque "hoy": readiness en un toque + menú del día, sin salir del panel. */
export function TodayPanel({ extra }: { extra?: ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const today = madridToday();
  const save = useServerFn(saveReadiness);
  const discard = useServerFn(discardTodayWorkout);
  const [pendingDeletionId, setPendingDeletionId] = useState<string | null>(null);

  const readiness = useQuery({
    queryKey: ["readiness-today", user?.id, today],
    queryFn: async () => {
      const { data } = await supabase.
      from("readiness_entries").
      select("score, ai_message").
      eq("user_id", user!.id).
      eq("entry_date", today).
      maybeSingle();
      return data;
    },
    enabled: !!user
  });

  const menu = useTodayMenu();

  const m = useMutation({
    mutationFn: (score: number) => save({ data: { score, note: null } }),
    onSuccess: (r: any) => {
      if (r?.action === "suggest_delete" && r?.workout_id) setPendingDeletionId(r.workout_id);
      toast.success(r?.message ? String(r.message).slice(0, 160) : tr("Readiness registrado"));
      qc.invalidateQueries({ queryKey: ["readiness-today"] });
      qc.invalidateQueries({ queryKey: ["today-workout"] });
      qc.invalidateQueries({ queryKey: ["workouts"] });
      qc.invalidateQueries({ queryKey: ["calendar"] });
    },
    onError: (e: Error) => toast.error(e.message)
  });

  const remove = useMutation({
    mutationFn: (workoutId: string) => discard({ data: { workout_id: workoutId } }),
    onSuccess: () => {
      setPendingDeletionId(null);
      toast.success(tr("Entrenamiento de hoy eliminado también de Intervals.icu"));
      qc.invalidateQueries({ queryKey: ["today-workout"] });
      qc.invalidateQueries({ queryKey: ["workouts"] });
      qc.invalidateQueries({ queryKey: ["calendar"] });
    },
    onError: (e: Error) => toast.error(e.message)
  });

  const macros = menu.data?.day ? dayMacros(menu.data.day) : null;
  const hasMenu = !!menu.data?.hasPlan;

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4 [&>*]:min-w-0">
      <div className="col-span-2 lg:col-span-1 bg-surface border rounded-2xl p-5" data-testid="readiness-card">
        <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-muted-foreground flex items-center gap-2">
          <HeartPulse className="size-3.5 text-primary" /> {tr("Readiness de hoy")}
        </p>
        {pendingDeletionId ?
        <div className="mt-3 space-y-3">
            <p className="text-sm">{tr("Tu Readiness es 1/5. ¿Deseas eliminar el entrenamiento de hoy?")}</p>
            <div className="flex gap-2 flex-wrap">
              <button
              type="button"
              disabled={remove.isPending}
              onClick={() => remove.mutate(pendingDeletionId)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-destructive text-destructive-foreground text-xs font-semibold disabled:opacity-50">
                {remove.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />} {tr("Eliminar entrenamiento")}
              </button>
              <button
              type="button"
              disabled={remove.isPending}
              onClick={() => setPendingDeletionId(null)}
              className="px-3 py-2 rounded-lg border text-xs font-semibold"> {tr("Mantenerlo")}
              </button>
            </div>
          </div> :
        readiness.data ?
        <div className="mt-4 flex items-center gap-4">
            <Donut size={112} stroke={11} gradient total={5} segments={[{ value: readiness.data.score }]}>
              <span>
                <span className="block font-display text-4xl font-bold leading-none" data-testid="readiness-score">{readiness.data.score}</span>
                <span className="block text-[11px] text-muted-foreground">/ 5</span>
              </span>
            </Donut>
            <div className="min-w-0">
              <p className="font-display text-lg font-bold leading-tight">{tr(LABELS[readiness.data.score] ?? "")}</p>
              {readiness.data.ai_message &&
            <p className="text-xs text-muted-foreground mt-1.5 line-clamp-4">{readiness.data.ai_message}</p>
            }
              <Link to="/readiness" search={{ score: undefined }} className="text-xs text-primary font-semibold inline-flex items-center gap-1 mt-2">
                <Check className="size-3.5" /> {tr("Ver histórico")}
              </Link>
            </div>
          </div> :

        <div className="mt-4 flex items-center gap-4">
            <Donut size={112} stroke={11} total={5} segments={[]}>
              <span>
                <span className="block font-display text-4xl font-bold leading-none text-muted-foreground">–</span>
                <span className="block text-[11px] text-muted-foreground">/ 5</span>
              </span>
            </Donut>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">{tr("¿Cómo te encuentras? La sesión de hoy se adapta sola.")}</p>
              <Link to="/readiness" search={{ score: undefined }} className="mt-2 inline-flex items-center justify-center rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">
                {tr("Registrar Readiness")}
              </Link>
              <div className="flex gap-1.5 mt-2">
                {[1, 2, 3, 4, 5].map((s) =>
              <button
                key={s}
                disabled={m.isPending}
                onClick={() => m.mutate(s)}
                title={tr(LABELS[s] ?? "")}
                aria-label={`${tr("Readiness")} ${s}`}
                className="flex-1 py-1.5 rounded-lg border border-border hover:border-primary hover:bg-primary/10 font-display text-sm font-bold disabled:opacity-50">
                    {m.isPending ? <Loader2 className="size-3.5 animate-spin mx-auto" /> : s}
                  </button>
              )}
              </div>
            </div>
          </div>
        }
      </div>

      {hasMenu && <Link to="/menus" search={{ view: "menus" }} className="block bg-surface border rounded-2xl p-5 hover:border-primary/50 transition-colors" data-testid="menu-today-card">
        <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-muted-foreground flex items-center gap-2">
          <UtensilsCrossed className="size-3.5 shrink-0 text-primary" /> <span className="min-w-0 flex-1 truncate">{tr("Menú de hoy")}</span>
        </p>
        {macros && menu.data?.day ?
        <div className="mt-3">
            <p className="font-display text-3xl font-bold leading-tight">{macros.kcal.toLocaleString(activeLang())} <span className="text-base font-semibold text-muted-foreground">kcal</span></p>
            <p className="mt-1 text-[11px] text-muted-foreground">{macros.carbsPct}% CH · {macros.proteinPct}% PRO · {macros.fatPct}% GR</p>
            <div className="mt-2 hidden space-y-1 text-sm sm:block">
              {(["desayuno", "comida", "cena"] as const).map((k) =>
            <p key={k} className="truncate">
                  <span className="text-muted-foreground capitalize">{k}: </span>
                  {menu.data.day[k]?.nombre ?? "—"}
                </p>
            )}
            </div>
            <span className="text-xs text-primary font-semibold inline-block pt-2">{tr("Ver plan completo")}</span>
          </div> :

        <div className="mt-3">
            <p className="text-sm text-muted-foreground">{tr("Aún no hay menú para hoy.")}</p>
            <span className="text-xs text-primary font-semibold inline-block mt-2">{tr("Generar plan nutricional")}</span>
          </div>
        }
      </Link>}

      {extra && <div className={hasMenu ? "" : "col-span-2"}>{extra}</div>}
    </div>);

}
