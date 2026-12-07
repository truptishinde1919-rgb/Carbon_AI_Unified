"use client";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from "recharts";
import type { ResearchChart, ResearchChartPoint } from "@/types";
import { Badge } from "@/components/ui/badge";

function ChartTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: ResearchChartPoint }> }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="max-w-xs rounded-lg border border-edge bg-bg p-2.5 text-xs text-zinc-200 shadow-lg">
      <div className="font-semibold text-white">{p.biomass}</div>
      <div className="text-[11px] text-muted">{p.paper_short_label}</div>
      <div className="mt-1 text-brand2">
        {p.parameter_label}: <b>{p.value}</b> {p.unit}
        {p.is_range_midpoint && p.range_min != null && p.range_max != null && (
          <span className="ml-1 text-muted">(range midpoint of {p.range_min}–{p.range_max})</span>
        )}
      </div>
      <div className="mt-1 space-y-0.5 text-[11px] text-zinc-400">
        <div>DOI: {p.doi}</div>
        <div>Page ref: {p.page_ref ?? "Pending PDF verification"}</div>
        <div>Scope: {p.application_scope === "water_treatment_adsorption" ? "Water treatment (adsorption)" : "Supercapacitor"}</div>
        {p.testing_config !== "not_applicable" && <div>Testing config: {p.testing_config}</div>}
        {p.conditions && <div>Conditions: {p.conditions}</div>}
      </div>
    </div>
  );
}

export default function ResearchCharts({ charts }: { charts: ResearchChart[] }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {charts.map((ch) => {
        const hasWaterTreatment = ch.points.some((p) => p.application_scope === "water_treatment_adsorption");
        return (
          <div key={ch.id} className="card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">{ch.title}</h3>
                <p className="text-[11px] text-muted">Unit: {ch.unit} · {ch.points.length} reported point{ch.points.length === 1 ? "" : "s"}{ch.not_reported_count > 0 ? ` · ${ch.not_reported_count} not reported/pending PDF` : ""}</p>
              </div>
              <div className="flex items-center gap-1">
                {hasWaterTreatment && (
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300">
                    Includes water-treatment study
                  </span>
                )}
                <Badge cls="Research" />
              </div>
            </div>

            <div className="mt-3 h-56">
              {ch.points.length > 0 ? (
                <ResponsiveContainer>
                  <BarChart data={ch.points} margin={{ top: 8, right: 12, left: 4, bottom: 24 }}>
                    <CartesianGrid stroke="#16301f" />
                    <XAxis
                      dataKey="label"
                      stroke="#7c9a86"
                      fontSize={10}
                      interval={0}
                      angle={-12}
                      textAnchor="end"
                      height={42}
                    />
                    <YAxis
                      stroke="#7c9a86"
                      fontSize={11}
                      width={58}
                      label={{ value: ch.unit, angle: -90, position: "insideLeft", fill: "#7c9a86", fontSize: 11 }}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                      {ch.points.map((pt) => (
                        <Cell
                          key={pt.record_id}
                          fill={pt.application_scope === "water_treatment_adsorption" ? "#f59e0b" : "#38bdf8"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="grid h-full place-items-center rounded-lg border border-dashed border-edge p-4 text-center text-xs text-muted">
                  Not reported in paper / awaiting PDF extraction for {ch.title} ({ch.unit}). No values are invented.
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
