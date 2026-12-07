"use client";
import { ComposedChart, Line, Scatter, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid, ReferenceArea } from "recharts";
import { CLS_COLOR, Badge } from "@/components/ui/badge"; import type { DataClass } from "@/types"; import { toCSV, download } from "@/lib/csv";
import { useState } from "react"; import { useApp } from "@/lib/store";
export interface Series { name: string; cls: DataClass; data: { x: number; y: number }[]; kind: "line" | "points" }
export interface Area { x1: number; x2: number; y1: number; y2: number; label: string }
const PAL = ["#22c55e", "#38bdf8", "#f59e0b", "#e879f9", "#f87171"];
export default function ChartCard({ id, title, xLabel, yLabel, series, areas, note, empty, allowLab = true }: { id: string; title: string; xLabel: string; yLabel: string; series: Series[]; areas?: Area[]; note?: string; empty?: string; allowLab?: boolean }) {
  const { labPoints, addLab, clearLab } = useApp(); const lab = labPoints[id] ?? [];
  const [x, setX] = useState(""); const [y, setY] = useState("");
  const all: Series[] = [...series, ...(lab.length ? [{ name: "Your lab data", cls: "Lab Measurement" as DataClass, data: lab, kind: "points" as const }] : [])];
  const has = all.some((s) => s.data.length);
  const exp = () => download(`${id}.csv`, toCSV(all.flatMap((s) => s.data.map((p) => ({ series: s.name, data_class: s.cls, x: p.x, y: p.y, x_label: xLabel, y_label: yLabel })))));
  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="!text-base">{title}</h2>
        <div className="flex flex-wrap gap-1">{Array.from(new Set(all.filter((s) => s.data.length).map((s) => s.cls))).map((c) => <Badge key={c} cls={c} />)}</div></div>
      {note && <p className="mt-1 text-[11px] text-muted">{note}</p>}
      <div className="mt-2 h-64">{has || areas?.length ? (
        <ResponsiveContainer><ComposedChart margin={{ top: 8, right: 12, left: 4, bottom: 18 }}>
          <CartesianGrid stroke="#16301f" /><XAxis type="number" dataKey="x" domain={["auto", "auto"]} stroke="#7c9a86" fontSize={11} label={{ value: xLabel, position: "insideBottom", offset: -10, fill: "#7c9a86", fontSize: 11 }} />
          <YAxis type="number" dataKey="y" domain={["auto", "auto"]} stroke="#7c9a86" fontSize={11} width={56} label={{ value: yLabel, angle: -90, position: "insideLeft", fill: "#7c9a86", fontSize: 11, dy: 40 }} />
          <Tooltip contentStyle={{ background: "#0a130d", border: "1px solid #16301f", fontSize: 12 }} formatter={(v: number) => (+v).toFixed(2)} labelFormatter={(l) => `${xLabel}: ${l}`} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {areas?.map((a, i) => <ReferenceArea key={i} x1={a.x1} x2={a.x2} y1={a.y1} y2={a.y2} fill="#38bdf8" fillOpacity={0.12} stroke="#38bdf8" strokeDasharray="3 3" label={{ value: a.label, fill: "#38bdf8", fontSize: 10 }} />)}
          {all.filter((s) => s.data.length).map((s, i) => s.kind === "line"
            ? <Line key={s.name} name={`${s.name} [${s.cls}]`} data={s.data} dataKey="y" stroke={CLS_COLOR[s.cls] ?? PAL[i % 5]} strokeWidth={2} strokeDasharray={s.cls === "Illustrative" ? "6 4" : undefined} dot={false} isAnimationActive={false} />
            : <Scatter key={s.name} name={`${s.name} [${s.cls}]`} data={s.data} fill={CLS_COLOR[s.cls] ?? PAL[i % 5]} isAnimationActive={false} />)}
        </ComposedChart></ResponsiveContainer>) : <div className="grid h-full place-items-center rounded-lg border border-dashed border-edge p-4 text-center text-xs text-muted">{empty ?? "No data available for the current selection."}</div>}</div>
      <div className="mt-2 flex flex-wrap items-end gap-2 text-xs">
        {allowLab && <><input className="inp !w-24" placeholder="x" value={x} onChange={(e) => setX(e.target.value)} /><input className="inp !w-24" placeholder="y" value={y} onChange={(e) => setY(e.target.value)} />
          <button className="btn" onClick={() => { if (x !== "" && y !== "" && !isNaN(+x) && !isNaN(+y)) { addLab(id, { x: +x, y: +y }); setX(""); setY(""); } }}>Add lab point</button>
          {lab.length > 0 && <button className="btn" onClick={() => clearLab(id)}>Clear</button>}</>}
        <button className="btn ml-auto" onClick={exp}>CSV</button></div>
    </div>);
}
