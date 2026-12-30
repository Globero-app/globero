import { Link } from "@tanstack/react-router";
import { ChevronRight, Link2 } from "lucide-react";
import { tr } from "@/lib/i18n";
import { userConnections } from "@/lib/user-connections";
import garminLogo from "@/assets/conn-garmin.jpg.asset.json";
import wahooLogo from "@/assets/conn-wahoo.png.asset.json";
import hammerheadLogo from "@/assets/conn-hammerhead.jpg.asset.json";
import intervalsLogo from "@/assets/conn-intervals.png.asset.json";
import stravaLogo from "@/assets/conn-strava.png.asset.json";

const LOGOS: Record<string, string> = {
  garmin: garminLogo.url, wahoo: wahooLogo.url, hammerhead: hammerheadLogo.url, intervals: intervalsLogo.url, strava: stravaLogo.url,
};

/** Inicio: servicios y ciclocomputadores ya conectados en Ajustes. */
export function ConnectedDevicesCard({ profile }: { profile: Record<string, unknown> | null | undefined }) {
  const connected = userConnections(profile ?? null).filter((c) => c.connected && LOGOS[c.id]);
  return (
    <Link to="/ajustes" className="block h-full bg-surface border rounded-2xl p-5 hover:border-primary/50 transition-colors" data-testid="connected-devices">
      <p className="text-[10px] font-mono uppercase tracking-[0.15em] text-muted-foreground flex items-start gap-2">
        <Link2 className="size-3.5 shrink-0 text-primary" /> <span className="min-w-0 flex-1">{tr("Dispositivos conectados")}</span>
        <ChevronRight className="size-4 shrink-0" />
      </p>
      {connected.length === 0 ?
      <p className="mt-3 text-sm text-muted-foreground">{tr("Aún no has conectado ningún dispositivo.")} <span className="font-semibold text-primary">{tr("Conectar")}</span></p> :
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-3">
          {connected.map((c) =>
        <li key={c.id} className="flex w-14 flex-col items-center gap-1.5 text-center">
              <span className="relative size-11">
                <img src={LOGOS[c.id]} alt="" loading="lazy" className="size-11 rounded-full border border-border bg-background object-contain" />
                <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-emerald-400 ring-2 ring-background" />
              </span>
              <span className="w-full truncate text-[11px] font-semibold">{c.label.replace(".icu", "")}</span>
            </li>
        )}
        </ul>
      }
    </Link>);
}
