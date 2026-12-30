import { tr } from "@/lib/i18n";
import { Donut } from "@/components/ui/donut";
import { currentWeekRange, zoneTimeDistribution } from "@/lib/zone-time";
import type { ZoneRefs } from "./WorkoutCard";

/** Reparto del tiempo previsto por zona en los entrenamientos de la semana en curso. */
export function WeekZonesCard({ workouts, refs }: { workouts: any[]; refs: ZoneRefs }) {
  const [from, to] = currentWeekRange();
  const week = workouts.filter((w) => {
    const d = new Date(w?.plan?.scheduled_date ?? w?.completed_at ?? w?.created_at);
    return d >= from && d < to;
  });
  const zones = zoneTimeDistribution(week, refs);
  const total = zones.reduce((a, z) => a + z.seconds, 0);
  if (total <= 0) return null;
  const top = zones.reduce((a, z) => (z.seconds > a.seconds ? z : a));
  const hours = Math.floor(total / 3600), minutes = Math.round((total % 3600) / 60);
  return (
    <div className="bg-surface border rounded-3xl p-3 sm:p-5" data-testid="week-zones">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 className="font-display text-sm sm:text-lg font-bold uppercase">{tr("Zonas de la semana")}</h2>
        <span className="text-xs font-semibold text-muted-foreground">{top.zone} · {top.pct}%</span>
      </div>
      <div className="mt-3 flex flex-col sm:flex-row items-center gap-3 sm:gap-5">
        <Donut size={116} stroke={16} segments={zones.map((z) => ({ value: z.seconds, color: z.color }))}>
          <span>
            <span className="block font-display text-lg font-bold leading-none">{hours > 0 ? `${hours} h` : `${minutes}'`}</span>
            {hours > 0 && <span className="block text-[10px] text-muted-foreground">{minutes} min</span>}
          </span>
        </Donut>
        <ul className="min-w-0 w-full flex-1 space-y-1 text-xs sm:text-sm">
          {zones.map((z) =>
          <li key={z.zone} className="flex items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: z.color }} />
              <span className="text-muted-foreground">{z.zone}</span>
              <span className="ml-auto font-semibold tabular-nums">{z.pct}%</span>
            </li>
          )}
        </ul>
      </div>
    </div>);
}
