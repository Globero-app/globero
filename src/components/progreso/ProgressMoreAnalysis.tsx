import { Link } from "@tanstack/react-router";
import { tr, activeLang } from "@/lib/i18n";
import { format } from "date-fns";
import { es, ca, fr, enGB, de } from "date-fns/locale";
import { ChevronDown, Mountain, Route as RouteIcon, Zap } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { FtpHistoryChart } from "@/components/FtpHistoryChart";
import { ThresholdCard, type ThresholdStatusView } from "@/components/ThresholdCard";

const LOCALES = { es, ca, fr, en: enGB, de } as const;

function tsbLabel(tsb: number) {
  return tsb > 10 ? tr("Fresco") : tsb > -10 ? tr("Equilibrado") : tsb > -25 ? tr("Cargado") : tr("Muy fatigado");
}

function Kpi({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className="min-w-0 rounded-3xl border bg-surface p-4 sm:p-5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold">{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground line-clamp-2">{sub}</p>}
    </div>
  );
}

/** Gráficos secundarios conservados, plegados para dar prioridad a la vista de referencia. */
export function ProgressMoreAnalysis({ d, threshold }: { d: any; threshold?: ThresholdStatusView }) {
  const weeklyData = (d?.weekly ?? []).map((w: any) => ({
    ...w,
    label: format(new Date(`${w.week_start}T12:00:00Z`), "d MMM", { locale: LOCALES[activeLang()] }),
  }));
  const adherenceData = (d?.adherence ?? []).map((w: any) => ({
    ...w,
    label: format(new Date(`${w.week_start}T12:00:00Z`), "d MMM", { locale: LOCALES[activeLang()] }),
  }));
  const readinessData = (d?.readiness_weekly ?? []).map((w: any) => ({
    ...w,
    label: format(new Date(`${w.week_start}T12:00:00Z`), "d MMM", { locale: LOCALES[activeLang()] }),
  }));
  const acwrData = (d?.acwr ?? []).map((p: any) => ({
    ...p,
    label: format(new Date(`${p.date}T12:00:00Z`), "d MMM", { locale: LOCALES[activeLang()] }),
  }));
  const ctlDelta = d?.ctl_30d_ago != null ? Math.round((d.current.ctl - d.ctl_30d_ago) * 10) / 10 : null;

  return (
    <details className="group min-w-0 rounded-3xl border bg-surface" data-testid="more-analysis">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 font-display text-lg font-bold sm:p-5">
        <span>{tr("Más análisis")}</span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="grid min-w-0 grid-cols-1 gap-4 p-4 pt-0 sm:p-5 sm:pt-0 lg:grid-cols-2">
        <div className="grid min-w-0 grid-cols-2 gap-3 lg:col-span-2 lg:grid-cols-4">
          <Kpi label={tr("Fitness (CTL)")} value={Math.round(d.current.ctl)} sub={ctlDelta != null ? `${ctlDelta >= 0 ? "+" : ""}${ctlDelta} ${tr("en 30 días")}` : tr("42 días")} />
          <Kpi label={tr("Fatiga (ATL)")} value={Math.round(d.current.atl)} sub={tr("7 días")} />
          <Kpi label={tr("Forma (TSB)")} value={Math.round(d.current.tsb)} sub={`${tsbLabel(d.current.tsb)}${d.tsb_month_delta != null ? ` · ${d.tsb_month_delta > 0 ? "+" : ""}${Number(d.tsb_month_delta).toLocaleString(activeLang(), { maximumFractionDigits: 1 })} ${tr("vs. mes anterior")}` : ""}`} />
          <Kpi label={tr("Actividades")} value={d.records.activities_12m} sub={tr("últimos 12 meses")} />
        </div>

        <div className="min-w-0 lg:col-span-2"><FtpHistoryChart history={d.ftp_history ?? []} weightKg={d.weight_kg ?? null} /></div>

        <section className="min-w-0 rounded-xl border bg-surface p-5">
          <h2 className="font-display text-lg font-bold uppercase">{tr("Carga semanal (TSS)")}</h2>
          <div className="mt-4 -ml-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Bar dataKey="tss" name="TSS" fill="var(--primary)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="min-w-0 rounded-xl border bg-surface p-5">
          <h2 className="font-display text-lg font-bold uppercase">{tr("Prescrito vs ejecutado")}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {tr("TSS planificado frente al realmente ejecutado y % de sesiones completadas por semana.")}
          </p>
          <div className="mt-4 -ml-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={adherenceData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <YAxis yAxisId="r" orientation="right" domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="planned_tss" name={tr("TSS previsto")} fill="var(--muted-foreground)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="actual_tss" name={tr("TSS ejecutado")} fill="var(--primary)" radius={[4, 4, 0, 0]} />
                <Line yAxisId="r" type="monotone" dataKey="compliance" name={tr("Cumplimiento %")} stroke="var(--brand)" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="min-w-0 rounded-xl border bg-surface p-5">
          <h2 className="font-display text-lg font-bold uppercase">{tr("Tiempo en zonas (8 semanas)")}</h2>
          <div className="mt-4 -ml-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.zones ?? []}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="zone" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} formatter={(v: any, _n, p: any) => [`${v} min (${p?.payload?.pct ?? 0}%)`, tr("Tiempo")]} />
                <Bar dataKey="minutes" name={tr("Minutos")} fill="var(--primary)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {acwrData.length > 0 && (() => {
          const last = acwrData[acwrData.length - 1]?.acwr as number | null;
          const zone = last == null ? null : last < 0.8 ? { t: tr("Carga baja: riesgo de desentrenamiento"), c: "text-primary" } : last <= 1.3 ? { t: tr("Zona óptima"), c: "text-primary" } : last <= 1.5 ? { t: tr("Precaución: aumento rápido de carga"), c: "text-brand" } : { t: tr("Riesgo alto de lesión o sobrecarga"), c: "text-destructive" };
          return (
            <section className="min-w-0 rounded-xl border bg-surface p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-lg font-bold uppercase">{tr("Monitorización ACWR")}</h2>
                {last != null && zone && <p className={`text-sm font-semibold ${zone.c}`}>{last.toFixed(2)} · {zone.t}</p>}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{tr("Ratio carga aguda (7 días) / crónica (28 días). Zona óptima 0,8–1,3.")}</p>
              <div className="mt-4 -ml-4 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={acwrData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={24} />
                    <YAxis domain={[0, 2]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <ReferenceArea y1={0.8} y2={1.3} fill="var(--primary)" fillOpacity={0.12} />
                    <ReferenceArea y1={1.3} y2={1.5} fill="var(--brand)" fillOpacity={0.12} />
                    <ReferenceArea y1={1.5} y2={2} fill="var(--destructive)" fillOpacity={0.12} />
                    <Line type="monotone" dataKey="acwr" name="ACWR" stroke="var(--primary)" strokeWidth={2} dot={false} connectNulls />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </section>
          );
        })()}

        {readinessData.length > 0 && (
          <section className="min-w-0 rounded-xl border bg-surface p-5">
            <h2 className="font-display text-lg font-bold uppercase">{tr("Readiness medio semanal")}</h2>
            <div className="mt-4 -ml-4 h-48">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={readinessData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis domain={[1, 5]} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Line type="monotone" dataKey="score" name={tr("Readiness")} stroke="var(--primary)" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        <section className="min-w-0 rounded-xl border bg-surface p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase">
            <Zap className="size-4 text-primary" /> {tr("Récords de potencia (12 meses)")}
          </h2>
          {d.prs.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              {tr("Sin datos de potencia en tus actividades. Sincroniza Intervals.icu con un medidor de potencia para ver tus PRs.")}
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {d.prs.map((p: any) => (
                <div key={p.key} className="rounded-lg border bg-secondary/30 p-4">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{p.label}</p>
                  <p className="font-display text-3xl font-bold">{p.watts}<span className="ml-1 text-base">{tr("W")}</span></p>
                  {p.wkg && <p className="font-mono text-xs text-primary">{p.wkg} {tr("W/kg")}</p>}
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">{p.activity}</p>
                  <p className="font-mono text-[10px] text-muted-foreground">{p.date}</p>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {d.records.longest_km != null && (
              <div className="flex items-center gap-3 rounded-lg border p-3">
                <RouteIcon className="size-4 text-primary" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{d.records.longest_km} {tr("km")}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{tr("Salida más larga ·")} {d.records.longest_name}</p>
                </div>
              </div>
            )}
            {d.records.elevation_m != null && (
              <div className="flex items-center gap-3 rounded-lg border p-3">
                <Mountain className="size-4 text-primary" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{d.records.elevation_m} {tr("m")}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{tr("Más desnivel ·")} {d.records.elevation_name}</p>
                </div>
              </div>
            )}
          </div>
        </section>

        {threshold && <div className="min-w-0 lg:col-span-2"><ThresholdCard status={threshold} /></div>}

        <p className="min-w-0 text-xs text-muted-foreground lg:col-span-2">
          {tr("¿Quieres ajustar la sesión de hoy? Hazlo desde el")} <Link to="/app" className="text-primary hover:underline">{tr("panel")}</Link>.
        </p>
      </div>
    </details>
  );
}
