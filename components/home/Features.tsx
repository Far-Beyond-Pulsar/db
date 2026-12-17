"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";

type Part = {
  id: string;
  name: string;
  line: string;
  fact: string;
  detail: string;
  api: string[];
};

type Stage = { id: string; n: string; title: string; question: string; where: "CPU" | "CPU + GPU" | "GPU"; parts: Part[] };

/** Four stages, in the order data moves through them. */
const STAGES: Stage[] = [
  {
    id: "hold",
    n: "1",
    title: "Hold",
    question: "Where does an entity's data live?",
    where: "CPU",
    parts: [
      {
        id: "storage",
        name: "Pages",
        line: "Components are stored in fixed 256-row pages, one column per field.",
        fact: "256 rows · 64-byte aligned",
        detail:
          "Each page holds 256 rows in structure-of-arrays columns, aligned to cache lines. Deleting an entity swaps the last row into the gap at a frame boundary, so storage stays dense while every handle stays valid: handles are stable u64 values, not row numbers.",
        api: ["CellStorage", "Page", "PageLayout", "LivenessMask"],
      },
      {
        id: "ecs",
        name: "Archetypes",
        line: "Entities with the same set of components share a table.",
        fact: "2 reads to change component set",
        detail:
          "The World groups entities by their component set into contiguous columns. A cache of archetype-to-archetype edges makes repeated add/remove a two-read lookup. Spawning a bundle resolves its destination once and writes each column directly; a query resolves archetypes once and then walks rows with pointer arithmetic.",
        api: ["World", "Bundle", "WorldQuery", "QueryIter"],
      },
      {
        id: "relations",
        name: "Relations",
        line: "Entity-to-entity links, like portals and attachments, as a flat table.",
        fact: "0 allocations per read",
        detail:
          "RelationIndex builds a dense columnar view over the World for components where one entity points at another. Only confirmed reciprocal pairs appear; unmatched and conflicting links go to buffers for the caller to resolve. It is rebuilt once per frame boundary and read as slices.",
        api: ["RelationIndex", "RelationView", "ConflictEntry"],
      },
    ],
  },
  {
    id: "ask",
    n: "2",
    title: "Query",
    question: "How do you find things in it?",
    where: "CPU",
    parts: [
      {
        id: "spatial",
        name: "Spatial",
        line: "Box and frustum tests run straight over six float columns.",
        fact: "AVX2 + NEON = scalar, bit for bit",
        detail:
          "Each entity's bounds are six f32 columns (min and max per axis). AABB and frustum queries scan those arrays directly, with no per-entity iteration and no allocation. The SIMD paths are tested against a scalar reference and must match exactly.",
        api: ["SpatialCell", "Aabb", "Frustum"],
      },
      {
        id: "streaming",
        name: "Streaming",
        line: "Decides which cells are loaded, near the camera or pinned.",
        fact: "3 domains · hysteresis bands",
        detail:
          "Cells are classified as Outer, Margin or Inner around one or more observer boxes. Hysteresis bands stop a cell flickering when an observer hovers on a boundary. Persistent pins bypass the rules for cells that must stay resident.",
        api: ["StreamingGrid", "CellCoord", "Domain", "GridConfig"],
      },
    ],
  },
  {
    id: "gpu",
    n: "3",
    title: "Mirror",
    question: "How does the GPU get a copy?",
    where: "CPU + GPU",
    parts: [
      {
        id: "mirror",
        name: "World mirror",
        line: "Mark a field #[gpu] and it stays in sync with a GPU buffer.",
        fact: "1 flush per frame",
        detail:
          "Build a World with new_with_gpu_mirror and every #[gpu] field registers itself on first insert and flushes inside step(). Once fields upload on first insert; DirtyTracked fields batch into one flush per frame, using a GPU scatter-write pass when many rows change. get_mut returns a guard that writes through when dropped.",
        api: ["World", "GpuMirrorHandle", "MirrorMode", "Mut"],
      },
      {
        id: "store",
        name: "Cell store",
        line: "Per-cell data lives in shared buffers split into regions.",
        fact: "only changed rows uploaded",
        detail:
          "Region-partitioned storage buffers are shared across cells. Dirty tracking uploads only the rows that changed, validates generations, and can rebuild everything after a device loss.",
        api: ["SceneGpuStore", "RegionPool", "SceneBuffer", "CellGpuState"],
      },
      {
        id: "buffers",
        name: "Buffer registry",
        line: "One keyed registry for every GPU buffer the scene owns.",
        fact: "1 registry",
        detail:
          "Row buffers, texture arrays and asset registries resolve through a single keyed GpuBufferRegistry. DynamicGpuBuffer covers pipeline-owned data (cull outputs, draw batches) with automatic growth; GrowableSceneBuffer backs the World mirror.",
        api: ["GpuBufferRegistry", "DynamicGpuBuffer", "GrowableSceneBuffer", "GenerationMirror"],
      },
      {
        id: "assets",
        name: "Assets",
        line: "Meshes, clusters and textures suballocated in video memory.",
        fact: "validated + rebuildable",
        detail:
          "GPU-side asset storage with suballocation, keyed through the buffer registry: geometry, meshes, clusters, textures, meshlets and materials. Each store checks for corruption and can rebuild.",
        api: ["GeometryArena", "MeshRegistry", "ClusterBuffer", "TextureStore", "MeshletBuffer"],
      },
    ],
  },
  {
    id: "sync",
    n: "4",
    title: "Sync",
    question: "How does it all stay consistent?",
    where: "CPU + GPU",
    parts: [
      {
        id: "phase",
        name: "Frame phases",
        line: "A frame runs in fixed phases; the wrong order won't compile.",
        fact: "compile-time enforced",
        detail:
          "FrameDriver walks SimulateA, SimulateB, Harvest, then Boundary (retire, compact, sync). Zero-sized witness types gate each phase, and the simulate phases are sealed, so handing a function the wrong witness is a compile error.",
        api: ["FrameDriver", "SimulateA", "HarvestPhase", "BoundaryPhase"],
      },
      {
        id: "facade",
        name: "SceneDb",
        line: "The facade: one object that owns the world and runs the frame.",
        fact: "step() · step_gpu()",
        detail:
          "SceneDb owns a World, a SubsystemRegistry and a FrameDriver. step() runs each subsystem's simulate hooks and flushes any attached mirror; step_gpu() drives Harvest then Boundary. Subsystems register once, hook only the phases they need, and are callable by name from scripts.",
        api: ["SceneDb", "Subsystem", "SubsystemRegistry", "FrameDriver"],
      },
      {
        id: "replication",
        name: "Replication",
        line: "Change tracking, deltas, interest and prediction for multiplayer.",
        fact: "11.5 µs / 1 000-entity delta",
        detail:
          "Change tracking, delta encoding, interest management, authority, events and RPCs, snapshots and client-side prediction live inside the data layer, riding on the frame boundary.",
        api: ["ChangeTracker", "Delta", "RelevanceSet", "AuthorityTable", "Snapshot"],
      },
    ],
  },
];

