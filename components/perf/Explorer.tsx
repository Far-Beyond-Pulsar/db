"use client";

import React, { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { BarList, LineChart, RangeRows, fmtNum, type Series } from "./charts";
import {
  BACKENDS, BULK, BULK_ENGINES, EXISTING_RANGES, HEADLINES, HOT, LATENCY, LIMITS, MACHINE, REPLICATION_NS, SCALING,
  type BackendId,
} from "@/lib/benchmarks";

const TABS = [
  { id: "writes", label: "Concurrent writes" },
  { id: "latency", label: "Frame latency" },
  { id: "bulk", label: "Bulk pass (fair)" },
  { id: "existing", label: "Existing code" },
  { id: "replication", label: "Replication" },
  { id: "limits", label: "Where it loses" },
] as const;
type TabId = (typeof TABS)[number]["id"];

function Note({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-[12px] leading-relaxed text-white/50">{children}</p>;
}

function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[]; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/30">{label}</span>
      <div className="inline-flex rounded-md border border-white/10 p-0.5">
        {options.map((o) => (
          <button
            key={o.id}
            onClick={() => onChange(o.id)}
            className={cn("px-3 py-1 rounded font-mono text-[11px] transition-colors", value === o.id ? "bg-[#0ea5e9]/20 text-[#7dd3fc]" : "text-white/45 hover:text-white/80")}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Stat({ value, unit, label, sub }: { value: string; unit: string; label: string; sub?: string }) {
  return (
    <div className="border border-white/[0.07] bg-white/[0.015] p-5">
      <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/35">{label}</div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-3xl font-bold tracking-tight tabular-nums">{value}</span>
        <span className="font-mono text-[12px] text-[#38bdf8]">{unit}</span>
      </div>
      {sub && <div className="mt-1 font-mono text-[11px] text-white/35">{sub}</div>}
    </div>
  );
}

function Writes() {
  const [mode, setMode] = useState<"disjoint" | "hot">("disjoint");
  const [scale, setScale] = useState<"log" | "linear">("log");
  const data = mode === "disjoint" ? SCALING : HOT;
  const series: Series[] = BACKENDS.map((b) => ({
    id: b.id, label: b.label, color: b.color, dashed: b.id === "raw", emphasis: b.id === "shared",
    points: data.map((d) => ({ x: d.writers, y: d.values[b.id as BackendId] })),
  }));
  const last = data[data.length - 1];
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <Seg label="rows" value={mode} onChange={setMode} options={[{ id: "disjoint", label: "each writer owns its rows" }, { id: "hot", label: "all hit one row" }]} />
        <Seg label="y axis" value={scale} onChange={setScale} options={[{ id: "log", label: "log" }, { id: "linear", label: "linear" }]} />
      </div>
      <LineChart series={series} xTicks={data.map((d) => d.writers)} xLabel="writer threads" yUnit="M writes / s" scale={scale} />
      <div className="grid sm:grid-cols-3 gap-3">
        <Stat value={`${fmtNum(last.values.shared / last.values.before)}×`} unit="vs exclusive lock" label={`shared access, ${last.writers} threads`} sub={`${last.values.shared}M against ${last.values.before}M writes/s`} />
        <Stat value={`${fmtNum(last.values.shared / last.values.bevy)}×`} unit="vs bevy + lock" label="same workload" sub={`bevy_ecs behind RwLock<World>: ${last.values.bevy}M`} />
        <Stat value={`${fmtNum(last.values.raw / last.values.shared)}×`} unit="below raw" label="a seqlock array, no ECS" sub={`${last.values.raw}M: the ceiling for this technique`} />
      </div>
      <Note>
        {mode === "disjoint"
          ? "Each writer overwrites its own entities while a reader checks every value and a frame thread takes exclusive access every 250 µs. A lock-wrapped world gets slower with more writers; the shared path scales until it meets the hardware."
          : "All writers hit one entity, one cache line. A contention test, not a scaling test: one cache line is the limit for every approach."}{" "}
        No torn reads or lost writes in any cell.
      </Note>
    </div>
  );
}

function Latency() {
  const color = (id: string) => BACKENDS.find((b) => b.id === id)!.color;
  const label = (id: string) => BACKENDS.find((b) => b.id === id)!.label;
  const by = LATENCY.find((l) => l.id === "before")!;
  const sh = LATENCY.find((l) => l.id === "shared")!;
  const H = ({ children }: { children: React.ReactNode }) => (
    <h4 className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/45 mb-4">{children}</h4>
  );
  return (
    <div className="space-y-10">
      <Note>
        At 8 writers on disjoint rows, while a frame thread takes the world exclusively every 250 µs. The renderer
        wait is the time that thread waits to get in. {MACHINE.note}
      </Note>
      <div>
        <H>Frame wait, median · lower is better</H>
        <BarList lowerIsBetter unit="µs" bars={LATENCY.map((l) => ({ label: label(l.id), value: l.waitP50, color: color(l.id), note: l.id === "shared" ? `${fmtNum(by.waitP50 / l.waitP50)}× lower` : undefined }))} />
      </div>
      <div>
        <H>Frame wait, 99th percentile · min to max over 3 runs, bar = worst</H>
        <BarList lowerIsBetter unit="µs" bars={LATENCY.map((l) => ({ label: label(l.id), value: l.waitP99[1], color: color(l.id), note: `${fmtNum(l.waitP99[0])} to ${fmtNum(l.waitP99[1])}` }))} />
        <p className="mt-3 font-mono text-[11px] text-white/35">Tails move with desktop load; compare the medians.</p>
      </div>
      <div>
        <H>One write, 99th percentile · log axis</H>
        <BarList lowerIsBetter scale="log" unit="µs" bars={LATENCY.map((l) => ({ label: label(l.id), value: l.writeP99 / 1000, color: color(l.id), note: l.id === "shared" ? `${fmtNum(by.writeP99 / sh.writeP99)}× lower` : undefined }))} />
      </div>
      <div>
        <H>Reads by an observer thread at the same time · log axis</H>
        <BarList scale="log" unit="M/s" bars={LATENCY.map((l) => ({ label: label(l.id), value: l.observer, color: color(l.id) }))} />
      </div>
    </div>
  );
}

function Bulk() {
  const [threads, setThreads] = useState(8);
  const [view, setView] = useState<"bars" | "lines">("bars");
  const row = BULK.find((b) => b.threads === threads)!;
  const bars = BULK_ENGINES.filter((en) => en.id !== "sceneHandle" && en.id !== "sceneShared").map((en) => ({
    label: en.label,
    color: en.color,
    value: row.values[en.id],
    note: en.parallel ? `${threads} thread${threads > 1 ? "s" : ""}` : "1 thread",
  })).sort((x, y) => y.value - x.value);
  const series: Series[] = BULK_ENGINES.filter((en) => en.id !== "sceneHandle" && en.id !== "sceneShared").map((en) => ({
    id: en.id,
    label: en.label,
    color: en.color,
    dashed: !en.parallel,
    emphasis: en.id.startsWith("scene"),
    points: BULK.map((bk) => ({ x: bk.threads, y: bk.values[en.id] })),
  }));
  const others = BULK_ENGINES.filter((en) => en.parallel && en.id !== "sceneShared" && en.id !== "scenePar");
  const bestOther = Math.max(...others.map((en) => row.values[en.id]));
  return (
    <div className="space-y-8">
      <Note>
        The other half of a fair comparison. One pass overwrites a 32-byte component on 1 000 000 entities, as parallel
        as each engine allows: the case scheduler-based ECSs are built for. Each engine is used the way its own
        documentation does this job. Concurrent writes from outside a scheduler (first tab) is a different job. The
        data fits in cache, so the single-thread figures are close to one another.
      </Note>
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <Seg label="threads" value={String(threads) as "1"} onChange={(v) => setThreads(Number(v))} options={BULK.map((bk) => ({ id: String(bk.threads) as "1", label: String(bk.threads) }))} />
        <Seg label="view" value={view} onChange={setView} options={[{ id: "bars", label: "ranked bars" }, { id: "lines", label: "scaling lines" }]} />
      </div>
      {view === "bars" ? (
        <>
          <BarList bars={bars} unit="M/s" />
          <p className="mt-4 font-mono text-[11px] leading-relaxed text-white/35">
            Not ranked here, because they do a different job: SceneDB shared writes ({row.values.sceneShared}M/s) are for threads outside a scheduler writing single rows by handle, and get_mut by handle ({row.values.sceneHandle}M/s) is random access. Neither is a bulk pass; see the first tab.
          </p>
        </>
      ) : (
        <LineChart series={series} xTicks={BULK.map((bk) => bk.threads)} xLabel="threads" yUnit="M entities / s" scale="linear" height={360} />
      )}
      <div className="grid sm:grid-cols-3 gap-3">
        <Stat value={`${fmtNum(row.values.sceneQuery / row.values.bevy1)}×`} unit="vs bevy iter_mut" label="SceneDB query, 1 thread" sub="single-thread column walk" />
        <Stat value={`${fmtNum(row.values.scenePar / bestOther)}×`} unit="vs best parallel" label={`SceneDB par_for_each, ${threads} thread${threads > 1 ? "s" : ""}`} sub={`best of the others: ${fmtNum(bestOther)}M`} />
        <Stat value={`${fmtNum(row.values.scenePar / row.values.bevyN)}×`} unit="vs bevy par_iter_mut" label={`SceneDB par_for_each, ${threads} thread${threads > 1 ? "s" : ""}`} sub={`${row.values.scenePar}M against ${row.values.bevyN}M entities/s`} />
      </div>
    </div>
  );
}

function Existing() {
  return (
    <div className="space-y-8">
      <Note>
        The same benchmark binary built on the base commit and on the shared-access branch, alternated over three rounds.
        Code that does not use the new calls pays for one empty cell on the world and nothing on rows, columns or slots.
        Each row has its own scale.
      </Note>
      <RangeRows rows={EXISTING_RANGES} />
    </div>
  );
}

function Replication() {
  const groups = [
    { id: "codec", title: "Field codec", color: "#38bdf8" },
    { id: "delta", title: "Apply a delta", color: "#0ea5e9" },
    { id: "snapshot", title: "Capture a full snapshot", color: "#7dd3fc" },
  ];
  const fmt = (ns: number) => (ns >= 1e6 ? `${fmtNum(ns / 1e6)} ms` : ns >= 1e3 ? `${fmtNum(ns / 1e3)} µs` : `${fmtNum(ns)} ns`);
  return (
    <div className="space-y-9">
      <Note>
        Criterion medians from <span className="text-[#7dd3fc]">replication_bench</span> (same machine and day as the rest). A
        reference point, not a CI gate: shared runners are too noisy to fail a build on wall-clock time. Log axis.
      </Note>
      <BarList
        lowerIsBetter
        scale="log"
        unit=""
        format={(v) => fmt(v)}
        bars={groups.flatMap((g) => REPLICATION_NS.filter((r) => r.group === g.id).map((r) => ({ label: r.name, value: r.ns, color: g.color })))}
      />
      <div className="grid sm:grid-cols-3 gap-3">
        <Stat value="16.8" unit="ns / entity" label="delta apply at 10 000" sub="16.7 µs at 1 000: it scales linearly" />
        <Stat value="119" unit="ns / entity" label="snapshot at 10 000" sub="full state capture for a join or resync" />
        <Stat value="1.1" unit="ns" label="decode a Pod f32x3" sub="no allocation, decodes into a stack value" />
      </div>
    </div>
  );
}

function Limits() {
  const share = SCALING.flatMap((s) => [
    { label: `${s.writers} writer${s.writers > 1 ? "s" : ""}, plain`, value: (s.values.shared / s.values.raw) * 100, color: "#38bdf8" },
    { label: `${s.writers} writer${s.writers > 1 ? "s" : ""}, batched`, value: (s.values.batched / s.values.raw) * 100, color: "#7dd3fc" },
  ]);
  return (
    <div className="space-y-8">
      <Note>Where it does not win, stated next to the wins.</Note>
      <div>
        <h4 className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/45 mb-4">Shared access as a share of a raw seqlock array · axis 0 to 100 %</h4>
        <BarList unit="%" fixedMax={100} format={(v) => v.toFixed(0)} bars={share} />
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        {LIMITS.map((l) => (
          <div key={l.title} className="border border-white/[0.07] p-5">
            <h4 className="text-[14px] font-semibold tracking-tight">{l.title}</h4>
            <p className="mt-2 text-[13px] text-white/45 leading-relaxed">{l.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PerfExplorer({ headline = true }: { headline?: boolean }) {
  const [tab, setTab] = useState<TabId>("writes");
  useEffect(() => {
    const h = window.location.hash.replace("#", "") as TabId;
    if (TABS.some((t) => t.id === h)) setTab(h);
  }, []);
  const choose = (t: TabId) => {
    setTab(t);
    history.replaceState(null, "", `#${t}`);
  };

  return (
    <div>
      {headline && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-12">
          {HEADLINES.map((h) => (
            <Stat key={h.label} value={h.value} unit={h.unit} label={h.label} sub={h.note} />
          ))}
        </div>
      )}
      <div role="tablist" className="flex flex-wrap gap-1 border-b border-white/[0.07] mb-8 -mx-1">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => choose(t.id)}
            className={cn(
              "px-4 py-3 font-mono text-[12px] uppercase tracking-[0.12em] border-b-2 -mb-px transition-colors",
              tab === t.id ? "border-[#0ea5e9] text-white" : "border-transparent text-white/40 hover:text-white/75",
            )}
          >
            <span className="text-[#38bdf8]/60 mr-2">{String(i + 1).padStart(2, "0")}</span>
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {tab === "writes" && <Writes />}
        {tab === "latency" && <Latency />}
        {tab === "bulk" && <Bulk />}
        {tab === "existing" && <Existing />}
        {tab === "replication" && <Replication />}
        {tab === "limits" && <Limits />}
      </div>
      <p className="mt-10 font-mono text-[11px] text-white/30 leading-relaxed">
        {MACHINE.cpu} · {MACHINE.os} · {MACHINE.method}. Sources in the repository:{" "}
        <code>crates/scenedb_api/examples/shared_hammer.rs</code>, <code>examples/bulk_compare.rs</code>,{" "}
        <code>benches/existing_paths.rs</code>, <code>benches/replication_bench.rs</code>; method and survey in{" "}
        <a className="text-[#38bdf8] hover:underline" href="https://github.com/Far-Beyond-Pulsar/SceneDB/blob/main/docs/SHARED_ACCESS.md">docs/SHARED_ACCESS.md</a>.
      </p>
    </div>
  );
}
