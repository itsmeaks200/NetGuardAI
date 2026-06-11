"""Evaluation metrics for the ensemble and its individual members."""
import numpy as np
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    confusion_matrix,
)


def _metrics(y_true, probs, classes):
    y_pred = np.argmax(probs, axis=1)
    n = len(classes)
    out = {
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "precision_macro": float(precision_score(y_true, y_pred, average="macro", zero_division=0)),
        "recall_macro": float(recall_score(y_true, y_pred, average="macro", zero_division=0)),
        "f1_macro": float(f1_score(y_true, y_pred, average="macro", zero_division=0)),
        "confusion_matrix": confusion_matrix(y_true, y_pred, labels=list(range(n))).tolist(),
    }
    try:
        out["roc_auc_ovr"] = float(roc_auc_score(y_true, probs, multi_class="ovr", average="macro", labels=list(range(n))))
    except ValueError:
        out["roc_auc_ovr"] = None
    return out


def _combine(probs_by_model, weights):
    names = list(probs_by_model.keys())
    total = sum(weights[n] for n in names) or 1.0
    return sum(weights[n] / total * probs_by_model[n] for n in names)


def evaluate_ensemble(probs_by_model, y_true, weights, classes):
    """Returns per-model + ensemble (soft & weighted) metrics and confusion matrices."""
    report = {"classes": classes, "weights": weights, "perModel": {}}
    for name, probs in probs_by_model.items():
        report["perModel"][name] = _metrics(y_true, probs, classes)

    soft = np.mean([probs_by_model[n] for n in probs_by_model], axis=0)
    weighted = _combine(probs_by_model, weights)
    report["soft"] = _metrics(y_true, soft, classes)
    report["ensemble"] = _metrics(y_true, weighted, classes)  # weighted is the default
    return report
