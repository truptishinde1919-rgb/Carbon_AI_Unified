import type { DataClass } from "@/types";
const C: Record<DataClass, string> = {
  "Research": "border-research/50 text-research bg-research/10",
  "Lab Measurement": "border-lab/50 text-lab bg-lab/10",
  "Synthetic Demo": "border-synth/50 text-synth bg-synth/10",
  "ML Prediction": "border-ml/50 text-ml bg-ml/10",
  "User Input": "border-zinc-500/50 text-zinc-300 bg-zinc-500/10",
  "Illustrative": "border-orange-400/50 text-orange-300 bg-orange-400/10",
  "Not provided": "border-zinc-700 text-zinc-500 bg-transparent",
};
export function Badge({ cls, title }: { cls: DataClass; title?: string }) {
  return <span title={title} className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-medium ${C[cls]}`}>{cls}</span>;
}
export const CLS_COLOR: Record<string, string> = {
  Research: "#38bdf8", "ML Prediction": "#a78bfa", "Synthetic Demo": "#f472b6", "Lab Measurement": "#f59e0b", Illustrative: "#fb923c", "User Input": "#a1a1aa",
};
