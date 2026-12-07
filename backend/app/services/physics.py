"""Process + electrochemistry calculations. Every function returns plain dicts and
documents its assumptions; curves that are not measured data are tagged 'Illustrative'."""
from __future__ import annotations
import math

R_GAS = 8.314

# ---------------------------------------------------------------- drying
def drying(m_wet_g: float, moisture_pct: float, temp_c: float, duration_min: float,
           target_moisture_pct: float | None = None, k_ref_per_min: float = 0.02,
           t_ref_c: float = 105.0, ea_kj_mol: float = 30.0, steps: int = 60) -> dict:
    """Mass balance is exact. Time course is an ILLUSTRATIVE first-order (Lewis) thin-layer
    model with Arrhenius temperature dependence; k_ref and Ea are generic placeholders, not
    material measurements."""
    if not (0 <= moisture_pct < 100): raise ValueError("moisture must be in [0,100)")
    solids = m_wet_g * (1 - moisture_pct / 100)
    water0 = m_wet_g - solids
    eq = target_moisture_pct if target_moisture_pct is not None else 0.0
    water_eq = solids * eq / (100 - eq) if eq < 100 else 0.0
    T, Tr = temp_c + 273.15, t_ref_c + 273.15
    k = k_ref_per_min * math.exp(-ea_kj_mol * 1000 / R_GAS * (1 / T - 1 / Tr))
    curve = []
    for i in range(steps + 1):
        t = duration_min * i / steps
        w = water_eq + (water0 - water_eq) * math.exp(-k * t)
        curve.append({"t_min": t, "water_g": w, "mass_g": solids + w,
                      "moisture_pct": 100 * w / (solids + w) if solids + w else 0,
                      "removed_pct": 100 * (water0 - w) / water0 if water0 else 0})
    end = curve[-1]
    return {"dry_solids_g": solids, "initial_water_g": water0, "k_per_min": k, "curve": curve,
            "final_mass_g": end["mass_g"], "final_moisture_pct": end["moisture_pct"],
            "data_class": "Illustrative simulation (first-order drying; placeholder kinetics)"}

# ---------------------------------------------------------------- pyrolysis
def pyrolysis(dry_mass_g: float, ash_pct_db: float | None, yield_pct: float) -> dict:
    char = dry_mass_g * yield_pct / 100
    ash_g = dry_mass_g * ash_pct_db / 100 if ash_pct_db is not None else None
    out = {"biochar_mass_g": char, "yield_pct": yield_pct, "volatiles_lost_g": dry_mass_g - char,
           "yield_basis": "dry feed (assumption)"}
    if ash_g is not None:
        out["ash_in_feed_g"] = ash_g
        out["warning"] = None if ash_g <= char else "Ash exceeds predicted char mass: inputs are inconsistent."
    return out

def furnace_profile(t_target_c: float, heating_rate_c_min: float, hold_min: float,
                    t_start_c: float = 25.0, steps: int = 80) -> list[dict]:
    ramp = max((t_target_c - t_start_c) / heating_rate_c_min, 0)
    total = ramp + hold_min
    out = []
    for i in range(steps + 1):
        t = total * i / steps
        T = min(t_start_c + heating_rate_c_min * t, t_target_c)
        out.append({"t_min": t, "temp_c": T, "phase": "ramp" if t < ramp else "hold"})
    return out

# ---------------------------------------------------------------- activation
def activation(char_g: float, ac_yield_pct: float | None, bet_m2g: float | None) -> dict:
    return {
        "activated_carbon_mass_g": char_g * ac_yield_pct / 100 if ac_yield_pct is not None else None,
        "bet_m2_per_g": bet_m2g,
        "total_surface_area_m2": (char_g * ac_yield_pct / 100 * bet_m2g) if (ac_yield_pct is not None and bet_m2g) else None,
        "note": None if ac_yield_pct is not None else "AC yield not provided by reference for this material; enter a value to compute AC mass.",
    }

