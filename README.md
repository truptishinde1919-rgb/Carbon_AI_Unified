# CARBON-AI â€” From Waste to Carbon to Energy

Integrated platform merging the Carbon-AI ML dashboard and the synthetic process dashboard.
`frontend/` Next.js 14 + TypeScript + Tailwind + Recharts (deploy on Vercel) Â· `backend/` FastAPI + original scikit-learn models (deploy on Render).

**Read `docs/FEATURE_MAPPING.md` first** â€” it lists what was ported, what is missing, and the scientific caveats.

## Run locally
```bash
# backend (Python 3.10â€“3.13)
cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000        # docs at http://localhost:8000/docs
pytest -q                                         # 36 tests

# frontend (Node 18+)
cd frontend && cp .env.example .env.local        # NEXT_PUBLIC_API_URL=http://localhost:8000
npm install && npm run dev                        # http://localhost:3000
```

## Deploy
1. **GitHub**: push this folder as one repo.
2. **Backend on Render**: New â†’ Blueprint â†’ pick the repo (`render.yaml` is included), or create a Web Service with Root Directory `backend`, build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Environment variables:
   - `CORS_ORIGINS` = your Vercel URL (e.g. `https://carbon-ai.vercel.app`)
   - `CORS_ORIGIN_REGEX` = `https://.*\.vercel\.app` (optional, for preview deployments)
   - `HARDWARE_TOKEN` = long random string (needed for ESP32 ingest; unset = hardware ingest disabled)
   Free Render instances sleep; the first request after idle can take ~30â€“60 s, and the live telemetry WebSocket reconnects automatically.
3. **Frontend on Vercel**: Import repo, set **Root Directory = `frontend`**, framework Next.js, env `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com`. Deploy. (`https` â†’ the app uses `wss` for telemetry automatically.)

## Data separation
Every value carries a class: Research Â· Lab Measurement Â· Synthetic Demo Â· ML Prediction Â· User Input Â· Illustrative Â· Not provided. Modes: *Research Reference* (cited + your inputs), *Synthetic Demo* (adds placeholders from the original synthetic CSV), *Experimental Lab* (only values you enter, labelled Lab Measurement).

## Telemetry
- **Simulation**: lumped ESR + capacitance model, CC/CV charge limited to the electrolyte window, LED/motor/IoT load models. Always labelled SIMULATED.
- **Hardware**: `POST /api/telemetry/hardware` with the `x-device-token` header. Hardware readings are displayed separately from simulated values.
