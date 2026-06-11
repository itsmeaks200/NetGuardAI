"""NetGuard ML inference service (FastAPI). Ensemble prediction + SHAP explanations."""
import os
import json
from fastapi import FastAPI

from .config import MODEL_DIR, ATTACK_CLASSES, DEFAULT_VOTING
from .schemas import PredictRequest, PredictResponse, ExplainResponse, HealthResponse
from .ensemble import Ensemble
from .explain import Explainer

app = FastAPI(title="NetGuard ML Service", version="0.1.0")

ensemble = Ensemble()
explainer = Explainer(ensemble)


@app.get("/health", response_model=HealthResponse)
def health():
    return HealthResponse(
        status="ok",
        modelsLoaded=ensemble.loaded,
        classes=ensemble.classes,
        weights=ensemble.weights,
        voting=DEFAULT_VOTING,
    )


@app.get("/models")
def models():
    """Loaded models + the most recent stored evaluation report, if present."""
    report_path = os.path.join(MODEL_DIR, "reports", "evaluation.json")
    report = None
    if os.path.exists(report_path):
        with open(report_path) as f:
            report = json.load(f)
    return {
        "modelsLoaded": ensemble.loaded,
        "members": list(ensemble.models.keys()) or ["heuristic-fallback"],
        "weights": ensemble.weights,
        "classes": ATTACK_CLASSES,
        "evaluation": report,
    }


@app.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest):
    return ensemble.predict(req.features, req.voting)


@app.post("/explain", response_model=ExplainResponse)
def explain(req: PredictRequest):
    return explainer.explain(req.features)
