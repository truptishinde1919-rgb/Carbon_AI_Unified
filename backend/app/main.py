import asyncio, os, json
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect, Header
from fastapi.middleware.cors import CORSMiddleware
from .schemas.models import *
from .schemas.research import ResearchCompareReq
from .services import ml_service as ml, synthetic_service as syn, physics as ph, research_service as res
from .services import material_supplements_service as material_supplements
from .services.telemetry import SimCell, HardwareHub, LOADS

app = FastAPI(title="Carbon-AI API", version="1.0.0")
origins = [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001",
]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_origin_regex=os.getenv("CORS_ORIGIN_REGEX"),
                   allow_methods=["*"], allow_headers=["*"])
HW = HardwareHub()
HW_TOKEN = os.getenv("HARDWARE_TOKEN", "")
SIM: SimCell | None = None

def _bad(e: Exception): raise HTTPException(422, str(e))

@app.get("/api/health")
def health(): return {"status": "ok", "ml_loaded": ml.artifacts() is not None}

# ---------------- Biomass material research supplements
@app.get("/api/materials")
def materials():
    try:
        return material_supplements.materials()
    except material_supplements.MaterialSupplementDataError as e:
        raise HTTPException(503, str(e))

@app.get("/api/materials/{material_id}/parameters")
def material_parameters(material_id: str, category: str | None = None, q: str | None = None):
    try:
        return material_supplements.parameters(material_id, category=category, q=q)
    except ValueError as e:
        raise HTTPException(404, str(e))
    except material_supplements.MaterialSupplementDataError as e:
        raise HTTPException(503, str(e))

@app.get("/api/materials/{material_id}/research")
def material_research(material_id: str):
    try:
        result = material_supplements.parameters(material_id)
    except ValueError as e:
        raise HTTPException(404, str(e))
    except material_supplements.MaterialSupplementDataError as e:
        raise HTTPException(503, str(e))
    sources = {}
    for record in result["parameters"]:
        key = record["source_paper"] or "Source not provided"
        sources.setdefault(key, {
            "source_paper": key,
            "doi": record["doi"],
            "original_reference": record["original_reference"],
            "source_section_or_table": record["source_section_or_table"],
            "records": 0,
        })
        sources[key]["records"] += 1
    return {"data_class": "Research", "material": result["material"], "sources": list(sources.values())}

# ---------------- ML (original Random Forest)
@app.get("/api/ml/meta")
def ml_meta(): return ml.meta()

@app.post("/api/ml/predict")
def ml_predict(req: MLInputs):
    d = req.model_dump(); fs = d.pop("feedstock")
    try: return ml.predict(fs, d)
    except ml.UnknownFeedstock as e: _bad(e)

@app.post("/api/ml/sweep")
def ml_sweep(req: SweepReq):
    d = req.inputs.model_dump(); fs = d.pop("feedstock")
    try: return {"data_class": "ML Prediction", "points": ml.sweep(fs, req.field, req.values, d)}
    except (ml.UnknownFeedstock, ValueError) as e: _bad(e)

@app.get("/api/ml/dataset")
def ml_dataset(feedstock: str, x: str):
    try: return {"data_class": "Research (published dataset SI_Data)", "points": ml.dataset_rows(feedstock, x)}
    except ValueError as e: _bad(e)

# ---------------- Synthetic demo (original second dashboard)
@app.get("/api/synthetic/meta")
def syn_meta(): return {"materials": syn.materials(), "performance": syn.model_performance(), "disclaimer": syn.DISCLAIMER}

@app.get("/api/synthetic/dataset")
def syn_dataset(): return {"disclaimer": syn.DISCLAIMER, "rows": json.loads(syn.df().to_json(orient="records"))}

@app.post("/api/synthetic/predict")
def syn_predict(req: SyntheticInputs): return syn.predict(req.model_dump())

# ---------------- Published Research Database (separate from Synthetic Demo & ML)
@app.get("/api/research/meta")
def research_meta(): return res.meta()

@app.get("/api/research/validate")
def research_validate(): return res.validate_database()

@app.get("/api/research/records")
def research_records(
    paper_id: str | None = None,
    doi: str | None = None,
    biomass: str | None = None,
    category: str | None = None,
    parameter_key: str | None = None,
    testing_config: str | None = None,
    application_scope: str | None = None,
    include_unreported: bool = True,
    q: str | None = None,
    limit: int = 500,
    offset: int = 0,
):
    return res.search_records(
        paper_id=paper_id, doi=doi, biomass=biomass, category=category,
        parameter_key=parameter_key, testing_config=testing_config,
        application_scope=application_scope, include_unreported=include_unreported,
        q=q, limit=limit, offset=offset,
    )

