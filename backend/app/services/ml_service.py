"""Inference wrapper around the ORIGINAL Carbon-AI Random Forest (models/ml_biochar).

Nothing is retrained. Feature order, LabelEncoder and median imputation are exactly
those of the original app.py / train_model.py.
"""
from __future__ import annotations
from functools import lru_cache
from pathlib import Path
import joblib, numpy as np, pandas as pd

BASE = Path(__file__).resolve().parents[2]
MODEL_DIR = BASE / "models" / "ml_biochar"
DATA = BASE / "data" / "clean_biochar_data.csv"

FEATURE_COLUMNS = [
    "Feed Stock Type", "Carbon", "Hydrogen", "Nitrogen", "Oxygen", "Raw Material Supply (g)",
    "Temperature (C )", "Residence Time (min)", "Gas Flow Rate (L/min)", "Heating Rate (C/min)",
    "Moisture (%)", "VM", "Ash", "FC", "Particle Size (mm)",
]
# API field name -> dataset column
FIELD_MAP = {
    "carbon": "Carbon", "hydrogen": "Hydrogen", "nitrogen": "Nitrogen", "oxygen": "Oxygen",
    "raw_material_g": "Raw Material Supply (g)", "temperature_c": "Temperature (C )",
    "residence_time_min": "Residence Time (min)", "gas_flow_lpm": "Gas Flow Rate (L/min)",
    "heating_rate_c_min": "Heating Rate (C/min)", "moisture_pct": "Moisture (%)",
    "volatile_matter_pct": "VM", "ash_pct": "Ash", "fixed_carbon_pct": "FC",
    "particle_size_mm": "Particle Size (mm)",
}
NUMERIC = [c for c in FEATURE_COLUMNS if c != "Feed Stock Type"]


class UnknownFeedstock(ValueError):
    pass


@lru_cache(maxsize=1)
def artifacts():
    model = joblib.load(MODEL_DIR / "biochar_model.pkl")
    encoder = joblib.load(MODEL_DIR / "feedstock_encoder.pkl")
    medians = joblib.load(MODEL_DIR / "feature_medians.pkl")
    metrics = joblib.load(MODEL_DIR / "metrics.pkl")
    imp = pd.read_csv(MODEL_DIR / "feature_importance.csv", index_col=0)["importance"]
    return model, encoder, medians, metrics, imp


@lru_cache(maxsize=1)
def dataset() -> pd.DataFrame:
    d = pd.read_csv(DATA)
    d["Feed Stock Type"] = d["Feed Stock Type"].str.strip()
    return d


@lru_cache(maxsize=1)
def feature_ranges() -> dict:
    d = dataset()
    return {c: (float(d[c].min()), float(d[c].max())) for c in NUMERIC if c in d}


def meta() -> dict:
    _, enc, med, metrics, imp = artifacts()
    d = dataset()
    return {
        "model_type": "RandomForestRegressor", "n_estimators": 300,
        "feedstocks": sorted(set(c.strip() for c in enc.classes_)),
        "metrics": {k: float(v) for k, v in metrics.items()},
        "metrics_note": "Held-out 20% test split of the original training run (random_state=42).",
        "feature_importance": {k: float(v) for k, v in imp.items()},
        "feature_medians": {k: float(v) for k, v in med.items()},
        "feature_ranges": feature_ranges(),
        "dataset_rows": int(len(d)),
        "data_class": "ML prediction (trained on published research data)",
    }


def _encode(feedstock: str) -> int:
    _, enc, *_ = artifacts()
    classes = list(enc.classes_)
    # the encoder was fit on raw labels, some with trailing spaces (e.g. 'Bamboo ')
    for c in classes:
        if c == feedstock:
            return int(enc.transform([c])[0])
    for c in classes:
        if c.strip() == feedstock.strip():
            return int(enc.transform([c])[0])
    raise UnknownFeedstock(f"'{feedstock}' is not a feedstock the model was trained on")


def _row(feedstock: str, inputs: dict):
    _, _, med, *_ = artifacts()
    provided, filled, row = [], [], {"Feed Stock Type": _encode(feedstock)}
    for field, col in FIELD_MAP.items():
        v = inputs.get(field)
        if v is None:
            row[col] = float(med[col]); filled.append(col)
        else:
            row[col] = float(v); provided.append(col)
    return pd.DataFrame([row])[FEATURE_COLUMNS], provided, filled


def predict(feedstock: str, inputs: dict) -> dict:
    model, *_ = artifacts()
    X, provided, filled = _row(feedstock, inputs)
    pred = float(model.predict(X)[0])
    trees = np.array([t.predict(X.values)[0] for t in model.estimators_])
    rng = feature_ranges()
    warns = [f"{c} = {X[c].iloc[0]:g} is outside the training range ({lo:g}–{hi:g}); extrapolation."
             for c, (lo, hi) in rng.items() if not lo <= X[c].iloc[0] <= hi]
    if filled:
        warns.append("Inputs not provided were filled with training-set medians (same as the original app): "
                     + ", ".join(filled))
    raw = X["Raw Material Supply (g)"].iloc[0]
    return {
        "biochar_yield_pct": pred,
        "ensemble_spread_pct": float(trees.std()),
        "ensemble_spread_note": "Std. dev. across the 300 trees. This is NOT a calibrated confidence interval.",
        "test_mae_pct": float(artifacts()[3]["mae"]),
        "biochar_mass_g": pred / 100 * float(raw),
        "mass_basis_note": "Mass = predicted yield × 'Raw Material Supply (g)' input; the dataset does not specify wet/dry basis for every row.",
        "inputs_used": {c: (float(X[c].iloc[0]) if c != "Feed Stock Type" else feedstock) for c in FEATURE_COLUMNS},
        "provided": provided, "filled_with_median": filled, "warnings": warns,
        "data_class": "ML Prediction",
    }


def sweep(feedstock: str, field: str, values: list[float], inputs: dict) -> list[dict]:
    if field not in FIELD_MAP:
        raise ValueError(f"unknown field {field}")
    model, *_ = artifacts()
    rows = []
    for v in values:
        X, *_ = _row(feedstock, {**inputs, field: v})
        rows.append({"x": v, "y": float(model.predict(X)[0])})
    return rows


def dataset_rows(feedstock: str, x_col: str, limit: int = 500) -> list[dict]:
    d = dataset()
    s = d[d["Feed Stock Type"] == feedstock.strip()]
    if x_col not in s:
        raise ValueError(f"unknown column {x_col}")
    s = s[[x_col, "Biochar Yield (%)"]].dropna().head(limit)
    return [{"x": float(a), "y": float(b)} for a, b in s.values]
