# NetGuard ML Service

FastAPI microservice for ensemble network-intrusion classification + explainability.

- **Models:** XGBoost + LightGBM + CatBoost
- **Voting:** soft (mean) or weighted (validation-F1-derived, configurable)
- **Explainability:** SHAP TreeExplainer (global via `/models`, local via `/explain`)
- **Graceful fallback:** if no trained artifacts are present, the service runs a
  transparent heuristic model so the whole platform works end-to-end before training.

## Endpoints
| Method | Path        | Purpose                                            |
|--------|-------------|----------------------------------------------------|
| GET    | `/health`   | liveness + whether trained models are loaded       |
| GET    | `/models`   | members, weights, classes, stored evaluation report|
| POST   | `/predict`  | `{ features, voting? }` → attack type + probabilities |
| POST   | `/explain`  | `{ features }` → SHAP top features + contributions |

Swagger UI at `/docs`.

## Train

```bash
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Runnable anywhere — generates a class-separable synthetic dataset:
python -m training.train --synthetic

# Real dataset (place the CIC-IDS2017 CSVs in data/CIC-IDS2017/):
python -m training.train --data data/CIC-IDS2017
```

Artifacts are written to `models/`: `scaler.pkl`, `xgboost.json`, `lightgbm.txt`,
`catboost.cbm`, `metadata.json`, and `reports/evaluation.json` (accuracy, precision,
recall, F1, ROC-AUC, confusion matrix — per model + soft + weighted ensemble).

## Run
```bash
uvicorn app.main:app --reload --port 8000
```

## Feature contract
The backend sends the feature vector defined in `app/config.py:FEATURE_ORDER`. Missing
keys default to `0.0`, so partial vectors are accepted. Keep this list in sync with the
backend flow feature extraction and the capture service.
