# Carbon AI Roadmap

Each phase ends with a commit. Tick the boxes as you go.

## Phase 0 - Setup (day 1)
- [ ] Install Node 18+, Python 3.10+, Git, VS Code (extensions: Python, ESLint, GitLens)
- [ ] Run `setup.bat`, then `start-all.bat`; create an account and calculate once
- [ ] Push to GitHub (see GITHUB_PUSH.md)

## Phase 1 - ML service (done in starter)
- [x] Emission factors + calculator, synthetic data, RandomForest, forecast, recommendations
- [ ] Read `ml-service/models/metrics.json`; understand MAE and feature importances

## Phase 2 - Backend (done in starter)
- [x] Register/login (JWT), save entries, forecast route, ML API-key call
- [ ] Add input validation (zod) and rate limiting (express-rate-limit)

## Phase 3 - Client (done in starter)
- [x] Login, form, result with breakdown and comparison, history
- [ ] Add charts over time (Recharts), Hindi/Marathi language toggle

## Phase 4 - Real data (weeks 2-3)
- [ ] Replace factors with cited sources (CEA grid factor, IPCC/DEFRA); add a `sources` field
- [ ] Replace the synthetic CSV with survey or public data; retrain; compare MAE
- [ ] Add anomaly detection (IsolationForest) for unusual months

## Phase 5 - Database (week 3)
- [ ] Create a MongoDB Atlas free cluster; add `MONGO_URI` to `.env`
- [ ] Replace `server/src/db.js` with Mongoose models (User, Entry)

## Phase 6 - AI assistant (week 4)
- [ ] Add a `/chat` route in the server calling an LLM API (key in `.env`, never in the client)
- [ ] Pass the user's latest entry as context: "how do I cut my transport emissions?"

## Phase 7 - Mobile (weeks 5-6)
- [ ] New `app/` with React Native + Expo, reusing the same `/api` routes

## Phase 8 - Ship (week 7)
- [ ] Tests: pytest for `calc.py`, supertest for the API
- [ ] GitHub Actions CI (lint + tests)
- [ ] Deploy: ML service + server on Render, client on Vercel/Netlify; set env vars there
- [ ] Add screenshots and a demo GIF to the README
