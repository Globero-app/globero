import { useId, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { elevationProfile, parseGpx, simplifyTrack } from "@/lib/gpx";

/** Perfil de altimetría compacto de una competición con GPX; no muestra nada si no hay elevación. */
export function CompetitionElevation({ id }: { id: string }) {
  const gradientId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const q = useQuery({
    queryKey: ["competitions", "gpx", id],
    queryFn: async () => {
      const { data } = await supabase.from("competitions").select("gpx_data").eq("id", id).maybeSingle();
      return data?.gpx_data ?? null;
    },
    staleTime: 10 * 60_000
  });
  const shape = useMemo(() => {
    if (!q.data) return null;
    const profile = elevationProfile(simplifyTrack(parseGpx(q.data).points, 160)).filter((p) => p.elevation != null);
    const maxKm = profile[profile.length - 1]?.km ?? 0;
    if (profile.length < 2 || maxKm <= 0) return null;
    const elevations = profile.map((p) => p.elevation as number);
    const min = Math.min(...elevations), max = Math.max(...elevations);
    const span = Math.max(1, max - min);
    const line = profile.map((p) => `${(p.km / maxKm * 300).toFixed(1)},${(56 - ((p.elevation as number) - min) / span * 50).toFixed(1)}`).join(" L");
    return { line: `M${line}`, area: `M0,60 L${line} L300,60 Z`, min: Math.round(min), max: Math.round(max) };
  }, [q.data]);
  if (!shape) return null;
  return (
    <div className="mt-4 flex items-stretch gap-2" data-testid="competition-elevation">
      <svg viewBox="0 0 300 60" preserveAspectRatio="none" className="h-16 min-w-0 flex-1" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary-glow)" stopOpacity="0.7" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        <path d={shape.area} fill={`url(#${gradientId})`} />
        <path d={shape.line} fill="none" stroke="var(--primary-glow)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="flex shrink-0 flex-col justify-between text-[10px] font-mono opacity-70">
        <span>{shape.max} m</span>
        <span>{shape.min} m</span>
      </div>
    </div>);
}
