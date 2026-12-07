import { api } from "./api"; import { PROPS, getMaterial } from "./materials";
import { resolve, num, UserValues } from "./resolve"; import type { Mode, PropKey } from "@/types";

export const REQUIRED: PropKey[] = ["mass", "moisture", "dryT", "dryTime", "pyroT", "heating", "residence"];

export function mlPayload(materialId: string, mode: Mode, user: UserValues) {
  const m = getMaterial(materialId);
  if (!m.mlFeedstock) return null;
  const p: Record<string, unknown> = { feedstock: m.mlFeedstock };
  for (const d of PROPS) if (d.mlField) { const v = num(resolve(materialId, d.key, mode, user)); if (v != null) p[d.mlField] = v; }
  return p;
}

export async function runProcess(materialId: string, mode: Mode, user: UserValues) {
  const r = (k: PropKey) => resolve(materialId, k, mode, user);
  const missing = REQUIRED.filter((k) => num(r(k)) == null);
  if (missing.length) return { missing };
  let yieldPct: number, source: "ml" | "reference" | "manual", ml: any = null;
  const cy = r("charYield");
  if (num(cy) != null) { yieldPct = num(cy)!; source = cy.cls === "Research" ? "reference" : "manual"; }
  else {
    const payload = mlPayload(materialId, mode, user);
    if (!payload) return { missing: ["charYield"] };
    ml = await api("/api/ml/predict", payload); yieldPct = ml.biochar_yield_pct; source = "ml";
  }
  const res = await api("/api/process/run", {
    material_id: materialId, initial_mass_g: num(r("mass")), moisture_pct: num(r("moisture")),
    ash_pct_db: num(r("ash")), drying_temp_c: num(r("dryT")), drying_min: num(r("dryTime")),
    pyro_temp_c: num(r("pyroT")), heating_rate_c_min: num(r("heating")), residence_min: num(r("residence")),
    pyro_yield_pct: yieldPct, yield_source: source, ac_yield_pct: num(r("acYield")), bet_m2_per_g: num(r("bet")),
    activation_temp_c: num(r("actT")), activation_min: num(r("actTime")), activation_agent: String(r("actAgent").value ?? ""),
  });
  return { result: { ...res, ml }, missing: [] as string[] };
}
