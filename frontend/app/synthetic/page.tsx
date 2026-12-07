"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api"; import { Kpi, Num, Page, Warn, f } from "@/components/ui/kit"; import { toCSV, download } from "@/lib/csv"; import { Badge } from "@/components/ui/badge";

export default function Synthetic() {
  const [meta, setMeta] = useState<any>(null); const [rows, setRows] = useState<any[]>([]); const [res, setRes] = useState<any>(null); const [err, setErr] = useState("");
  const [x, setX] = useState<any>({ Waste_Material: "Coconut Shell", Raw_Material_Mass_g: 1000, Initial_Moisture_pct: 10, Carbonization_Temperature_C: 650, Carbonization_Time_min: 60, Activation_Ratio_KOH_or_Activator: 2, Activation_Temperature_C: 750, Activation_Time_min: 60 });
  useEffect(() => { api("/api/synthetic/meta").then(setMeta).catch((e) => setErr(e.message)); api("/api/synthetic/dataset").then((d) => setRows(d.rows)).catch(() => {}); }, []);
  const go = async () => { try { setErr(""); setRes(await api("/api/synthetic/predict", x)); } catch (e: any) { setErr(e.message); } };
  const fields: [string, string][] = [["Raw_Material_Mass_g", "Raw mass (g)"], ["Initial_Moisture_pct", "Moisture (%)"], ["Carbonization_Temperature_C", "Carbonization T (°C)"], ["Carbonization_Time_min", "Carbonization time (min)"], ["Activation_Ratio_KOH_or_Activator", "Activation ratio"], ["Activation_Temperature_C", "Activation T (°C)"], ["Activation_Time_min", "Activation time (min)"]];
  return (
    <Page title="Synthetic Demo Dashboard" sub="The original Carbon-AI Synthetic Process Dashboard models and dataset, preserved as a demonstration. Nothing here is a laboratory measurement.">
      <Warn>SYNTHETIC DEMO DATA — generated for software development and visualisation. Models trained on it describe the synthetic data, not real materials.</Warn>
      {err && <Warn tone="err">{err}</Warn>}
      <div className="card space-y-3"><h2>Predict (synthetic models)</h2>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4"><label><span className="lbl">Waste material</span><select className="inp" value={x.Waste_Material} onChange={(e) => setX({ ...x, Waste_Material: e.target.value })}>{(meta?.materials ?? ["Coconut Shell"]).map((m: string) => <option key={m}>{m}</option>)}</select></label>
          {fields.map(([k, l]) => <Num key={k} label={l} value={x[k]} onChange={(v) => setX({ ...x, [k]: +v })} />)}</div>
        <button className="btn btn-primary" onClick={go}>Predict</button></div>
      {res && <><div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Kpi label="Carbon yield" value={f(res.yield_pct, 1)} unit="%" cls="Synthetic Demo" /><Kpi label="Carbon mass" value={f(res.carbon_mass_g, 1)} unit="g" cls="Synthetic Demo" />
        <Kpi label="Capacitance" value={f(res.capacitance_f_per_g, 1)} unit="F/g" cls="Synthetic Demo" /><Kpi label="Voltage × Current" value={f(res.voltage, 2)} unit={`V × ${f(res.current, 2)} A`} cls="Synthetic Demo" />
        <Kpi label="Power (P = V × I)" value={f(res.power_w_formula, 3)} unit="W" cls="Synthetic Demo" /><Kpi label="Energy (½CV²/3600)" value={f(res.energy_formula_wh_per_g, 4)} unit="Wh/g" cls="Synthetic Demo" sub="simplified demo formula" /><Kpi label="Resistance" value={f(res.resistance, 2)} unit="Ω" cls="Synthetic Demo" /><Kpi label="Conductivity" value={f(res.conductivity, 2)} unit="S/cm" cls="Synthetic Demo" /></div>
        {res.warnings.map((w: string) => <Warn key={w}>{w}</Warn>)}</>}
      {meta && <div className="card"><h2>Model performance (held-out)</h2><div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-4">{["carbon_yield", "capacitance", "power", "energy"].map((k) => { const p = meta.performance[k]; return <div key={k} className="rounded border border-edge p-2 text-xs"><div className="text-muted">{k} · {p.model}</div><div className="text-lg text-white">R² {f(p.metrics.r2, 3)}</div></div>; })}</div>
        <p className="mt-2 text-[11px] text-muted">Negative R² means worse than predicting the mean: in the synthetic data, voltage/current are not driven by the process inputs — a property of the demo data, as the original README states.</p></div>}
      <div className="card"><div className="flex items-center justify-between"><h2>Dataset ({rows.length} rows) <Badge cls="Synthetic Demo" /></h2><button className="btn" onClick={() => download("carbon_synthetic_demo.csv", toCSV(rows))}>Download CSV</button></div>
        <div className="mt-2 max-h-80 overflow-auto"><table className="w-full text-xs"><thead className="sticky top-0 bg-panel text-left text-muted"><tr>{rows[0] && Object.keys(rows[0]).slice(0, 12).map((k) => <th key={k} className="px-2 py-1">{k}</th>)}</tr></thead>
          <tbody>{rows.slice(0, 60).map((r, i) => <tr key={i} className="border-t border-edge/50">{Object.values(r).slice(0, 12).map((v: any, j) => <td key={j} className="px-2 py-1">{String(v)}</td>)}</tr>)}</tbody></table></div></div>
    </Page>);
}
