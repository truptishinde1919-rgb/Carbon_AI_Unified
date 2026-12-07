"use client";
import { useApp } from "@/lib/store"; import { MATERIALS, PROPS } from "@/lib/materials"; import { resolve } from "@/lib/resolve";
import { Page, Warn } from "@/components/ui/kit"; import { Badge } from "@/components/ui/badge"; import { toCSV, download } from "@/lib/csv";
import ResearchExplorer from "@/components/research/ResearchExplorer";

const EXTRA_REFS = [
  ["Hung, J.J. (2012)", "The Production of Activated Carbon from Coconut Shells Using Pyrolysis and Fluidized Bed Reactors", "Coconut shell; 600 °C, 2 h, 20 °C/min; 27 % char; steam 900 °C 1 h; 55 % AC yield; ≈1000 m²/g; ≈3 nm."],
  ["SI_Data / SI_Data_References.xlsx", "Compiled biomass-pyrolysis dataset (~140 papers, 70 feedstocks) used to train the Random Forest", "Source rows per paper are listed in SI_Data_References.xlsx in the original repository."],
];
export default function Research() {
  const { materialId, mode, user, process, electrode, recipe, cell } = useApp();
  const rows = MATERIALS.flatMap((m) => PROPS.map((p) => { const r = resolve(m.id, p.key, mode, user); return { material: m.name, property: p.label, unit: p.unit, value: r.value ?? "", range: r.range?.join("–") ?? "", data_class: r.cls, source: r.source }; }));
  const report = () => { const L = [`# CARBON-AI experiment report`, `Generated: ${new Date().toISOString()}`, `Mode: ${mode}`, `Material: ${MATERIALS.find((m) => m.id === materialId)!.name}`, "",
    "> Research references, ML predictions and synthetic demo values are labelled individually. Synthetic values are not laboratory measurements.", "", "## Properties", "| Property | Value | Unit | Class | Source |", "|---|---|---|---|---|",
    ...PROPS.map((p) => { const r = resolve(materialId, p.key, mode, user); return `| ${p.label} | ${r.value ?? "Not provided"} | ${p.unit} | ${r.cls} | ${r.source} |`; }), "",
    "## Process result", process ? "```json\n" + JSON.stringify({ mass_balance_g: process.mass_balance_g, yield_source: process.yield_source, pyrolysis: process.pyrolysis, activation: process.activation }, null, 2) + "\n```" : "_Not run._", "",
    "## Electrode & cell", "```json\n" + JSON.stringify({ recipe, electrode, cell }, null, 2) + "\n```"];
    download("carbon_ai_report.md", L.join("\n"), "text/markdown"); };
  return (
    <Page title="Research Database & Export" sub="Searchable published research database with DOI provenance, parameter categories, biomass comparison, 10 parameter charts, and session export.">
      <Warn>This platform combines research-based reference values, AI model predictions, and synthetic demonstration data. Synthetic values are not actual laboratory measurements.</Warn>
      <ResearchExplorer />
      <div className="card space-y-3"><h2>Additional baseline references</h2>{EXTRA_REFS.map(([a, t, n]) => <div key={a} className="border-t border-edge/60 pt-2 first:border-0 first:pt-0"><div className="text-sm text-white">{a}</div><div className="text-xs italic text-zinc-400">{t}</div><div className="text-xs text-muted">{n}</div></div>)}</div>
      <div className="card"><h2>Data classes</h2><div className="mt-2 flex flex-wrap gap-2 text-xs text-muted">{(["Research", "Lab Measurement", "Synthetic Demo", "ML Prediction", "User Input", "Illustrative", "Not provided"] as const).map((c) => <span key={c} className="flex items-center gap-1"><Badge cls={c} />{{ Research: "value from a cited publication", "Lab Measurement": "entered by you in Lab Mode", "Synthetic Demo": "demo data, not measured", "ML Prediction": "output of the Random Forest", "User Input": "entered, unverified", Illustrative: "shape/placeholder, not data", "Not provided": "no value available" }[c]}</span>)}</div></div>
      <div className="flex flex-wrap gap-2"><button className="btn btn-primary" onClick={report}>Download experiment report (.md)</button><button className="btn" onClick={() => download("carbon_ai_all_materials.csv", toCSV(rows))}>Download all material properties (CSV)</button></div>
    </Page>);
}
