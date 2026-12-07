"use client";
import { useEffect, useMemo, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from "recharts";
import { api } from "@/lib/api"; import { useApp } from "@/lib/store"; import { MATERIALS, getMaterial } from "@/lib/materials"; import { resolve, num } from "@/lib/resolve";
import { mlPayload } from "@/lib/run"; import ChartCard, { Series, Area } from "@/components/analytics/ChartCard"; import { Page, Warn } from "@/components/ui/kit";
import { saturating, throughOrigin } from "@/lib/illustrative"; import { Badge } from "@/components/ui/badge";

const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
const DS_COL: Record<string, string> = { temperature_c: "Temperature (C )", heating_rate_c_min: "Heating Rate (C/min)", residence_time_min: "Residence Time (min)" };

export default function Graphs() {
  const { materialId, mode, user, process } = useApp(); const m = getMaterial(materialId);
  const [compare, setCompare] = useState<string[]>([]); const ids = Array.from(new Set([materialId, ...compare]));
  const [err, setErr] = useState(""); const [dry, setDry] = useState<any>(null); const [dryT, setDryT] = useState<any[]>([]);
  const [ml, setMl] = useState<Record<string, Series[]>>({});
  const r = (id: string, k: any) => resolve(id, k, mode, user);

  useEffect(() => { // 1 & 2: drying
    const mass = num(r(materialId, "mass")), moist = num(r(materialId, "moisture")), T = num(r(materialId, "dryT")), dur = num(r(materialId, "dryTime"));
    if (mass == null || moist == null || T == null || dur == null) { setDry(null); setDryT([]); return; }
    api("/api/process/drying", { initial_mass_g: mass, moisture_pct: moist, temp_c: T, duration_min: dur }).then(setDry).catch((e) => setErr(e.message));
    Promise.all([50, 70, 90, 105, 120, 150].map((t) => api("/api/process/drying", { initial_mass_g: mass, moisture_pct: moist, temp_c: t, duration_min: dur }).then((d) => ({ x: t, y: d.curve.at(-1).removed_pct })))).then(setDryT).catch((e) => setErr(e.message));
  }, [materialId, mode, JSON.stringify(user[materialId])]);

  useEffect(() => { // 3-5: ML sweeps + dataset points + reference anchor per material
    (async () => { const out: Record<string, Series[]> = {};
      for (const id of ids) { const mat = getMaterial(id); const base = mlPayload(id, mode, user); if (!base) continue;
        for (const [field, vals] of [["temperature_c", range(250, 900, 14)], ["heating_rate_c_min", range(2, 60, 14)], ["residence_time_min", range(5, 180, 14)]] as const) {
          try { const sw = await api("/api/ml/sweep", { inputs: base, field, values: vals });
            const ds = await api(`/api/ml/dataset?feedstock=${encodeURIComponent(mat.mlFeedstock!)}&x=${encodeURIComponent(DS_COL[field])}`);
            (out[field] ??= []).push({ name: `${mat.name} — model`, cls: "ML Prediction", kind: "line", data: sw.points },
              { name: `${mat.mlFeedstock} — published data`, cls: "Research", kind: "points", data: ds.points }); } catch (e: any) { setErr(e.message); } } }
      setMl(out); })(); }, [ids.join(","), mode, JSON.stringify(user)]);

  const refPts = (key: any, xKey: any) => ids.flatMap((id) => { const cy = r(id, "charYield"), x = r(id, xKey); return cy.cls === "Research" && num(x) != null ? [{ x: num(x)!, y: num(cy)! }] : []; });
  const withRef = (field: string, xKey: any): Series[] => [...(ml[field] ?? []), ...(refPts("charYield", xKey).length ? [{ name: "Cited study (single reported point)", cls: "Research" as const, kind: "points" as const, data: refPts("charYield", xKey) }] : [])];

  const shell = getMaterial("coconut_shell"), husk = getMaterial("coconut_husk");
  const actT = ids.flatMap((id) => { const a = r(id, "actT"), b = r(id, "bet"); return a.cls === "Research" && typeof a.value === "number" && num(b) != null && getMaterial(id).reference.actT?.range === undefined ? [{ id, x: a.value, y: num(b)! }] : []; });
  const huskActive = ids.includes("coconut_husk");
  const areas: Area[] = huskActive ? [{ x1: 750, x2: 900, y1: 823, y2: 1033.2, label: "Coconut husk: reported T-range & BET range (pairing not given)" }] : [];
  const g7: Series[] = actT.length ? [{ name: "Cited study point", cls: "Research", kind: "points", data: actT.map(({ x, y }) => ({ x, y })) }, { name: "Shape through cited point", cls: "Illustrative", kind: "line", data: saturating(actT[0].x, actT[0].y, range(600, 950, 30), 700) }] : [];
  const acy = ids.flatMap((id) => { const a = r(id, "actTime"), y = r(id, "acYield"); return a.cls === "Research" && y.cls === "Research" ? [{ x: num(a)!, y: num(y)! }] : []; });
  const bc = ids.flatMap((id) => { const b = r(id, "bet"), c = r(id, "csp"); return b.cls === "Research" && c.cls === "Research" ? [{ x: num(b)!, y: num(c)! }] : []; });
  const g9: Series[] = bc.length ? [{ name: "Cited study point", cls: "Research", kind: "points", data: bc }, { name: "Proportional line through cited point", cls: "Illustrative", kind: "line", data: throughOrigin(bc[0].x, bc[0].y, range(0, 1400, 15)) }] : [];
  const mb = process ? [["Initial (wet)", process.mass_balance_g.initial], ["After drying", process.mass_balance_g.after_drying], ["Biochar", process.mass_balance_g.biochar], ["Activated carbon", process.mass_balance_g.activated_carbon]].filter(([, v]) => v != null).map(([k, v]) => ({ k, v })) : [];

  return (
    <Page title="Property-Specific Graphs" sub="Each graph isolates one relationship. Colour and badge show where the data comes from; dashed lines are illustrative shapes, never measurements. You can overlay your own lab points on any graph.">
      {err && <Warn tone="err">{err}</Warn>}
      <div className="card flex flex-wrap items-center gap-2 text-xs"><span className="text-muted">Compare materials:</span>
        {MATERIALS.filter((x) => x.id !== materialId).map((x) => <button key={x.id} onClick={() => setCompare((c) => c.includes(x.id) ? c.filter((y) => y !== x.id) : [...c, x.id])} className={`btn ${compare.includes(x.id) ? "btn-primary" : ""}`}>{x.name}</button>)}</div>
      {ids.includes("coconut_husk") && ids.includes("coconut_shell") && <Warn tone="info">Coconut Husk and Coconut Shell share the model class “Coconut Waste”; their ML curves differ only if their input values differ.</Warn>}
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard id="g1_moisture_vs_time" title="1 · Moisture vs drying time" xLabel="Drying time (min)" yLabel="Moisture (%)" series={dry ? [{ name: m.name, cls: "Illustrative", kind: "line", data: dry.curve.map((p: any) => ({ x: p.t_min, y: p.moisture_pct })) }] : []} note="Mass balance exact; time course is a first-order placeholder model." empty="Needs mass, moisture, drying temperature & time — enter them on the Materials page or use Synthetic Demo Mode." />
        <ChartCard id="g2_temp_vs_removal" title="2 · Drying temperature vs moisture removal" xLabel="Drying temperature (°C)" yLabel="Moisture removed (% of initial water)" series={dryT.length ? [{ name: m.name, cls: "Illustrative", kind: "line", data: dryT }] : []} note="After the selected drying duration; illustrative kinetics." />
        <ChartCard id="g3_pyro_temp_vs_yield" title="3 · Pyrolysis temperature vs biochar yield" xLabel="Pyrolysis temperature (°C)" yLabel="Biochar yield (%)" series={withRef("temperature_c", "pyroT")} note="Model curve holds all other inputs at the Materials-page values/medians." empty="No ML class for this material." />
        <ChartCard id="g4_heating_vs_yield" title="4 · Heating rate vs biochar yield" xLabel="Heating rate (°C/min)" yLabel="Biochar yield (%)" series={withRef("heating_rate_c_min", "heating")} />
        <ChartCard id="g5_residence_vs_yield" title="5 · Residence time vs biochar yield" xLabel="Residence time (min)" yLabel="Biochar yield (%)" series={withRef("residence_time_min", "residence")} />
        <ChartCard id="g6_temp_vs_carbon" title="6 · Pyrolysis temperature vs carbon content of char" xLabel="Pyrolysis temperature (°C)" yLabel="Carbon content of char (wt%)" series={[]} empty="No supported model or cited data for char carbon content vs temperature. Add your own lab measurements below." note="Deliberately left empty rather than fabricating intermediate values." />
        <ChartCard id="g7_act_temp_vs_bet" title="7 · Activation temperature vs BET surface area" xLabel="Activation temperature (°C)" yLabel="BET surface area (m²/g)" series={g7} areas={areas} empty="No cited activation-temperature/BET pair for this selection." note="Shaded box = ranges reported for coconut husk; the study's T↔BET pairing is not given, so no curve is drawn inside it." />
        <ChartCard id="g8_act_time_vs_yield" title="8 · Activation time vs activated-carbon yield" xLabel="Activation time (min)" yLabel="AC yield from char (%)" series={acy.length ? [{ name: "Cited study", cls: "Research", kind: "points", data: acy }] : []} empty="No cited time/yield pair for this selection." />
        <ChartCard id="g9_bet_vs_csp" title="9 · BET surface area vs specific capacitance" xLabel="BET surface area (m²/g)" yLabel="Specific capacitance (F/g)" series={g9} empty="No cited BET/capacitance pair for this selection." note="Cited pair as given in the project brief (Taer 2018) — verify the pairing in the paper. Capacitance is not simply proportional to area in real materials." />
        <div className="card"><div className="flex items-center justify-between"><h2 className="!text-base">10 · Carbon mass balance</h2><Badge cls="Illustrative" /></div>
          <div className="mt-2 h-64">{mb.length ? <ResponsiveContainer><BarChart data={mb} margin={{ bottom: 18, left: 4 }}><CartesianGrid stroke="#16301f" /><XAxis dataKey="k" stroke="#7c9a86" fontSize={11} label={{ value: "Process stage", position: "insideBottom", offset: -10, fill: "#7c9a86", fontSize: 11 }} />
            <YAxis stroke="#7c9a86" fontSize={11} width={56} label={{ value: "Mass (g)", angle: -90, position: "insideLeft", fill: "#7c9a86", fontSize: 11 }} /><Tooltip contentStyle={{ background: "#0a130d", border: "1px solid #16301f" }} formatter={(v: number) => v.toFixed(1)} />
            <Bar dataKey="v">{mb.map((_, i) => <Cell key={i} fill={["#a16207", "#ca8a04", "#52525b", "#22c55e"][i]} />)}</Bar></BarChart></ResponsiveContainer> : <div className="grid h-full place-items-center rounded border border-dashed border-edge text-xs text-muted">Run the Process Simulation first.</div>}</div>
          <p className="mt-1 text-[11px] text-muted">Total mass (not elemental carbon); elemental carbon balance requires measured C content of each stage.</p></div>
      </div>
    </Page>);
}
