"""
Local explanations (SHAP). When trained models are loaded, SHAP TreeExplainer attributes
the prediction to individual features. In heuristic fallback mode it returns a simple,
deterministic contribution proxy so the explainability UI still has data to render.
"""
import numpy as np

from .config import FEATURE_ORDER
from .preprocessing import vectorize


class Explainer:
    def __init__(self, ensemble):
        self.ensemble = ensemble
        self._explainers = {}
        if ensemble.loaded:
            try:
                import shap

                # TreeExplainer works for all three gradient-boosting models.
                for name, (_kind, model) in ensemble.models.items():
                    self._explainers[name] = shap.TreeExplainer(model)
            except Exception as exc:  # noqa: BLE001
                print(f"[explain] SHAP init failed ({exc}); using fallback attributions")
                self._explainers = {}

    def explain(self, features: dict, top_k: int = 6) -> dict:
        result = self.ensemble.predict(features)
        attack = result["attackType"]
        x = vectorize(features)

        if self._explainers:
            contributions = self._shap_contributions(x, result)
        else:
            contributions = self._fallback_contributions(features, result)

        ranked = sorted(contributions, key=lambda c: abs(c["contribution"]), reverse=True)[:top_k]
        return {"attackType": attack, "confidence": result["confidence"], "topFeatures": ranked}

    def _shap_contributions(self, x: np.ndarray, result: dict) -> list[dict]:
        xs = self.ensemble.scaler.transform(x) if self.ensemble.scaler is not None else x
        pred_idx = self.ensemble.classes.index(result["attackType"])
        agg = np.zeros(len(FEATURE_ORDER))
        for name, explainer in self._explainers.items():
            sv = explainer.shap_values(xs)
            # Multiclass SHAP returns a list per class; pick the predicted class.
            vals = sv[pred_idx] if isinstance(sv, list) else sv
            agg += self.ensemble.weights.get(name, 1.0) * np.array(vals).reshape(-1)[: len(FEATURE_ORDER)]
        return [{"feature": FEATURE_ORDER[i], "contribution": float(agg[i])} for i in range(len(FEATURE_ORDER))]

    @staticmethod
    def _fallback_contributions(features: dict, result: dict) -> list[dict]:
        # Contribution proxy: deviation of each feature from a benign baseline, signed
        # toward the predicted class confidence.
        baseline = {"synCount": 10, "packetRate": 100, "byteRate": 10000, "flowDuration": 1.0}
        out = []
        for name in FEATURE_ORDER:
            val = float(features.get(name, 0.0) or 0.0)
            base = baseline.get(name, 0.0)
            out.append({"feature": name, "contribution": float((val - base) * (0.5 if result["attackType"] != "BENIGN" else -0.1))})
        return out
