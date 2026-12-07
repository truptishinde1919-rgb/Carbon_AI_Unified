"use client";
import Link from "next/link"; import { usePathname } from "next/navigation";
import { Home, Leaf, Brain, FlaskConical, LineChart, Layers, Cable, Battery, Activity, BookOpen, Database, Menu, X } from "lucide-react";
import { useState } from "react";
import { useApp } from "@/lib/store"; import { MATERIALS } from "@/lib/materials";
const NAV = [
  ["/", "Overview", Home], ["/materials", "Materials", Leaf], ["/prediction", "AI Prediction", Brain],
  ["/simulation", "Process Simulation", FlaskConical], ["/graphs", "Property Graphs", LineChart],
  ["/microstructure", "Microstructure", Layers], ["/electrode", "Electrode Fabrication", Cable],
  ["/supercapacitor", "Supercapacitor", Battery], ["/telemetry", "Telemetry", Activity],
  ["/synthetic", "Synthetic Demo", Database], ["/research", "Research & Export", BookOpen],
] as const;
export default function Sidebar() {
  const p = usePathname(); const [open, setOpen] = useState(false);
  const { mode, setMode, materialId, setMaterial } = useApp();
  const body = (
    <div className="flex h-full flex-col gap-4 p-4">
      <Link href="/" className="flex items-center gap-2 text-white"><span className="grid h-8 w-8 place-items-center rounded-lg bg-brand/20 text-brand">⬡</span>
        <span><b className="tracking-wider">CARBON-AI</b><br /><span className="text-[10px] text-muted">Waste → Carbon → Energy</span></span></Link>
      <div className="space-y-2">
        <label className="lbl">Material</label>
        <select className="inp" value={materialId} onChange={(e) => setMaterial(e.target.value)}>{MATERIALS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        <label className="lbl">Data mode</label>
        <select className="inp" value={mode} onChange={(e) => setMode(e.target.value as any)}>
          <option value="research">Research Reference Mode</option><option value="synthetic">Synthetic Demo Mode</option><option value="lab">Experimental Lab Mode</option></select>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto">
        {NAV.map(([href, label, Icon]) => (
          <Link key={href} href={href} onClick={() => setOpen(false)} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${p === href ? "bg-brand/15 text-brand2" : "text-zinc-400 hover:bg-white/5 hover:text-white"}`}>
            <Icon size={16} />{label}</Link>))}
      </nav>
      <p className="text-[10px] leading-snug text-muted">Research references, ML predictions and synthetic demo data are kept separate and labelled. Synthetic values are not laboratory measurements.</p>
    </div>);
  return (<>
    <button className="btn fixed left-3 top-3 z-40 lg:hidden" onClick={() => setOpen(true)} aria-label="Menu"><Menu size={16} /></button>
    <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-edge bg-black/40 lg:block">{body}</aside>
    {open && <div className="fixed inset-0 z-50 flex lg:hidden"><div className="w-72 border-r border-edge bg-bg">{body}</div><button className="flex-1 bg-black/60" onClick={() => setOpen(false)} aria-label="Close"><X className="m-3 text-white" /></button></div>}
  </>);
}
