import { useState, type ReactNode } from "react";
import { format } from "date-fns";
import { ca, de, enGB, es, fr } from "date-fns/locale";
import { Download, Eye, FileDown } from "lucide-react";
import { toast } from "sonner";
import { activeLang, tr } from "@/lib/i18n";
import { downloadFit, type FitWorkout, type FitWorkoutStep } from "@/lib/fit-writer";
import { downloadZwo, type ZwoStep, type ZwoWorkout } from "@/lib/zwo-writer";
import { workoutPowerSteps } from "@/lib/workout-power";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { WorkoutIntervalsChart } from "./WorkoutIntervalsChart";
import { durationLabel, sessionTone } from "./CompactWorkoutList";
import type { ZoneRefs } from "./WorkoutCard";

const LOCALES = { es, ca, fr, en: enGB, de } as const;

function dayName(value: unknown) {
  if (!value) return "";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return "";
  const label = format(date, "EEEE", { locale: LOCALES[activeLang()] });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function FeaturedWorkoutCard({ w, ftp, refs, renderWorkout }: {
  w: any;
  ftp: number;
  refs: ZoneRefs;
  renderWorkout: (workout: any) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const isIndoor = w.bike_type === "rodillo" || !!w.plan?.indoor;
  const plan = { ...(w.plan ?? {}), steps: workoutPowerSteps(w.plan?.steps ?? [], isIndoor) };
  const name = plan.title ?? plan.name ?? w.training_type ?? tr("Entrenamiento");
  const day = dayName(plan.scheduled_date ?? w.created_at);
  const type = plan.session_goal ?? w.training_type ?? tr("Entrenamiento");
  const tss = Number(w.planned_tss);

  const handleDownloadFit = () => {
    const fit: FitWorkout = {
      name: plan.name ?? "Workout",
      sport: "cycling",
      indoor: isIndoor,
      steps: (plan.steps ?? []).map((s: any): FitWorkoutStep => ({
        name: s.name,
        duration_type: s.duration_type === "open" ? "open" : "time",
        duration_value: s.duration_seconds,
        target: s.target,
        target_low: s.target_low ?? 0,
        target_high: s.target_high ?? 0,
        intensity: s.intensity,
      })),
    };
    const safe = (plan.name || "entrenamiento").replace(/[^a-zA-Z0-9_-]/g, "_");
    downloadFit(fit, `${safe}_${w.id.slice(0, 6)}.fit`);
    toast.success(tr("Archivo .FIT descargado"));
  };

  const handleDownloadZwo = () => {
    const zwo: ZwoWorkout = {
      name: plan.title ?? plan.name ?? "Workout",
      description: plan.summary ?? "",
      author: "Globero",
      steps: (plan.steps ?? []).map((s: any): ZwoStep => ({
        name: s.name,
        description: s.description,
        duration_type: s.duration_type === "open" ? "open" : "time",
        duration_seconds: s.duration_seconds,
        target: s.target,
        target_low: s.target_low ?? 0,
        target_high: s.target_high ?? 0,
        intensity: s.intensity,
      })),
    };
    const safe = (plan.name || "entrenamiento").replace(/[^a-zA-Z0-9_-]/g, "_");
    downloadZwo(zwo, ftp, `${safe}_${w.id.slice(0, 6)}.zwo`);
    toast.success(`${tr("Archivo .ZWO descargado")} (FTP ${ftp}W)`);
  };

  return (
    <>
      <section className="rounded-3xl border bg-surface p-4 sm:p-5" data-testid="featured-workout">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold leading-tight sm:text-2xl">{day ? `${day} · ` : ""}{name}</h2>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              {durationLabel(w.duration_minutes)}
              {w.planned_tss != null && Number.isFinite(tss) ? ` · TSS ${Math.round(tss)}` : ""}
            </p>
          </div>
          <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold sm:text-xs ${sessionTone(w)}`} data-testid="featured-workout-type">
            {type}
          </span>
        </div>

        <WorkoutIntervalsChart steps={plan.steps} refs={refs} expanded />

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" className="h-10 min-w-0 px-2 text-xs sm:text-sm" onClick={handleDownloadZwo}>
            <FileDown /> {tr("Descargar .zwo")}
          </Button>
          <Button type="button" variant="outline" className="h-10 min-w-0 px-2 text-xs sm:text-sm" onClick={handleDownloadFit}>
            <Download /> {tr("Descargar .fit")}
          </Button>
        </div>
        <button
          type="button"
          className="mx-auto mt-3 flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          <Eye className="size-3.5" /> {tr("Ver detalle")}
        </button>
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] w-[calc(100vw-1rem)] max-w-3xl overflow-y-auto rounded-3xl p-3 sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-display text-xl uppercase">{name}</DialogTitle>
            <DialogDescription>{durationLabel(w.duration_minutes)}{w.planned_tss != null && Number.isFinite(tss) ? ` · TSS ${Math.round(tss)}` : ""}</DialogDescription>
          </DialogHeader>
          {renderWorkout(w)}
        </DialogContent>
      </Dialog>
    </>
  );
}
