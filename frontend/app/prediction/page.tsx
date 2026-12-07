"use client";
import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { api } from "@/lib/api"; import { useApp } from "@/lib/store"; import { getMaterial, PROPS } from "@/lib/materials"; import { resolve } from "@/lib/resolve";
import { mlPayload } from "@/lib/run"; import { Kpi, Page, Warn, f } from "@/components/ui/kit"; import { Badge } from "@/components/ui/badge";

export default function Prediction() {
  const { materialId, mode, user, set, mlPrediction } = useApp(); const m = getMaterial(materialId);
  const [meta, setMeta] = useState<any>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const [adhoc, setAdhoc] = useState<string>(m.mlFeedstock ?? "Rice Husk");
  useEffect(() => { api("/api/ml/meta").then(setMeta).catch((e) => setErr(String(e.message))); }, []);
  const payload = () => { const p = mlPayload(materialId, mode, user) ?? { feedstock: adhoc }; return p; };
  const run = async () => { setBusy(true); setErr(""); try { set({ mlPrediction: await api("/api/ml/predict", payload()) }); } catch (e: any) { setErr(e.message); } setBusy(false); };
  const imp = meta ? Object.entries(meta.feature_importance as Record<string, number>).map(([k, v]) => ({ k, v })).sort((a, b) => b.v - a.v) : [];
  return (
    <Page title="AI Biochar-Yield Prediction" sub="The original Carbon-AI Random Forest (300 trees, 1,549 rows from published studies) — served unchanged. Predictions are model estimates, not measurements.">
      {err && <Warn tone="err">{err} — is the backend running at the configured API URL?</Warn>}
      {m.mlFeedstock ? <Warn tone="info">Selected material <b>{m.name}</b> → model feedstock class <b>{m.mlFeedstock}</b>. Inputs come from the Materials page; anything not provided is filled with training-set medians (exactly like the original app) and listed below.</Warn>
        : <Warn>No ML class for {m.name}.</Warn>}
      {m.mlNote && <Warn>{m.mlNote}</Warn>}
      <div className="card">
        <div className="mb-3 flex flex-wrap items-end gap-3">
          {meta && <label><span className="lbl">Feedstock class (override)</span><select className="inp" value={adhoc} onChange={(e) => setAdhoc(e.target.value)}>{meta.feedstocks.map((x: string) => <option key={x}>{x}</option>)}</select></label>}
          <button className="btn btn-primary" onClick={run} disabled={busy}>{busy ? "Predicting…" : "Predict biochar yield"}</button>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs md:grid-cols-4">
          {PROPS.filter((p) => p.mlField).map((p) => { const r = resolve(materialId, p.key, mode, user);
            return <div key={p.key} className="rounded border border-edge/70 p-2"><div className="text-muted">{p.label}</div><div className="text-sm text-white">{r.value ?? "median"} <span className="text-muted">{p.unit}</span></div><Badge cls={r.cls} /></div>; })}
        </div>
        <p className="mt-2 text-[11px] text-muted">Edit values on the Materials page. The model also uses its training-set medians for any field left blank.</p>
      </div>
      {mlPrediction && (<>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="Predicted biochar yield" value={f(mlPrediction.biochar_yield_pct, 1)} unit="%" cls="ML Prediction" />
          <Kpi label="Predicted biochar mass" value={f(mlPrediction.biochar_mass_g, 1)} unit="g" cls="ML Prediction" sub="yield × raw-material input" />
          <Kpi label="Ensemble spread" value={`± ${f(mlPrediction.ensemble_spread_pct, 1)}`} unit="pp" sub="std. dev. across trees — not a confidence interval" />
          <Kpi label="Test MAE (reference)" value={f(mlPrediction.test_mae_pct, 2)} unit="pp" cls="ML Prediction" sub="typical error on held-out data" />
        </div>
        {mlPrediction.warnings.map((w: string) => <Warn key={w}>{w}</Warn>)}
      </>)}
      {meta && <div className="grid gap-4 lg:grid-cols-2">
        <div className="card"><h2>Model evaluation</h2><p className="text-xs text-muted">{meta.metrics_note}</p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">{[["R²", meta.metrics.r2, 3], ["MAE (pp)", meta.metrics.mae, 2], ["RMSE (pp)", meta.metrics.rmse, 2]].map(([l, v, d]: any) => <div key={l} className="rounded border border-edge p-2"><div className="text-xs text-muted">{l}</div><div className="text-xl text-white">{f(v, d)}</div></div>)}</div>
          <p className="mt-3 text-[11px] text-muted">Model performance does not guarantee accuracy on new feedstocks or conditions outside the training range.</p></div>
        <div className="card"><h2>Feature importance</h2><div className="h-72"><ResponsiveContainer><BarChart data={imp} layout="vertical" margin={{ left: 30 }}>
          <CartesianGrid stroke="#16301f" /><XAxis type="number" stroke="#7c9a86" fontSize={11} label={{ value: "Importance (Gini, unitless)", position: "insideBottom", offset: -2, fill: "#7c9a86", fontSize: 11 }} />
          <YAxis dataKey="k" type="category" width={130} stroke="#7c9a86" fontSize={10} /><Tooltip contentStyle={{ background: "#0a130d", border: "1px solid #16301f" }} /><Bar dataKey="v" fill="#a78bfa" /></BarChart></ResponsiveContainer></div></div>
      </div>}
    </Page>);
}
