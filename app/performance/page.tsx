import { PerfExplorer } from "@/components/perf/Explorer";

export const metadata = {
  title: "Performance · SceneDB",
  description: "Measured throughput, latency and overhead of SceneDB, including the comparisons it loses.",
};

export const dynamic = "force-static";

export default function Page() {
  return (
    <main className="bg-black text-white">
      <section className="max-w-7xl mx-auto px-5 lg:px-8 pt-20 pb-24">
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#38bdf8] mb-5">performance</div>
        <h1 className="text-[clamp(2rem,4.5vw,3.5rem)] font-bold tracking-[-0.03em] leading-[1.05] max-w-3xl mb-12">
          Measured, with the method and the losses.
        </h1>
        <PerfExplorer />
      </section>
    </main>
  );
}
