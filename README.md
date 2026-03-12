# AI Smart City Energy Intelligence Platform

A production-style smart city energy forecasting platform built with Next.js, FastAPI, XGBoost, Recharts, and Leaflet.

## What it does

- Cinematic dark landing page and control-center dashboard
- Overview, AI prediction, forecast, and AI assistant pages
- FastAPI prediction and forecasting APIs
- XGBoost demand model trained on a city-zone dataset
- Automatic transformation of London smart-meter household data into smart-city zones
- Honest fallback behavior when only ACORN reference data is available
- Local single-origin frontend setup: the browser uses `http://127.0.0.1:3000`, and Next.js proxies API calls to FastAPI behind the scenes

## Data ingestion

The backend looks for a raw London smart-meter CSV in the project root or in `backend/data/`.

Expected raw columns:

- `LCLid`
- `tstp`
- `energy(kWh/hh)`

When a valid smart-meter file is found, the backend will:

- deterministically assign households to `Residential`, `Commercial`, `Industrial`, `IT Corridor`, and `EV Charging Zone`
- aggregate half-hour household readings into hourly zone demand
- simulate `temperature` and `humidity`
- train the XGBoost regressor on the prepared zone-level dataset

If only `acorn_details.csv` is present, the backend treats it as an ACORN reference table, not as meter data, and falls back to a synthetic city-demand dataset while surfacing that note through the API and dashboard.

## Run locally

Backend:

```bash
cd backend
python -m pip install -r requirements.txt
python scripts/prepare_dataset.py
python scripts/train_model.py
uvicorn app.main:app --reload --host 127.0.0.1 --port 8010
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

## Useful URLs

Single app entry:

- `http://127.0.0.1:3000`

Frontend-routed API paths:

- `http://127.0.0.1:3000/api/health`
- `http://127.0.0.1:3000/api/overview`
- `http://127.0.0.1:3000/api/zones`
- `http://127.0.0.1:3000/api/forecast`

Direct backend URLs (optional, for debugging only):

- `http://127.0.0.1:8010/health`
- `http://127.0.0.1:8010/docs`

## Deploy to Vercel

This repo is set up for two Vercel projects from the same GitHub repository.

### 1. Backend project

- Import the repo into Vercel.
- Set the Root Directory to `backend`.
- Framework preset: `Other` or let Vercel auto-detect Python.
- The backend entrypoint is `backend/api/index.py`.
- Add environment variable `CORS_ORIGINS` with your frontend Vercel URL.

Example:

```bash
CORS_ORIGINS=https://your-frontend-project.vercel.app
```

The backend will be available under paths like:

- `https://your-backend-project.vercel.app/api/health`
- `https://your-backend-project.vercel.app/api/overview`

### 2. Frontend project

- Import the same repo again into Vercel.
- Set the Root Directory to `frontend`.
- Framework preset: `Next.js`.
- Add environment variable `NEXT_PUBLIC_API_URL` pointing to the backend Vercel project with the `/api` prefix.

Example:

```bash
NEXT_PUBLIC_API_URL=https://your-backend-project.vercel.app/api
```

### 3. Result

Your shareable production app URL will be the frontend Vercel URL.

## Generated artifacts

- Prepared dataset: `backend/data/city_energy_dataset.csv`
- Dataset metadata: `backend/data/city_energy_dataset.meta.json`
- Model: `backend/trained/energy_model.joblib`
- Metrics: `backend/trained/model_metrics.json`
- Local database: `backend/data/energy_control.db`
