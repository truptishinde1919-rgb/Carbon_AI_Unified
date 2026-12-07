"use client";
export default function Reactor({ stage, temp, progress, label }: { stage: string; temp: number; progress: number; label: string }) {
  const hot = Math.min(Math.max((temp - 25) / 900, 0), 1);
  const col = `rgb(${Math.round(40 + 215 * hot)},${Math.round(80 + 60 * (1 - hot))},${Math.round(60 * (1 - hot))})`;
  const fill = stage === "Drying" ? "#a16207" : stage === "Pyrolysis" ? "#3f3f46" : stage === "Activation" ? "#18181b" : "#052e16";
  return (
    <svg viewBox="0 0 420 220" className="w-full" role="img" aria-label={`Reactor: ${label}`}>
      <defs><linearGradient id="hg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={col} stopOpacity=".9" /><stop offset="1" stopColor={col} stopOpacity=".15" /></linearGradient></defs>
      <rect x="60" y="30" width="300" height="140" rx="18" fill="url(#hg)" stroke={col} strokeWidth="3" className={stage === "Idle" ? "" : "glow"} />
      <rect x="110" y="60" width="200" height="80" rx="10" fill="#0a130d" stroke="#16301f" />
      <rect x="114" y={64 + 72 * (1 - progress)} width="192" height={72 * progress} rx="6" fill={fill} opacity=".95" />
      {[0, 1, 2, 3].map((i) => <circle key={i} r="3" cx={150 + i * 40} cy={56} fill="#86efac" opacity=".7"><animate attributeName="cy" values="56;30;56" dur={`${1.5 + i * 0.3}s`} repeatCount={stage === "Idle" ? "0" : "indefinite"} /></circle>)}
      <line x1="10" y1="100" x2="60" y2="100" stroke="#38bdf8" strokeWidth="3" className={stage === "Pyrolysis" || stage === "Activation" ? "flow" : ""} />
      <text x="10" y="92" fontSize="10" fill="#38bdf8">{stage === "Activation" ? "agent / N₂" : "N₂ / air"}</text>
      <text x="210" y="195" textAnchor="middle" fontSize="13" fill="#e5e7eb">{label}</text>
      <text x="210" y="22" textAnchor="middle" fontSize="12" fill={col}>{temp.toFixed(0)} °C</text>
    </svg>);
}
