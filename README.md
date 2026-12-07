# CARBON-AI â€” From Waste to Carbon to Energy
# 🌱 Carbon-AI
### AI-Powered Biomass to Biochar & Supercapacitor Platform

Carbon-AI is an AI-powered research platform designed to explore the conversion of agricultural waste into carbon-based materials and their potential applications in energy storage.

**Biomass Waste → Pyrolysis → Biochar → Electrode → Supercapacitor → Electrical Analysis**

---

## 🌐 Live Application

| Component | Link |
|---|---|
| Frontend Application | [https://vercel.com/truptii-projects/carbon-ai-kk4l](https://vercel.com/truptii-projects/carbon-ai-kk4l) |
| Backend API | https://carbon-ai-api-0b90.onrender.com |
| Backend Health Check | https://carbon-ai-api-0b90.onrender.com/api/health |
| GitHub Repository | https://github.com/truptishinde1919-rgb/carbon-ai |
| Vercel Project Dashboard | https://vercel.com/truptii-projects/carbon-ai-kk4l |

---

## 🎯 Project Objectives

- Convert agricultural waste into useful carbon-based materials.
- Predict biochar yield using Machine Learning.
- Analyze biomass composition and material properties.
- Explore pyrolysis and carbonization parameters.
- Study biochar-based electrode materials.
- Explore supercapacitor applications and electrical performance.

## ✨ Key Features

### 1. AI-Based Biochar Yield Prediction
- Random Forest Regression model.
- Biomass and pyrolysis parameter inputs.
- Predicted biochar yield percentage.

### 2. Biomass Material Analysis
- Agricultural biomass material selection.
- Material composition and property analysis.
- Research-based material information.

### 3. Pyrolysis Simulation & Visualization
- Pyrolysis parameter exploration.
- Temperature-related analysis.
- Carbonization process visualization.

### 4. Electrode Material Research
- Biochar-based electrode exploration.
- Carbon material properties.
- Electrode-related research visualization.

### 5. Supercapacitor Analysis
- Supercapacitor concepts and configurations.
- Voltage and current analysis.
- Capacitance and power-related visualization.

### 6. Research Dashboard
- Graphs and analytical visualizations.
- Material and process information.
- Research-oriented data presentation.

---

## 🧠 Machine Learning Model

| Parameter | Details |
|---|---|
| Model | Random Forest Regressor |
| Task | Biochar Yield Prediction |
| Output | Predicted Biochar Yield (%) |
| Framework | Scikit-learn |
| Data Processing | Pandas, NumPy |

The model provides research-oriented estimates and does not replace laboratory measurements.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React |
| Backend | Python, FastAPI |
| Machine Learning | Scikit-learn |
| Data Processing | Pandas, NumPy |
| Visualization | Recharts |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |
| Version Control | Git, GitHub |

---

## 📁 Project Structure

```text
carbon-ai/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── schemas/
│   │   ├── services/
│   │   └── main.py
│   ├── models/
│   └── requirements.txt
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── lib/
│   └── package.json
│
├── README.md
├── .gitignore
└── render.yaml
```

---

## ⚙️ Local Installation

### Prerequisites
- Python 3.10+
- Node.js and npm
- Git

### 1. Clone Repository

```bash
git clone https://github.com/truptishinde1919-rgb/carbon-ai.git
cd carbon-ai
```

### 2. Start Backend

```bash
cd backend
python -m venv .venv
```

Activate on Windows:

```powershell
.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Run backend:

```bash
uvicorn app.main:app --reload
```

Backend URL: `http://127.0.0.1:8000`

### 3. Start Frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

Run frontend:

```bash
npm run dev
```

Frontend URL: `http://localhost:3000`

---

## 🚀 Deployment Architecture

```text
             USER
               |
               v
       NEXT.JS FRONTEND
             VERCEL
               |
               | API Requests
               v
        FASTAPI BACKEND
             RENDER
               |
               v
       MACHINE LEARNING
       RANDOM FOREST MODEL
               |
               v
       BIOCHAR PREDICTION
```

The frontend connects to the backend through the `NEXT_PUBLIC_API_URL` environment variable.

---

## 🔬 Future Scope

- Additional agricultural biomass datasets.
- Improved biochar yield prediction.
- Pyrolysis reactor simulation.
- Biochar electrode fabrication.
- Supercapacitor prototype development.
- Real-time sensor integration.
- Experimental voltage, current and power measurements.

---

## 📊 Data Disclaimer

- ML predictions are estimates.
- Literature values retain their original research context.
- Synthetic dashboard values are for demonstration only.
- Simulated electrical outputs are not actual hardware measurements.
- Physical experiments and laboratory validation are required to verify material and supercapacitor performance.

---

## 👩‍💻 Contributors

**Carbon-AI Project Team**

An AI/ML and sustainable technology research project focused on agricultural waste utilization and carbon-based energy storage.

---

## 📜 License

Refer to the repository's LICENSE file for licensing terms.

---

**Turning Agricultural Waste into a Resource for Sustainable Energy. 🌱⚡**

