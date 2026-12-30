import { tr, activeLang } from "@/lib/i18n";import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { useServerFn } from "@tanstack/react-start";
import { intervalsSyncActivities } from "@/lib/intervals.functions";
import { getTrainingLoad } from "@/lib/workouts.functions";
import { getFtpTestStatus } from "@/lib/diag.functions";
import { COMPETITION_SUMMARY_COLUMNS } from "@/lib/competition-summary";
import { Flame, Bike, ChevronRight, Plus, Trash2, Activity, Timer, Heart } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { es, ca, fr, enGB, de } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";
import { MaintenanceAlertsBanner } from "@/components/MaintenanceAlertsBanner";
import { TodayPanel } from "@/components/TodayPanel";
import { CoachBriefCard } from "@/components/CoachBriefCard";
import { ConnectedDevicesCard } from "@/components/ConnectedDevicesCard";
import { CompetitionElevation } from "@/components/CompetitionElevation";

import { useEffect, useRef } from "react";
import { useTodayPushTriggers, notifyActivitySync } from "@/lib/push-triggers";


export const Route = createFileRoute("/_authenticated/app")({
  head: () => ({ meta: [{ title: "Inicio | Globero IA" }, { name: "description", content: "Tu entrenamiento de hoy, Readiness, nutrición y próxima competición." }, { property: "og:title", content: "Inicio | Globero IA" }, { property: "og:description", content: "Tu entrenamiento de hoy, Readiness, nutrición y próxima competición." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Dashboard
});

function Dashboard() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const sync = useServerFn(intervalsSyncActivities);
  const loadFn = useServerFn(getTrainingLoad);

  const profile = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle();
      return data;
    },
    enabled: !!user
  });

  const load = useQuery({
    queryKey: ["training_load", user?.id],
    queryFn: async () => {
      const res = await loadFn({ data: undefined });
      return res?.load ?? null;
    },
    enabled: !!user
  });

  const comps = useQuery({
    queryKey: ["competitions", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("competitions").select(COMPETITION_SUMMARY_COLUMNS).eq("user_id", user!.id).order("date", { ascending: true });
      return data ?? [];
    },
    enabled: !!user
  });

  const acts = useQuery({
    queryKey: ["recent_activities", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("intervals_activities").select("*").eq("user_id", user!.id).order("start_date", { ascending: false }).limit(60);
      return data ?? [];
    },
    enabled: !!user
  });

  const ftpTestFn = useServerFn(getFtpTestStatus);
  const ftpTest = useQuery({
    queryKey: ["ftp_test_status", user?.id],
    queryFn: () => ftpTestFn({ data: undefined } as any),
    enabled: !!user
  });



  // Notificaciones locales: entreno de hoy y pre-carrera
  useTodayPushTriggers();

  // Auto-sync Intervals.icu al abrir el dashboard (una vez cada 10 min)
  const autoSyncedRef = useRef(false);
  useEffect(() => {
    if (!user || !profile.data?.intervals_api_key || autoSyncedRef.current) return;
    const key = `intervals:lastSync:${user.id}`;
    const last = Number(localStorage.getItem(key) ?? 0);
    if (Date.now() - last < 10 * 60 * 1000) return;
    autoSyncedRef.current = true;
    localStorage.setItem(key, String(Date.now()));
    sync({ data: undefined }).
    then((res: any) => {
      qc.invalidateQueries({ queryKey: ["recent_activities"] });
      qc.invalidateQueries({ queryKey: ["intervals_activities"] });
      qc.invalidateQueries({ queryKey: ["training_load"] });
      void notifyActivitySync(user.id, res?.count ?? 0);
    }).
    catch(() => {});
  }, [user, profile.data?.intervals_api_key, sync, qc]);


  const handleDelete = async (id: string) => {
    if (!confirm(tr("¿Eliminar esta competición?"))) return;
    const { error } = await supabase.from("competitions").delete().eq("id", id);
    if (error) toast.error(error.message);else
    {
      toast.success(tr("Competición eliminada"));
      qc.invalidateQueries({ queryKey: ["competitions"] });
    }
  };

  const today = new Date();
  const todayISO = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(today);
  const upcoming = (comps.data ?? []).filter((c) => c.date >= todayISO);
  const next = upcoming[0];
  const daysToNext = next ? Math.ceil((new Date(next.date).getTime() - today.getTime()) / 86400000) : null;
  const isRaceDay = !!next && next.date === todayISO;

  // CTL/ATL/TSB unificado: mismo motor que usa el generador de entrenamientos
  const ctl = load.data?.ctl ?? 0;
  const atl = load.data?.atl ?? 0;
  const tsb = load.data?.tsb ?? 0;
  const form = interpretTSB(tsb);

  // Proyección de CTL el día de la competición (decaimiento exponencial 42 días sin carga añadida)
  const projectedCtl = next && daysToNext != null && daysToNext > 0 ?
  ctl * Math.exp(-daysToNext / 42) + Number(load.data?.avg_weekly_tss_3w ?? 0) / 7 * (1 - Math.exp(-daysToNext / 42)) :
  ctl;


  // Progreso del plan de carga: días transcurridos vs ventana de plan (90 días antes de la cita)
  const PLAN_WINDOW_DAYS = 90;
  const planProgress = next ?
  Math.max(0, Math.min(100, (PLAN_WINDOW_DAYS - (daysToNext ?? 0)) / PLAN_WINDOW_DAYS * 100)) :
  0;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-muted-foreground">{tr("Panel del ciclista")}</p>
        <h1 className="font-display text-4xl font-bold uppercase tracking-tight mt-1"> {tr("Hola,")} 
          <span className="text-primary italic">{profile.data?.full_name?.split(" ")[0] ?? "ciclista"}</span>
        </h1>
      </div>

      {isRaceDay && next &&
      <div className="rounded-xl border-2 border-primary bg-primary/10 p-6">
          <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-primary">{tr("Modo competición")}</p>
          <h2 className="font-display text-3xl font-bold uppercase tracking-tight mt-1">{tr("Hoy compites:")} {next.name}</h2>
          <div className="grid grid-cols-3 gap-3 mt-4 text-sm">
            <div><p className="text-muted-foreground text-xs">{tr("Distancia")}</p><p className="font-semibold">{next.distance_km} {tr("km")}</p></div>
            <div><p className="text-muted-foreground text-xs">{tr("Desnivel")}</p><p className="font-semibold">+{next.elevation_m} {tr("m")}</p></div>
            <div><p className="text-muted-foreground text-xs">{tr("Forma (TSB)")}</p><p className="font-semibold">{tsb.toFixed(0)}</p></div>
          </div>
          <Link to="/competiciones/$id" params={{ id: next.id }} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary"> {tr("Ver plan de carrera, nutrición y meteo")} 
          <ChevronRight className="size-4" />
          </Link>
        </div>
      }

      {ftpTest.data?.due &&
      <div className="rounded-xl border bg-surface p-4 flex items-start gap-3">
          <Timer className="size-4 text-primary mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">
              {ftpTest.data.overdue ? "Test de FTP/FC pendiente" : "Toca revisar tus umbrales"}
            </p>
            <p className="text-xs text-muted-foreground">
              {ftpTest.data.weeks_since == null ?
            "Aún no has registrado ningún test. Programa uno para ajustar tus zonas." :
            `Han pasado ${ftpTest.data.weeks_since} semanas desde tu último test. Recomendado cada 6-8 semanas.`}
            </p>
          </div>
          <Link to="/ftp-test" className="text-xs font-semibold text-primary shrink-0">{tr("Programar")}</Link>
        </div>
      }

      <MaintenanceAlertsBanner />

      <TodayPanel profile={profile.data} extra={<ConnectedDevicesCard profile={profile.data} />} beforeMenu={<>
        <Link to="/ftp-test" className="block bg-surface border rounded-3xl p-4 sm:p-5">
          <p className="flex items-center justify-between text-sm text-muted-foreground"><span>⚡ FTP</span><ChevronRight className="size-4" /></p>
          <p className="mt-2 font-display text-3xl sm:text-4xl font-bold">{profile.data?.ftp ?? "—"}<span className="ml-1 text-lg text-muted-foreground">W</span></p>
          <p className="mt-2 text-xs text-muted-foreground">{tr("Último test:")} {ftpTest.data?.weeks_since != null ? `${ftpTest.data.weeks_since} ${tr("semanas")}` : tr("Sin registrar")}</p>
        </Link>
        <Link to="/progreso" search={{ vista: undefined }} className="block bg-surface border rounded-3xl p-4 sm:p-5">
          <p className="flex items-center justify-between text-sm text-muted-foreground"><span>{tr("Forma (TSB)")}</span><ChevronRight className="size-4" /></p>
          <p className="mt-2 font-display text-3xl sm:text-4xl font-bold">{tsb > 0 ? "+" : ""}{tsb.toFixed(0)}</p>
          <p className="mt-2 text-xs text-muted-foreground">{form.title}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">{form.message}</p>
        </Link>
          {next &&
        <div className="col-span-2 flex flex-col bg-surface text-foreground border rounded-3xl p-5 sm:p-6">
              <div className="flex items-center justify-between mb-3">
                <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-muted-foreground flex items-center gap-2">
                  <Timer className="size-3.5 text-primary" /> {tr("Próxima competición")} 
            </p>
                <span className="text-[10px] font-mono uppercase tracking-widest text-primary">{format(new Date(next.date), "d MMM", { locale: ({ es, ca, fr, en: enGB, de } as const)[activeLang()] })}</span>
              </div>
              <Link to="/competiciones/$id" params={{ id: next.id }} className="flex min-w-0 items-center gap-2">
                <span className="min-w-0 truncate font-display text-xl sm:text-2xl font-bold tracking-tight">{next.name}</span>
                <ChevronRight className="size-5 shrink-0 text-primary" />
              </Link>
              <p className="mt-1 text-xs text-muted-foreground">{next.distance_km} {tr("km")} · +{next.elevation_m} {tr("m")}</p>
              <p className="font-display text-2xl font-bold mt-2">
                <span className="text-primary">{tr("⏱ Faltan")} {daysToNext}</span>
                <span className="text-2xl text-muted-foreground ml-2">{daysToNext === 1 ? "día" : "días"}</span>
              </p>
              <div className="mt-5">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">
                  <span>{tr("Plan de carga")}</span>
                  <span className="text-primary">{planProgress.toFixed(0)}%</span>
                </div>
                <div className="h-2 bg-accent-foreground/10 rounded-full overflow-hidden">
                  <div className="h-full bg-primary transition-all duration-500" style={{ width: `${planProgress}%` }} />
                </div>
              </div>
              <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mt-3"> {tr("CTL proyectado el día de la cita:")}
            <span className="text-primary">{projectedCtl.toFixed(0)}</span> {tr("(hoy")} {ctl.toFixed(0)})
              </p>
              <CompetitionElevation id={next.id} />
            </div>
        }

      </>} />

      <CoachBriefCard />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 [&>*]:min-w-0">
        <StatCard label={tr("Carga (CTL)")} value={ctl > 0 ? ctl.toFixed(0) : "—"} sub="42 días" icon={Flame} />
        <StatCard label={tr("Fatiga (ATL)")} value={atl.toFixed(0)} sub="7 días" icon={Heart} />
        <StatCard label={tr("Actividades")} value={String(acts.data?.length ?? 0)} sub="últimas sincronizadas" icon={Activity} />
        <StatCard label={tr("Competiciones")} value={String(comps.data?.length ?? 0)} sub="totales" icon={Bike} />
      </div>

      {/* Competitions list */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-2xl font-bold uppercase tracking-tight">{tr("Salidas programadas")}</h2>
          <Link to="/competiciones" className="text-xs font-medium text-primary hover:underline flex items-center gap-1">
            <Plus className="size-4" /> {tr("Nueva")} 
          </Link>
        </div>
        {comps.isLoading ?
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) =>
          <div key={i} className="bg-surface border rounded-xl p-5 space-y-3">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-6 w-3/4" />
                <div className="grid grid-cols-3 gap-3 pt-3 border-t">
                  <Skeleton className="h-8" /><Skeleton className="h-8" /><Skeleton className="h-8" />
                </div>
                <Skeleton className="h-4 w-1/2" />
              </div>
          )}
          </div> :
        upcoming.length === 0 ?
        <div className="border-2 border-dashed rounded-xl p-12 text-center">
            <p className="text-sm text-muted-foreground mb-3">{tr("No hay próximas salidas programadas.")}</p>
            <Link to="/competiciones" className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-semibold">
              <Plus className="size-4" /> {tr("Crear primera ruta")} 
          </Link>
          </div> :

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {upcoming.map((c) =>
          <div key={c.id} className="group bg-surface border rounded-xl p-5 hover:border-primary/50 transition-colors">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-mono uppercase tracking-widest text-primary">
                      {format(new Date(c.date), "d MMM yyyy", { locale: ({ es, ca, fr, en: enGB, de } as const)[activeLang()] })}
                    </p>
                    <h3 className="font-display text-xl font-bold uppercase truncate mt-0.5">{c.name}</h3>
                  </div>
                  <button onClick={() => handleDelete(c.id)} className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive p-1 transition-opacity">
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-3 text-xs border-t pt-3">
                  <div><p className="text-muted-foreground">{tr("Distancia")}</p><p className="font-semibold">{c.distance_km}{tr("km")}</p></div>
                  <div><p className="text-muted-foreground">{tr("Desnivel")}</p><p className="font-semibold">+{c.elevation_m}{tr("m")}</p></div>
                  <div><p className="text-muted-foreground">{tr("Tipo")}</p><p className="font-semibold capitalize">{c.type}</p></div>
                </div>
                <Link to="/competiciones/$id" params={{ id: c.id }} className="mt-4 flex items-center justify-between text-xs font-semibold text-primary"> {tr("Ver plan completo")} 
              <ChevronRight className="size-4" />
                </Link>
              </div>
          )}
          </div>
        }
      </section>
    </div>);

}

