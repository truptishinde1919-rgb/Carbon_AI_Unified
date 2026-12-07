"use client";
import { ReactNode } from "react";
import { Badge } from "./badge";
import type { DataClass } from "@/types";

export function Kpi({ label, value, unit, cls, sub }: { label: string; value: ReactNode; unit?: string; cls?: DataClass; sub?: string }) {
  return (
    <div className="card rise">
      <div className="flex items-start justify-between gap-2"><span className="text-xs text-muted">{label}</span>{cls && <Badge cls={cls} />}</div>
      <div className="mt-1 text-2xl font-semibold text-white">{value}{unit && <span className="ml-1 text-sm font-normal text-muted">{unit}</span>}</div>
      {sub && <div className="mt-1 text-[11px] text-muted">{sub}</div>}
    </div>
  );
}
export function Page({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return <div className="space-y-5"><div><h1>{title}</h1>{sub && <p className="mt-1 max-w-3xl text-sm text-muted">{sub}</p>}</div>{children}</div>;
}
export function Num({ label, value, onChange, unit, step = "any", min, max, disabled }: { label: string; value: number | ""; onChange: (v: number | "") => void; unit?: string; step?: string; min?: number; max?: number; disabled?: boolean }) {
  return (
    <label className="block"><span className="lbl">{label}{unit ? ` (${unit})` : ""}</span>
      <input className="inp" type="number" step={step} min={min} max={max} disabled={disabled} value={value}
        onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))} /></label>
  );
}
export function Warn({ children, tone = "warn" }: { children: ReactNode; tone?: "warn" | "info" | "err" }) {
  const c = tone === "err" ? "border-red-500/40 bg-red-500/10 text-red-200" : tone === "info" ? "border-research/30 bg-research/5 text-sky-200" : "border-amber-500/40 bg-amber-500/10 text-amber-200";
  return <div className={`rounded-lg border px-3 py-2 text-xs ${c}`}>{children}</div>;
}
export const f = (v: number | null | undefined, d = 2) => (v == null || Number.isNaN(v) ? "—" : v.toLocaleString(undefined, { maximumFractionDigits: d }));
