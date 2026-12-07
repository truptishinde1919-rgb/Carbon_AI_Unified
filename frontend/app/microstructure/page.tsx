"use client";
import { useMemo, useState } from "react";
import { useApp } from "@/lib/store"; import { getMaterial } from "@/lib/materials"; import { resolve, num } from "@/lib/resolve";
import { Kpi, Page, Warn, f } from "@/components/ui/kit"; import { Badge } from "@/components/ui/badge";

const rnd = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function Panel({ kind }: { kind: 0 | 1 | 2 }) {
  const els = useMemo(() => { const R = rnd(42 + kind), a: any[] = [];
    if (kind === 0) for (let i = 0; i < 30; i++) a.push(<path key={i} d={`M${R() * 380},${R() * 220} q${40 * R()},${-30 * R()} ${90 * R()},${20 * R()}`} stroke="#a16207" strokeWidth={6 + R() * 8} fill="none" strokeLinecap="round" opacity=".8" />);
    if (kind === 1) { a.push(<rect key="b" x="10" y="10" width="380" height="200" rx="14" fill="#27272a" />); for (let i = 0; i < 26; i++) a.push(<ellipse key={i} cx={R() * 380 + 10} cy={R() * 200 + 10} rx={4 + R() * 10} ry={3 + R() * 6} fill="#09090b" />); }
    if (kind === 2) { a.push(<rect key="b" x="10" y="10" width="380" height="200" rx="14" fill="#18181b" />); for (let i = 0; i < 300; i++) a.push(<circle key={i} cx={R() * 380 + 10} cy={R() * 200 + 10} r={0.8 + R() * (i % 9 === 0 ? 5 : 1.8)} fill={i % 9 === 0 ? "#000" : "#3f3f46"} />); }
    return a; }, [kind]);
  return <svg viewBox="0 0 400 220" className="absolute inset-0 h-full w-full">{els}</svg>;
}
export default function Micro() {
  const { materialId, mode, user } = useApp(); const m = getMaterial(materialId); const [v, setV] = useState(0);
  const bet = resolve(materialId, "bet", mode, user), pore = resolve(materialId, "poreNm", mode, user);
  const names = ["Raw biomass", "Biochar", "Activated carbon"]; const idx = Math.round(v);
  return (
    <Page title="Carbon Microstructure" sub={`${m.name}: how structure evolves from raw biomass to activated carbon.`}>
      <Warn>Schematic pore illustrations are <b>illustrative drawings</b>, not SEM or TEM images. Pore-size distributions are shown only when measured data exist (none loaded).</Warn>
      <div className="card">
        <div className="relative h-72 overflow-hidden rounded-lg border border-edge bg-black md:h-96">
          {[0, 1, 2].map((k) => <div key={k} className="absolute inset-0 transition-opacity" style={{ opacity: Math.max(0, 1 - Math.abs(v - k)) }}><Panel kind={k as 0 | 1 | 2} /></div>)}
          <div className="absolute left-3 top-3 rounded bg-black/70 px-2 py-1 text-xs text-white">{names[idx]} · illustrative schematic</div></div>
        <input type="range" min={0} max={2} step={0.01} value={v} onChange={(e) => setV(+e.target.value)} className="mt-3 w-full" aria-label="Comparison slider" />
        <div className="flex justify-between text-xs text-muted">{names.map((n) => <span key={n}>{n}</span>)}</div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="BET surface area" value={f(num(bet))} unit="m²/g" cls={bet.cls} sub={bet.range ? `reported ${bet.range[0]}–${bet.range[1]}` : bet.approx ? "approximate" : "not provided"} />
        <Kpi label="Average pore size" value={f(num(pore))} unit="nm" cls={pore.cls} sub={pore.approx ? "approximate" : undefined} />
        <Kpi label="Pore size distribution" value="—" cls="Not provided" sub="No measured PSD loaded" />
        <Kpi label="Stage shown" value={names[idx]} cls="Illustrative" />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="card text-sm text-zinc-300"><h2>Micropores (&lt; 2 nm)</h2><p className="mt-1 text-xs text-muted">Provide most of the surface area; sites where ions adsorb in the electrical double layer. Ions that are too large for the pores cannot access them.</p></div>
        <div className="card text-sm text-zinc-300"><h2>Mesopores (2–50 nm)</h2><p className="mt-1 text-xs text-muted">Act as transport channels that let electrolyte ions reach micropores quickly, helping rate capability at high current.</p></div>
      </div>
    </Page>);
}
