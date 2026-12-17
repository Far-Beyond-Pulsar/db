/**
 * Every number on the performance page comes from this file, and every number here comes from the output of
 * the programs in the SceneDB repository named in `source`, run on the machine described by `MACHINE`.
 * Change a number there, change it here.
 */

export const MACHINE = {
  cpu: "32 logical cores",
  os: "Windows 11, release build",
  date: "2026-12-17",
  method:
    "median of 3 runs; hammer cells are 1.5 s each (median of 3 within each run), bulk passes are 9 passes each. Differences under 15 % are noise",
  note: "A busy desktop (not a quiet lab machine): tail latencies move with whatever else is running, which is why tails are shown as ranges.",
};

export const BACKENDS = [
  { id: "before", label: "SceneDB, exclusive lock", color: "#64748b" },
  { id: "shared", label: "SceneDB, shared access", color: "#38bdf8" },
  { id: "batched", label: "SceneDB, shared, batched", color: "#7dd3fc" },
  { id: "journal", label: "SceneDB, shared + journal", color: "#0284c7" },
  { id: "coalesced", label: "SceneDB, shared + coalesced journal", color: "#22d3ee" },
  { id: "bevy", label: "bevy_ecs behind RwLock<World>", color: "#a78bfa" },
  { id: "raw", label: "raw seqlock, no ECS", color: "#ffffff" },
] as const;

export type BackendId = (typeof BACKENDS)[number]["id"];

type Row = { writers: number; values: Record<BackendId, number> };

/** Writes per second (millions), all writers combined. Disjoint: each writer owns its rows. */
export const SCALING: Row[] = [
  { writers: 1, values: { before: 14.6, shared: 25.7, batched: 30.4, journal: 8.8, coalesced: 22, bevy: 11.6, raw: 74.7 } },
  { writers: 2, values: { before: 9.1, shared: 54, batched: 68.4, journal: 17.6, coalesced: 43.5, bevy: 10, raw: 146.1 } },
  { writers: 4, values: { before: 6.2, shared: 110.7, batched: 149.3, journal: 34.7, coalesced: 103.9, bevy: 7.3, raw: 293.6 } },
  { writers: 8, values: { before: 3.5, shared: 230, batched: 335.1, journal: 31.4, coalesced: 209.9, bevy: 5.1, raw: 616.7 } },
];

/** One row hit by every writer. */
export const HOT: Row[] = [
  { writers: 1, values: { before: 15.2, shared: 44.5, batched: 66.5, journal: 9, coalesced: 44.6, bevy: 12.7, raw: 186.7 } },
  { writers: 2, values: { before: 9.4, shared: 25.7, batched: 41.8, journal: 16.8, coalesced: 24.4, bevy: 10.3, raw: 41.6 } },
  { writers: 4, values: { before: 6.2, shared: 15.5, batched: 26.9, journal: 13.5, coalesced: 15.5, bevy: 7.3, raw: 21.9 } },
  { writers: 8, values: { before: 3.7, shared: 5, batched: 8.2, journal: 5.2, coalesced: 5.4, bevy: 4.9, raw: 12.1 } },
];

/** At 8 disjoint writers: frame (renderer) wait for exclusive access, write latency, observer reads. */
export const LATENCY: {
  id: BackendId;
  waitP50: number; // µs
  waitP99: [number, number]; // µs, min and max over the three runs
  writeP99: number; // ns
  observer: number; // M reads/s
}[] = [
  { id: "before", waitP50: 2.3, waitP99: [42.9, 45.8], writeP99: 38200, observer: 0.5 },
  { id: "shared", waitP50: 0.8, waitP99: [3.4, 29.5], writeP99: 300, observer: 15.3 },
  { id: "batched", waitP50: 1.1, waitP99: [3.9, 23.9], writeP99: 90, observer: 17.6 },
  { id: "journal", waitP50: 1.4, waitP99: [20.5, 29.6], writeP99: 1400, observer: 24.4 },
  { id: "coalesced", waitP50: 0.8, waitP99: [21.8, 25.3], writeP99: 300, observer: 14.4 },
  { id: "bevy", waitP50: 1.1, waitP99: [27.8, 31.2], writeP99: 22400, observer: 0.6 },
];

/** Existing paths, criterion means (µs), with and without the shared-access code present. */
export const EXISTING_RANGES: { path: string; before: [number, number]; after: [number, number] }[] = [
  { path: "get ×4096", before: [25.4, 43.5], after: [24.4, 24.5] },
  { path: "get_mut ×4096", before: [158, 165], after: [151, 160] },
  { path: "get_mut + journal ×4096", before: [245, 255], after: [228, 237] },
  { path: "insert in place ×4096", before: [76, 91], after: [72.9, 73.7] },
  { path: "2-component query", before: [2.27, 2.34], after: [2.23, 2.24] },
  { path: "spawn + 2 inserts ×256", before: [23.2, 24.0], after: [22.4, 22.6] },
];

/**
 * One pass over 1 000 000 entities overwriting a 32-byte component, as parallel as each engine allows.
 * Millions of entities per second, median of 3 runs. Source: crates/scenedb_api/examples/bulk_compare.rs.
 */
