"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Play, Pause, Square, RotateCcw } from "lucide-react";
import { useApp } from "@/lib/store"; import { getMaterial } from "@/lib/materials"; import { resolve, num } from "@/lib/resolve";
import { runProcess, REQUIRED } from "@/lib/run"; import { api } from "@/lib/api"; import { cellParams } from "@/lib/cell";
import { useTelemetry } from "@/lib/useTelemetry"; import Reactor from "@/components/simulation/Reactor";
import { Kpi, Page, Warn, f } from "@/components/ui/kit"; import { Badge } from "@/components/ui/badge"; import { PROPS } from "@/lib/materials";

const ELEC_MIN = 60; // animation-only duration for electrode fabrication (sim minutes)
export default function Simulation() {
  const { materialId, mode, user, process, set, recipe, cell, electrode } = useApp(); const m = getMaterial(materialId);
  const [t, setT] = useState(0); const [state, setState] = useState<"idle" | "running" | "paused" | "done">("idle");
  const [speed, setSpeed] = useState(60); const [err, setErr] = useState(""); const [missing, setMissing] = useState<string[]>([]);
  const tel = useTelemetry("simulation", state !== "idle"); const started = useRef(false);

  const act = process?.activation; const r = (k: any) => resolve(materialId, k, mode, user);
  const seg = useMemo(() => {
    if (!process) return null;
    const d = process.drying.curve.at(-1)!.t_min; const p = process.furnace.at(-1)!.t_min; const a = num(r("actTime")) ?? 30;
    return { d, p, a, e: ELEC_MIN, aMissing: num(r("actTime")) == null, total: d + p + a + ELEC_MIN };
  }, [process, mode, user, materialId]);

  useEffect(() => { if (state !== "running") return; const id = setInterval(() => setT((x) => x + speed * 0.1), 100); return () => clearInterval(id); }, [state, speed]);
  useEffect(() => { if (seg && t >= seg.total && state === "running") setState("done"); }, [t, seg, state]);

  const where = (() => {
    if (!seg || !process) return { name: "Idle", local: 0, frac: 0 };
    if (t < seg.d) return { name: "Drying", local: t, frac: t / seg.d };
    let x = t - seg.d; if (x < seg.p) return { name: "Pyrolysis", local: x, frac: x / seg.p };
    x -= seg.p; if (x < seg.a) return { name: "Activation", local: x, frac: x / seg.a };
    x -= seg.a; if (x < seg.e) return { name: "Electrode fabrication", local: x, frac: x / seg.e };
    return { name: "Supercapacitor testing", local: x - seg.e, frac: 1 };
  })();

  // derived live quantities
  const pick = (arr: any[], key: string, tt: number) => { if (!arr.length) return 0; const i = Math.min(arr.length - 1, Math.max(0, Math.round((tt / arr.at(-1).t_min) * (arr.length - 1)))); return arr[i][key]; };
  let moisture = process ? process.drying.curve[0].moisture_pct : 0, mass = process?.mass_balance_g.initial ?? 0, furnace = 25, status = "Idle";
  if (process && seg) {
    if (where.name === "Drying") { moisture = pick(process.drying.curve, "moisture_pct", where.local); mass = pick(process.drying.curve, "mass_g", where.local); furnace = 105; status = "Drying biomass"; }
    else { moisture = process.drying.final_moisture_pct; mass = process.mass_balance_g.after_drying; }
    if (where.name === "Pyrolysis") { furnace = pick(process.furnace, "temp_c", where.local); mass = process.mass_balance_g.after_drying - (process.mass_balance_g.after_drying - process.mass_balance_g.biochar) * where.frac; status = pick(process.furnace, "phase", where.local) === "ramp" ? "Heating (ramp)" : "Holding at temperature"; }
    if (["Activation", "Electrode fabrication", "Supercapacitor testing"].includes(where.name)) mass = process.mass_balance_g.biochar;
    if (where.name === "Activation") { furnace = num(r("actT")) ?? 25; status = "Activating"; const ac = process.mass_balance_g.activated_carbon; if (ac != null) mass = process.mass_balance_g.biochar - (process.mass_balance_g.biochar - ac) * where.frac; }
    if (["Electrode fabrication", "Supercapacitor testing"].includes(where.name)) { const ac = process.mass_balance_g.activated_carbon; mass = ac ?? mass; furnace = 25; status = where.name; }
  }
  const cspR = r("csp"), csp = num(cspR);
  const cp = cellParams(cell, csp, electrode?.total_active_mass_mg ?? null);

  // Stage 5 side-effects: electrode calc + telemetry start
  useEffect(() => {
    if (where.name !== "Electrode fabrication" || electrode) return;
    api("/api/electrode/calc", { carbon_pct: recipe.carbon, carbon_black_pct: recipe.black, binder_pct: recipe.binder, coating_area_cm2: recipe.areaCm2, mass_loading_mg_cm2: recipe.loading, electrodes: 2, carbon_black_counts_as_active: recipe.carbonBlackActive })
      .then((e) => set({ electrode: e })).catch((e) => setErr(e.message));
  }, [where.name]);
  useEffect(() => {
    if (where.name !== "Supercapacitor testing" || started.current || !cp.ok) return; started.current = true;
    tel.configure(cp.payload).then(() => tel.setMode("charge")).catch((e) => setErr(String(e.message ?? e)));
  }, [where.name, cp.ok]);

  const start = async () => {
    setErr("");
    if (state === "paused") return setState("running");
    try { const res: any = await runProcess(materialId, mode, user); setMissing(res.missing);
      if (res.missing.length) return; set({ process: res.result, electrode: null }); setT(0); started.current = false; setState("running"); }
    catch (e: any) { setErr(e.message); }
  };
  const reset = () => { setState("idle"); setT(0); started.current = false; tel.setMode("reset").catch(() => {}); };
  const stop = () => { setState("idle"); tel.setMode("idle").catch(() => {}); };
  const lastT = tel.last;
  const stages = ["Drying", "Pyrolysis", "Activation", "Electrode fabrication", "Supercapacitor testing"];

  return (
    <Page title="Connected Process Simulation" sub={`Material: ${m.name} · Mode: ${mode}. Drying → pyrolysis → activation → electrode → supercapacitor test, all driven by the shared material state. Time is compressed.`}>
      {err && <Warn tone="err">{err}</Warn>}
      {missing.length > 0 && <Warn>Cannot start — values not provided by any reference for <b>{m.name}</b>: {missing.map((k) => PROPS.find((p) => p.key === k)!.label).join(", ")}. Enter them on the Materials page (or switch to Synthetic Demo Mode for labelled placeholders).</Warn>}
      <div className="card flex flex-wrap items-center gap-2">
        <button className="btn btn-primary" onClick={start} disabled={state === "running"}><Play size={14} />{state === "paused" ? "Resume" : "Start"}</button>
        <button className="btn" onClick={() => setState("paused")} disabled={state !== "running"}><Pause size={14} />Pause</button>
        <button className="btn" onClick={stop} disabled={state === "idle"}><Square size={14} />Stop</button>
        <button className="btn" onClick={reset}><RotateCcw size={14} />Reset</button>
        <label className="ml-auto flex items-center gap-2 text-xs text-muted">Speed {speed} sim-min/s<input type="range" min={5} max={600} step={5} value={speed} onChange={(e) => setSpeed(+e.target.value)} /></label>
      </div>
      <div className="flex flex-wrap gap-1.5">{stages.map((s, i) => { const idx = stages.indexOf(where.name); const on = where.name === s; return <span key={s} className={`rounded-full border px-3 py-1 text-xs ${on ? "border-brand bg-brand/20 text-brand2" : idx > i || state === "done" ? "border-brand/30 text-brand/70" : "border-edge text-zinc-500"}`}>{i + 1}. {s}</span>; })}</div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card"><Reactor stage={where.name === "Idle" ? "Idle" : where.name} temp={furnace} progress={where.frac} label={status} />
          {seg?.aMissing && where.name === "Activation" && <Warn>Activation time not provided by reference — stage length is animation-only.</Warn>}</div>
        <div className="grid grid-cols-2 gap-3">
          <Kpi label="Stage" value={where.name} sub={state} />
          <Kpi label="Furnace / stage temp" value={f(furnace, 0)} unit="°C" cls="Illustrative" />
          <Kpi label="Moisture" value={f(moisture, 2)} unit="%" cls="Illustrative" sub="first-order drying (placeholder kinetics)" />
          <Kpi label="Current mass" value={f(mass, 1)} unit="g" cls="Illustrative" />
          <Kpi label="Final biochar" value={process ? f(process.pyrolysis.biochar_mass_g, 1) : "—"} unit="g" cls={process ? (process.yield_source === "ml" ? "ML Prediction" : process.yield_source === "reference" ? "Research" : "User Input") : "Not provided"} sub={process ? `${f(process.pyrolysis.yield_pct, 1)} % yield (${process.yield_source})` : undefined} />
          <Kpi label="Activated carbon" value={act?.activated_carbon_mass_g != null ? f(act.activated_carbon_mass_g, 1) : "—"} unit="g" cls={act?.activated_carbon_mass_g != null ? "Research" : "Not provided"} sub={act?.note ?? undefined} />
          <Kpi label="BET (reference, not computed)" value={f(num(r("bet")))} unit="m²/g" cls={r("bet").cls} />
          <Kpi label="Ref. specific capacitance" value={f(csp)} unit="F/g" cls={cspR.cls} />
        </div>
      </div>
      {process?.pyrolysis.warning && <Warn>{process.pyrolysis.warning}</Warn>}
      {process?.yield_source === "reference" && <Warn tone="info">Biochar yield uses the value reported by the cited study ({m.name}); it is valid for that study’s conditions and is not re-estimated when you change the temperature.</Warn>}
      {process?.yield_source === "ml" && <Warn tone="info">Biochar yield comes from the original Random Forest (ML prediction). Predicted ± {f(process.ml?.test_mae_pct, 1)} pp typical test error.</Warn>}
      {process && <div className="card"><h2>Drying: moisture vs time <Badge cls="Illustrative" /></h2><div className="h-56"><ResponsiveContainer><LineChart data={process.drying.curve}>
        <CartesianGrid stroke="#16301f" /><XAxis dataKey="t_min" tickFormatter={(v) => (+v).toFixed(0)} stroke="#7c9a86" fontSize={11} label={{ value: "Drying time (min)", position: "insideBottom", offset: -2, fill: "#7c9a86", fontSize: 11 }} />
        <YAxis stroke="#7c9a86" fontSize={11} label={{ value: "Moisture (%)", angle: -90, position: "insideLeft", fill: "#7c9a86", fontSize: 11 }} /><Tooltip contentStyle={{ background: "#0a130d", border: "1px solid #16301f" }} formatter={(v: number) => v.toFixed(2)} />
        <Line dataKey="moisture_pct" stroke="#fb923c" strokeDasharray="5 3" dot={false} /></LineChart></ResponsiveContainer></div></div>}
      {where.name === "Supercapacitor testing" && (
        <div className="card"><h2>Live electrical test <Badge cls="Synthetic Demo" /></h2>
          {!cp.ok ? <Warn>Electrical test needs a specific capacitance and electrode active mass. Specific capacitance for {m.name} is “{cspR.cls}” — enter it on the Materials page (or use Synthetic Demo Mode).</Warn> :
            <><p className="mb-2 text-xs text-muted">{lastT?.label ?? "Waiting for backend…"} · window {cp.vmax} V ({cp.el.name}){cp.clamped && " — clamped to electrolyte maximum"}</p>
              <div className="h-48"><ResponsiveContainer><LineChart data={tel.data}><CartesianGrid stroke="#16301f" /><XAxis dataKey="t_s" stroke="#7c9a86" fontSize={11} tickFormatter={(v) => (+v).toFixed(0)} label={{ value: "Time (s)", position: "insideBottom", offset: -2, fill: "#7c9a86", fontSize: 11 }} />
                <YAxis stroke="#7c9a86" fontSize={11} label={{ value: "Voltage (V)", angle: -90, position: "insideLeft", fill: "#7c9a86", fontSize: 11 }} /><Tooltip contentStyle={{ background: "#0a130d", border: "1px solid #16301f" }} /><Line dataKey="voltage_v" stroke="#f472b6" dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>
              <div className="mt-2 flex gap-2"><button className="btn" onClick={() => tel.setMode("charge")}>Charge</button><button className="btn" onClick={() => tel.setMode("discharge")}>Discharge ({cell.load})</button><button className="btn" onClick={() => tel.setMode("idle")}>Idle</button></div></>}
        </div>)}
      <p className="text-xs text-muted">Mass balance uses the assumption that yield is on a dried-feed basis. Drying kinetics and stage durations are illustrative simulation values.</p>
    </Page>);
}
