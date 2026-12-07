"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api"; import { useApp } from "@/lib/store"; import { COLLECTORS } from "@/lib/electrolytes";
import { Kpi, Num, Page, Warn, f } from "@/components/ui/kit"; import { toCSV, download } from "@/lib/csv";

const STEPS = ["Slurry preparation", "Coating on current collector", "Drying", "Pressing", "Active-mass calculation"];
export default function Electrode() {
  const { recipe, setRecipe, electrode, set } = useApp(); const [err, setErr] = useState(""); const sum = recipe.carbon + recipe.black + recipe.binder;
  useEffect(() => { if (Math.abs(sum - 100) > 0.01) { setErr(`Recipe sums to ${sum.toFixed(1)} % — it must be 100 %.`); set({ electrode: null }); return; } setErr("");
    api("/api/electrode/calc", { carbon_pct: recipe.carbon, carbon_black_pct: recipe.black, binder_pct: recipe.binder, coating_area_cm2: recipe.areaCm2, mass_loading_mg_cm2: recipe.loading, electrodes: 2, carbon_black_counts_as_active: recipe.carbonBlackActive })
      .then((e) => set({ electrode: e })).catch((e) => setErr(e.message)); }, [recipe]);
  return (
    <Page title="Electrode Fabrication" sub="Configure the slurry recipe and coating; the active carbon mass feeds the supercapacitor and telemetry modules.">
      <Warn>The default 80 / 10 / 10 split is an <b>illustrative starting recipe</b>, not a validated experimental recipe. Optimise and verify for your own materials and binder.</Warn>
      <Warn tone="info">The “Husk to Hertz” HTML file was not available to the assistant when this module was built, so these steps follow the specification in the project brief. Merge any extra stage logic from that file here.</Warn>
      {err && <Warn tone="err">{err}</Warn>}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card space-y-3"><h2>Recipe</h2>
          <div className="grid grid-cols-3 gap-2"><Num label="Activated carbon" unit="%" value={recipe.carbon} onChange={(v) => setRecipe({ carbon: +v || 0 })} /><Num label="Carbon black" unit="%" value={recipe.black} onChange={(v) => setRecipe({ black: +v || 0 })} /><Num label="Binder" unit="%" value={recipe.binder} onChange={(v) => setRecipe({ binder: +v || 0 })} /></div>
          <div className="grid grid-cols-2 gap-2"><Num label="Coating area per electrode" unit="cm²" value={recipe.areaCm2} min={0.01} onChange={(v) => setRecipe({ areaCm2: +v || 0.01 })} /><Num label="Dry mass loading" unit="mg/cm²" value={recipe.loading} min={0.01} onChange={(v) => setRecipe({ loading: +v || 0.01 })} /></div>
          <label className="block"><span className="lbl">Current collector</span><select className="inp" value={recipe.collector} onChange={(e) => setRecipe({ collector: e.target.value })}>{COLLECTORS.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={recipe.carbonBlackActive} onChange={(e) => setRecipe({ carbonBlackActive: e.target.checked })} />Count carbon black as active mass (default: only the activated carbon counts)</label></div>
        <div className="card"><h2>Fabrication stages</h2><ol className="mt-2 space-y-2 text-sm">{STEPS.map((s, i) => <li key={s} className="flex gap-3"><span className="grid h-6 w-6 place-items-center rounded-full border border-brand/50 text-xs text-brand2">{i + 1}</span><span className="text-zinc-300">{s}</span></li>)}</ol>
          <p className="mt-3 text-xs text-muted">Slurry solvent amount, drying temperature/time and pressing pressure are not modelled — they do not change the active mass in this calculator. Record them in your lab notes.</p></div>
      </div>
      {electrode && <><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Dry coating / electrode" value={f(electrode.dry_coating_mg_per_electrode)} unit="mg" cls="User Input" />
        <Kpi label="Active mass / electrode" value={f(electrode.active_mass_mg_per_electrode, 3)} unit="mg" cls="User Input" />
        <Kpi label="Total active mass (2 electrodes)" value={f(electrode.total_active_mass_mg, 3)} unit="mg" cls="User Input" />
        <Kpi label="Areal active loading" value={f(electrode.areal_active_loading_mg_cm2, 3)} unit="mg/cm²" cls="User Input" /></div>
        <button className="btn w-fit" onClick={() => download("electrode_recipe.csv", toCSV([{ ...recipe, ...electrode, components_mg: JSON.stringify(electrode.components_mg) }]))}>Download CSV</button></>}
    </Page>);
}
