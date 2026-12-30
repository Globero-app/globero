import type { ReactNode } from "react";
import { tr, activeLang } from "@/lib/i18n";
import { format } from "date-fns";
import { es, ca, fr, enGB, de } from "date-fns/locale";
import { ArrowDownRight, ArrowUpRight, FlaskConical, Gauge, Mountain, Route as RouteIcon, Scale } from "lucide-react";
import { Bar, BarChart, Line, LineChart, ResponsiveContainer, YAxis } from "recharts";

export interface ProgressFtpPoint {
  date: string;
  ftp: number | null;
}

export interface ProgressMonthlyPoint {
  month: string;
  distance_km: number;
  elevation_m: number;
}

const LOCALES = { es, ca, fr, en: enGB, de } as const;

function validFtpHistory(history: ProgressFtpPoint[]) {
  return (history ?? [])
    .map((point) => ({ ...point, date: String(point.date ?? "").slice(0, 10) }))
    .filter((point) => Number(point.ftp) > 0 && !isNaN(new Date(`${point.date}T12:00:00Z`).getTime()))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function formatTestDate(date: string) {
  return format(new Date(`${date}T12:00:00Z`), "d MMM yyyy", { locale: LOCALES[activeLang()] });
}

function Delta({ value, unit }: { value: number | null; unit: string }) {
  if (value == null) return null;
  const Icon = value >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <p className={`mt-1 flex items-center gap-1 text-xs font-semibold ${value >= 0 ? "text-primary" : "text-brand"}`}>
      <Icon className="size-3.5" /> {value > 0 ? "+" : ""}{value.toLocaleString(activeLang(), { maximumFractionDigits: 2 })} {unit}
    </p>
  );
}

function MiniLine({ data, dataKey, stroke }: { data: any[]; dataKey: string; stroke: string }) {
  if (!data.length) return <div className="flex h-12 items-center text-xs text-muted-foreground">—</div>;
  return (
    <div className="mt-3 h-12" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Line type="monotone" dataKey={dataKey} stroke={stroke} strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function MiniBars({ data, dataKey, fill }: { data: ProgressMonthlyPoint[]; dataKey: "distance_km" | "elevation_m"; fill: string }) {
  if (!data.some((point) => Number(point[dataKey]) > 0)) return <div className="flex h-12 items-center text-xs text-muted-foreground">—</div>;
  return (
    <div className="mt-3 h-12" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <Bar dataKey={dataKey} fill={fill} radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function MetricCard({ label, value, icon, children, testId }: { label: string; value: string; icon: ReactNode; children: ReactNode; testId: string }) {
  return (
    <section className="min-w-0 rounded-3xl border bg-surface p-4" data-testid={testId}>
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <h2 className="text-xs font-semibold">{label}</h2>
      </div>
      <p className="mt-2 font-display text-2xl font-bold sm:text-3xl">{value}</p>
      {children}
    </section>
  );
}

export function ProgressMetricCards({
  ftp,
  weightKg,
  history,
  annual,
  monthly,
}: {
  ftp: number | null;
  weightKg: number | null;
  history: ProgressFtpPoint[];
  annual: { year: number; distance_km: number; elevation_m: number } | null;
  monthly: ProgressMonthlyPoint[];
}) {
  const ftpData = validFtpHistory(history).map((point) => ({ ...point, ftp: Number(point.ftp) }));
  const last = ftpData[ftpData.length - 1];
  const previous = ftpData[ftpData.length - 2];
  const currentFtp = ftp ?? last?.ftp ?? null;
  const ftpDelta = last && previous ? last.ftp - previous.ftp : null;
  const wkgData = weightKg && weightKg > 0
    ? ftpData.map((point) => ({ ...point, wkg: Math.round((point.ftp / weightKg) * 100) / 100 }))
    : [];
  const currentWkg = currentFtp && weightKg && weightKg > 0 ? currentFtp / weightKg : null;

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="progress-metric-cards">
      <MetricCard label="FTP" value={currentFtp != null ? `${currentFtp} W` : "—"} icon={<Gauge className="size-4 text-primary" />} testId="metric-ftp">
        <Delta value={ftpDelta} unit="W" />
        <MiniLine data={ftpData} dataKey="ftp" stroke="var(--primary)" />
      </MetricCard>
      <MetricCard label="W/kg" value={currentWkg != null ? currentWkg.toLocaleString(activeLang(), { maximumFractionDigits: 2 }) : "—"} icon={<Scale className="size-4 text-primary-glow" />} testId="metric-wkg">
        <p className="mt-1 text-xs text-muted-foreground">{tr("FTP / peso")}</p>
        <MiniLine data={wkgData} dataKey="wkg" stroke="var(--primary-glow)" />
      </MetricCard>
      <MetricCard
        label={tr("Distancia")}
        value={annual ? `${annual.distance_km.toLocaleString(activeLang(), { maximumFractionDigits: 1 })} km` : "—"}
        icon={<RouteIcon className="size-4 text-primary" />}
        testId="metric-distance"
      >
        <p className="mt-1 text-xs text-muted-foreground">{annual ? `${tr("Total del año")} ${annual.year}` : "—"}</p>
        <MiniBars data={monthly ?? []} dataKey="distance_km" fill="var(--primary)" />
      </MetricCard>
      <MetricCard
        label={tr("Desnivel")}
        value={annual ? `${annual.elevation_m.toLocaleString(activeLang())} m` : "—"}
        icon={<Mountain className="size-4 text-brand" />}
        testId="metric-elevation"
      >
        <p className="mt-1 text-xs text-muted-foreground">{annual ? `${tr("Total del año")} ${annual.year}` : "—"}</p>
        <MiniBars data={monthly ?? []} dataKey="elevation_m" fill="var(--brand)" />
      </MetricCard>
    </div>
  );
}

export function LastThresholdCard({ history }: { history: ProgressFtpPoint[] }) {
  const data = validFtpHistory(history);
  const last = data[data.length - 1];
  const previous = data[data.length - 2];
  const delta = last && previous ? Number(last.ftp) - Number(previous.ftp) : null;

  return (
    <section className="rounded-3xl border bg-surface p-4 sm:p-5" data-testid="last-threshold-test">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-base font-bold sm:text-lg">
            <FlaskConical className="size-4 shrink-0 text-primary-glow" /> {tr("Último test de umbral")}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {last ? formatTestDate(last.date) : tr("Aún no has registrado ningún test.")}
          </p>
        </div>
        {last && (
          <div className="shrink-0 text-right">
            <p className="font-display text-2xl font-bold sm:text-3xl">{last.ftp} <span className="text-base">W</span></p>
            <div className="flex justify-end"><Delta value={delta} unit="W" /></div>
          </div>
        )}
      </div>
    </section>
  );
}
