import type {
  ResearchChart, ResearchCompareResponse, ResearchMeta,
  ResearchRecord, ResearchValidation,
} from "@/types";

export const API = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
export const WS = API.replace(/^http/, "ws");
export async function api<T = any>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(API + path, body === undefined ? undefined : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) { let m = r.statusText; try { const j = await r.json(); m = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail); } catch {} throw new Error(m); }
  return r.json();
}

function qs(params: Record<string, string | boolean | number | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export const researchApi = {
  meta: () => api<ResearchMeta>("/api/research/meta"),
  validate: () => api<ResearchValidation>("/api/research/validate"),
  records: (params: Record<string, string | boolean | number | undefined> = {}) =>
    api<{ data_class: "Research"; total: number; records: ResearchRecord[] }>(`/api/research/records${qs(params)}`),
  compare: (body: { biomasses?: string[]; paper_ids?: string[]; categories?: string[]; include_unreported?: boolean }) =>
    api<ResearchCompareResponse>("/api/research/compare", body),
  charts: (params: { metric?: string; biomass?: string; paper_id?: string; application_scope?: string } = {}) =>
    api<{ data_class: "Research"; charts: ResearchChart[] }>(`/api/research/charts${qs(params)}`),
};

export interface MaterialParameter {
  record_id: string;
  paper_id: string;
  source_file: string;
  material: string;
  category: string;
  parameter: string;
  reported_value: string | null;
  unit: string;
  sample_or_conditions?: string | null;
  conditions?: string | null;
  source_paper: string;
  source_details?: string | null;
  original_evidence_status_notes?: string | null;
  source_section_or_table?: string | null;
  original_reference?: string | null;
  doi?: string | null;
  notes?: string | null;
  validation_warnings?: string[];
  evidence_status: "Reported" | "Not Reported" | "Not Applicable" | "Study-wide Condition" | "Material-specific Result" | "Requires Verification";
  data_class: "Research";
}

export const materialApi = {
  list: () => api<{ data_class: "Research"; materials: { id: string; name: string }[]; csv_files: number; total_records: number; paper_counts: Record<string, number>; material_counts: Record<string, number> }>("/api/materials"),
  parameters: (materialId: string, category?: string, q?: string) => {
    const sp = new URLSearchParams();
    if (category) sp.set("category", category);
    if (q) sp.set("q", q);
    const suffix = sp.toString() ? `?${sp.toString()}` : "";
    return api<{ data_class: "Research"; material: string; material_id: string; total: number; parameters: MaterialParameter[]; categories: string[] }>(`/api/materials/${materialId}/parameters${suffix}`);
  },
  research: (materialId: string) =>
    api<{ data_class: "Research"; material: string; sources: { source_paper: string; doi?: string | null; original_reference?: string | null; source_section_or_table?: string | null; records: number }[] }>(`/api/materials/${materialId}/research`),
};
