"""
Train the XGBoost + LightGBM + CatBoost ensemble and persist artifacts the inference
service loads at runtime.

Outputs in --out:
  scaler.pkl, xgboost.json, lightgbm.txt, catboost.cbm, metadata.json,
  reports/evaluation.json

Weighted-voting weights are derived from each model's validation macro-F1 (normalized),
then written into metadata.json so the service uses learned weights by default.

Usage:
  python -m training.train --synthetic                  # runnable anywhere
  python -m training.train --data data/CIC-IDS2017       # real dataset
"""
import argparse
import json
import os

import joblib
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler, LabelEncoder

from app.config import FEATURE_ORDER, ATTACK_CLASSES
from training.data import load_cic, synthetic
from training.evaluate import evaluate_ensemble


def soft_or_weighted(probs_by_model, weights, classes):
    names = list(probs_by_model.keys())
    total = sum(weights[n] for n in names) or 1.0
    return sum(weights[n] / total * probs_by_model[n] for n in names)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", help="CIC-IDS2017 CSV directory")
    parser.add_argument("--synthetic", action="store_true", help="use generated data")
    parser.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "..", "models"))
    args = parser.parse_args()

    import xgboost as xgb
    import lightgbm as lgb
    from catboost import CatBoostClassifier

    # ── Load ──────────────────────────────────────────────────
    if args.synthetic or not args.data:
        print("Loading synthetic dataset…")
        df = synthetic()
    else:
        print(f"Loading CIC-IDS2017 from {args.data}…")
        df = load_cic(args.data)

    X = df[FEATURE_ORDER].to_numpy(dtype=np.float64)
    encoder = LabelEncoder().fit(ATTACK_CLASSES)
    y = encoder.transform(df["label"])
    n_classes = len(ATTACK_CLASSES)

    X_train, X_tmp, y_train, y_tmp = train_test_split(X, y, test_size=0.3, random_state=42, stratify=y)
    X_val, X_test, y_val, y_test = train_test_split(X_tmp, y_tmp, test_size=0.5, random_state=42, stratify=y_tmp)

    scaler = StandardScaler().fit(X_train)
    Xtr, Xva, Xte = scaler.transform(X_train), scaler.transform(X_val), scaler.transform(X_test)

    # ── Train members ─────────────────────────────────────────
    print("Training XGBoost…")
    xgb_model = xgb.train(
        {"objective": "multi:softprob", "num_class": n_classes, "max_depth": 8, "eta": 0.2, "eval_metric": "mlogloss"},
        xgb.DMatrix(Xtr, label=y_train),
        num_boost_round=150,
    )

    print("Training LightGBM…")
    lgb_model = lgb.train(
        {"objective": "multiclass", "num_class": n_classes, "num_leaves": 64, "learning_rate": 0.1, "verbose": -1},
        lgb.Dataset(Xtr, label=y_train),
        num_boost_round=150,
    )

    print("Training CatBoost…")
    cat_model = CatBoostClassifier(iterations=300, depth=8, learning_rate=0.1, loss_function="MultiClass", verbose=False)
    cat_model.fit(Xtr, y_train)

    # ── Derive weighted-voting weights from validation macro-F1 ──
    from sklearn.metrics import f1_score

    val_probs = {
        "xgboost": xgb_model.predict(xgb.DMatrix(Xva)),
        "lightgbm": lgb_model.predict(Xva),
        "catboost": cat_model.predict_proba(Xva),
    }
    f1s = {name: f1_score(y_val, np.argmax(p, axis=1), average="macro") for name, p in val_probs.items()}
    total_f1 = sum(f1s.values()) or 1.0
    weights = {name: round(f1 / total_f1, 4) for name, f1 in f1s.items()}
    print(f"Validation macro-F1: {f1s}")
    print(f"Learned voting weights: {weights}")

    # ── Persist artifacts ─────────────────────────────────────
    out = os.path.abspath(args.out)
    os.makedirs(out, exist_ok=True)
    os.makedirs(os.path.join(out, "reports"), exist_ok=True)

    joblib.dump(scaler, os.path.join(out, "scaler.pkl"))
    xgb_model.save_model(os.path.join(out, "xgboost.json"))
    lgb_model.save_model(os.path.join(out, "lightgbm.txt"))
    cat_model.save_model(os.path.join(out, "catboost.cbm"))

    with open(os.path.join(out, "metadata.json"), "w") as f:
        json.dump({"classes": ATTACK_CLASSES, "weights": weights, "features": FEATURE_ORDER}, f, indent=2)

    # ── Evaluate on held-out test set ─────────────────────────
    test_probs = {
        "xgboost": xgb_model.predict(xgb.DMatrix(Xte)),
        "lightgbm": lgb_model.predict(Xte),
        "catboost": cat_model.predict_proba(Xte),
    }
    report = evaluate_ensemble(test_probs, y_test, weights, ATTACK_CLASSES)
    with open(os.path.join(out, "reports", "evaluation.json"), "w") as f:
        json.dump(report, f, indent=2)

    print(f"Ensemble accuracy: {report['ensemble']['accuracy']:.4f}  macro-F1: {report['ensemble']['f1_macro']:.4f}")
    print(f"Artifacts written to {out}")


if __name__ == "__main__":
    main()