export const BULK_ENGINES = [
  { id: "sceneQuery", label: "SceneDB query_items::<&mut T>", color: "#38bdf8", parallel: false },
  { id: "scenePar", label: "SceneDB par_for_each", color: "#0ea5e9", parallel: true },
  { id: "bevy1", label: "bevy_ecs iter_mut", color: "#8b7bd8", parallel: false },
  { id: "bevyN", label: "bevy_ecs par_iter_mut", color: "#a78bfa", parallel: true },
  { id: "hecs1", label: "hecs query_mut", color: "#f59e0b", parallel: false },
  { id: "hecsN", label: "hecs iter_batched + rayon", color: "#fbbf24", parallel: true },
  { id: "legion1", label: "legion for_each_mut", color: "#10b981", parallel: false },
  { id: "legionN", label: "legion par_for_each_mut", color: "#34d399", parallel: true },
  { id: "yard1", label: "shipyard iter", color: "#f43f5e", parallel: false },
  { id: "yardN", label: "shipyard par_iter", color: "#fb7185", parallel: true },
  { id: "flecs1", label: "flecs query.each", color: "#94a3b8", parallel: false },
  { id: "sceneShared", label: "SceneDB shared writes (guard held)", color: "#0284c7", parallel: true },
  { id: "sceneHandle", label: "SceneDB get_mut by handle", color: "#64748b", parallel: false },
] as const;
export type BulkId = (typeof BULK_ENGINES)[number]["id"];

export const BULK: { threads: number; values: Record<BulkId, number> }[] = [
  { threads: 1, values: { sceneQuery: 1243, scenePar: 1388, bevy1: 930, bevyN: 971, hecs1: 1183, hecsN: 1228, legion1: 1283, legionN: 1320, yard1: 1314, yardN: 1280, flecs1: 1253, sceneShared: 89, sceneHandle: 33 } },
  { threads: 2, values: { sceneQuery: 1217, scenePar: 1396, bevy1: 854, bevyN: 1240, hecs1: 1149, hecsN: 2112, legion1: 1307, legionN: 1970, yard1: 1319, yardN: 1814, flecs1: 1272, sceneShared: 119, sceneHandle: 33 } },
  { threads: 4, values: { sceneQuery: 1141, scenePar: 2418, bevy1: 908, bevyN: 1428, hecs1: 1166, hecsN: 2371, legion1: 1309, legionN: 2551, yard1: 1282, yardN: 2246, flecs1: 1303, sceneShared: 183, sceneHandle: 33 } },
  { threads: 8, values: { sceneQuery: 1261, scenePar: 2847, bevy1: 933, bevyN: 1607, hecs1: 1104, hecsN: 1565, legion1: 1361, legionN: 1907, yard1: 1335, yardN: 1577, flecs1: 1325, sceneShared: 140, sceneHandle: 33 } },
];

/** replication_bench medians on the same machine and day, nanoseconds. */
export const REPLICATION_NS: { name: string; ns: number; group: string }[] = [
  { name: "decode f32x3 (Pod)", ns: 1.09, group: "codec" },
  { name: "encode f32x3 (Pod)", ns: 32.4, group: "codec" },
  { name: "encode string", ns: 32.9, group: "codec" },
  { name: "decode string", ns: 33.9, group: "codec" },
  { name: "decode Vec<u32> ×16", ns: 48.9, group: "codec" },
  { name: "encode Vec<u32> ×16", ns: 611, group: "codec" },
  { name: "apply delta, 1 000 entities", ns: 16_700, group: "delta" },
  { name: "apply delta, 10 000 entities", ns: 168_400, group: "delta" },
  { name: "capture snapshot, 1 000 entities", ns: 103_600, group: "snapshot" },
  { name: "capture snapshot, 10 000 entities", ns: 1_190_000, group: "snapshot" },
];

/** Where it does not win. Current state only. */
export const LIMITS: { title: string; body: string }[] = [
  {
    title: "A raw seqlock array is faster",
    body: "617M against 230M writes per second at 8 disjoint writers (335M with write_many). What remains is the entity lookup and the hooks a write owes (GPU mirror, journal, subscriptions); the lookup cannot be removed. It is the ceiling for this technique.",
  },
  {
    title: "Two threads do not yet double a pass",
    body: "World::par_for_each leads at 8 threads (2,847M entities per second against hecs 1,565M, legion 1,907M, shipyard 1,577M, bevy_ecs 1,607M) and is level with legion at 4 (2,418M against 2,551M). At 1 and 2 threads it is behind hecs and legion, which scale earlier. Run-to-run spread on every engine here is 20 to 40 percent.",
  },
  {
    title: "One hot row",
    body: "8 writers on one entity reach about 5M writes per second (8M with write_many), level with bevy_ecs behind a lock (4.9M) and below a raw seqlock (12M). One cache line is the limit, and runs vary between 5M and 8M.",
  },
  {
    title: "A watched component",
    body: "A coalesced change cursor keeps 210M writes per second at 8 writers (a write is a flag check once the entity is marked) and reports each changed entity once per read. A plain cursor records every write in order and costs about 7x: 31M. A plain cursor more than 4,096 changes per writer thread behind is told to rescan (ChangeRead::Overflowed).",
  },
  {
    title: "Not covered",
    body: "Unity DOTS and EnTT were not benchmarked. The tables are one Windows machine; the stress tests and hammer run on aarch64 in CI but have no numbers here. Tail latencies move with desktop load (frame-wait p99 ranged from 3 to 30 microseconds), so medians are the figures to compare.",
  },
];

export const HEADLINES = [
  { value: "230M", unit: "writes/s", label: "8 threads, shared access", note: "exclusive lock 3.5M · 66×" },
  { value: "210M", unit: "writes/s", label: "8 threads with a change cursor", note: "coalesced; a plain cursor 31M" },
  { value: "0.8", unit: "µs", label: "renderer wait, median", note: "exclusive lock 2.3 µs" },
  { value: "2,847M", unit: "entities/s", label: "parallel pass, 8 threads", note: "next best: legion par_for_each_mut 1,907M" },
];
