import { tr } from "@/lib/i18n";
import { currentWeekRange } from "@/lib/zone-time";

/** TSS planificado de la semana actual frente al objetivo guardado en sus sesiones. */
export function WeeklyLoadCard({ workouts }: { workouts: any[] }) {
  const [from, to] = currentWeekRange();
  const week = workouts.filter((w) => {
    const date = new Date(w?.plan?.scheduled_date ?? w?.completed_at ?? w?.created_at);
    return date >= from && date < to;
  });
  const tss = Math.round(week.reduce((total, w) => total + (Number(w?.planned_tss) || 0), 0));
  const target = week
    .map((w) => Number(w?.plan?.week_target_tss))
    .find((value) => Number.isFinite(value) && value > 0) ?? null;
  const percentage = target ? Math.round((tss / target) * 100) : null;

  return (
    <section className="rounded-3xl border bg-surface p-4 sm:p-5" aria-label={tr("Carga semanal")} data-testid="weekly-load">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-sm sm:text-lg font-bold uppercase">{tr("Carga semanal")}</h2>
        {percentage != null && <span className="font-display text-lg font-bold text-primary">{percentage}%</span>}
      </div>
      <p className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight">
        {tss}<span className="ml-1 text-base text-muted-foreground">TSS</span>
      </p>
      {target != null && percentage != null ? (
        <>
          <div
            className="mt-3 h-2.5 overflow-hidden rounded-full bg-secondary"
            role="progressbar"
            aria-label={tr("Carga semanal")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, percentage)}
            aria-valuetext={`${percentage}%`}
          >
            <div
              className="h-full rounded-full bg-linear-to-r from-primary to-primary-glow transition-all"
              style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{tr("Objetivo:")} {Math.round(target)} TSS</p>
        </>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">{tr("Sin objetivo semanal")}</p>
      )}
    </section>
  );
}
