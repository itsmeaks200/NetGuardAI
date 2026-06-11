# Local Setup Guide (no Docker)

Run each service directly on your machine. You need:

- Node.js 20+
- Python 3.11+
- MongoDB 6/7 running locally (or a connection string)
- Redis 7 running locally (or a connection string)

> Docker/Compose has been removed for now — services are started individually.
> Each service reads configuration from environment variables; the easiest path is to
> copy `.env.example` to `.env` in the repo root and also into `backend/` (dotenv loads
> `./.env` from the process working directory).

## 0. Prerequisites: Mongo + Redis

Start MongoDB and Redis however you prefer (native installs or your own containers).
Confirm they're reachable at `mongodb://localhost:27017` and `redis://localhost:6379`,
or update `MONGO_URI` / `REDIS_URL` accordingly.

## 1. Configure
```bash
cp .env.example .env
cp .env.example backend/.env   # backend loads .env from its own cwd
# Edit secrets: JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, INTERNAL_API_SECRET
```

## 2. ML service (Python + FastAPI)
```bash
cd ml-service
python -m venv .venv && .venv\Scripts\activate   # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

# (optional) train the real ensemble; runs anywhere via synthetic data:
python -m training.train --synthetic
#   real dataset: python -m training.train --data data/CIC-IDS2017

uvicorn app.main:app --reload --port 8000
```
Without trained models the service runs a transparent heuristic fallback, so the rest of
the platform works immediately. Swagger UI: http://localhost:8000/docs

## 3. Backend (Node + Express)
```bash
cd backend
npm install
npm run seed     # bootstraps admin@netguard.local / ChangeMe123! + starter rules
npm run dev      # http://localhost:4000
```

## 4. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev      # http://localhost:5173  (proxies /api + /socket.io → :4000)
```
Open http://localhost:5173 and sign in with the seeded admin.

## 5. Capture service (feeds traffic)
```bash
cd capture-service
python -m venv .venv && .venv\Scripts\activate   # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python -m src.main        # CAPTURE_MODE=synthetic by default — no privileges needed
```
- **pcap replay:** set `CAPTURE_MODE=pcap` and `PCAP_PATH` to a capture file.
- **live capture (Linux/macOS, needs root/raw sockets):** `CAPTURE_MODE=live`,
  `CAPTURE_INTERFACE=<iface>`.

## Recommended start order
1. Mongo + Redis  2. ml-service  3. backend (`npm run seed` once)  4. frontend
5. capture-service

## Bootstrap admin manually (alternative to `npm run seed`)
```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Admin","email":"admin@netguard.local","password":"ChangeMe123!","role":"admin"}'
```
(First-user registration is allowed without a token; later ones require an admin.)
