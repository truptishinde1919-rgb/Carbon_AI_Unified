"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { WS, api } from "./api";
export interface Sample { t_s: number; voltage_v: number; current_a: number; power_w: number; energy_j: number; energy_wh: number; mode: string; cycles: number; esr_ohm: number; capacitance_f: number; load: string; source: string; label: string; connected?: boolean; message?: string }
export function useTelemetry(source: "simulation" | "hardware", enabled = true) {
  const [data, setData] = useState<Sample[]>([]); const [status, setStatus] = useState<"connecting" | "open" | "closed">("connecting");
  const [note, setNote] = useState(""); const ref = useRef<WebSocket | null>(null);
  useEffect(() => {
    if (!enabled) return; setData([]); let dead = false; let ws: WebSocket;
    const open = () => { setStatus("connecting"); ws = new WebSocket(`${WS}/ws/telemetry?source=${source}`); ref.current = ws;
      ws.onopen = () => setStatus("open"); ws.onclose = () => { setStatus("closed"); if (!dead) setTimeout(open, 2000); };
      ws.onmessage = (e) => { const s = JSON.parse(e.data); if (s.voltage_v === undefined) { setNote(s.message ?? s.label ?? ""); return; } setNote("");
        setData((d) => [...d.slice(-599), s]); }; };
    open(); return () => { dead = true; ws?.close(); };
  }, [source, enabled]);
  const configure = useCallback((c: any) => api("/api/telemetry/sim/configure", c), []);
  const setMode = useCallback((m: string) => fetch(`${WS.replace(/^ws/, "http")}/api/telemetry/sim/mode/${m}`, { method: "POST" }), []);
  return { data, status, note, configure, setMode, last: data[data.length - 1] };
}
