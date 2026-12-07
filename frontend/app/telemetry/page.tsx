"use client";
import { useState } from "react";
import { LineChart, Line, ScatterChart, Scatter, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { useApp } from "@/lib/store"; import { resolve, num } from "@/lib/resolve"; import { cellParams } from "@/lib/cell"; import { LOADS } from "@/lib/loads";
import { useTelemetry } from "@/lib/useTelemetry"; import { Kpi, Page, Warn, f } from "@/components/ui/kit"; import { Badge } from "@/components/ui/badge"; import { toCSV, download } from "@/lib/csv";
import { API } from "@/lib/api";

function Chart({ data, x, y, xl, yl, color = "#22c55e", scatter }: { data: any[]; x: string; y: string; xl: string; yl: string; color?: string; scatter?: boolean }) {
  const common = (<><CartesianGrid stroke="#16301f" /><XAxis dataKey={x} type="number" domain={["auto", "auto"]} stroke="#7c9a86" fontSize={10} tickFormatter={(v) => (+v).toFixed(+v < 10 ? 1 : 0)} label={{ value: xl, position: "insideBottom", offset: -8, fill: "#7c9a86", fontSize: 10 }} />
    <YAxis dataKey={y} type="number" domain={["auto", "auto"]} stroke="#7c9a86" fontSize={10} width={52} tickFormatter={(v) => (+v).toPrecision(2)} label={{ value: yl, angle: -90, position: "insideLeft", fill: "#7c9a86", fontSize: 10, dy: 30 }} />
    <Tooltip contentStyle={{ background: "#0a130d", border: "1px solid #16301f", fontSize: 12 }} formatter={(v: number) => (+v).toPrecision(4)} /></>);
  return <div className="h-52"><ResponsiveContainer>{scatter ? <ScatterChart margin={{ bottom: 14, left: 2 }}>{common}<Scatter data={data} fill={color} isAnimationActive={false} /></ScatterChart>
    : <LineChart data={data} margin={{ bottom: 14, left: 2 }}>{common}<Line dataKey={y} stroke={color} dot={false} isAnimationActive={false} /></LineChart>}</ResponsiveContainer></div>;
}
export default function Telemetry() {
  const { materialId, mode, user, cell, setCell, electrode } = useApp(); const [src, setSrc] = useState<"simulation" | "hardware">("simulation");
  const tel = useTelemetry(src); const csp = num(resolve(materialId, "csp", mode, user)); const cp = cellParams(cell, csp, electrode?.total_active_mass_mg ?? null);
  const [err, setErr] = useState(""); const [ready, setReady] = useState(false);
  const last = tel.last; const hw = src === "hardware"; const mTotKg = cp.ok ? cp.mTot / 1000 : null;
  const live = last && !hw ? last : null; const hwOn = hw && last && (last as any).connected !== false && last.source === "hardware";
  const configure = async () => { setErr(""); if (!cp.ok) return setErr("Needs specific capacitance (Materials) and electrode active mass (Electrode Fabrication)."); try { await tel.configure(cp.payload); setReady(true); } catch (e: any) { setErr(e.message); } };
  const act = async (m: string) => { if (!ready && m !== "reset") await configure(); await tel.setMode(m); };
  const eWhKg = live && mTotKg ? live.energy_wh / mTotKg : null; const pWkg = live && mTotKg ? live.power_w / mTotKg : null;
  const rag = tel.data.filter((d) => mTotKg && d.mode === "discharge" && d.power_w > 0).map((d) => ({ p: d.power_w / mTotKg!, e: d.energy_wh / mTotKg! }));
  const cyc = tel.data.map((d) => ({ n: d.cycles, c: d.capacitance_f }));
  const hdr = hw ? "HARDWARE telemetry" : "SIMULATED telemetry — mathematical model, not sensor data";
  return (
    <Page title="Electrical Testing & Live Telemetry" sub="Two strictly separate modes. Simulated values are never presented as sensor measurements.">
      <div className="card flex flex-wrap items-center gap-2"><button className={`btn ${!hw ? "btn-primary" : ""}`} onClick={() => setSrc("simulation")}>Simulation mode</button><button className={`btn ${hw ? "btn-primary" : ""}`} onClick={() => setSrc("hardware")}>Hardware mode (ESP32)</button>
        <span className="ml-auto text-xs text-muted">WebSocket: {tel.status}</span></div>
      <Warn tone={hw ? "info" : "warn"}>{hdr}</Warn>
      {hw ? <div className="space-y-3">
        {hwOn ? <Warn tone="info">Receiving hardware telemetry (last sample {last!.voltage_v.toFixed(3)} V, {last!.current_a.toFixed(4)} A).</Warn> : <Warn>{tel.note || "No hardware telemetry received."} No physical device is connected — values below stay empty until real samples arrive.</Warn>}
        <div className="card text-xs text-muted"><h2 className="!text-sm">Connect an ESP32</h2><p className="mt-1">POST JSON samples to <code className="text-brand2">{API}/api/telemetry/hardware</code> with header <code>x-device-token: &lt;HARDWARE_TOKEN&gt;</code> (token set as a backend environment variable):</p>
          <pre className="mt-2 overflow-x-auto rounded bg-black/50 p-2 text-[11px] text-zinc-300">{`{"voltage_v": 0.912, "current_a": 0.0105, "temperature_c": 26.4, "device_id": "esp32-01"}`}</pre>
          <p className="mt-1">The page shows “connected” only while samples keep arriving (5 s timeout). Check the ESP32 sketch in <code>docs/esp32_example.ino</code>.</p></div>
        {hwOn && <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Kpi label="Voltage" value={f(last!.voltage_v, 3)} unit="V" /><Kpi label="Current" value={f(last!.current_a * 1000, 2)} unit="mA" /><Kpi label="Power" value={f(last!.voltage_v * Math.abs(last!.current_a) * 1000, 2)} unit="mW" sub="P = V × I (computed)" /></div>}
        {hwOn && <div className="card"><Chart data={tel.data} x="t_s" y="voltage_v" xl="Sample" yl="Voltage (V)" /></div>}
      </div> : <>
        <div className="card space-y-3"><div className="flex flex-wrap items-end gap-3">
          <label><span className="lbl">Load</span><select className="inp" value={cell.load} onChange={(e) => setCell({ load: e.target.value as any })}>{Object.keys(LOADS).map((l) => <option key={l}>{l}</option>)}</select></label>
          <button className="btn" onClick={configure}>Apply cell settings</button><button className="btn btn-primary" onClick={() => act("charge")}>Charge</button><button className="btn" onClick={() => act("discharge")}>Discharge</button><button className="btn" onClick={() => act("idle")}>Idle</button><button className="btn" onClick={() => { act("reset"); }}>Reset</button></div>
          <p className="text-[11px] text-muted">Cell: C_cell = Csp·m/4 from {csp ?? "—"} F/g and the electrode active mass; ESR {cell.esr} Ω and load models are demonstration parameters. Voltage limit {cp.vmax} V ({cp.el.name}).{cp.clamped && " (clamped to the electrolyte ceiling)"}</p>{err && <Warn tone="err">{err}</Warn>}
          {!cp.ok && <Warn>Provide a specific capacitance (research, or via Synthetic Demo Mode) and compute the electrode active mass on the Electrode page first.</Warn>}</div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="Voltage" value={f(live?.voltage_v, 3)} unit="V" cls="Synthetic Demo" /><Kpi label="Current" value={live ? f(live.current_a * 1000, 2) : "—"} unit="mA" cls="Synthetic Demo" />
          <Kpi label="Power" value={live ? f(live.power_w * 1000, 2) : "—"} unit="mW" cls="Synthetic Demo" sub="P = V × I" /><Kpi label="State" value={live?.mode ?? "—"} cls="Synthetic Demo" sub={`cycles ${live?.cycles ?? 0}`} />
          <Kpi label="Specific capacitance" value={f(csp)} unit="F/g" cls={resolve(materialId, "csp", mode, user).cls} sub="input to the model" /><Kpi label="Energy stored" value={live ? `${f(live.energy_j, 3)} J` : "—"} cls="Synthetic Demo" sub={live ? `${f(live.energy_wh * 1000, 4)} mWh · E = ½CV²` : undefined} />
          <Kpi label="Energy density" value={f(eWhKg, 3)} unit="Wh/kg" cls="Synthetic Demo" sub="per total active mass" /><Kpi label="Power density" value={f(pWkg, 2)} unit="W/kg" cls="Synthetic Demo" />
          <Kpi label="ESR" value={f(live?.esr_ohm, 2)} unit="Ω" cls="Synthetic Demo" /></div>
        <div className="grid gap-4 xl:grid-cols-2">
          {([["Voltage vs time", "t_s", "voltage_v", "Time (s)", "Voltage (V)", "#f472b6"], ["Current vs time", "t_s", "current_a", "Time (s)", "Current (A, + charge)", "#38bdf8"], ["Power vs time", "t_s", "power_w", "Time (s)", "Power (W)", "#f59e0b"], ["GCD curve (recent samples)", "t_s", "voltage_v", "Time (s)", "Cell voltage (V)", "#22c55e"]] as const).map(([t, x, y, xl, yl, c], i) =>
            <div key={t} className="card"><div className="flex justify-between"><h2 className="!text-base">{t}</h2><Badge cls="Synthetic Demo" /></div><Chart data={i === 3 ? tel.data.filter((d) => d.mode !== "idle").slice(-300) : tel.data} x={x} y={y} xl={xl} yl={yl} color={c} /></div>)}
          <div className="card"><div className="flex justify-between"><h2 className="!text-base">Energy density vs power density</h2><Badge cls="Synthetic Demo" /></div><Chart data={rag} x="p" y="e" xl="Power density (W/kg)" yl="Energy density (Wh/kg)" scatter color="#a78bfa" /><p className="text-[10px] text-muted">Discharge trajectory of the simulated cell — not a Ragone plot of measured devices.</p></div>
          <div className="card"><div className="flex justify-between"><h2 className="!text-base">Capacitance vs cycle number</h2><Badge cls="Synthetic Demo" /></div><Chart data={cyc} x="n" y="c" xl="Cycle number" yl="Capacitance (F)" /><p className="text-[10px] text-muted">Flat unless a fade rate is set (default 0 %/cycle).</p></div></div>
        <button className="btn" onClick={() => download("telemetry_simulated.csv", toCSV(tel.data as any[]))}>Download simulated CSV</button></>}
    </Page>);
}
