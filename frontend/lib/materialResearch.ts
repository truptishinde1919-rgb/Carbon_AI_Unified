import type { MaterialParameter } from "@/lib/api";
import type { PropKey } from "@/types";

const PARAMETER_ALIASES: Partial<Record<PropKey, string[]>> = {
  moisture: ["Moisture content"],
  carbon: ["Carbon (C)", "Carbon content"],
  hydrogen: ["Hydrogen (H)", "Hydrogen content"],
  nitrogen: ["Nitrogen (N)", "Nitrogen content"],
  oxygen: ["Oxygen (O)", "Oxygen content"],
  sulfur: ["Sulphur (S)", "Sulfur (S)", "Sulfur content"],
  cellulose: ["Cellulose"],
  hemicellulose: ["Hemicellulose"],
  lignin: ["Lignin"],
  vm: ["Volatile matter"],
  volatileMatterPore: ["Volatile matter suitable for pore development"],
  ash: ["Ash content"],
  fc: ["Fixed carbon"],
  particle: ["Particle size"],
  particlePrepared: ["Particle size prepared"],
  bulkDensity: ["Bulk density"],
  rawMaterial: ["Raw material"],
  mass: ["Initial biomass mass"],
  dryT: ["Drying temperature"],
  dryTime: ["Drying duration", "Sun-drying duration"],
  feedMoisture: ["Feed moisture"],
  rawPreparation: ["Raw material preparation details", "Washing"],
  pyroT: ["Pyrolysis/carbonization temperature", "Carbonization temperature"],
  heating: ["Heating rate"],
  residence: ["Residence time", "Retention time", "Pyrolysis/carbonization duration"],
  gasFlow: ["Nitrogen flow rate"],
  carbonizationAtmosphere: ["Carbonization atmosphere", "Inert gas / atmosphere", "Atmosphere"],
  actAgent: [
    "Activating agent",
    "Activation agent",
    "Chemical activating agents tested",
    "Physical activation agents",
    "Best-performing activating agent",
    "Preferred activating agent for highest surface area",
  ],
  activationProcess: ["Activation process"],
  actT: [
    "Activation temperature",
    "Activation temperatures tested",
    "Optimum activation temperature",
    "General activation temperature range",
  ],
  actTime: ["Activation time"],
  actRatio: [
    "Activation ratio (agent:carbon)",
    "Raw precursor : activating-agent impregnation ratio",
    "ZnCl2-to-biomass impregnation ratio",
  ],
  charYield: ["Biochar yield", "Char yield"],
  acYield: ["Activated-carbon yield"],
  combinedYield: ["Char / activated-carbon yield"],
  bet: ["BET surface area"],
  poreNm: ["Average pore size / pore diameter"],
  poreVolume: ["Pore volume"],
  mesoporeVolume: ["Mesopore volume"],
  csp: ["Specific capacitance"],
  ph: ["pH"],
  iodineNumber: ["Iodine number"],
  adsorptionCapacity: ["Adsorption capacity"],
  methyleneBlueCapacity: ["Methylene blue adsorption capacity"],
  ftir: ["FTIR characterization"],
  sem: ["SEM characterization"],
  xrd: ["XRD characterization"],
  tga: ["TGA-DTA characterization"],
  materialStudied: ["Material studied"],
  materialInclusion: ["Material inclusion"],
  suitability: ["Suitability for activated-carbon production"],
};

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

export function filterMaterialParameters(
  records: MaterialParameter[],
  category: string,
  query: string,
) {
  const search = query.trim().toLowerCase();
  return records.filter((record) => {
    if (category && record.category.toLowerCase() !== category.toLowerCase()) return false;
    if (!search) return true;
    return [
      record.parameter, record.reported_value, record.source_paper, record.notes,
      record.sample_or_conditions, record.conditions,
    ].some((value) => String(value ?? "").toLowerCase().includes(search));
  });
}

export function countUniqueMaterialProperties(records: MaterialParameter[]) {
  return new Set(records.map((record) => normalize(record.parameter)).filter(Boolean)).size;
}

export function researchRecordsForProperty(records: MaterialParameter[], key: PropKey) {
  const aliases = PARAMETER_ALIASES[key];
  if (!aliases) return [];
  const names = new Set(aliases.map(normalize));
  return records.filter((record) => names.has(normalize(record.parameter)));
}

export function preferredResearchRecord(records: MaterialParameter[]) {
  return records.find((r) => researchValueCanPopulate(r))
    ?? records[0];
}

export function researchValueCanPopulate(record: MaterialParameter | undefined) {
  return !!record
    && record.reported_value != null
    && (record.evidence_status === "Material-specific Result" || record.evidence_status === "Reported");
}