function StatCard({ label, value, sub, icon: Icon, accent }: any) {
  return (
    <div className={`rounded-xl p-4 border ${accent ? "bg-accent text-accent-foreground border-accent" : "bg-surface"}`}>
      <div className="flex items-center justify-between mb-2">
        <p className={`text-[10px] font-mono uppercase tracking-widest ${accent ? "text-accent-foreground/60" : "text-muted-foreground"}`}>{label}</p>
        <Icon className={`size-4 ${accent ? "text-primary" : "text-muted-foreground"}`} />
      </div>
      <p className="font-display text-2xl font-bold truncate">{value}</p>
      <p className={`text-[10px] mt-0.5 ${accent ? "text-accent-foreground/60" : "text-muted-foreground"}`}>{sub}</p>
    </div>);

}

function interpretTSB(tsb: number): {level: "green" | "yellow" | "red";title: string;message: string;} {
  if (tsb >= 5) return { level: "green", title: tr("Frescura óptima"), message: tr("Estás descansado y listo para competir. Aprovecha.") };
  if (tsb >= -10) return { level: "yellow", title: tr("Carga equilibrada"), message: tr("Buen punto de entrenamiento, mantén ritmo y cuida descansos.") };
  return { level: "red", title: tr("Sobrecarga: descansa"), message: tr("Fatiga alta. Reduce intensidad y prioriza recuperación esta semana.") };
}
