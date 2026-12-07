"use client";
import { useState } from "react";
import { api } from "@/lib/api"; import { useApp } from "@/lib/store"; import { ELECTROLYTES, SEPARATORS } from "@/lib/electrolytes";
import { Kpi, Num, Page, Warn, f } from "@/components/ui/kit";

function Ions({ charge, three }: { charge: number; three: boolean }) {
  const ions = Array.from({ length: 10 }, (_, i) => i);
  return (<svg viewBox="0 0 440 200" className="w-full" role="img" aria-label="Ion movement schematic (illustrative)">
    <rect x="20" y="20" width="60" height="160" fill="#27272a" stroke="#52525b" /><text x="50" y="14" textAnchor="middle" fontSize="10" fill="#9ca3af">{three ? "Working" : "Electrode +"}</text>
    <rect x="360" y="20" width="60" height="160" fill="#27272a" stroke="#52525b" /><text x="390" y="14" textAnchor="middle" fontSize="10" fill="#9ca3af">{three ? "Counter" : "Electrode −"}</text>
    <line x1="220" y1="20" x2="220" y2="180" stroke="#71717a" strokeDasharray="4 3" /><text x="220" y="196" textAnchor="middle" fontSize="10" fill="#9ca3af">separator</text>
    {ions.map((i) => { const y = 30 + i * 15; const an = 100 + (i % 3) * 40 - charge * (70 - (i % 3) * 25) + 0 ; const ca = 340 - (i % 3) * 40 + charge * (70 - (i % 3) * 25);
      return <g key={i}><circle cx={an} cy={y} r="5" fill="#f472b6" /><circle cx={Math.max(ca, 232)} cy={y + 7} r="5" fill="#38bdf8" /></g>; })}
    <text x="110" y="110" fontSize="9" fill="#f472b6">anions →</text><text x="260" y="110" fontSize="9" fill="#38bdf8">← cations</text>
  </svg>);
}
export default function Supercap() {
  const { cell, setCell, electrode } = useApp(); const el = ELECTROLYTES.find((e) => e.id === cell.electrolyte)!;
  const [chg, setChg] = useState(0.5); const [g, setG] = useState({ current: 0.01, t: 200, vmax: 1.0, vdrop: 0.95, vmin: 0, mass: electrode ? electrode.total_active_mass_mg / 1000 : 0.02, single: 0.01 });
  const [res, setRes] = useState<any>(null); const [err, setErr] = useState("");
  const three = cell.config === "three_electrode"; const over = cell.window > el.hardMax2e;
  const calc = async () => { setErr(""); try { setRes(await api("/api/supercap/gcd", { config: cell.config, current_a: g.current, discharge_time_s: g.t, v_max: g.vmax, v_after_drop: g.vdrop, v_min: g.vmin, active_mass_total_g: g.mass, active_mass_single_g: three ? g.single : undefined })); } catch (e: any) { setErr(e.message); } };
  return (
    <Page title="Supercapacitor Simulator" sub="Two-electrode (device) and three-electrode (research characterisation) configurations are separate options with different calculation conventions.">
      <div className="card grid gap-3 md:grid-cols-4">
        <label><span className="lbl">Configuration</span><select className="inp" value={cell.config} onChange={(e) => setCell({ config: e.target.value as any })}><option value="two_electrode">Two-electrode (symmetric cell)</option><option value="three_electrode">Three-electrode (experimental)</option></select></label>
        <label><span className="lbl">Electrolyte</span><select className="inp" value={cell.electrolyte} onChange={(e) => { const x = ELECTROLYTES.find((q) => q.id === e.target.value)!; setCell({ electrolyte: x.id, window: x.defaultWindow2e }); }}>{ELECTROLYTES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label><span className="lbl">Separator</span><select className="inp" value={cell.separator} onChange={(e) => setCell({ separator: e.target.value })}>{SEPARATORS.map((s) => <option key={s}>{s}</option>)}</select></label>
        <Num label="Voltage window" unit="V" step="0.05" value={cell.window} onChange={(v) => setCell({ window: +v || 0 })} />
      </div>
      <Warn tone="info">{el.name} ({el.type}): {el.note} Default window {el.defaultWindow2e} V and ceiling {el.hardMax2e} V are general literature starting values, not from the uploaded papers — verify for your cell. The limit is set per electrolyte, never globally.</Warn>
      {over && <Warn tone="err">Window {cell.window} V exceeds the {el.hardMax2e} V ceiling for this electrolyte; telemetry will clamp it.</Warn>}
      {three && <Warn>Three-electrode mode characterises one electrode against a reference. It supports specific-capacitance analysis but <b>does not give device energy/power density</b>. Potential windows are vs. the chosen reference electrode and must be set from your own setup (see the three-electrode hybrid-capacitor paper you uploaded — not yet provided to the assistant).</Warn>}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card"><h2>Ion movement <span className="text-xs font-normal text-muted">(illustrative)</span></h2><Ions charge={chg} three={three} />
          <label className="lbl">State of charge (schematic)</label><input type="range" min={0} max={1} step={0.01} value={chg} onChange={(e) => setChg(+e.target.value)} className="w-full" />
          <p className="mt-2 text-xs text-muted"><b>Electrical double layer:</b> charge is stored physically — ions accumulate at the carbon/electrolyte interface (no bulk redox), so capacitance scales with the ion-accessible surface area.</p></div>
        <div className="card space-y-2"><h2>GCD analysis ({three ? "three-electrode" : "two-electrode"})</h2>
          <div className="grid grid-cols-2 gap-2">
            <Num label="Current" unit="A" value={g.current} onChange={(v) => setG({ ...g, current: +v })} /><Num label="Discharge time" unit="s" value={g.t} onChange={(v) => setG({ ...g, t: +v })} />
            <Num label="V at end of charge" unit="V" value={g.vmax} onChange={(v) => setG({ ...g, vmax: +v })} /><Num label="V after IR drop" unit="V" value={g.vdrop} onChange={(v) => setG({ ...g, vdrop: +v })} />
            <Num label="V at end of discharge" unit="V" value={g.vmin} onChange={(v) => setG({ ...g, vmin: +v })} />
            <Num label={three ? "Total active mass" : "Total active mass (both electrodes)"} unit="g" value={g.mass} onChange={(v) => setG({ ...g, mass: +v })} />
            {three && <Num label="Working-electrode mass" unit="g" value={g.single} onChange={(v) => setG({ ...g, single: +v })} />}</div>
          <button className="btn btn-primary" onClick={calc}>Calculate</button>{err && <Warn tone="err">{err}</Warn>}
          <p className="text-[11px] text-muted">{three ? "Csp = I·Δt / (m_working·ΔV)" : "C_cell = I·Δt/ΔV;  Csp = 4·C_cell / m_total;  E = ½·C_cell·V² / m_total;  ESR = IR-drop / 2I"} — ΔV excludes the IR drop.</p></div>
      </div>
      {res && <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Cell/electrode capacitance" value={f(res.capacitance_F, 3)} unit="F" cls="User Input" /><Kpi label="Specific capacitance" value={f(res.specific_capacitance_F_per_g)} unit="F/g" cls="User Input" />
        <Kpi label="ESR" value={f(res.esr_ohm, 3)} unit="Ω" cls="User Input" />{res.energy_density_Wh_per_kg != null && <Kpi label="Energy density" value={f(res.energy_density_Wh_per_kg, 2)} unit="Wh/kg" cls="User Input" />}
        {res.power_density_W_per_kg != null && <Kpi label="Power density" value={f(res.power_density_W_per_kg, 1)} unit="W/kg" cls="User Input" />}<div className="col-span-full text-xs text-muted">{res.note} Values are computed from the numbers you entered.</div></div>}
    </Page>);
}
