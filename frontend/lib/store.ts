import { create } from "zustand";
import type { Mode, PropKey } from "@/types";
import type { UserValues } from "./resolve";

export interface Recipe { carbon: number; black: number; binder: number; areaCm2: number; loading: number; collector: string; carbonBlackActive: boolean }
export interface Cell { config: "two_electrode" | "three_electrode"; electrolyte: string; separator: string; window: number; esr: number; currentA: number; load: "LED" | "DC Motor" | "IoT Sensor"; fade: number }
export interface Pt { x: number; y: number }

interface S {
  mode: Mode; materialId: string; user: UserValues;
  recipe: Recipe; cell: Cell; labPoints: Record<string, Pt[]>;
  process: any | null; electrode: any | null; mlPrediction: any | null;
  setMode: (m: Mode) => void; setMaterial: (id: string) => void;
  setUser: (id: string, k: PropKey, v: number | string | undefined) => void;
  setRecipe: (r: Partial<Recipe>) => void; setCell: (c: Partial<Cell>) => void;
  addLab: (graph: string, p: Pt) => void; clearLab: (graph: string) => void;
  set: (p: Partial<S>) => void;
}
export const useApp = create<S>((set) => ({
  mode: "research", materialId: "coconut_shell", user: {},
  // illustrative starting recipe only — NOT a validated experimental recipe
  recipe: { carbon: 80, black: 10, binder: 10, areaCm2: 1, loading: 2, collector: "Nickel foam", carbonBlackActive: false },
  cell: { config: "two_electrode", electrolyte: "koh", separator: "Filter paper", window: 1.0, esr: 1.0, currentA: 0.05, load: "LED", fade: 0 },
  labPoints: {}, process: null, electrode: null, mlPrediction: null,
  setMode: (mode) => set({ mode }), setMaterial: (materialId) => set({ materialId, process: null, mlPrediction: null }),
  setUser: (id, k, v) => set((s) => {
    const cur = { ...(s.user[id] ?? {}) }; if (v === undefined || v === "") delete cur[k]; else cur[k] = v;
    return { user: { ...s.user, [id]: cur }, process: null };
  }),
  setRecipe: (r) => set((s) => ({ recipe: { ...s.recipe, ...r }, electrode: null })),
  setCell: (c) => set((s) => ({ cell: { ...s.cell, ...c } })),
  addLab: (g, p) => set((s) => ({ labPoints: { ...s.labPoints, [g]: [...(s.labPoints[g] ?? []), p] } })),
  clearLab: (g) => set((s) => ({ labPoints: { ...s.labPoints, [g]: [] } })),
  set: (p) => set(p as any),
}));
