"use client";

import React, { useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type Series = {
  id: string;
  label: string;
  color: string;
  dashed?: boolean;
  emphasis?: boolean;
  points: { x: number; y: number | null }[];
};

export const fmtNum = (v: number, digits = 3) => {
  if (v >= 1000) return `${Math.round(v).toLocaleString("en-US")}`;
  if (v >= 100) return v.toFixed(0);
  if (v >= 10) return v.toFixed(1);
  if (v >= 1) return v.toFixed(2).replace(/\.?0+$/, "");
  return v.toPrecision(digits).replace(/\.?0+$/, "");
};

/** Hover-able line chart: crosshair, tooltip sorted by value, legend that toggles series, log or linear y. */
export function LineChart({
  series,
  xTicks,
  xLabel,
  yUnit,
  scale,
  height = 380,
}: {
  series: Series[];
  xTicks: number[];
  xLabel: string;
  yUnit: string;
  scale: "log" | "linear";
  height?: number;
}) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const W = 880, H = height, L = 64, R = 110, T = 20, B = 48;

  const visible = series.filter((s) => !hidden.has(s.id));
  const ys = visible.flatMap((s) => s.points.map((p) => p.y).filter((v): v is number => v !== null));
  const maxY = Math.max(1, ...ys);
  const minY = Math.min(...ys, maxY);

  const { y, ticks } = useMemo(() => {
    if (scale === "log") {
      const lo = Math.pow(10, Math.floor(Math.log10(Math.max(minY, 0.0001))));
      const hi = Math.pow(10, Math.ceil(Math.log10(maxY)));
      const t: number[] = [];
      for (let v = lo; v <= hi * 1.0001; v *= 10) t.push(v);
      return {
        y: (v: number) => T + (1 - (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * (H - T - B),
        ticks: t,
      };
    }
    const step = Math.pow(10, Math.floor(Math.log10(maxY)));
    const hi = Math.ceil(maxY / step) * step;
    const t: number[] = [];
    for (let v = 0; v <= hi + 1e-9; v += hi / 5) t.push(v);
    return { y: (v: number) => T + (1 - v / hi) * (H - T - B), ticks: t };
  }, [scale, minY, maxY, H]);

  const xmin = Math.min(...xTicks), xmax = Math.max(...xTicks);
  const useLogX = xmax / xmin >= 4;
  const x = (v: number) =>
    L + (useLogX ? (Math.log2(v) - Math.log2(xmin)) / (Math.log2(xmax) - Math.log2(xmin)) : (v - xmin) / (xmax - xmin)) * (W - L - R);

  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = xTicks[0], d = Infinity;
    for (const t of xTicks) {
      const dd = Math.abs(x(t) - px);
      if (dd < d) { d = dd; best = t; }
    }
    setHover(best);
  };

  const rows = hover === null ? [] : visible
    .map((s) => ({ s, v: s.points.find((p) => p.x === hover)?.y ?? null }))
    .filter((r): r is { s: Series; v: number } => r.v !== null)
    .sort((a, b) => b.v - a.v);

  const tipLeft = hover !== null && x(hover) > W * 0.62;

  return (
    <div>
      <div className="relative">
        <svg
          ref={ref}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto touch-none select-none"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label={`${yUnit} against ${xLabel}`}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.06)" />
              <text x={L - 10} y={y(t) + 4} textAnchor="end" className="fill-white/40 font-mono" fontSize="11">
                {fmtNum(t)}
              </text>
            </g>
          ))}
          <text x={4} y={T - 6} textAnchor="start" className="fill-white/30 font-mono" fontSize="10">{yUnit}</text>
          {xTicks.map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={H - B} y2={H - B + 5} stroke="rgba(255,255,255,0.25)" />
              <text x={x(t)} y={H - B + 20} textAnchor="middle" className="fill-white/45 font-mono" fontSize="11">{t}</text>
            </g>
          ))}
          <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" className="fill-white/25 font-mono" fontSize="10">
            {xLabel.toUpperCase()}
          </text>

          {hover !== null && (
            <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="rgba(56,189,248,0.35)" strokeDasharray="3 3" />
          )}

          {visible.map((s) => {
            const pts = s.points.filter((p): p is { x: number; y: number } => p.y !== null);
            const d = pts.map((p, i) => `${i ? "L" : "M"}${x(p.x)},${y(p.y)}`).join(" ");
            const last = pts[pts.length - 1];
            return (
              <g key={s.id}>
                <path d={d} fill="none" stroke={s.color} strokeWidth={s.emphasis ? 2.75 : 1.75} strokeDasharray={s.dashed ? "5 5" : undefined} strokeLinejoin="round" opacity={s.dashed ? 0.6 : 1} />
                {pts.map((p) => (
                  <circle key={p.x} cx={x(p.x)} cy={y(p.y)} r={hover === p.x ? 5 : s.emphasis ? 3.5 : 2.5} fill={s.color} opacity={s.dashed ? 0.7 : 1} />
                ))}
                {last && (
                  <text x={x(last.x) + 10} y={y(last.y) + 4} className="font-mono" fontSize="11" fill={s.color}>
                    {fmtNum(last.y)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {hover !== null && rows.length > 0 && (
          <div
            className="pointer-events-none absolute top-3 z-10 min-w-[230px] rounded-md border border-white/10 bg-black/90 backdrop-blur px-3.5 py-3 shadow-xl"
            style={tipLeft ? { right: `${(1 - (x(hover) - 14) / W) * 100}%` } : { left: `${((x(hover) + 14) / W) * 100}%` }}
          >
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/35 mb-2">
              {hover} {xLabel}
            </div>
            {rows.map(({ s, v }) => (
              <div key={s.id} className="flex items-center justify-between gap-5 py-0.5 font-mono text-[12px]">
                <span className="flex items-center gap-2 text-white/60">
                  <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                  {s.label}
                </span>
                <span className="text-white tabular-nums">{fmtNum(v)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {[...series].sort((a, b) => (b.points[b.points.length - 1]?.y ?? 0) - (a.points[a.points.length - 1]?.y ?? 0)).map((s) => {
          const off = hidden.has(s.id);
          return (
            <button
              key={s.id}
              onClick={() => setHidden((h) => { const n = new Set(h); off ? n.delete(s.id) : n.add(s.id); return n; })}
              className={cn(
                "flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[11px] transition-colors",
                off ? "border-white/10 text-white/25" : "border-white/15 text-white/75 hover:border-white/30",
              )}
              aria-pressed={!off}
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: off ? "transparent" : s.color, border: `1.5px solid ${s.color}` }} />
              {s.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export type Bar = { label: string; value: number; color: string; note?: string; muted?: boolean };

/** Horizontal bars with the value at the end of each bar; optional log axis. */
export function BarList({
  bars,
  unit,
  scale = "linear",
  format = fmtNum,
  fixedMax,
  lowerIsBetter = false,
}: {
  bars: Bar[];
  unit: string;
  scale?: "log" | "linear";
  format?: (v: number) => string;
  fixedMax?: number;
  /** Latency-style charts: the smallest value is the best and goes on top. Default: the largest does. */
  lowerIsBetter?: boolean;
}) {
  // Every ranked chart is ordered by its data, best first; callers never order bars by hand.
  bars = [...bars].sort((a, b) => (lowerIsBetter ? a.value - b.value : b.value - a.value));
  const max = fixedMax ?? Math.max(...bars.map((b) => b.value));
  const min = Math.min(...bars.map((b) => b.value));
  const w = (v: number) => {
    if (scale === "log") {
      const lo = Math.log10(min) - 0.6;
      return Math.max(2, ((Math.log10(v) - lo) / (Math.log10(max) - lo)) * 100);
    }
    return Math.max(0.5, (v / max) * 100);
  };
  return (
    <div className="space-y-3">
      {bars.map((b) => (
        <div key={b.label} className="grid grid-cols-[minmax(120px,240px)_1fr_auto] items-center gap-4">
          <div className={cn("font-mono text-[12px] leading-tight", b.muted ? "text-white/40" : "text-white/75")}>{b.label}</div>
          <div className="relative h-6 bg-white/[0.03] rounded-sm overflow-hidden">
            <div className="absolute inset-y-0 left-0 rounded-sm transition-[width] duration-500" style={{ width: `${w(b.value)}%`, background: b.color, opacity: b.muted ? 0.45 : 1 }} />
          </div>
          <div className="font-mono text-[12px] tabular-nums text-white w-[7.5rem] text-right">
            {format(b.value)} <span className="text-white/35">{unit}</span>
            {b.note && <div className="text-[10px] text-[#38bdf8]">{b.note}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Before/after rows: bars from zero to the mean, whisker for the min-max over three rounds. Each row has its own scale. */
export function RangeRows({ rows }: { rows: { path: string; before: [number, number]; after: [number, number] }[] }) {
  const mean = (a: [number, number]) => (a[0] + a[1]) / 2;
  const Bar = ({ r, color, label, max }: { r: [number, number]; color: string; label: string; max: number }) => (
    <div className="relative h-4" title={`${label}: ${r[0]} to ${r[1]} µs`}>
      <div className="absolute inset-y-0 left-0 rounded-sm" style={{ width: `${(mean(r) / max) * 100}%`, background: color }} />
      <div className="absolute top-1/2 h-px bg-white/80" style={{ left: `${(r[0] / max) * 100}%`, width: `${((r[1] - r[0]) / max) * 100}%` }} />
      <div className="absolute top-[3px] bottom-[3px] w-px bg-white/80" style={{ left: `${(r[0] / max) * 100}%` }} />
      <div className="absolute top-[3px] bottom-[3px] w-px bg-white/80" style={{ left: `${(r[1] / max) * 100}%` }} />
    </div>
  );
  return (
    <div>
      <div className="hidden md:grid grid-cols-[220px_1fr_190px] gap-6 pb-3 border-b border-white/[0.07] font-mono text-[10px] uppercase tracking-[0.16em] text-white/30">
        <div>path</div><div>time (µs), bar = mean, line = min to max</div><div className="text-right">without → with</div>
      </div>
      {rows.map((r) => {
        const max = Math.max(r.before[1], r.after[1]) * 1.1;
        const delta = ((mean(r.after) - mean(r.before)) / mean(r.before)) * 100;
        const overlap = r.after[0] <= r.before[1] && r.before[0] <= r.after[1];
        return (
          <div key={r.path} className="grid md:grid-cols-[220px_1fr_190px] gap-x-6 gap-y-2 items-center py-4 border-b border-white/[0.05]">
            <div className="font-mono text-[13px] text-white/80">{r.path}</div>
            <div className="space-y-1.5">
              <Bar max={max} r={r.before} color="rgba(255,255,255,0.28)" label="before" />
              <Bar max={max} r={r.after} color="#38bdf8" label="after" />
            </div>
            <div className="md:text-right font-mono text-[12px]">
              <div className="text-white/75 tabular-nums">{fmtNum(mean(r.before))} → {fmtNum(mean(r.after))}</div>
              <div className={overlap ? "text-white/35" : "text-[#38bdf8]"}>{overlap ? "no measurable change" : `${delta.toFixed(1)} % (ranges do not overlap)`}</div>
            </div>
          </div>
        );
      })}
      <div className="flex gap-6 font-mono text-[11px] text-white/45 pt-4">
        <span className="flex items-center gap-2"><span className="w-4 h-2.5 rounded-sm bg-white/30" /> without</span>
        <span className="flex items-center gap-2"><span className="w-4 h-2.5 rounded-sm bg-[#38bdf8]" /> with</span>
      </div>
    </div>
  );
}

const MAXES = { current: 1 };
