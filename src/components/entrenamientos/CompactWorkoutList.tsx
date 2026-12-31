import { useState, type ReactNode } from "react";
import { format, getISOWeek } from "date-fns";
import { ca, de, enGB, es, fr } from "date-fns/locale";
import { CheckCircle2, ChevronDown, Circle } from "lucide-react";
import { activeLang, tr } from "@/lib/i18n";
import { currentWeekRange } from "@/lib/zone-time";
import { WorkoutStatusBadge } from "./WorkoutStatusBadge";

const LOCALES = { es, ca, fr, en: enGB, de } as const;

function locale() {
  return LOCALES[activeLang()];
}

export function formatWeekChip(now = new Date()) {
  const [from, next] = currentWeekRange(now);
  const until = new Date(next);
  until.setDate(next.getDate() - 1);
  const sameMonth = from.getMonth() === until.getMonth() && from.getFullYear() === until.getFullYear();
  const start = format(from, sameMonth ? "d" : "d MMM", { locale: locale() });
  return `${tr("Semana")} ${getISOWeek(from)} · ${start}–${format(until, "d MMM", { locale: locale() })}`;
}

function workoutDate(w: any): Date | null {
  const value = w?.plan?.scheduled_date ?? w?.completed_at ?? w?.created_at;
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function durationLabel(minutes: unknown) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return hours > 0 ? `${hours}h ${String(rest).padStart(2, "0")}min` : `${rest}min`;
}

export function sessionTone(w: any) {
  const text = `${w?.training_type ?? ""} ${w?.plan?.session_goal ?? ""} ${w?.plan?.title ?? ""}`.toLowerCase();
  if (/fuerza|neuromuscular/.test(text)) return "border-primary-glow/25 bg-primary-glow/15 text-primary-glow";
  if (/interval|umbral|vo2|tempo|sweet/.test(text)) return "border-brand/25 bg-brand/15 text-brand";
  if (/resistencia|fondo/.test(text)) return "border-primary/25 bg-primary/15 text-primary";
  return "border-border bg-secondary text-secondary-foreground";
}

export function CompactWorkoutList({ workouts, renderWorkout, showFullWeek = false }: {
  workouts: any[];
  renderWorkout: (workout: any) => ReactNode;
  showFullWeek?: boolean;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const rows: Array<{ w: any | null; date: Date | null; key: string }> = showFullWeek
    ? Array.from({ length: 7 }, (_, index) => {
        const [from] = currentWeekRange();
        const date = new Date(from);
        date.setDate(from.getDate() + index);
        const dayWorkouts = workouts.filter((w) => {
          const d = workoutDate(w);
          return d && d.getFullYear() === date.getFullYear() && d.getMonth() === date.getMonth() && d.getDate() === date.getDate();
        });
        return dayWorkouts.length > 0
          ? dayWorkouts.map((w) => ({ w, date, key: String(w.id) }))
          : [{ w: null, date, key: `rest-${date.toISOString()}` }];
      }).flat()
    : workouts.map((w) => ({ w, date: workoutDate(w), key: String(w.id) }));

  return (
    <ul className="overflow-hidden rounded-3xl border bg-surface divide-y divide-border" data-testid="compact-workout-list">
      {rows.map(({ w, date, key }) => {
        if (!w) {
          return (
            <li key={key} className="grid grid-cols-[2.5rem_3.5rem_minmax(0,1fr)_auto_auto] items-center gap-2 px-3 py-3 sm:grid-cols-[3rem_4.5rem_minmax(0,1fr)_auto_auto] sm:px-4">
              <span className="font-display text-sm font-bold capitalize">{date ? format(date, "EEE", { locale: locale() }) : "—"}</span>
              <span className="whitespace-nowrap text-xs text-muted-foreground">{date ? format(date, "d MMM", { locale: locale() }) : "—"}</span>
              <span className="min-w-0 truncate rounded-full border border-border bg-secondary px-2.5 py-1 text-center text-[11px] font-semibold text-secondary-foreground">{tr("Descanso")}</span>
              <span className="text-xs text-muted-foreground">—</span>
              <span className="text-center text-muted-foreground" aria-label={tr("Descanso")}>—</span>
            </li>
          );
        }
        const id = String(w.id);
        const open = expanded === id;
        const label = String(w?.plan?.title ?? w?.plan?.name ?? w?.training_type ?? tr("Entrenamiento"));
        const skipped = w.status === "skipped";
        const completed = w.status === "completed";
        return (
          <li key={key} className={skipped ? "opacity-70" : ""}>
            <button
              type="button"
              className="grid w-full grid-cols-[2.5rem_3.5rem_minmax(0,1fr)_auto_auto] items-center gap-2 px-3 py-3 text-left transition hover:bg-secondary/50 sm:grid-cols-[3rem_4.5rem_minmax(0,1fr)_auto_auto] sm:px-4"
              aria-expanded={open}
              aria-controls={`workout-actions-${id}`}
              aria-label={`${open ? tr("Ocultar acciones de") : tr("Ver acciones de")} ${label}`}
              onClick={() => setExpanded(open ? null : id)}
            >
              <span className="font-display text-sm font-bold capitalize">{date ? format(date, "EEE", { locale: locale() }) : "—"}</span>
              <span className="whitespace-nowrap text-xs text-muted-foreground">{date ? format(date, "d MMM", { locale: locale() }) : "—"}</span>
              <span className={`min-w-0 truncate rounded-full border px-2.5 py-1 text-center text-[11px] font-semibold ${sessionTone(w)}`}>{label}</span>
              <span className="whitespace-nowrap text-xs text-muted-foreground">{durationLabel(w.duration_minutes)}</span>
              <span className="flex items-center justify-end gap-1">
                {skipped ? <WorkoutStatusBadge status={w.status} /> : completed ? (
                  <><CheckCircle2 className="size-5 text-primary" /><span className="sr-only">{tr("Completado")}</span></>
                ) : (
                  <><Circle className="size-5 text-muted-foreground" /><span className="sr-only">{tr("Pendiente")}</span></>
                )}
                <ChevronDown className={`hidden size-3.5 shrink-0 text-muted-foreground transition-transform sm:block ${open ? "rotate-180" : ""}`} />
              </span>
            </button>
            {open && (
              <div id={`workout-actions-${id}`} className="border-t bg-background/20 p-2 sm:p-3">
                {renderWorkout(w)}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
