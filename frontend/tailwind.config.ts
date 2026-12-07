import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: { extend: { colors: {
    bg: "#050a07", panel: "#0a130d", edge: "#16301f", brand: "#22c55e", brand2: "#86efac",
    research: "#38bdf8", ml: "#a78bfa", lab: "#f59e0b", synth: "#f472b6", muted: "#7c9a86" },
    fontFamily: { sans: ["Inter", "system-ui", "sans-serif"], mono: ["ui-monospace", "monospace"] } } },
  plugins: [],
} satisfies Config;
