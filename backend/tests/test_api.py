import warnings; warnings.filterwarnings("ignore")
import math, pytest
from fastapi.testclient import TestClient
from app.main import app, HW
import app.main as main
c = TestClient(app)

BASE = {"feedstock": "Rice Husk", "temperature_c": 500, "raw_material_g": 100}

def test_health(): assert c.get("/api/health").json()["status"] == "ok"

def test_ml_metrics_match_original():
    m = c.get("/api/ml/meta").json()
    assert m["metrics"]["r2"] == pytest.approx(0.8174, abs=1e-3)
    assert m["metrics"]["mae"] == pytest.approx(2.60, abs=0.01)
    assert "Rice Husk" in m["feedstocks"] and "Sugarcane Bagasse" in m["feedstocks"]

def test_ml_predict_matches_direct_model():
    import pandas as pd
    from app.services import ml_service as ml
    r = c.post("/api/ml/predict", json=BASE).json()
    model, *_ = ml.artifacts()
    X, *_ = ml._row("Rice Husk", {"temperature_c": 500, "raw_material_g": 100})
    assert r["biochar_yield_pct"] == pytest.approx(float(model.predict(X)[0]))
    assert r["biochar_mass_g"] == pytest.approx(r["biochar_yield_pct"])  # 100 g feed
    assert "Moisture (%)" in r["filled_with_median"]

def test_unknown_feedstock_rejected():
    assert c.post("/api/ml/predict", json={"feedstock": "Unobtainium"}).status_code == 422

def test_no_coconut_husk_class_in_model():
    assert "Coconut Husk" not in c.get("/api/ml/meta").json()["feedstocks"]

def test_sweep_monotone_length():
    r = c.post("/api/ml/sweep", json={"inputs": BASE, "field": "temperature_c", "values": [300, 400, 500, 600]}).json()
    assert len(r["points"]) == 4

def test_synthetic_predict_labelled():
    r = c.post("/api/synthetic/predict", json={"Waste_Material": "Coconut Shell", "Raw_Material_Mass_g": 1000,
        "Initial_Moisture_pct": 8, "Carbonization_Temperature_C": 600, "Carbonization_Time_min": 60,
        "Activation_Ratio_KOH_or_Activator": 2, "Activation_Temperature_C": 800, "Activation_Time_min": 60}).json()
    assert r["data_class"] == "Synthetic Demo"
    assert r["power_w_formula"] == pytest.approx(r["voltage"] * r["current"])

def test_process_mass_balance():
    r = c.post("/api/process/run", json=dict(material_id="coconut_shell", initial_mass_g=1000, moisture_pct=10,
        drying_temp_c=105, drying_min=600, pyro_temp_c=600, heating_rate_c_min=20, residence_min=120,
        pyro_yield_pct=27, yield_source="reference", ac_yield_pct=55)).json()
    mb = r["mass_balance_g"]
    assert mb["after_drying"] == pytest.approx(900, rel=0.01)       # 1000 g * (1-0.10) dry solids
    assert mb["biochar"] == pytest.approx(mb["after_drying"] * 0.27)
    assert mb["activated_carbon"] == pytest.approx(mb["biochar"] * 0.55)
    assert r["furnace"][-1]["temp_c"] == 600

def test_activation_missing_yield_is_null_not_invented():
    r = c.post("/api/process/run", json=dict(material_id="rice_husk", initial_mass_g=100, moisture_pct=8,
        pyro_temp_c=500, heating_rate_c_min=10, residence_min=60, pyro_yield_pct=30, yield_source="manual")).json()
    assert r["activation"]["activated_carbon_mass_g"] is None

def test_electrode_recipe_must_sum_100():
    bad = c.post("/api/electrode/calc", json=dict(carbon_pct=80, carbon_black_pct=10, binder_pct=5,
        coating_area_cm2=1, mass_loading_mg_cm2=2))
    assert bad.status_code == 422
    ok = c.post("/api/electrode/calc", json=dict(carbon_pct=70, carbon_black_pct=20, binder_pct=10,
        coating_area_cm2=2, mass_loading_mg_cm2=3)).json()
    assert ok["active_mass_mg_per_electrode"] == pytest.approx(4.2)
    assert ok["total_active_mass_mg"] == pytest.approx(8.4)

def test_gcd_known_values():
    r = c.post("/api/supercap/gcd", json=dict(config="two_electrode", current_a=0.01, discharge_time_s=200,
        v_max=1.0, v_after_drop=0.95, v_min=0.0, active_mass_total_g=0.02)).json()
    assert r["capacitance_F"] == pytest.approx(0.01*200/0.95)
    assert r["specific_capacitance_F_per_g"] == pytest.approx(4*0.01*200/0.95/0.02)
    assert r["esr_ohm"] == pytest.approx(0.05/(2*0.01))
    t = c.post("/api/supercap/gcd", json=dict(config="three_electrode", current_a=0.001, discharge_time_s=368,
        v_max=0.0+0.8, v_after_drop=0.79, v_min=0.0, active_mass_total_g=0.002)).json()
    assert t["specific_capacitance_F_per_g"] == pytest.approx(0.001*368/0.79/0.002)
    assert "energy_density_Wh_per_kg" not in t

def test_sim_never_exceeds_window_and_labelled():
    c.post("/api/telemetry/sim/configure", json=dict(c_cell_f=2, esr_ohm=1, v_max=1.0, charge_current_a=0.1))
    c.post("/api/telemetry/sim/mode/charge")
    cell = main.SIM
    for _ in range(600): s = cell.step(0.2)
    assert s["voltage_v"] <= 1.0 + 1e-9
    assert s["source"] == "simulation" and "SIMULATED" in s["label"]
    assert s["power_w"] == pytest.approx(s["voltage_v"] * abs(s["current_a"]))
    assert s["energy_j"] == pytest.approx(0.5 * s["capacitance_f"] * cell.v_int ** 2)

def test_sim_discharge_counts_cycle():
    cell = main.SIM; cell.set_mode("discharge")
    for _ in range(20000):
        cell.step(0.2)
        if cell.mode == "idle": break
    cell.step(0.2)
    assert cell.cycles == 1

def test_hardware_not_connected_by_default_and_needs_token():
    assert c.get("/api/telemetry/hardware/status").json()["connected"] is False
    assert c.post("/api/telemetry/hardware", json={"voltage_v": 1, "current_a": 0.1}).status_code == 401
    main.HW_TOKEN = "t"
    r = c.post("/api/telemetry/hardware", json={"voltage_v": 0.9, "current_a": 0.1}, headers={"x-device-token": "t"})
    assert r.json()["source"] == "hardware"
    assert c.get("/api/telemetry/hardware/status").json()["connected"] is True

def test_ws_hardware_reports_disconnected():
    main.HW.last = None
    with c.websocket_connect("/ws/telemetry?source=hardware") as ws:
        assert ws.receive_json()["connected"] is False

def test_drying_endpoint_monotone_and_hotter_is_faster():
    a = c.post("/api/process/drying", json=dict(initial_mass_g=1000, moisture_pct=20, temp_c=60, duration_min=120)).json()
    b = c.post("/api/process/drying", json=dict(initial_mass_g=1000, moisture_pct=20, temp_c=120, duration_min=120)).json()
    ms = [p["moisture_pct"] for p in a["curve"]]
    assert all(x >= y for x, y in zip(ms, ms[1:]))
    assert b["final_moisture_pct"] < a["final_moisture_pct"]
    assert a["dry_solids_g"] == pytest.approx(800)
    assert "Illustrative" in a["data_class"]
