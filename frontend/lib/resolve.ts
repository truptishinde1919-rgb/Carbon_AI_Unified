import type { DataClass, Mode, PropKey, Resolved } from "@/types";
import { PROPS, getMaterial } from "./materials";
import synth from "./syntheticDefaults.json";

export type UserValues = Record<string, Partial<Record<PropKey, number | string>>>;

// Synthetic-demo placeholders come ONLY from the original synthetic dataset's medians
// (or are explicitly generic placeholders). Compositions are never invented.
const SYN_MAP: Partial<Record<PropKey, string>> = {
  mass: "Raw_Material_Mass_g", moisture: "Initial_Moisture_pct", pyroT: "Carbonization_Temperature_C",
  residence: "Carbonization_Time_min", actRatio: "Activation_Ratio_KOH_or_Activator",
  actT: "Activation_Temperature_C", actTime: "Activation_Time_min", csp: "Capacitance_F_per_g",
};
const GENERIC_DEMO: Partial<Record<PropKey, number | string>> = { dryT: 105, dryTime: 120, heating: 10, actAgent: "KOH" };

export function resolve(materialId: string, key: PropKey, mode: Mode, user: UserValues): Resolved {
  const m = getMaterial(materialId);
  const def = PROPS.find((p) => p.key === key)!;
  const ref = m.reference[key];
  const u = user[materialId]?.[key];
  const base = { unit: def.unit, range: ref?.range, refValue: ref?.value, approx: ref?.approx, note: ref?.note };
  if (u !== undefined && u !== "") {
    const cls: DataClass = mode === "lab" ? "Lab Measurement" : "User Input";
    return { ...base, value: u, cls, source: mode === "lab" ? "Entered by user as a laboratory measurement" : "Entered by user (unverified)" };
  }
  if (mode !== "lab" && ref && ref.value !== undefined)
    return { ...base, value: ref.value, cls: "Research", source: ref.source };
  if (mode === "synthetic") {
    const col = SYN_MAP[key];
    if (col) {
      const s = (synth as any)[m.synthFeedstock ?? "_all"] ?? (synth as any)._all;
      const src = m.synthFeedstock ? "Original synthetic dataset median for " + m.synthFeedstock : "Original synthetic dataset median (all materials)";
      return { ...base, value: s[col], cls: "Synthetic Demo", source: src + " — not a laboratory measurement" };
    }
    if (GENERIC_DEMO[key] !== undefined)
      return { ...base, value: GENERIC_DEMO[key]!, cls: "Synthetic Demo", source: "Generic demo placeholder" };
  }
  return { ...base, value: null, cls: "Not provided", source: ref?.source ?? "Not provided by reference — enter a value to use it" };
}

export const num = (r: Resolved): number | null => (typeof r.value === "number" ? r.value : null);
