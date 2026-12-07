# CARBON-AI â€” From Waste to Carbon to Energy
# 🌱 Carbon-AI
### AI-Powered Biomass to Biochar & Supercapacitor Research Platform

**Carbon-AI** is an AI-powered platform designed to support biomass waste conversion research. It combines machine learning, material-property analysis, carbonization process visualization, and supercapacitor-related research in one integrated web application.

The platform aims to connect the complete workflow:

**Biomass Waste → Pyrolysis → Biochar → Electrode Material → Supercapacitor → Electrical Analysis**

---

## 🚀 Live Application

- **Frontend:** [Open Carbon-AI](YOUR-VERCEL-DOMAIN)
- **Backend API:** https://carbon-ai-api-0b90.onrender.com
- **API Health Check:** https://carbon-ai-api-0b90.onrender.com/api/health

---

## 🎯 Project Objectives

- Explore the conversion of agricultural waste into valuable carbon-based materials.
- Predict biochar yield using machine learning.
- Study biomass composition and material properties.
- Visualize pyrolysis and carbonization-related parameters.
- Explore biochar-based electrode materials for supercapacitor applications.
- Analyze electrical parameters such as voltage, current, capacitance, and power.

## ✨ Key Features

### 1. AI-Based Biochar Yield Prediction
- Machine learning-based biochar yield prediction.
- Random Forest model.
- Input-based prediction using biomass and pyrolysis parameters.
- Model-driven output for research and experimentation.

### 2. Biomass Material Analysis
- Biomass material selection.
- Material composition and property analysis.
- Agricultural waste research support.

### 3. Pyrolysis & Carbonization Visualization
- Explore pyrolysis process parameters.
- Understand the relationship between temperature and biochar production.
- Visualize process-related information.

### 4. Electrode Material Research
- Explore biochar-based electrode materials.
- Study material properties relevant to energy storage.
- Support research into carbon-based electrode development.

### 5. Supercapacitor Analysis
- Explore supercapacitor concepts and configurations.
- Study electrical parameters.
- Visualize voltage, current, and power-related information.

### 6. Research & Data Visualization
- Research-focused information.
- Graphs and analytical dashboards.
- Material and process visualization.

---

## 🧠 Machine Learning

The project uses a **Random Forest Regression** approach for biochar yield prediction.

| Component | Description |
|---|---|
| ML Algorithm | Random Forest Regressor |
| Task | Biochar yield prediction |
| Input | Biomass and pyrolysis parameters |
| Output | Predicted biochar yield (%) |
| Framework | Scikit-learn |
| Data Processing | Pandas, NumPy |

The model supports research-oriented predictions. Predictions should not be treated as verified laboratory measurements.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React |
| Backend | Python, FastAPI |
| Machine Learning | Scikit-learn, Random Forest |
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
│   ├── public/
│   └── package.json
│
├── .gitignore
├── README.md
└── render.yaml
```

---

## ⚙️ Installation & Setup

### Prerequisites

- Python 3.10+
- Node.js and npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/truptishinde1919-rgb/carbon-ai.git
cd carbon-ai
```

### 2. Backend Setup

```bash
cd backend
python -m venv .venv
```

Activate the environment on Windows:

```powershell
.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the backend:

```bash
uvicorn app.main:app --reload
```

Backend runs locally at:

```text
http://127.0.0.1:8000
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env.local` file in the frontend directory:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

Start the frontend:

```bash
npm run dev
```

Frontend runs locally at:

```text
http://localhost:3000
```

---

## 🌐 Deployment

| Service | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Source Code | GitHub |

The frontend communicates with the FastAPI backend through the `NEXT_PUBLIC_API_URL` environment variable.

---

## 📊 Data & Research Disclaimer

Carbon-AI is a research and demonstration platform.

- Machine learning predictions are estimates, not guaranteed experimental results.
- Literature-based values should be interpreted with their original research context.
- Synthetic dashboard values are for demonstration and visualization only.
- Simulated electrical outputs must not be represented as actual hardware measurements.
- Actual biochar production, electrode performance, and supercapacitor testing require physical experiments and laboratory validation.

---

## 🔬 Future Scope

- Integration of additional agricultural biomass datasets.
- Improved ML models for biochar yield and material-property prediction.
- Pyrolysis reactor simulation.
- Biochar electrode fabrication and characterization.
- Supercapacitor prototyping and electrical testing.
- Integration of real-time sensor data from experimental hardware.

---

## 👩‍💻 Contributors

**Carbon-AI Project Team**

Developed as an AI/ML and sustainable technology research project focused on agricultural waste utilization and carbon-based energy storage.

---

## 📜 License

This project is intended for educational, research, and demonstration purposes. Refer to the repository's LICENSE file for licensing terms.

---

**Turning Agricultural Waste into a Resource for Sustainable Energy. 🌱⚡**


