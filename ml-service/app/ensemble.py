"""
Ensemble inference: loads XGBoost, LightGBM, and CatBoost models plus a fitted scaler,
and combines their per-class probabilities via soft or weighted voting.

If trained models are not present on disk, the ensemble runs in a transparent
HEURISTIC fallback mode so the whole platform is runnable end-to-end before training.
The fallback uses simple, explainable thresholds over the flow features.
"""
import os
import json
import numpy as np

from .config import MODEL_DIR, ENSEMBLE_WEIGHTS, DEFAULT_VOTING, ATTACK_CLASSES, FEATURE_ORDER
from .preprocessing import vectorize


class Ensemble:
    def __init__(self):
        self.classes = ATTACK_CLASSES
        self.weights = ENSEMBLE_WEIGHTS
        self.scaler = None
        self.models = {}
        self.loaded = False
        self._load()

    def _load(self):
        try:
            import joblib
            import xgboost as xgb
            import lightgbm as lgb
            from catboost import CatBoostClassifier

            scaler_path = os.path.join(MODEL_DIR, "scaler.pkl")
            xgb_path = os.path.join(MODEL_DIR, "xgboost.json")
            lgb_path = os.path.join(MODEL_DIR, "lightgbm.txt")
            cat_path = os.path.join(MODEL_DIR, "catboost.cbm")
            meta_path = os.path.join(MODEL_DIR, "metadata.json")

            if not all(os.path.exists(p) for p in (scaler_path, xgb_path, lgb_path, cat_path)):
                return  # stay in heuristic mode

            self.scaler = joblib.load(scaler_path)

            booster = xgb.Booster()
            booster.load_model(xgb_path)
            self.models["xgboost"] = ("xgb", booster)

            self.models["lightgbm"] = ("lgb", lgb.Booster(model_file=lgb_path))

            cat = CatBoostClassifier()
            cat.load_model(cat_path)
            self.models["catboost"] = ("cat", cat)

            if os.path.exists(meta_path):
                with open(meta_path) as f:
                    meta = json.load(f)
                    self.classes = meta.get("classes", self.classes)
                    self.weights = meta.get("weights", self.weights)

            self.loaded = True
        except Exception as exc:  # noqa: BLE001 — degrade gracefully to heuristic mode
            print(f"[ensemble] model load failed ({exc}); using heuristic fallback")
            self.loaded = False

    # ── Per-model probabilities ───────────────────────────────
    def _model_probs(self, x: np.ndarray) -> dict[str, np.ndarray]:
        import xgboost as xgb

        xs = self.scaler.transform(x) if self.scaler is not None else x
        out = {}
        for name, (kind, model) in self.models.items():
            if kind == "xgb":
                p = model.predict(xgb.DMatrix(xs))
                p = np.atleast_2d(p)
            elif kind == "lgb":
                p = np.atleast_2d(model.predict(xs))
            else:  # catboost
                p = model.predict_proba(xs)
            out[name] = p[0]
        return out

    def _heuristic_probs(self, features: dict) -> dict[str, np.ndarray]:
        """Explainable threshold model used when no trained models exist."""
        idx = {c: i for i, c in enumerate(self.classes)}
        scores = np.zeros(len(self.classes))
        scores[idx["BENIGN"]] = 1.0

        syn = features.get("synCount", 0) or 0
        rate = features.get("packetRate", 0) or 0
        dur = features.get("flowDuration", 1) or 1
        byterate = features.get("byteRate", 0) or 0

        if syn > 1000 and rate > 5000:
            scores[idx["DDOS"]] += 6.0
        if rate > 2000 and dur < 0.1:
            scores[idx["PORT_SCAN"]] += 3.0
        if byterate > 1_000_000:
            scores[idx["DDOS"]] += 2.0
        if features.get("rstCount", 0) and features.get("rstCount", 0) > 50:
            scores[idx["BRUTE_FORCE"]] += 2.5

        probs = scores / scores.sum()
        # Same vector attributed to all three "models" in fallback mode.
        return {"xgboost": probs, "lightgbm": probs, "catboost": probs}

    # ── Voting ────────────────────────────────────────────────
    def _combine(self, model_probs: dict[str, np.ndarray], voting: str) -> np.ndarray:
        names = list(model_probs.keys())
        if voting == "soft":
            return np.mean([model_probs[n] for n in names], axis=0)
        total = sum(self.weights.get(n, 0) for n in names) or 1.0
        return sum(self.weights.get(n, 0) / total * model_probs[n] for n in names)

    def predict(self, features: dict, voting: str | None = None) -> dict:
        voting = voting or DEFAULT_VOTING
        if self.loaded:
            model_probs = self._model_probs(vectorize(features))
        else:
            model_probs = self._heuristic_probs(features)

        ensemble = self._combine(model_probs, voting)
        top = int(np.argmax(ensemble))

        return {
            "attackType": self.classes[top],
            "confidence": float(ensemble[top]),
            "votingMode": voting,
            "modelProbs": {
                name: {self.classes[i]: float(p[i]) for i in range(len(self.classes))}
                for name, p in model_probs.items()
            },
            "ensembleProbs": {self.classes[i]: float(ensemble[i]) for i in range(len(self.classes))},
        }
