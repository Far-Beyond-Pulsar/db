const ITEMS = [
  "206M writes/s · 8 threads",
  "2.3 µs renderer wait p99",
  "256 rows per page",
  "64-byte aligned columns",
  "AVX2 and NEON, scalar-checked",
  "11.5 µs delta apply, 1 000 entities",
  "u64 stable handles",
  "archetype edge cache",
  "delta-synced GPU mirror",
  "swap-and-pop compaction",
];

export function Ticker() {
  const track = [...ITEMS, ...ITEMS];
  return (
    <div className="border-y border-white/[0.07] bg-[#060606] overflow-hidden py-3.5 mask-fade-x">
      <div className="animate-marquee flex items-center whitespace-nowrap w-max">
        {track.map((item, i) => (
          <span
            key={i}
            className="flex items-center font-mono text-[11px] uppercase tracking-[0.22em] text-white/35"
          >
            <span className="px-6">{item}</span>
            <span className="w-1 h-1 rotate-45 bg-[#0ea5e9]/60" />
          </span>
        ))}
      </div>
    </div>
  );
}
