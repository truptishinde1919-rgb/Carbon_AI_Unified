"""Original Carbon-AI Synthetic Dashboard models (unchanged pickles). ALL outputs are SYNTHETIC DEMO."""
from __future__ import annotations
from functools import lru_cache
from pathlib import Path
import joblib, pandas as pd

BASE = Path(__file__).resolve().parents[2]
DIR = BASE / "models" / "synthetic"
CSV = BASE / "data" / "carbon_demo_dashboard_data.csv"
FEATURES = ["Waste_Material", "Raw_Material_Mass_g", "Initial_Moisture_pct", "Carbonization_Temperature_C",
            "Carbonization_Time_min", "Activation_Ratio_KOH_or_Activator", "Activation_Temperature_C",
            "Activation_Time_min"]
MAIN = {"carbon_yield": "carbon_yield_model.pkl", "capacitance": "capacitance_model.pkl",
        "power": "power_model.pkl", "energy": "energy_model.pkl"}
DISCLAIMER = "SYNTHETIC DEMO DATA — not laboratory measurements."

@lru_cache(maxsize=1)
def bundles():
    return {k: joblib.load(DIR / f) for k, f in MAIN.items()}, joblib.load(DIR / "auxiliary_models.pkl")

@lru_cache(maxsize=1)
def df() -> pd.DataFrame: return pd.read_csv(CSV)

def materials() -> list[str]: return sorted(df().Waste_Material.unique())

def _p(b, row): return max(0.0, float(b["pipeline"].predict(row)[0]))

def model_performance() -> dict:
    main, aux = bundles()
    return {k: {"model": b["model_name"], "metrics": {m: float(v) for m, v in b["metrics"].items()},
                "n_train": b["n_train"], "n_test": b["n_test"]} for k, b in main.items()} | {"disclaimer": DISCLAIMER}

def predict(inputs: dict) -> dict:
    main, aux = bundles()
    row = pd.DataFrame([inputs])[FEATURES]
    ranges = main["carbon_yield"]["feature_ranges"]
    warns = [f"{c}={inputs[c]:g} outside dataset range ({lo:g}–{hi:g}); extrapolation."
             for c, (lo, hi) in ranges.items() if not lo <= inputs[c] <= hi]
    r = {"yield_pct": min(100.0, _p(main["carbon_yield"], row)), "capacitance_f_per_g": _p(main["capacitance"], row)}
    for k, b in aux.items(): r[k] = _p(b, row)
    r["carbon_mass_g"] = inputs["Raw_Material_Mass_g"] * r["yield_pct"] / 100
    r["power_w_formula"] = r["voltage"] * r["current"]  # P = V x I (as in original)
    r["energy_formula_wh_per_g"] = 0.5 * r["capacitance_f_per_g"] * r["voltage"] ** 2 / 3600  # simplified, as in original
    r["warnings"] = warns
    r["data_class"] = "Synthetic Demo"; r["disclaimer"] = DISCLAIMER
    return r
