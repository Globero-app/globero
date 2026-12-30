import { useState } from "react";
import { tr } from "@/lib/i18n";
import { Zap } from "lucide-react";
import { ComposedChart, CartesianGrid, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";

const DURATIONS = [
  { seconds: 5, label: "5 s" },
  { seconds: 60, label: "1 min" },
  { seconds: 300, label: "5 min" },
  { seconds: 1200, label: "20 min" },
] as const;

export function PowerCurveCard({ data, isLoading }: { data?: any[]; isLoading: boolean }) {
  const [selected, setSelected] = useState<number>(1200);
  const rows = data ?? [];
  const selectedPoint = rows.find((point) => Number(point.seconds) === selected);

  return (
    <section className="rounded-3xl border bg-surface p-4 sm:p-5" data-testid="power-curve-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <Zap className="size-4 text-primary" /> {tr("Curva de potencia")}
        </h2>
        <div className="flex rounded-full border bg-background/20 p-1" role="group" aria-label={tr("Duración")}>
          {DURATIONS.map((duration) => (
            <button
              key={duration.seconds}
              type="button"
              aria-pressed={selected === duration.seconds}
              onClick={() => setSelected(duration.seconds)}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${selected === duration.seconds ? "bg-primary/25 text-foreground" : "text-muted-foreground"}`}
            >
              {duration.label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {tr("Mejor potencia media sostenida por cada duración. Se calcula a partir de los streams de Intervals.icu tras sincronizar.")}
      </p>
      {isLoading ? (
        <Skeleton className="mt-4 h-56 w-full" />
      ) : rows.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          {tr("Aún no hay picos de potencia calculados. Sincroniza Intervals.icu y se generarán automáticamente para actividades con potenciómetro.")}
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_7.5rem] gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
          <div className="h-52 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 9 }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 9 }} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  formatter={(v: any, _n, p: any) => [`${v} W${p?.payload?.wkg ? ` (${p.payload.wkg} W/kg)` : ""}`, tr("Potencia")]}
                  labelFormatter={(_: any, p: any) => p?.[0]?.payload?.label ?? ""}
                />
                {selectedPoint && <ReferenceLine x={selectedPoint.label} stroke="var(--brand)" strokeDasharray="3 3" />}
                <Line type="monotone" dataKey="watts" name={tr("Potencia media")} stroke="var(--primary-glow)" strokeWidth={2.5} dot={{ r: 2.5 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <dl className="self-center rounded-2xl border bg-background/20 p-2 sm:p-3" data-testid="power-curve-table">
            {DURATIONS.map((duration) => {
              const point = rows.find((row) => Number(row.seconds) === duration.seconds);
              const active = selected === duration.seconds;
              return (
                <div key={duration.seconds} className={`flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-xs ${active ? "bg-primary/15 text-foreground" : "text-muted-foreground"}`}>
                  <dt>{duration.label}</dt>
                  <dd className="whitespace-nowrap font-semibold text-foreground">{point ? `${point.watts} W` : "—"}</dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}
    </section>
  );
}
