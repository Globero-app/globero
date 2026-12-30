import { activeLang, tr } from "@/lib/i18n";
import type { CalendarEvent } from "@/lib/calendar.functions";
import { WorkoutStatusBadge } from "@/components/entrenamientos/WorkoutStatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, BedDouble, ChevronRight, Dumbbell, Trophy } from "lucide-react";
import { format, isSameMonth, isToday } from "date-fns";
import { ca, de, enGB, es, fr } from "date-fns/locale";

export const KIND_STYLES: Record<CalendarEvent["kind"], { bg: string; text: string; dot: string; icon: typeof Trophy; label: string }> = {
  competition: { bg: "bg-amber-500/15 border-amber-500/40", text: "text-amber-200", dot: "bg-amber-400", icon: Trophy, label: "Competición" },
  workout: { bg: "bg-sky-500/15 border-sky-500/40", text: "text-sky-200", dot: "bg-sky-400", icon: Dumbbell, label: "Entrenamiento" },
  activity: { bg: "bg-emerald-500/15 border-emerald-500/40", text: "text-emerald-200", dot: "bg-emerald-400", icon: Activity, label: "Actividad" },
};

const EVENT_KINDS: CalendarEvent["kind"][] = ["workout", "competition", "activity"];
const dateLocale = () => ({ es, ca, fr, en: enGB, de } as const)[activeLang()];
const dateKey = (day: Date) => format(day, "yyyy-MM-dd");
const dateFromKey = (key: string) => new Date(`${key}T00:00:00`);

function EventDots({ events }: { events: CalendarEvent[] }) {
  return (
    <span className="flex h-1.5 items-center justify-center gap-1">
      {EVENT_KINDS.filter((kind) => events.some((event) => event.kind === kind)).map((kind) => (
        <span key={kind} className={`size-1.5 rounded-full ${KIND_STYLES[kind].dot}`} />
      ))}
    </span>
  );
}

function EventStatus({ event }: { event: CalendarEvent }) {
  if (event.kind === "workout" && event.status === "skipped") return <WorkoutStatusBadge status={event.status} />;
  const completed = event.kind === "activity" || event.status === "completed";
  return (
    <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-medium ${completed ? "bg-emerald-500/15 text-emerald-300" : "bg-sky-500/15 text-sky-300"}`}>
      {tr(completed ? "Completado" : "Planificado")}
    </span>
  );
}

function EventRow({ event, onSelect }: { event: CalendarEvent; onSelect: (event: CalendarEvent) => void }) {
  const style = KIND_STYLES[event.kind];
  const Icon = style.icon;
  const skipped = event.kind === "workout" && event.status === "skipped";
  return (
    <button
      type="button"
      data-testid="calendar-event-row"
      onClick={() => onSelect(event)}
      className="flex w-full min-w-0 items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-secondary/70"
    >
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl border ${skipped ? "border-border bg-muted text-muted-foreground" : `${style.bg} ${style.text}`}`}>
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-semibold">{event.title}</span>
        {(event.metrics || event.subtitle) && <span className="mt-0.5 block break-words text-xs text-muted-foreground">{event.metrics || event.subtitle}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-1">
        <EventStatus event={event} />
        <ChevronRight className="size-4 text-muted-foreground" />
      </span>
    </button>
  );
}

function RestDay() {
  return (
    <div className="flex items-center gap-3 px-2 py-3 text-muted-foreground">
      <span className="flex size-10 items-center justify-center rounded-xl border border-border bg-muted">
        <BedDouble className="size-5" />
      </span>
      <div>
        <p className="text-sm font-medium text-foreground">{tr("Descanso")}</p>
        <p className="text-xs">{tr("Sin entrenamiento")}</p>
      </div>
    </div>
  );
}

