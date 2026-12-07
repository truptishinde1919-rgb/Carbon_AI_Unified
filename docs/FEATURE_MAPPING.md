# Feature mapping, findings and open items

Inspected: `Carbon_AI_Project` (Dashboard 1) and `Carbon_AI_SYNTHETIC-DATA_Dashboard` (Dashboard 2), cloned from GitHub.
NOT available to the assistant: the three PDFs (Taer 2018, Hung 2012, three-electrode hybrid capacitor paper) and the "Husk to Hertz" HTML.

## Dashboard 1 → new platform
| Original (Streamlit) | New location | Notes |
|---|---|---|
| `model/biochar_model.pkl`, `feedstock_encoder.pkl`, `feature_medians.pkl`, `metrics.pkl` | `backend/models/ml_biochar/` (byte-identical copies) | Not retrained. Needs `scikit-learn==1.7.2` (version it was pickled with). |
| `app.py` feature order, LabelEncoder, median imputation | `backend/app/services/ml_service.py` | Same 15 features, same order. Metrics reproduce README (R² 0.817, MAE 2.60, RMSE 4.88) — asserted in tests. |
| 70 feedstock dropdown | `/api/ml/meta` → AI Prediction page | |
| Feature importance CSV | AI Prediction page | |
| Prediction history | **Not ported** (was Streamlit session state) | |
| `data/clean_biochar_data.csv` | `backend/data/` | Used for "Research (published dataset)" points on graphs 3–5. |

## Dashboard 2 → new platform
| Original | New location |
|---|---|
| 5 main + 4 auxiliary models (`models/*.pkl`) | `backend/models/synthetic/` (unchanged) → `/api/synthetic/predict`, Synthetic Demo page |
| 120-row synthetic CSV | `backend/data/`; also the *only* source of Synthetic-Demo-mode placeholders |
| P = V×I, simplified energy formula | Preserved in `/api/synthetic/predict` |
| Honest negative-R² note | Preserved on Synthetic Demo page |
| Plotly pages (Overview, Analysis, Explorer…) | Partially: predictor, dataset table, metrics, CSV. Analysis/Explorer charts are not yet re-implemented. |

## Findings that affect the science
1. **The ML model has no "Coconut Husk" or "Coconut Shell" class** — only `Coconut Waste` (15 rows, 25.7–83.1 % yield). Both coconut profiles map to it, so predictions differ only through the inputs you supply. Rice Husk (109 rows) and Sugarcane Bagasse (28 rows) are covered.
2. `train_model.py` reads `data/SI_data.xlsx` (wrong case on Linux) and re-cleans in-script; `dashboard_config.json` is a joblib pickle despite the extension. Neither is needed at inference.
3. Synthetic dataset has Coconut Shell and Sugarcane Bagasse but not Coconut Husk or Rice Husk; its capacitances (190–374 F/g) are above the 184 F/g reported by Taer, which is another reason to keep it separate.
4. The pickled models were written with scikit-learn 1.7.2; loading with newer versions emits warnings. Pinned in `requirements.txt`.

## Values that are intentionally empty ("Not provided by reference")
Moisture, C/H/N/O, VM, ash, FC, particle size and gas flow for all four materials; drying parameters; all Rice Husk and Bagasse operating values; coconut-husk pyrolysis parameters, AC yield, pore size; coconut-shell specific capacitance. Enter them on the Materials page.

## Open items (need your input)
- Upload the PDFs → verify Taer/Hung numbers (transcribed from your brief, esp. which sample gave 184 F/g) and add the three-electrode paper's citation and potential windows.
- Upload "Husk to Hertz" → the six electrode stages were implemented from the brief's spec (5 steps), not from that file.
- Electrolyte voltage windows are general-literature starting values, editable, with a per-electrolyte ceiling — verify.
- Drying kinetics (k, Ea) are placeholders; yield basis (dry feed) is an assumption.
