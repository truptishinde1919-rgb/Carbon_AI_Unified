// Operating windows are CONFIGURATION, not universal limits. Defaults are general-literature starting values
// (not taken from the uploaded papers) and must be verified for the actual electrode/electrolyte/cell.
export interface Electrolyte { id: string; name: string; type: "Aqueous alkaline" | "Aqueous acidic" | "Aqueous neutral" | "Organic";
  defaultWindow2e: number; hardMax2e: number; note: string }
export const ELECTROLYTES: Electrolyte[] = [
  { id: "koh", name: "KOH (aqueous)", type: "Aqueous alkaline", defaultWindow2e: 1.0, hardMax2e: 1.2, note: "Aqueous: water-splitting limits the window (~1.23 V thermodynamic)." },
  { id: "h2so4", name: "H₂SO₄ (aqueous)", type: "Aqueous acidic", defaultWindow2e: 1.0, hardMax2e: 1.2, note: "Aqueous acidic; corrosive current collectors may limit practical window." },
  { id: "na2so4", name: "Na₂SO₄ (aqueous, neutral)", type: "Aqueous neutral", defaultWindow2e: 1.6, hardMax2e: 1.9, note: "Neutral aqueous electrolytes are often reported with wider windows than KOH/H₂SO₄." },
  { id: "teabf4", name: "TEABF₄ in acetonitrile (organic)", type: "Organic", defaultWindow2e: 2.5, hardMax2e: 2.7, note: "Organic electrolytes allow higher voltage; must be moisture-free." },
];
export const SEPARATORS = ["Filter paper", "Glass-fibre", "Polypropylene (Celgard-type)", "Cellulose"];
export const COLLECTORS = ["Nickel foam", "Stainless-steel mesh", "Aluminium foil", "Graphite sheet", "Copper foil"];
