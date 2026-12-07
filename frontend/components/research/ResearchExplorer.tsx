"use client";
import { useEffect, useState } from "react";
import { ExternalLink, Search, ShieldCheck, BarChart3, GitCompare, Database } from "lucide-react";
import { researchApi } from "@/lib/api";
import type {
  ResearchChart, ResearchCompareResponse, ResearchMeta, ResearchRecord,
} from "@/types";
import { Badge } from "@/components/ui/badge";
import { Kpi, Warn } from "@/components/ui/kit";
import { toCSV, download } from "@/lib/csv";
import ResearchCharts from "./ResearchCharts";

type Tab = "records" | "compare" | "charts" | "validation";

function ScopeTag({ scope }: { scope: string }) {
  if (scope === "water_treatment_adsorption") {
    return (
      <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-300">
        Water-Treatment Adsorption (Not Supercapacitor)
      </span>
    );
  }
  return (
    <span className="rounded-full border border-research/40 bg-research/10 px-2 py-0.5 text-[10px] font-medium text-research">
      Supercapacitor Study
    </span>
  );
}

export default function ResearchExplorer() {
  const [meta, setMeta] = useState<ResearchMeta | null>(null);
  const [records, setRecords] = useState<ResearchRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [charts, setCharts] = useState<ResearchChart[]>([]);
  const [cmp, setCmp] = useState<ResearchCompareResponse | null>(null);
  const [tab, setTab] = useState<Tab>("records");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);

  // Search & filter state
  const [q, setQ] = useState("");
  const [paperId, setPaperId] = useState("");
  const [biomass, setBiomass] = useState("");
  const [category, setCategory] = useState("");
  const [scope, setScope] = useState("");
  const [testingConfig, setTestingConfig] = useState("");
  const [includeUnreported, setIncludeUnreported] = useState(true);

  // Comparison selections
  const [cmpBiomasses, setCmpBiomasses] = useState<string[]>([]);
  const [cmpPapers, setCmpPapers] = useState<string[]>([]);
  const [cmpCategory, setCmpCategory] = useState("");

  useEffect(() => {
    researchApi.meta()
      .then((m) => {
        setMeta(m);
        setCmpBiomasses(m.biomasses.slice(0, 3));
      })
      .catch((e) => setErr(String(e.message ?? e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    researchApi.records({
      q: q || undefined,
      paper_id: paperId || undefined,
      biomass: biomass || undefined,
      category: category || undefined,
      application_scope: scope || undefined,
      testing_config: testingConfig || undefined,
      include_unreported: includeUnreported,
    })
      .then((r) => { setRecords(r.records); setTotal(r.total); })
      .catch((e) => setErr(String(e.message ?? e)));
  }, [q, paperId, biomass, category, scope, testingConfig, includeUnreported]);

  useEffect(() => {
    if (tab !== "charts") return;
    researchApi.charts({
      biomass: biomass || undefined,
      paper_id: paperId || undefined,
      application_scope: scope || undefined,
    })
      .then((r) => setCharts(r.charts))
      .catch((e) => setErr(String(e.message ?? e)));
  }, [tab, biomass, paperId, scope]);

  useEffect(() => {
    if (tab !== "compare") return;
    researchApi.compare({
      biomasses: cmpBiomasses,
      paper_ids: cmpPapers,
      categories: cmpCategory ? [cmpCategory] : [],
      include_unreported: includeUnreported,
    })
      .then(setCmp)
      .catch((e) => setErr(String(e.message ?? e)));
  }, [tab, cmpBiomasses, cmpPapers, cmpCategory, includeUnreported]);

  const toggleIn = (arr: string[], val: string, setFn: (next: string[]) => void) => {
    setFn(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  if (loading) return <div className="card text-xs text-muted">Loading Research Database…</div>;
  if (err && !meta) return <Warn tone="err">Could not load Research Database API: {err} — ensure FastAPI backend is running.</Warn>;

  return (
    <div className="space-y-5">
      {err && <Warn tone="err">{err}</Warn>}

      <Warn tone="info">
        <b>Strict Scientific Separation:</b> Published Research records below are strictly separated from Synthetic Demo data, ML predictions, and Experimental Lab entries.
        Unreported metrics are stored as <code>null</code> and displayed as <b>&ldquo;Not reported in paper&rdquo;</b> — never invented.
      </Warn>

      {meta && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Indexed papers" value={meta.validation.total_papers} cls="Research" />
            <Kpi label="Research records" value={meta.validation.total_records} cls="Research" sub={`${meta.validation.reported_count} reported · ${meta.validation.not_reported_count} unreported`} />
            <Kpi label="Biomass types" value={meta.biomasses.length} cls="Research" />
            <Kpi label="Parameter categories" value={meta.categories.length} cls="Research" sub={meta.validation.valid ? "Category rules valid" : "Validation error"} />
          </div>

          <div className="grid gap-3 lg:grid-cols-3">
            {meta.papers.map((p) => (
              <div key={p.paper_id} className="card flex flex-col justify-between gap-2">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-brand2">{p.short_label}</span>
                    <ScopeTag scope={p.application_scope} />
                  </div>
                  <div className="text-sm font-medium text-white">{p.title}</div>
                  <div className="text-[11px] text-zinc-400">
                    {p.authors.join(", ")} ({p.year}) · <i>{p.journal}</i>
                    {p.volume_issue ? `, ${p.volume_issue}` : ""}{p.page_span ? `, pp. ${p.page_span}` : ""}
                  </div>
                  {p.scope_note && <p className="text-[11px] text-muted">{p.scope_note}</p>}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-edge/60 pt-2 text-[11px]">
                  <a href={p.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-research hover:underline">
                    DOI: {p.doi} <ExternalLink size={11} />
                  </a>
                  <span className={p.pdf_verified ? (p.pdf_pages_available && p.pdf_pages_total && p.pdf_pages_available < p.pdf_pages_total ? "text-amber-300" : "text-brand2") : "text-amber-300"}>
                    {p.pdf_verified
                      ? (p.pdf_pages_available && p.pdf_pages_total && p.pdf_pages_available < p.pdf_pages_total
                          ? `Partial PDF (${p.pdf_pages_available}/${p.pdf_pages_total} pp.)`
                          : `PDF verified (${p.pdf_pages_available ?? "?"} pp.)`)
                      : "Awaiting PDF upload"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Module Tabs */}
      <div className="card flex flex-wrap items-center gap-2">
        {([
          ["records", "Search & Records", Database],
          ["compare", "Compare Biomasses & Papers", GitCompare],
          ["charts", "Parameter Charts (10)", BarChart3],
          ["validation", "Validation & Integrity", ShieldCheck],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`btn flex items-center gap-1.5 ${tab === id ? "btn-primary" : ""}`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
        <button
          className="btn ml-auto"
          onClick={() => download("carbon_ai_research_records.csv", toCSV(records.map((r) => ({
            record_id: r.record_id,
            paper: r.paper_short_label ?? r.paper_id,
            doi: r.doi,
            page_ref: r.page_ref ?? "Pending PDF",
            biomass: r.biomass,
            category: r.category,
            parameter: r.parameter_label,
            value: r.value_kind === "not_reported" ? "Not reported in paper" : r.display_value,
            unit: r.unit,
            testing_config: r.testing_config,
            application_scope: r.application_scope,
            conditions: r.conditions ?? "",
            data_class: r.data_class,
          }))))}
          disabled={records.length === 0}
        >
          Export filtered records (CSV)
        </button>
      </div>

      {/* Shared Filters */}
      {meta && tab !== "validation" && (
        <div className="card grid gap-2.5 md:grid-cols-3 lg:grid-cols-6">
          <label className="md:col-span-2">
            <span className="lbl">Search parameters, conditions, DOI</span>
            <div className="relative">
              <Search size={13} className="pointer-events-none absolute left-2.5 top-2.5 text-muted" />
              <input
                className="inp pl-8"
                placeholder="e.g. KOH, 800, argon, methylene blue, 184…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </label>
          <label>
            <span className="lbl">Paper</span>
            <select className="inp" value={paperId} onChange={(e) => setPaperId(e.target.value)}>
              <option value="">All papers</option>
              {meta.papers.map((p) => <option key={p.paper_id} value={p.paper_id}>{p.short_label}</option>)}
            </select>
          </label>
          <label>
            <span className="lbl">Biomass</span>
            <select className="inp" value={biomass} onChange={(e) => setBiomass(e.target.value)}>
              <option value="">All biomasses</option>
              {meta.biomasses.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </label>
          <label>
            <span className="lbl">Parameter category (9)</span>
            <select className="inp" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All 9 categories</option>
              {meta.categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>
            <span className="lbl">Scope / Testing config</span>
            <select className="inp" value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="">All scopes</option>
              <option value="supercapacitor">Supercapacitor</option>
              <option value="water_treatment_adsorption">Water-treatment adsorption</option>
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted md:col-span-3 lg:col-span-6">
            <label className="flex items-center gap-1.5">
              <span>Testing config:</span>
              <select className="inp !w-auto" value={testingConfig} onChange={(e) => setTestingConfig(e.target.value)}>
                <option value="">Any</option>
                {meta.testing_configs.map((tc) => <option key={tc} value={tc}>{tc}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeUnreported}
                onChange={(e) => setIncludeUnreported(e.target.checked)}
              />
              Show &ldquo;Not reported in paper&rdquo; slots (null values)
            </label>
            <span className="ml-auto">Showing <b>{records.length}</b> of {total} matching records</span>
          </div>
        </div>
      )}

      {/* TAB 1: Search & Records */}
      {tab === "records" && (
        <div className="card overflow-x-auto !p-0">
          <table className="w-full min-w-[980px] text-xs">
            <thead className="bg-panel text-left text-muted">
              <tr>
                {["Category", "Biomass", "Parameter", "Value", "Unit", "Conditions / Config", "Paper & DOI", "Page Ref", "Class"].map((h) => (
                  <th key={h} className="px-3 py-2 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.record_id} className="border-t border-edge/60 align-top">
                  <td className="px-3 py-2 font-medium text-brand2">{r.category}</td>
                  <td className="px-3 py-2 text-white">
                    {r.biomass}
                    {r.sample_label && <div className="text-[10px] text-muted">{r.sample_label}</div>}
                  </td>
                  <td className="px-3 py-2 text-zinc-200">{r.parameter_label}</td>
                  <td className="px-3 py-2 font-mono">
                    {r.value_kind === "not_reported" ? (
                      <span className="italic text-zinc-500">Not reported in paper</span>
                    ) : (
                      <span className="text-white">{r.display_value}</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-muted">{r.unit}</td>
                  <td className="max-w-xs px-3 py-2 text-zinc-300">
                    <div>{r.conditions ?? "—"}</div>
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      <ScopeTag scope={r.application_scope} />
                      {r.testing_config !== "not_applicable" && (
                        <span className="rounded border border-edge px-1.5 py-0.5 text-[10px] text-zinc-400">
                          {r.testing_config}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <div className="text-zinc-300">{r.paper_short_label}</div>
                    <a href={r.source_url} target="_blank" rel="noreferrer" className="text-[11px] text-research hover:underline">
                      {r.doi}
                    </a>
                  </td>
                  <td className="px-3 py-2 text-muted">{r.page_ref ?? "Pending PDF"}</td>
                  <td className="px-3 py-2"><Badge cls={r.data_class} /></td>
                </tr>
              ))}
              {records.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-muted">No research records match the current filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: Comparison */}
      {tab === "compare" && meta && (
        <div className="space-y-4">
          <div className="card space-y-3 text-xs">
            <div>
              <div className="lbl">Select biomass types to compare</div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {meta.biomasses.map((b) => (
                  <button
                    key={b}
                    onClick={() => toggleIn(cmpBiomasses, b, setCmpBiomasses)}
                    className={`btn ${cmpBiomasses.includes(b) ? "btn-primary" : ""}`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <div className="lbl">Filter papers</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {meta.papers.map((p) => (
                    <button
                      key={p.paper_id}
                      onClick={() => toggleIn(cmpPapers, p.paper_id, setCmpPapers)}
                      className={`btn ${cmpPapers.includes(p.paper_id) ? "btn-primary" : ""}`}
                    >
                      {p.short_label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="ml-auto">
                <span className="lbl">Category</span>
                <select className="inp" value={cmpCategory} onChange={(e) => setCmpCategory(e.target.value)}>
                  <option value="">All 9 categories</option>
                  {meta.categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
            </div>
          </div>

          {cmp?.warnings.map((w) => <Warn key={w}>{w}</Warn>)}

          {cmp && (
            <div className="card overflow-x-auto !p-0">
              <table className="w-full min-w-[820px] text-xs">
                <thead className="bg-panel text-left text-muted">
                  <tr>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2">Parameter (Unit)</th>
                    {cmp.columns.map((col) => (
                      <th key={col.column_id} className="px-3 py-2">
                        <div className="text-white">{col.biomass}</div>
                        <div className="text-[10px] text-muted">{col.paper_short_label}</div>
                        <div className="text-[10px] text-research">{col.doi}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cmp.rows.map((row) => (
                    <tr key={`${row.category}_${row.parameter_key}_${row.unit}`} className="border-t border-edge/60 align-top">
                      <td className="px-3 py-2 text-brand2">{row.category}</td>
                      <td className="px-3 py-2 text-zinc-200">{row.parameter_label} <span className="text-muted">({row.unit})</span></td>
                      {cmp.columns.map((col) => {
                        const entries = row.cells[col.column_id];
                        if (!entries) {
                          return <td key={col.column_id} className="px-3 py-2 italic text-zinc-600">Not reported in paper</td>;
                        }
                        return (
                          <td key={col.column_id} className="space-y-1 px-3 py-2">
                            {entries.map((e) => (
                              <div key={e.record_id}>
                                {e.value_kind === "not_reported" ? (
                                  <span className="italic text-zinc-500">Not reported in paper</span>
                                ) : (
                                  <span className="font-mono text-white">{e.display_value} {e.unit}</span>
                                )}
                                <div className="text-[10px] text-muted">
                                  {e.page_ref ? `p. ${e.page_ref}` : "Page pending PDF"}
                                  {e.testing_config !== "not_applicable" ? ` · ${e.testing_config}` : ""}
                                </div>
                              </div>
                            ))}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  {cmp.rows.length === 0 && (
                    <tr>
                      <td colSpan={2 + cmp.columns.length} className="px-4 py-8 text-center text-muted">
                        Select at least one biomass or paper to compare.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: 10 Charts */}
      {tab === "charts" && <ResearchCharts charts={charts} />}

      {/* TAB 4: Validation */}
      {tab === "validation" && meta && (
        <div className="card space-y-3 text-xs">
          <h2 className="!text-base">Database Integrity & Provenance Audit</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <div className="rounded border border-edge p-3">
              <div className="text-muted">Validation status</div>
              <div className="mt-1 text-base font-semibold text-brand2">{meta.validation.valid ? "PASS" : "FAIL"}</div>
            </div>
            <div className="rounded border border-edge p-3">
              <div className="text-muted">Verified values</div>
              <div className="mt-1 text-base font-semibold text-brand2">{meta.validation.verified_count}</div>
            </div>
            <div className="rounded border border-edge p-3">
              <div className="text-muted">Pending verification</div>
              <div className="mt-1 text-base font-semibold text-amber-300">{meta.validation.pending_verification_count}</div>
            </div>
            <div className="rounded border border-edge p-3">
              <div className="text-muted">Capacitance category errors</div>
              <div className="mt-1 text-base font-semibold text-white">{meta.validation.capacitance_category_errors.length}</div>
            </div>
            <div className="rounded border border-edge p-3">
              <div className="text-muted">Missing page_ref</div>
              <div className="mt-1 text-base font-semibold text-amber-300">{meta.validation.missing_page_ref_count}</div>
            </div>
          </div>
          <Warn tone={meta.validation.partial_pdf_papers.length || meta.validation.unverified_pdf_papers.length ? "warn" : "info"}>{meta.validation.note}</Warn>
          <p className="text-muted">
            Schema rule: any record with unit <code>F/g</code> or key <code>specific_capacitance</code> is strictly restricted to category <b>Electrochemical testing</b> (never <b>Chemical activation</b>).
            Water-treatment adsorption studies (Paper B) are rejected if tagged with two-electrode or three-electrode testing configs.
          </p>
        </div>
      )}
    </div>
  );
}
