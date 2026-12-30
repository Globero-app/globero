import { useState } from "react";
import { tr, activeLang } from "@/lib/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getProgress, getThresholdStatus, getPowerCurve } from "@/lib/progress.functions";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp } from "lucide-react";
import { format } from "date-fns";
import { es, ca, fr, enGB, de } from "date-fns/locale";
import {
  ResponsiveContainer, ComposedChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ReferenceArea, ReferenceLine,
} from "recharts";
import { ThresholdCard } from "@/components/ThresholdCard";
import { WeeklySummary } from "@/components/WeeklySummary";
import { LastThresholdCard, ProgressMetricCards } from "@/components/progreso/ProgressMetricCards";
import { PowerCurveCard } from "@/components/progreso/PowerCurveCard";
import { ProgressMoreAnalysis } from "@/components/progreso/ProgressMoreAnalysis";

export const Route = createFileRoute("/_authenticated/progreso")({
  validateSearch: (search: Record<string, unknown>) => ({
    vista: search.vista === "semanal" ? "semanal" as const : undefined,
  }),
  component: ProgresoPage,
  head: () => ({
    meta: [
      { title: "Progreso · CTL, TSB y curva de potencia" },
      { name: "description", content: "Evolución de tu forma: fitness (CTL), fatiga (ATL), frescura (TSB), carga semanal y curva mean-max de potencia del último año." },
      { property: "og:title", content: "Progreso del ciclista · CTL, TSB y potencia" },
      { property: "og:description", content: "Sigue la evolución de tu entrenamiento con curvas de carga y tu curva de potencia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

type ProgressPeriod = "4w" | "3m" | "6m";
const PERIOD_OPTIONS: Array<{ key: ProgressPeriod; label: string; days: number }> = [
  { key: "4w", label: "4 sem", days: 28 },
  { key: "3m", label: "3 meses", days: 90 },
  { key: "6m", label: "6 meses", days: 180 },
];
const LOCALES = { es, ca, fr, en: enGB, de } as const;

function ProgresoPage() {
  const vista = Route.useSearch().vista ?? "progreso";
  const getProg = useServerFn(getProgress);
  const getTh = useServerFn(getThresholdStatus);
  const getCurve = useServerFn(getPowerCurve);
  const [period, setPeriod] = useState<ProgressPeriod>("6m");

  const q = useQuery({ queryKey: ["progress"], queryFn: () => getProg({ data: {} } as any), staleTime: 5 * 60_000 });
  const th = useQuery({ queryKey: ["threshold-status"], queryFn: () => getTh({ data: {} } as any), staleTime: 10 * 60_000 });
  const curve = useQuery({ queryKey: ["power-curve"], queryFn: () => getCurve({ data: {} } as any), staleTime: 10 * 60_000 });

  const d: any = q.data;

  const chartData = (d?.series ?? []).map((p: any) => ({
    ...p,
    label: format(new Date(`${p.date}T12:00:00Z`), "d MMM", { locale: LOCALES[activeLang()] }),
    ctlReal: p.projected ? null : p.ctl,
    atlReal: p.projected ? null : p.atl,
    tsbReal: p.projected ? null : p.tsb,
    ctlProjected: p.projected || p.date === d?.projection_start ? p.ctl : null,
    atlProjected: p.projected || p.date === d?.projection_start ? p.atl : null,
    tsbProjected: p.projected || p.date === d?.projection_start ? p.tsb : null,
  }));
  const periodDays = PERIOD_OPTIONS.find((option) => option.key === period)?.days ?? 180;
  const periodStart = d?.projection_start
    ? new Date(new Date(`${d.projection_start}T12:00:00Z`).getTime() - periodDays * 86400000).toISOString().slice(0, 10)
    : null;
  const visibleChartData = periodStart
    ? chartData.filter((point: any) => point.projected || point.date >= periodStart)
    : chartData;
  const projectionStartLabel = d?.projection_start
    ? format(new Date(`${d.projection_start}T12:00:00Z`), "d MMM", { locale: LOCALES[activeLang()] })
    : undefined;
  const projectionEndLabel = d?.projection_end
    ? format(new Date(`${d.projection_end}T12:00:00Z`), "d MMM", { locale: LOCALES[activeLang()] })
    : undefined;

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">{tr("Evolución")}</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">{tr("Progreso")}</h1>
      </div>

      <div className="flex rounded-full border bg-surface p-1" role="tablist" aria-label={tr("Progreso")}>
        <Link
          to="/progreso"
          search={{ vista: undefined }}
          role="tab"
          aria-selected={vista === "progreso"}
          className={`flex-1 rounded-full border-2 px-4 py-2 text-center text-sm font-semibold ${vista === "progreso" ? "border-primary bg-primary/20 text-foreground" : "border-transparent text-muted-foreground"}`}
        >
          {tr("Progreso")}
        </Link>
        <Link
          to="/progreso"
          search={{ vista: "semanal" }}
          role="tab"
          aria-selected={vista === "semanal"}
          className={`flex-1 rounded-full border-2 px-4 py-2 text-center text-sm font-semibold ${vista === "semanal" ? "border-primary bg-primary/20 text-foreground" : "border-transparent text-muted-foreground"}`}
        >
          {tr("Resumen semanal")}
        </Link>
      </div>

      {vista === "semanal" ? <WeeklySummary /> : (
        <>
          {q.isLoading ? (
            <Skeleton className="h-72 w-full rounded-xl" />
          ) : !d ? null : (
            <div className="space-y-4">
              <div className="flex rounded-full border bg-surface p-1" role="group" aria-label={tr("Periodo")} data-testid="period-selector">
                {PERIOD_OPTIONS.map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={period === option.key}
                    onClick={() => setPeriod(option.key)}
                    className={`flex-1 rounded-full px-3 py-2 text-sm font-semibold transition-colors ${period === option.key ? "bg-primary/25 text-foreground" : "text-muted-foreground"}`}
                  >
                    {tr(option.label)}
                  </button>
                ))}
              </div>

              <section className="rounded-3xl border bg-surface p-4 sm:p-5" data-testid="pmc-card">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                  <TrendingUp className="size-4 text-primary" /> {tr("PMC · Gestión del rendimiento")}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {tr("Histórico de 6 meses y proyección de 6 semanas según tus entrenamientos planificados. La zona sombreada es la previsión.")}
                </p>
                <div className="mt-4 -ml-5 h-56 sm:-ml-4 sm:h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={visibleChartData}>
                      <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={Math.max(1, Math.floor(visibleChartData.length / 8))} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip
                        contentStyle={{ fontSize: 12, borderRadius: 8 }}
                        labelFormatter={(_label, payload) => {
                          const point = payload?.[0]?.payload;
                          return point ? `${format(new Date(`${point.date}T12:00:00Z`), "d MMMM", { locale: LOCALES[activeLang()] })}${point.projected ? ` · ${tr("Proyección")}` : ""}` : "";
                        }}
                        formatter={(value: any, name: any, item: any) => {
                          const labels: Record<string, string> = { ctlReal: tr("Fitness (CTL)"), atlReal: tr("Fatiga (ATL)"), tsbReal: tr("Forma (TSB)"), ctlProjected: tr("Fitness (CTL)"), atlProjected: tr("Fatiga (ATL)"), tsbProjected: tr("Forma (TSB)") };
                          return [value, labels[item?.dataKey] ?? name];
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <ReferenceArea x1={projectionStartLabel} x2={projectionEndLabel} fill="var(--muted)" fillOpacity={0.45} ifOverflow="extendDomain" />
                      <ReferenceLine x={projectionStartLabel} stroke="var(--foreground)" strokeDasharray="3 3" label={{ value: tr("Hoy"), position: "insideTopRight", fontSize: 10, fill: "var(--muted-foreground)" }} />
                      <ReferenceLine y={0} stroke="var(--border)" />
                      <Line type="monotone" dataKey="ctlReal" name={tr("Fitness (CTL)")} stroke="var(--primary)" dot={false} strokeWidth={2.25} connectNulls={false} />
                      <Line type="monotone" dataKey="atlReal" name={tr("Fatiga (ATL)")} stroke="var(--primary-glow)" dot={false} strokeWidth={1.75} connectNulls={false} />
                      <Line type="monotone" dataKey="tsbReal" name={tr("Forma (TSB)")} stroke="var(--brand)" dot={false} strokeWidth={1.75} connectNulls={false} />
                      <Line type="monotone" dataKey="ctlProjected" name={tr("Fitness proyectado")} stroke="var(--primary)" strokeDasharray="6 4" dot={false} strokeWidth={2.25} connectNulls={false} legendType="none" />
                      <Line type="monotone" dataKey="atlProjected" name={tr("Fatiga proyectada")} stroke="var(--primary-glow)" strokeDasharray="6 4" dot={false} strokeWidth={1.75} connectNulls={false} legendType="none" />
                      <Line type="monotone" dataKey="tsbProjected" name={tr("Forma proyectada")} stroke="var(--brand)" strokeDasharray="6 4" dot={false} strokeWidth={1.75} connectNulls={false} legendType="none" />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {tr("CTL = fitness acumulado (42 días) · ATL = fatiga reciente (7 días) · TSB = forma (CTL − ATL).")}
                </p>
              </section>

              <ProgressMetricCards
                ftp={d.ftp ?? null}
                weightKg={d.weight_kg ?? null}
                history={d.ftp_history ?? []}
                annual={d.annual ?? null}
                monthly={d.annual_monthly ?? []}
              />
              <PowerCurveCard data={curve.data as any[] | undefined} isLoading={curve.isLoading} />
              <LastThresholdCard history={d.ftp_history ?? []} />
              <ProgressMoreAnalysis d={d} threshold={th.data as any} />
            </div>
          )}
          {!d && th.data && <ThresholdCard status={th.data as any} />}
        </>
      )}
    </div>
  );
}
