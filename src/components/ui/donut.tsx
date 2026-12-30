import { useId, type ReactNode } from "react";

export interface DonutSegment { value: number; color?: string }

/** SVG ring: one segment with `total` draws progress, several draw a distribution. */
export function Donut({ segments, total, size = 120, stroke = 12, gradient, children, className }: {
  segments: DonutSegment[]; total?: number; size?: number; stroke?: number; gradient?: boolean; children?: ReactNode; className?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const sum = total ?? segments.reduce((a, s) => a + Math.max(0, s.value), 0);
  let offset = 0;
  return (
    <div className={`relative shrink-0 ${className ?? ""}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        {gradient &&
        <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--primary)" />
              <stop offset="55%" stopColor="var(--primary-glow)" />
              <stop offset="100%" stopColor="var(--brand)" />
            </linearGradient>
          </defs>
        }
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} />
        {sum > 0 && segments.map((s, i) => {
          const len = c * Math.min(1, Math.max(0, s.value) / sum);
          const el =
          <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={gradient ? `url(#${id})` : s.color ?? "var(--primary)"} strokeWidth={stroke}
          strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset}
          strokeLinecap={segments.length === 1 ? "round" : "butt"} />;
          offset += len;
          return len > 0 ? el : null;
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>);
}
