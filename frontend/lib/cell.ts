import { ELECTROLYTES } from "./electrolytes"; import type { Cell } from "./store";
export function cellParams(cell: Cell, cspFperG: number | null, totalActiveMg: number | null) {
  const el = ELECTROLYTES.find((e) => e.id === cell.electrolyte)!;
  const vmax = Math.min(cell.window, el.hardMax2e); const clamped = cell.window > el.hardMax2e;
  if (!cspFperG || !totalActiveMg) return { ok: false as const, el, vmax, clamped };
  const mTot = totalActiveMg / 1000;
  const cCell = (cspFperG * mTot) / 4; // inverse of Csp = 4 C_cell / m_total (symmetric two-electrode)
  return { ok: true as const, el, vmax, clamped, cCell, mTot, payload: { c_cell_f: cCell, esr_ohm: cell.esr, v_max: vmax, v_min: 0, charge_current_a: cell.currentA, fade_pct_per_cycle: cell.fade, load: cell.load } };
}
