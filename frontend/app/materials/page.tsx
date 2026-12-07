"use client";
import { Fragment, useEffect, useMemo, useState } from "react";
import { useApp } from "@/lib/store"; import { MATERIALS, PROPS, getMaterial } from "@/lib/materials"; import { resolve } from "@/lib/resolve";
import { Badge } from "@/components/ui/badge"; import { Page, Warn } from "@/components/ui/kit"; import { toCSV, download } from "@/lib/csv";
import { materialApi, MaterialParameter, researchApi } from "@/lib/api";
import { countUniqueMaterialProperties, filterMaterialParameters, preferredResearchRecord, researchRecordsForProperty, researchValueCanPopulate } from "@/lib/materialResearch";
import type { PropKey } from "@/types";

export default function Materials() {
  const { materialId, mode, user, setMaterial, setUser } = useApp(); const m = getMaterial(materialId);
  const groups = Array.from(new Set(PROPS.map((p) => p.group)));

  const [researchRecords, setResearchRecords] = useState<any[]>([]);
  const [researchLoading, setResearchLoading] = useState(true);
  const [researchError, setResearchError] = useState("");
  const [materialParametersById, setMaterialParametersById] = useState<Record<string, MaterialParameter[]>>({});
  const [materialParameterErrors, setMaterialParameterErrors] = useState<Record<string, string>>({});
  const [selectedResearchIds, setSelectedResearchIds] = useState<Record<string, Partial<Record<PropKey, string>>>>({});
  const [parameterLoading, setParameterLoading] = useState(true);
  const [parameterCategory, setParameterCategory] = useState("");
  const [parameterQuery, setParameterQuery] = useState("");

  useEffect(() => {
    let active = true;
    setParameterLoading(true);
    Promise.all(MATERIALS.map(async ({ id }) => {
      try {
        const result = await materialApi.parameters(id);
        return { id, parameters: result.parameters ?? [], error: "" };
      } catch (error) {
        return {
          id,
          parameters: [],
          error: error instanceof Error ? error.message : "Could not load material parameters.",
        };
      }
    })).then((results) => {
      if (!active) return;
      const parameters: Record<string, MaterialParameter[]> = {};
      const errors: Record<string, string> = {};
      for (const result of results) {
        parameters[result.id] = result.parameters;
        if (result.error) errors[result.id] = result.error;
      }
      setMaterialParametersById(parameters);
      setMaterialParameterErrors(errors);
    }).finally(() => {
      if (active) setParameterLoading(false);
    });
    return () => { active = false; };
  }, []);

  const currentMaterialParameters = materialParametersById[materialId] ?? [];
  const currentMaterialCategories = useMemo(
    () => Array.from(new Set(currentMaterialParameters.map((record) => record.category))).sort(),
    [currentMaterialParameters],
  );
  const parameterError = materialParameterErrors[materialId] ?? "";
  const visibleMaterialParameters = useMemo(
    () => filterMaterialParameters(currentMaterialParameters, parameterCategory, parameterQuery),
    [currentMaterialParameters, parameterCategory, parameterQuery],
  );
  const materialStats = useMemo(() => {
    const stats: Record<string, { propertyCount: number; recordCount: number }> = {};
    for (const material of MATERIALS) {
      const filtered = filterMaterialParameters(
        materialParametersById[material.id] ?? [],
        parameterCategory,
        parameterQuery,
      );
      stats[material.id] = {
        propertyCount: countUniqueMaterialProperties(filtered),
        recordCount: filtered.length,
      };
    }
    return stats;
  }, [materialParametersById, parameterCategory, parameterQuery]);

  useEffect(() => {
    let active = true;
    setResearchLoading(true);
    setResearchError("");
    setResearchRecords([]);

    researchApi.records({ biomass: m.name, limit: 500 })
      .then((result) => {
        if (active) setResearchRecords(result.records ?? []);
      })
      .catch((error) => {
        if (active) setResearchError(error.message || "Could not load research records.");
      })
      .finally(() => {
        if (active) setResearchLoading(false);
      });

    return () => { active = false; };
  }, [materialId, m.name]);
  const profileRow = (key: PropKey) => {
    const records = researchRecordsForProperty(currentMaterialParameters, key);
    const rememberedId = selectedResearchIds[materialId]?.[key];
    const researchRecord = records.find((record) => record.record_id === rememberedId) ?? preferredResearchRecord(records);
    const resolved = resolve(materialId, key, mode, user);
    const userValue = user[materialId]?.[key];
    const hasUserValue = userValue !== undefined && userValue !== "";
    const csvValue = mode === "research" && researchValueCanPopulate(researchRecord)
      ? researchRecord?.reported_value ?? null
      : null;
    return {
      records,
      researchRecord,
      resolved,
      selectedValue: hasUserValue ? userValue! : mode === "research" ? csvValue : resolved.value,
      selectedClass: hasUserValue ? resolved.cls : mode === "research" ? (csvValue != null ? "Research" : "Not provided") : resolved.cls,
      source: hasUserValue
        ? resolved.source
        : mode === "research"
          ? researchRecord?.source_paper || "Not provided in the research CSV records"
          : resolved.source,
    };
  };
  const exportCsv = () => download(`${m.id}_properties.csv`, toCSV(PROPS.map((p) => {
    const row = profileRow(p.key);
    const record = row.researchRecord;
    return {
      property: p.label,
      reference: record?.reported_value ?? "",
      operating_conditions: [record?.sample_or_conditions, record?.conditions].filter(Boolean).join(" | "),
      selected: row.selectedValue ?? "",
      unit: record?.unit || p.unit,
      data_class: row.selectedClass,
      source: row.source,
    };
  })));
  return (
    <Page title="Biomass Material Intelligence" sub="Each material has its own independent profile. Values come only from cited references or your own input; nothing is invented. Empty means no eligible material-specific value was reported in the CSV records.">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {MATERIALS.map((x) => (<button key={x.id} onClick={() => setMaterial(x.id)} className={`card text-left transition hover:border-brand/60 ${x.id === materialId ? "!border-brand ring-1 ring-brand/40" : ""}`}>
          <div className="text-xs text-muted">{x.short}</div><div className="font-semibold text-white">{x.name}</div>
          {parameterLoading
            ? <div className="mt-1 text-[11px] text-muted">Loading research records...</div>
            : materialParameterErrors[x.id]
              ? <div className="mt-1 text-[11px] text-rose-300" title={materialParameterErrors[x.id]}>Research data unavailable</div>
              : <>
                <div className="mt-1 text-[11px] text-muted">{materialStats[x.id]?.propertyCount ?? 0} referenced properties</div>
                <div className="text-[11px] text-muted">{materialStats[x.id]?.recordCount ?? 0} matching source records</div>
              </>}
          <div className="mt-2">{!parameterLoading && !materialParameterErrors[x.id] && (materialParametersById[x.id]?.length ?? 0) > 0
            ? <Badge cls="Research" />
            : <Badge cls="Not provided" />}</div></button>))}
      </div>
      {m.mlNote && <Warn tone="info">{m.mlNote}</Warn>}
      {m.id === "coconut_husk" && <Warn>Coconut Husk and Coconut Shell are scientifically separate profiles: operating parameters from the shell study (Hung 2012) are deliberately NOT applied to the husk, and vice versa.</Warn>}
      <section className="card space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Research-backed Material Parameters</h2>
            <p className="text-xs text-muted">Selected material: <b className="text-zinc-200">{m.name}</b></p>
            <p className="text-xs text-muted">Card counts use unique parameter names and source rows matching the same category/search filters. Evidence states and source context remain visible; only material-specific reported values populate the profile.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select className="inp" value={materialId} onChange={(e) => setMaterial(e.target.value)} aria-label="Select biomass material">
              {MATERIALS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            <select className="inp" value={parameterCategory} onChange={(e) => setParameterCategory(e.target.value)} aria-label="Filter category">
              <option value="">All categories</option>
              {currentMaterialCategories.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
            <input className="inp" value={parameterQuery} onChange={(e) => setParameterQuery(e.target.value)} placeholder="Search parameters" aria-label="Search parameters" />
          </div>
        </div>
        {parameterLoading && <p className="text-sm text-muted">Loading research parameters...</p>}
        {parameterError && <Warn tone="err">{parameterError}</Warn>}
        {!parameterLoading && !parameterError && visibleMaterialParameters.length === 0 && (
          <p className="text-sm text-muted">No matching research parameters found for this selection.</p>
        )}
        {!parameterLoading && !parameterError && visibleMaterialParameters.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-xs">
              <thead className="text-left text-muted">
                <tr>{["Category", "Parameter", "Reported value", "Unit", "Evidence", "Sample / conditions", "Source paper", "Section / table", "DOI", "Notes"].map((h) =>
                  <th key={h} className="px-3 py-2">{h}</th>)}</tr>
              </thead>
              <tbody>
                {visibleMaterialParameters.map((r) => (
                  <tr key={r.record_id} className="border-t border-edge/60 align-top">
                    <td className="px-3 py-2">{r.category}</td>
                    <td className="px-3 py-2 font-medium text-zinc-200">{r.parameter}</td>
                    <td className="px-3 py-2">{r.reported_value ?? <span className="text-amber-400">Not Reported</span>}</td>
                    <td className="px-3 py-2">{r.unit || "—"}</td>
                    <td className="px-3 py-2"><Badge cls={r.evidence_status === "Not Reported" ? "Not provided" : "Research"} /> <span className="ml-1">{r.evidence_status}</span></td>
                    <td className="max-w-xs px-3 py-2">
                      {r.sample_or_conditions && <div>{r.sample_or_conditions}</div>}
                      {r.conditions && <div className={r.sample_or_conditions ? "mt-1 text-muted" : ""}>{r.conditions}</div>}
                      {!r.sample_or_conditions && !r.conditions && "Not specified"}
                    </td>
                    <td className="max-w-xs px-3 py-2">
                      {r.source_paper || "—"}
                      {r.original_reference && <div className="mt-1 text-muted">{r.original_reference}</div>}
                    </td>
                    <td className="px-3 py-2">{r.source_section_or_table || "—"}</td>
                    <td className="px-3 py-2">{r.doi ? <a className="text-brand2 underline" href={r.doi.startsWith("http") ? r.doi : `https://doi.org/${r.doi}`} target="_blank" rel="noreferrer">{r.doi}</a> : "—"}</td>
                    <td className="max-w-xs px-3 py-2">
                      {r.notes || r.source_details || "—"}
                      {r.validation_warnings?.map((warning) => <div key={warning} className="mt-1 text-amber-400">{warning}</div>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Published Research Records</h2>
            <p className="text-xs text-muted">
              Experimental values extracted from published papers for {m.name}.
              Each sample and testing configuration remains separate.
            </p>
          </div>
          <Badge cls="Research" />
        </div>

        {researchLoading && <p className="text-sm text-muted">Loading research records...</p>}

        {researchError && <Warn tone="err">{researchError}</Warn>}

        {!researchLoading && !researchError && researchRecords.length === 0 && (
          <p className="text-sm text-muted">
            No published research records found for this biomass in the current database.
          </p>
        )}

        {!researchLoading && researchRecords.length > 0 && (
          <>
            <p className="text-xs text-muted">
              {researchRecords.length} records found. Reported and not-reported
              parameters are displayed separately.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-xs">
                <thead className="text-left text-muted">
                  <tr>
                    {["Parameter", "Reported value", "Sample", "Paper / Year",
                      "Category", "Conditions", "PDF page", "DOI"].map((h) => (
                      <th key={h} className="px-3 py-2">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {researchRecords.map((r) => (
                    <tr key={r.record_id} className="border-t border-edge/60 align-top">
                      <td className="px-3 py-2 font-medium">{r.parameter_label}</td>
                      <td className="px-3 py-2">
                        {r.value_kind === "not_reported"
                          ? <span className="text-amber-400">Not reported</span>
                          : <span>{r.display_value} {r.unit}</span>}
                      </td>
                      <td className="px-3 py-2">{r.sample_label || "Not specified"}</td>
                      <td className="px-3 py-2">
                        {r.paper_title || r.paper_short_label || r.paper_id}
                        {r.paper_year ? ` (${r.paper_year})` : ""}
                      </td>
                      <td className="px-3 py-2">{r.category}</td>
                      <td className="max-w-xs whitespace-normal px-3 py-2">
                        {r.conditions || "Not specified"}
                      </td>
                      <td className="px-3 py-2">{r.page_ref || "—"}</td>
                      <td className="px-3 py-2">
                        {r.doi ? (
                          <a
                            className="text-brand2 underline"
                            href={`https://doi.org/${r.doi}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {r.doi}
                          </a>
                        ) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      <div className="flex gap-2"><button className="btn" onClick={exportCsv}>Download profile CSV</button></div>
      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="text-left text-xs text-muted"><tr>{["Property", "Reference", "Operating range", "Selected value", "Unit", "Class", "Source"].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody>{groups.map((g) => (<Fragment key={g}>
            <tr key={g}><td colSpan={7} className="bg-brand/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-brand2">{g}</td></tr>
            {PROPS.filter((p) => p.group === g).map((p) => { const row = profileRow(p.key); const record = row.researchRecord;
              const operatingConditions = [record?.sample_or_conditions, record?.conditions].filter(Boolean);
              const selectedValue = row.selectedValue;
              const inputType = p.text || (typeof selectedValue === "string" && Number.isNaN(Number(selectedValue))) ? "text" : "number";
              return (<tr key={p.key} className="border-t border-edge/60 align-top">
                <td className="px-3 py-2 text-zinc-200">{p.label}</td>
                <td className="max-w-xs px-3 py-2 text-zinc-300">
                  {record ? <>{record.original_reference || record.source_paper || "Reference not provided"}{record.source_section_or_table && <div className="mt-1 text-[11px] text-muted">{record.source_section_or_table}</div>}</> : <span className="text-zinc-600">—</span>}
                </td>
                <td className="max-w-xs px-3 py-2 text-zinc-300">
                  {operatingConditions.length ? operatingConditions.map((condition, index) => <div key={`${record?.record_id}-${index}`} className={index ? "mt-1 text-muted" : ""}>{condition}</div>) : <span className="text-zinc-600">—</span>}
                </td>
                <td className="px-3 py-2">
                  <input className="inp !w-32" type={inputType} {...(inputType === "number" ? { step: "any" } : {})}
                    placeholder={selectedValue == null ? "Not provided" : undefined}
                    value={String(user[materialId]?.[p.key] ?? selectedValue ?? "")}
                    onChange={(e) => {
                      const nextValue = e.target.value;
                      setUser(materialId, p.key, nextValue === "" ? undefined : inputType === "number" ? Number(nextValue) : nextValue);
                    }} />
                </td>
                <td className="px-3 py-2 text-muted">{record?.unit || p.unit}</td>
                <td className="px-3 py-2"><Badge cls={row.selectedClass} /></td>
                <td className="max-w-xs px-3 py-2 text-[11px] leading-snug text-muted">
                  <div>{row.source}</div>
                  {record && <>
                    {record.evidence_status && <div className="mt-1 text-zinc-300">{record.evidence_status}</div>}
                    {record.doi && <a className="mt-1 inline-block text-brand2 underline" href={record.doi.startsWith("http") ? record.doi : `https://doi.org/${record.doi}`} target="_blank" rel="noreferrer">{record.doi}</a>}
                    {record.source_file && <div className="mt-1 text-zinc-500">{record.source_file}</div>}
                    {(record.notes || record.source_details || record.original_evidence_status_notes) && <div className="mt-1 text-zinc-500">{record.notes || record.source_details || record.original_evidence_status_notes}</div>}
                    {row.records.length > 1 && <label className="mt-2 block">
                      <span className="mb-1 block text-zinc-400">Choose research record ({row.records.length})</span>
                      <select className="inp !w-full text-xs" aria-label={`Research source for ${p.label}`} value={record.record_id}
                        onChange={(e) => setSelectedResearchIds((current) => ({ ...current, [materialId]: { ...current[materialId], [p.key]: e.target.value } }))}>
                        {row.records.map((option) => <option key={option.record_id} value={option.record_id}>
                          {[option.reported_value ?? "Not Reported", option.unit, option.evidence_status, option.source_file].filter(Boolean).join(" · ")}
                        </option>)}
                      </select>
                    </label>}
                  </>}
                </td></tr>); })}
          </Fragment>))}</tbody></table>
      </div>
      <p className="text-xs text-muted">Mode <b>{mode}</b>: research â†’ cited values + your input; synthetic â†’ also fills gaps from the original synthetic dataset medians (labelled Synthetic Demo); lab â†’ only values you enter (labelled Lab Measurement).</p>
    </Page>);
}