def illustrative_curve_through(ref_x: float, ref_y: float, xs: list[float], x0: float, y0: float | None = None) -> list[dict]:
    """Smooth saturating curve that passes through ONE research anchor point (ref_x, ref_y).
    It is a visual aid, NOT interpolated data."""
    y0 = 0.0 if y0 is None else y0
    s = 40.0
    f = lambda x: 1 / (1 + math.exp(-(x - x0) / s))
    f0, fr = f(xs[0]), f(ref_x)
    out = []
    for x in xs:
        frac = (f(x) - f0) / (fr - f0) if fr != f0 else 0
        out.append({"x": x, "y": y0 + (ref_y - y0) * frac})
    return out

# ---------------------------------------------------------------- electrode
def electrode(carbon_pct: float, black_pct: float, binder_pct: float, coating_area_cm2: float,
              mass_loading_mg_cm2: float, count: int = 2, carbon_black_counts_as_active: bool = False) -> dict:
    total = carbon_pct + black_pct + binder_pct
    if abs(total - 100) > 0.01: raise ValueError(f"Recipe must sum to 100 % (got {total:g})")
    dry_mg = mass_loading_mg_cm2 * coating_area_cm2
    active_frac = (carbon_pct + (black_pct if carbon_black_counts_as_active else 0)) / 100
    active_mg = dry_mg * active_frac
    return {"dry_coating_mg_per_electrode": dry_mg, "active_mass_mg_per_electrode": active_mg,
            "total_active_mass_mg": active_mg * count,
            "components_mg": {"carbon": dry_mg * carbon_pct / 100, "carbon_black": dry_mg * black_pct / 100,
                              "binder": dry_mg * binder_pct / 100},
            "areal_active_loading_mg_cm2": active_mg / coating_area_cm2,
            "note": "Recipe is user-configurable; no recipe is claimed to be universally validated."}

# ---------------------------------------------------------------- GCD
def gcd_metrics(config: str, current_a: float, discharge_time_s: float, v_max: float,
                v_after_drop: float, v_min: float, active_mass_total_g: float,
                active_mass_single_g: float | None = None) -> dict:
    """Galvanostatic discharge analysis (IR-drop corrected).
      IR drop = v_max - v_after_drop ;  dV = v_after_drop - v_min ;  ESR = IR drop / (2 I)
      three_electrode : Csp = I*dt / (m_working * dV)                 [F/g, working electrode]
      two_electrode   : C_cell = I*dt/dV ; Csp = 4*C_cell / m_total   [F/g, symmetric cell, per electrode material]
    Two-electrode energy: E = 1/2 C_cell (v_max - v_min)^2 / 3600 [Wh], per TOTAL active mass (both electrodes)."""
    if discharge_time_s <= 0 or current_a <= 0 or active_mass_total_g <= 0:
        raise ValueError("current, discharge time and active mass must be > 0")
    if not (v_max >= v_after_drop > v_min):
        raise ValueError("need v_max >= v_after_drop > v_min")
    ir, dv = v_max - v_after_drop, v_after_drop - v_min
    c = current_a * discharge_time_s / dv
    out = {"config": config, "capacitance_F": c, "ir_drop_V": ir, "dV_used_V": dv,
           "esr_ohm": ir / (2 * current_a)}
    if config == "three_electrode":
        out["specific_capacitance_F_per_g"] = c / (active_mass_single_g or active_mass_total_g)
        out["note"] = "Three-electrode data characterise the working electrode only; no device energy/power density is reported."
    elif config == "two_electrode":
        out["specific_capacitance_F_per_g"] = 4 * c / active_mass_total_g
        e_wh = 0.5 * c * (v_max - v_min) ** 2 / 3600
        out["energy_density_Wh_per_kg"] = e_wh / (active_mass_total_g / 1000)
        out["power_density_W_per_kg"] = out["energy_density_Wh_per_kg"] * 3600 / discharge_time_s
        out["note"] = "Densities are per total active electrode mass (both electrodes); packaged-device values would be lower."
    else:
        raise ValueError("config must be two_electrode or three_electrode")
    return out

def energy_j(c_f: float, v: float) -> float: return 0.5 * c_f * v * v
def power_w(v: float, i: float) -> float: return v * i