export function MobileCalendar({
  view,
  cursor,
  days,
  eventsByDate,
  selectedDate,
  nextEvent,
  isLoading,
  onSelectDate,
  onSelectEvent,
}: {
  view: "month" | "week";
  cursor: Date;
  days: Date[];
  eventsByDate: ReadonlyMap<string, CalendarEvent[]>;
  selectedDate: string;
  nextEvent: CalendarEvent | null;
  isLoading: boolean;
  onSelectDate: (day: Date) => void;
  onSelectEvent: (event: CalendarEvent) => void;
}) {
  const selectedDay = dateFromKey(selectedDate);
  const selectedEvents = eventsByDate.get(selectedDate) ?? [];

  if (isLoading) {
    return (
      <div className="grid grid-cols-7 gap-1 rounded-2xl border border-border bg-card p-3 md:hidden">
        {Array.from({ length: 35 }, (_, index) => <Skeleton key={index} className="aspect-square" />)}
      </div>
    );
  }

  if (view === "week") {
    return (
      <div className="space-y-3 md:hidden" data-testid="mobile-week-calendar">
        <div className="grid grid-cols-7 gap-1 rounded-2xl border border-border bg-card p-2">
          {days.map((day) => {
            const key = dateKey(day);
            const events = eventsByDate.get(key) ?? [];
            const selected = selectedDate === key;
            return (
              <button
                key={key}
                type="button"
                data-testid={`calendar-week-day-button-${key}`}
                aria-label={format(day, "EEEE d MMMM yyyy", { locale: dateLocale() })}
                aria-pressed={selected}
                onClick={() => onSelectDate(day)}
                className={`flex min-w-0 flex-col items-center rounded-xl border px-1 py-2 text-xs ${selected ? "border-primary bg-primary/10" : "border-transparent"} ${isToday(day) ? "bg-primary/20" : ""}`}
              >
                <span className="text-muted-foreground">{format(day, "EEEEE", { locale: dateLocale() })}</span>
                <span className="mt-1 text-sm font-semibold">{format(day, "d")}</span>
                <span className="mt-1"><EventDots events={events} /></span>
              </button>
            );
          })}
        </div>
        {days.map((day) => {
          const key = dateKey(day);
          const events = eventsByDate.get(key) ?? [];
          return (
            <section
              key={key}
              data-testid="calendar-week-day"
              data-date={key}
              className={`min-w-0 rounded-2xl border bg-card p-3 ${selectedDate === key ? "border-primary/60" : "border-border"}`}
            >
              <h2 className="mb-2 px-2 text-base font-semibold capitalize">
                {format(day, "EEEE d", { locale: dateLocale() })}
                {isToday(day) && <span className="text-primary"> · {tr("Hoy")}</span>}
              </h2>
              {events.length ? events.map((event) => <EventRow key={event.id} event={event} onSelect={onSelectEvent} />) : <RestDay />}
            </section>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-4 md:hidden" data-testid="mobile-month-calendar">
      <section className="rounded-3xl border border-border bg-card p-3">
        <div className="grid grid-cols-7 text-center text-xs text-muted-foreground">
          {days.slice(0, 7).map((day) => <span key={day.toISOString()} className="py-2">{format(day, "EEEEE", { locale: dateLocale() })}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {days.map((day) => {
            const key = dateKey(day);
            const events = eventsByDate.get(key) ?? [];
            const selected = selectedDate === key;
            return (
              <button
                key={key}
                type="button"
                data-testid={`calendar-month-day-${key}`}
                aria-label={format(day, "EEEE d MMMM yyyy", { locale: dateLocale() })}
                aria-pressed={selected}
                onClick={() => onSelectDate(day)}
                className={`flex aspect-square min-w-0 flex-col items-center justify-center rounded-xl text-sm ${isSameMonth(day, cursor) ? "" : "text-muted-foreground opacity-50"} ${isToday(day) ? "bg-primary text-primary-foreground" : ""} ${selected ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}
              >
                <span>{format(day, "d")}</span>
                <span className="mt-1"><EventDots events={events} /></span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-2 border-t border-border pt-3 text-[11px] text-muted-foreground">
          {EVENT_KINDS.map((kind) => (
            <span key={kind} className="inline-flex items-center gap-1.5">
              <span className={`size-2 rounded-full ${KIND_STYLES[kind].dot}`} /> {tr(KIND_STYLES[kind].label)}
            </span>
          ))}
        </div>
      </section>

      <section className="min-w-0 rounded-2xl border border-border bg-card p-3" data-testid="calendar-day-agenda">
        <h2 className="mb-2 px-2 text-lg font-semibold capitalize">{format(selectedDay, "EEEE d MMM", { locale: dateLocale() })}</h2>
        {selectedEvents.length ? selectedEvents.map((event) => <EventRow key={event.id} event={event} onSelect={onSelectEvent} />) : <RestDay />}
      </section>

      {nextEvent && (
        <section className="min-w-0 rounded-2xl border border-border bg-card p-3" data-testid="calendar-next-event">
          <h2 className="mb-2 px-2 text-base font-semibold capitalize">
            {tr("Próximo")}: {format(dateFromKey(nextEvent.date), "EEEE d MMM", { locale: dateLocale() })}
          </h2>
          <EventRow event={nextEvent} onSelect={onSelectEvent} />
        </section>
      )}
    </div>
  );
}
