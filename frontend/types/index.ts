export type DataClass =
  | "Research" | "Lab Measurement" | "Synthetic Demo" | "ML Prediction"
  | "User Input" | "Illustrative" | "Not provided";
export type Mode = "synthetic" | "research" | "lab";
export type PropKey =
  | "moisture" | "carbon" | "hydrogen" | "nitrogen" | "oxygen" | "vm" | "ash" | "fc" | "particle"
  | "mass" | "dryT" | "dryTime" | "pyroT" | "heating" | "residence" | "gasFlow"
  | "actAgent" | "actT" | "actTime" | "actRatio" | "charYield" | "acYield" | "bet" | "poreNm" | "csp"
  | "sulfur" | "cellulose" | "hemicellulose" | "lignin" | "particlePrepared" | "bulkDensity"
  | "feedMoisture" | "rawPreparation" | "carbonizationAtmosphere" | "activationProcess" | "combinedYield"
  | "poreVolume" | "mesoporeVolume" | "ph" | "iodineNumber" | "adsorptionCapacity" | "methyleneBlueCapacity"
  | "ftir" | "sem" | "xrd" | "tga" | "materialStudied" | "materialInclusion" | "rawMaterial"
  | "suitability" | "volatileMatterPore";
export type PropGroup = "Composition" | "Proximate Analysis" | "Physical Properties" | "Preparation"
  | "Pyrolysis" | "Activation" | "Carbon Material Properties" | "Supercapacitor Performance" | "Study Scope";
export interface PropDef { key: PropKey; label: string; unit: string; text?: boolean; group: PropGroup; mlField?: string }
export interface RefValue { value?: number | string; range?: [number, number]; source: string; approx?: boolean; note?: string }
export interface Material {
  id: string; name: string; short: string;
  mlFeedstock: string | null; mlNote?: string;       // label in the ORIGINAL ML model's feedstock encoder
  synthFeedstock: string | null;                      // label in the synthetic dataset
  reference: Partial<Record<PropKey, RefValue>>;
  citations: string[];
}
export interface Resolved { value: number | string | null; range?: [number, number]; unit: string;
  source: string; cls: DataClass; refValue?: number | string; note?: string; approx?: boolean }

export type ParameterCategory =
  | "Raw biomass characterization"
  | "Drying"
  | "Pyrolysis/carbonization"
  | "Chemical activation"
  | "Physical activation"
  | "Ball milling"
  | "Activated carbon characterization"
  | "Electrode fabrication"
  | "Electrochemical testing";

export type ApplicationScope = "supercapacitor" | "water_treatment_adsorption" | "general_characterization";
export type TestingConfig = "two_electrode" | "three_electrode" | "adsorption_batch" | "characterization_only" | "not_applicable";

export interface ResearchPaper {
  paper_id: string; short_label: string; title: string; authors: string[]; year: number;
  journal: string; volume_issue?: string | null; page_span?: string | null;
  doi: string; source_url: string; application_scope: ApplicationScope;
  biomasses: string[]; pdf_verified: boolean; pdf_filename?: string | null;
  pdf_pages_available?: number | null; pdf_pages_total?: number | null;
  scope_note?: string | null;
}

export interface ResearchRecord {
  record_id: string; paper_id: string; doi: string; source_url: string;
  biomass: string; sample_label?: string | null; category: ParameterCategory;
  parameter_key: string; parameter_label: string;
  value: number | string | null; range_min?: number | null; range_max?: number | null;
  unit: string; conditions?: string | null; testing_config: TestingConfig;
  application_scope: ApplicationScope; page_ref?: string | null;
  value_kind: "reported" | "not_reported";
  verification_status: "verified" | "pending_verification" | "not_reported";
  data_class: "Research";
  notes?: string | null; paper_short_label?: string; paper_title?: string;
  paper_year?: number; paper_journal?: string; paper_pdf_verified?: boolean;
  display_value: string;
}

export interface ResearchValidation {
  valid: boolean; data_class: "Research"; total_papers: number; total_records: number;
  reported_count: number; not_reported_count: number; verified_count: number;
  pending_verification_count: number; missing_page_ref_count: number;
  missing_page_ref_ids: string[]; unverified_pdf_papers: string[];
  partial_pdf_papers: string[]; capacitance_category_errors: string[]; note: string;
}

export interface ResearchMeta {
  data_class: "Research"; papers: ResearchPaper[]; categories: ParameterCategory[];
  biomasses: string[]; testing_configs: TestingConfig[]; application_scopes: ApplicationScope[];
  parameter_keys: string[]; validation: ResearchValidation;
  chart_specs: { id: string; title: string; unit: string }[];
}

export interface ResearchCompareColumn {
  column_id: string; biomass: string; paper_id: string;
  paper_short_label: string; doi: string; application_scope: ApplicationScope;
}

export interface ResearchCompareRow {
  category: ParameterCategory; parameter_key: string; parameter_label: string; unit: string;
  cells: Record<string, ResearchRecord[] | null>;
}

export interface ResearchCompareResponse {
  data_class: "Research"; columns: ResearchCompareColumn[]; rows: ResearchCompareRow[];
  testing_configs_present: TestingConfig[]; application_scopes_present: ApplicationScope[];
  warnings: string[];
}

export interface ResearchChartPoint {
  record_id: string; label: string; biomass: string; sample_label?: string | null;
  paper_id: string; paper_short_label: string; doi: string; page_ref?: string | null;
  parameter_key: string; parameter_label: string; value: number;
  is_range_midpoint: boolean; range_min?: number | null; range_max?: number | null;
  unit: string; testing_config: TestingConfig; application_scope: ApplicationScope;
  conditions?: string | null; data_class: "Research";
}

export interface ResearchChart {
  id: string; title: string; unit: string; points: ResearchChartPoint[];
  not_reported_count: number; data_class: "Research";
}
