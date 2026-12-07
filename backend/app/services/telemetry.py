"""Telemetry. SIMULATION mode = lumped ESR + capacitance model (mathematical, synthetic).
HARDWARE mode = values pushed by a real device; 'connected' only while samples keep arriving."""
from __future__ import annotations
import time, math
from dataclasses import dataclass, field

LOADS = {  # synthetic load models (demonstration parameters, user-editable in the UI)
    "LED":       {"kind": "led", "vf": 1.8, "r_series": 20.0},
    "DC Motor":  {"kind": "resistor", "r": 8.0},
    "IoT Sensor": {"kind": "power", "p_w": 0.02, "v_cutoff": 0.3},
}

@dataclass
class SimCell:
    c_cell_f: float = 1.0
    esr_ohm: float = 1.0
    v_max: float = 1.0          # taken from the configured electrolyte window, never a global default
    v_min: float = 0.0
    charge_current_a: float = 0.05
    fade_pct_per_cycle: float = 0.0   # 0 unless the user sets an illustrative value
    load: str = "LED"
    mode: str = "idle"          # idle | charge | discharge
    v_int: float = 0.0          # voltage across the ideal capacitor
    t: float = 0.0
    cycles: int = 0
    c0: float = 1.0
    _was_discharging: bool = False
    history: list = field(default_factory=list)

    def __post_init__(self): self.c0 = self.c_cell_f

    def set_mode(self, m: str):
        if m == "reset":
            self.v_int, self.t, self.cycles, self.mode, self.c_cell_f = 0.0, 0.0, 0, "idle", self.c0
            self.history.clear(); return
        if m not in ("idle", "charge", "discharge"): raise ValueError("bad mode")
        self.mode = m

    def _load_current(self, v: float) -> float:
        L = LOADS[self.load]
        if L["kind"] == "resistor": return v / (L["r"] + self.esr_ohm)
        if L["kind"] == "led":
            return max(v - L["vf"], 0) / (L["r_series"] + self.esr_ohm)
        # constant power
        return L["p_w"] / v if v > L["v_cutoff"] else 0.0

    def step(self, dt: float = 0.2) -> dict:
        i = 0.0
        if self.mode == "charge":
            # CC until terminal voltage hits v_max, then CV (current decays) — never exceeds window
            if self.v_int + self.charge_current_a * self.esr_ohm < self.v_max:
                i = self.charge_current_a
            else:
                i = max((self.v_max - self.v_int) / self.esr_ohm, 0.0)
            self.v_int += i * dt / self.c_cell_f
            v_term = min(self.v_int + i * self.esr_ohm, self.v_max)
            i_signed = i
        elif self.mode == "discharge":
            i = self._load_current(self.v_int)
            self.v_int = max(self.v_int - i * dt / self.c_cell_f, self.v_min)
            v_term = max(self.v_int - i * self.esr_ohm, 0.0)
            i_signed = -i
            self._was_discharging = True
            if self.v_int <= self.v_min + 1e-6 or i == 0: self.mode = "idle"
        else:
            if self._was_discharging:
                self.cycles += 1; self._was_discharging = False
                self.c_cell_f = self.c0 * max(1 - self.fade_pct_per_cycle / 100 * self.cycles, 0.1)
            v_term, i_signed = self.v_int, 0.0
        self.t += dt
        p = v_term * abs(i_signed)
        e_j = 0.5 * self.c_cell_f * self.v_int ** 2
        s = {"t_s": round(self.t, 3), "voltage_v": v_term, "current_a": i_signed, "power_w": p,
             "energy_j": e_j, "energy_wh": e_j / 3600, "mode": self.mode, "cycles": self.cycles,
             "esr_ohm": self.esr_ohm, "capacitance_f": self.c_cell_f, "load": self.load,
             "source": "simulation", "label": "SIMULATED — mathematical model, not sensor data"}
        self.history.append(s); self.history[:] = self.history[-2000:]
        return s

class HardwareHub:
    TIMEOUT_S = 5.0
    def __init__(self): self.last: dict | None = None; self.last_ts = 0.0; self.count = 0
    def ingest(self, sample: dict) -> dict:
        sample = {**sample, "source": "hardware", "label": "HARDWARE — device telemetry",
                  "received_at": time.time()}
        self.last, self.last_ts = sample, sample["received_at"]; self.count += 1
        return sample
    @property
    def connected(self) -> bool: return self.last is not None and time.time() - self.last_ts < self.TIMEOUT_S
    def status(self) -> dict:
        return {"connected": self.connected, "samples_received": self.count,
                "seconds_since_last": (time.time() - self.last_ts) if self.last else None,
                "message": "Hardware telemetry is being received." if self.connected else
                           "No hardware telemetry received. No physical device is connected."}