export function Features() {
  const [sel, setSel] = useState<string>("ecs");
  const all = STAGES.flatMap((s) => s.parts.map((p) => ({ ...p, stage: s })));
  const cur = all.find((p) => p.id === sel)!;

  return (
    <section className="relative py-24 px-5 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-12 max-w-2xl">
          <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.22em] text-white/30 mb-4">
            <span className="text-[#38bdf8]">02 / architecture</span>
            <span className="w-px h-4 bg-white/20" />
            <span>click any part</span>
          </div>
          <h2 className="text-[clamp(2rem,4.5vw,3.5rem)] font-bold tracking-[-0.02em] leading-none">
            How data moves through it
          </h2>
          <p className="mt-5 text-sm text-white/45 leading-relaxed font-light">
            Four stages, left to right. Data is held on the CPU, queried, mirrored to the GPU, and kept in step by the
            frame. Each part below does one job.
          </p>
        </div>

        <div className="grid lg:grid-cols-4 gap-px bg-white/[0.07] border border-white/[0.07]">
          {STAGES.map((s, si) => (
            <div key={s.id} className="bg-black p-5 relative">
              <div className="flex items-baseline justify-between mb-1">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-[11px] text-[#38bdf8]">{s.n}</span>
                  <h3 className="text-lg font-semibold tracking-tight">{s.title}</h3>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/30">{s.where}</span>
              </div>
              <p className="text-[13px] text-white/40 mb-5">{s.question}</p>
              <div className="space-y-2">
                {s.parts.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setSel(p.id)}
                    aria-pressed={sel === p.id}
                    className={cn(
                      "w-full text-left rounded-md border p-3.5 transition-colors",
                      sel === p.id ? "border-[#0ea5e9]/60 bg-[#0ea5e9]/[0.07]" : "border-white/[0.08] hover:border-white/20 hover:bg-white/[0.02]",
                    )}
                  >
                    <div className="text-[14px] font-medium text-white">{p.name}</div>
                    <div className="mt-1 text-[12px] leading-snug text-white/45">{p.line}</div>
                  </button>
                ))}
              </div>
              {si < STAGES.length - 1 && (
                <span aria-hidden className="hidden lg:block absolute -right-[9px] top-6 z-10 text-white/30 bg-black px-0.5 font-mono text-xs">›</span>
              )}
            </div>
          ))}
        </div>

        <div className="border border-t-0 border-white/[0.07] p-6 lg:p-8 grid lg:grid-cols-[1fr_320px] gap-8">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/30 mb-2">
              stage {cur.stage.n} · {cur.stage.title}
            </div>
            <h3 className="text-xl font-semibold tracking-tight mb-3">{cur.name}</h3>
            <p className="text-sm text-white/55 leading-relaxed max-w-2xl">{cur.detail}</p>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/30 mb-2">key fact</div>
            <div className="font-mono text-[13px] text-[#7dd3fc] mb-6">{cur.fact}</div>
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/30 mb-2">types</div>
            <div className="flex flex-wrap gap-1.5">
              {cur.api.map((c) => (
                <span key={c} className="font-mono text-[11px] text-[#7dd3fc] bg-[#0ea5e9]/[0.06] border border-[#0ea5e9]/[0.12] rounded px-2 py-0.5">
                  {c}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
