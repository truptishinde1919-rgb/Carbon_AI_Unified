"use client";
import Link from "next/link"; import { useEffect, useState } from "react";
import { useApp } from "@/lib/store"; import { getMaterial } from "@/lib/materials"; import { resolve, num } from "@/lib/resolve";
import { Kpi, Warn, f } from "@/components/ui/kit"; import { api } from "@/lib/api"; import { ArrowRight } from "lucide-react";

const STAGES = ["Agricultural Waste", "Characterization", "AI Prediction", "Drying", "Pyrolysis", "Biochar", "Activation", "Activated Carbon", "Electrode", "Supercapacitor", "Load Test"];

export default function Home() {
  const { materialId, mode, user, process } = useApp(); const m = getMaterial(materialId);
  const [api_ok, setOk] = useState<boolean | null>(null);
  useEffect(() => { api("/api/health").then(() => setOk(true)).catch(() => setOk(false)); }, []);
  const r = (k: any) => resolve(materialId, k, mode, user);
  const bet = r("bet"), csp = r("csp");
  return (
    <div className="space-y-6">
      <section className="card relative overflow-hidden !p-6 lg:!p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-brand/10 blur-3xl" />
        <p className="text-xs uppercase tracking-[.3em] text-brand">Research platform</p>
        <h1 className="mt-2 !text-4xl lg:!text-5xl">CARBON-AI</h1>
        <p className="mt-1 text-lg text-brand2">From Waste to Carbon to Energy</p>
        <p className="mt-3 max-w-2xl text-sm text-muted">One connected workflow — agricultural waste → drying → pyrolysis → activation → electrode → supercapacitor → electrical load test — driven by shared material and process data. It merges the original Carbon-AI Random Forest predictor and the synthetic process dashboard.</p>
        <svg viewBox="0 0 1100 90" className="mt-6 w-full" role="img" aria-label="Process pipeline">
          <line x1="40" y1="45" x2="1060" y2="45" stroke="#22c55e" strokeWidth="2" className="flow" opacity=".7" />
          {STAGES.map((s, i) => { const x = 40 + i * 102; return (<g key={s} className="glow" style={{ animationDelay: `${i * 0.2}s` }}>
            <circle cx={x} cy="45" r="9" fill="#052e16" stroke="#22c55e" strokeWidth="2" />
            <circle cx={x} cy="45" r="3" fill={i < 6 ? "#86efac" : "#38bdf8"} />
            <text x={x} y={happy(i)} textAnchor="middle" fontSize="10" fill="#9ca3af">{s}</text></g>); })}
        </svg>
        <div className="mt-4 flex flex-wrap gap-2"><Link href="/simulation" className="btn btn-primary">Run process simulation <ArrowRight size={14} /></Link>
          <Link href="/prediction" className="btn">AI prediction</Link><Link href="/materials" className="btn">Select material</Link></div>
      </section>
      <Warn>This platform combines research-based reference values, AI model predictions, and synthetic demonstration data. Synthetic values are not actual laboratory measurements.</Warn>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Selected biomass" value={m.name} sub={`Mode: ${mode}`} />
        <Kpi label="Backend API" value={api_ok == null ? "…" : api_ok ? "Online" : "Offline"} sub={api_ok === false ? "Start the FastAPI server (see README)" : "ML model loaded"} />
        <Kpi label="Simulation status" value={process ? "Result ready" : "Not run"} sub="Open Process Simulation" />
        <Kpi label="Biochar yield" value={process ? f(process.pyrolysis.yield_pct, 1) : "—"} unit="%" cls={process ? (process.yield_source === "ml" ? "ML Prediction" : process.yield_source === "reference" ? "Research" : "User Input") : "Not provided"} />
        <Kpi label="Biochar mass" value={process ? f(process.pyrolysis.biochar_mass_g, 1) : "—"} unit="g" cls={process ? "Illustrative" : "Not provided"} sub="Yield × dried feed mass" />
        <Kpi label="Activated carbon mass" value={process?.activation.activated_carbon_mass_g != null ? f(process.activation.activated_carbon_mass_g, 1) : "—"} unit="g" cls={process?.activation.activated_carbon_mass_g != null ? "Illustrative" : "Not provided"} />
        <Kpi label="BET surface area (reference)" value={f(num(bet))} unit="m²/g" cls={bet.cls} sub={bet.range ? `Reported range ${bet.range[0]}–${bet.range[1]}` : bet.approx ? "approximate" : undefined} />
        <Kpi label="Specific capacitance (reference)" value={f(num(csp))} unit="F/g" cls={csp.cls} />
      </div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {[["Material intelligence", "/materials", "Per-material property profiles with source and data class on every value."],
          ["Research database", "/research", "Searchable published studies with DOI provenance, 9 parameter categories, comparisons & charts."],
          ["Original ML model", "/prediction", "Random Forest (R² ≈ 0.82 on held-out data) — unchanged, served via FastAPI."],
          ["Live telemetry", "/telemetry", "Simulation mode (labelled synthetic) and hardware mode (ESP32) — never mixed."]].map(([t, h, d]) => (
          <Link key={h} href={h} className="card transition hover:border-brand/60"><h2>{t}</h2><p className="mt-1 text-xs text-muted">{d}</p></Link>))}
      </div>
    </div>);
}
function happy(i: number) { return i % 2 ? 80 : 20; }