@app.get("/api/research/records/{record_id}")
def research_record(record_id: str):
    item = res.get_record(record_id)
    if item is None:
        raise HTTPException(404, f"Research record '{record_id}' not found")
    return item

@app.post("/api/research/compare")
def research_compare(req: ResearchCompareReq):
    return res.compare(
        biomasses=req.biomasses, paper_ids=req.paper_ids,
        categories=req.categories, include_unreported=req.include_unreported,
    )

@app.get("/api/research/charts")
def research_charts(
    metric: str | None = None,
    biomass: str | None = None,
    paper_id: str | None = None,
    application_scope: str | None = None,
):
    try:
        return res.charts(metric=metric, biomass=biomass, paper_id=paper_id, application_scope=application_scope)
    except ValueError as e:
        _bad(e)

# ---------------- Process / electrode / GCD calculations
@app.post("/api/process/run")
def process_run(r: ProcessReq):
    dry = ph.drying(r.initial_mass_g, r.moisture_pct, r.drying_temp_c, r.drying_min, target_moisture_pct=0.0)
    # Pyrolysis feed: the fully dried solids if drying removes moisture; otherwise what remains after the chosen drying time.
    dry_mass = dry["final_mass_g"]
    py = ph.pyrolysis(dry_mass, r.ash_pct_db, r.pyro_yield_pct)
    furn = ph.furnace_profile(r.pyro_temp_c, r.heating_rate_c_min, r.residence_min)
    act = ph.activation(py["biochar_mass_g"], r.ac_yield_pct, r.bet_m2_per_g)
    return {"material_id": r.material_id, "drying": dry, "pyrolysis": py, "furnace": furn, "activation": act,
            "mass_balance_g": {"initial": r.initial_mass_g, "after_drying": dry_mass, "biochar": py["biochar_mass_g"],
                               "activated_carbon": act["activated_carbon_mass_g"]},
            "yield_source": r.yield_source,
            "data_class": {"drying": "Illustrative simulation", "pyrolysis": {"ml": "ML Prediction", "reference": "Research Reference", "manual": "User input"}[r.yield_source],
                           "activation": "Research Reference / User input"}}

@app.post("/api/process/drying")
def process_drying(r: DryingReq):
    return ph.drying(r.initial_mass_g, r.moisture_pct, r.temp_c, r.duration_min, target_moisture_pct=0.0)

@app.post("/api/electrode/calc")
def electrode_calc(r: ElectrodeReq):
    try: return ph.electrode(r.carbon_pct, r.carbon_black_pct, r.binder_pct, r.coating_area_cm2,
                             r.mass_loading_mg_cm2, r.electrodes, r.carbon_black_counts_as_active)
    except ValueError as e: _bad(e)

@app.post("/api/supercap/gcd")
def gcd(r: GCDReq):
    try: return ph.gcd_metrics(**r.model_dump())
    except ValueError as e: _bad(e)

# ---------------- Telemetry
@app.get("/api/telemetry/loads")
def loads(): return LOADS

@app.post("/api/telemetry/sim/configure")
def sim_configure(c: CellConfig):
    global SIM; SIM = SimCell(**c.model_dump()); return {"ok": True}

@app.post("/api/telemetry/sim/mode/{mode}")
def sim_mode(mode: str):
    if SIM is None: raise HTTPException(409, "configure the simulated cell first")
    try: SIM.set_mode(mode)
    except ValueError as e: _bad(e)
    return {"mode": SIM.mode}

@app.post("/api/telemetry/hardware")
def hardware_ingest(s: HardwareSample, x_device_token: str = Header(default="")):
    if not HW_TOKEN or x_device_token != HW_TOKEN:
        raise HTTPException(401, "invalid or unset device token")
    return HW.ingest(s.model_dump())

@app.get("/api/telemetry/hardware/status")
def hardware_status(): return HW.status()

@app.websocket("/ws/telemetry")
async def ws_telemetry(ws: WebSocket, source: str = "simulation"):
    await ws.accept()
    try:
        last_hw = None
        while True:
            if source == "simulation":
                if SIM is not None: await ws.send_json(SIM.step(0.2))
                else: await ws.send_json({"source": "simulation", "label": "Simulation not configured"})
            else:
                st = HW.status()
                if HW.last is not None and HW.last is not last_hw and HW.connected:
                    last_hw = HW.last; await ws.send_json({**HW.last, "connected": True})
                elif not HW.connected:
                    await ws.send_json({"source": "hardware", "connected": False, "message": st["message"]})
            await asyncio.sleep(0.2)
    except WebSocketDisconnect:
        pass
