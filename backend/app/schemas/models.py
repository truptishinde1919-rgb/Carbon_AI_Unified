from pydantic import BaseModel, Field
from typing import Optional, Literal

class MLInputs(BaseModel):
    feedstock: str
    carbon: Optional[float] = Field(None, ge=0, le=100)
    hydrogen: Optional[float] = Field(None, ge=0, le=100)
    nitrogen: Optional[float] = Field(None, ge=0, le=100)
    oxygen: Optional[float] = Field(None, ge=0, le=100)
    raw_material_g: Optional[float] = Field(None, gt=0)
    temperature_c: Optional[float] = Field(None, ge=0, le=1500)
    residence_time_min: Optional[float] = Field(None, ge=0)
    gas_flow_lpm: Optional[float] = Field(None, ge=0)
    heating_rate_c_min: Optional[float] = Field(None, gt=0)
    moisture_pct: Optional[float] = Field(None, ge=0, le=100)
    volatile_matter_pct: Optional[float] = Field(None, ge=0, le=100)
    ash_pct: Optional[float] = Field(None, ge=0, le=100)
    fixed_carbon_pct: Optional[float] = Field(None, ge=0, le=100)
    particle_size_mm: Optional[float] = Field(None, ge=0)

class SweepReq(BaseModel):
    inputs: MLInputs
    field: str
    values: list[float] = Field(min_length=2, max_length=200)

class SyntheticInputs(BaseModel):
    Waste_Material: str
    Raw_Material_Mass_g: float = Field(gt=0)
    Initial_Moisture_pct: float = Field(ge=0, le=100)
    Carbonization_Temperature_C: float
    Carbonization_Time_min: float = Field(ge=0)
    Activation_Ratio_KOH_or_Activator: float = Field(ge=0)
    Activation_Temperature_C: float
    Activation_Time_min: float = Field(ge=0)

class ProcessReq(BaseModel):
    material_id: str
    initial_mass_g: float = Field(gt=0)
    moisture_pct: float = Field(ge=0, lt=100)
    ash_pct_db: Optional[float] = Field(None, ge=0, le=100)
    drying_temp_c: float = Field(105, gt=0, lt=400)
    drying_min: float = Field(120, ge=0)
    pyro_temp_c: float = Field(gt=0)
    heating_rate_c_min: float = Field(gt=0)
    residence_min: float = Field(ge=0)
    pyro_yield_pct: float = Field(ge=0, le=100)
    yield_source: Literal["ml", "reference", "manual"]
    ac_yield_pct: Optional[float] = Field(None, ge=0, le=100)
    bet_m2_per_g: Optional[float] = Field(None, ge=0)
    activation_temp_c: Optional[float] = None
    activation_min: Optional[float] = None
    activation_agent: Optional[str] = None

class ElectrodeReq(BaseModel):
    carbon_pct: float = Field(ge=0, le=100)
    carbon_black_pct: float = Field(ge=0, le=100)
    binder_pct: float = Field(ge=0, le=100)
    coating_area_cm2: float = Field(gt=0)
    mass_loading_mg_cm2: float = Field(gt=0)
    electrodes: int = Field(2, ge=1, le=2)
    carbon_black_counts_as_active: bool = False

class GCDReq(BaseModel):
    config: Literal["two_electrode", "three_electrode"]
    current_a: float = Field(gt=0)
    discharge_time_s: float = Field(gt=0)
    v_max: float
    v_after_drop: float
    v_min: float
    active_mass_total_g: float = Field(gt=0)
    active_mass_single_g: Optional[float] = Field(None, gt=0)

class CellConfig(BaseModel):
    c_cell_f: float = Field(gt=0)
    esr_ohm: float = Field(gt=0)
    v_max: float = Field(gt=0)
    v_min: float = 0.0
    charge_current_a: float = Field(gt=0)
    fade_pct_per_cycle: float = Field(0.0, ge=0, le=5)
    load: Literal["LED", "DC Motor", "IoT Sensor"] = "LED"

class HardwareSample(BaseModel):
    voltage_v: float
    current_a: float
    temperature_c: Optional[float] = None
    device_id: Optional[str] = None
    ts: Optional[float] = None

class DryingReq(BaseModel):
    initial_mass_g: float = Field(gt=0)
    moisture_pct: float = Field(ge=0, lt=100)
    temp_c: float = Field(gt=0, lt=400)
    duration_min: float = Field(gt=0)
