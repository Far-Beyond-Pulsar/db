import Link from "next/link";
import { PerfExplorer } from "@/components/perf/Explorer";

export function Performance() {
  return (
    <section id="performance" className="relative py-24 px-5 lg:px-8 border-t border-white/[0.07]">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div>
            <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.22em] text-white/30 mb-4">
              <span className="text-[#38bdf8]">03 / performance</span>
              <span className="w-px h-4 bg-white/20" />
              <span>measured · with the losses</span>
            </div>
            <h2 className="text-[clamp(2rem,4.5vw,3.5rem)] font-bold tracking-[-0.02em] leading-none">Performance</h2>
          </div>
          <p className="max-w-md text-sm text-white/40 leading-relaxed font-light">
            Every figure is produced by a program in the repository. Hover the charts, toggle series, switch scale, and
            read the tabs that are unflattering too.
          </p>
        </div>
        <PerfExplorer />
        <div className="mt-8">
          <Link href="/performance" className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/55 hover:text-[#38bdf8] transition-colors">
            Open full page →
          </Link>
        </div>
      </div>
    </section>
  );
}
