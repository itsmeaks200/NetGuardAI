"""Configuration for the ML inference service, sourced from environment variables."""
import os

MODEL_DIR = os.getenv("MODEL_DIR", os.path.join(os.path.dirname(__file__), "..", "models"))

# Ensemble (weighted voting) — weights should sum to ~1.0.
ENSEMBLE_WEIGHTS = {
    "xgboost": float(os.getenv("ENSEMBLE_W_XGBOOST", "0.40")),
    "lightgbm": float(os.getenv("ENSEMBLE_W_LIGHTGBM", "0.35")),
    "catboost": float(os.getenv("ENSEMBLE_W_CATBOOST", "0.25")),
}

DEFAULT_VOTING = os.getenv("DEFAULT_VOTING", "weighted")  # "soft" | "weighted"

# Canonical attack classes (must match backend domain enums).
ATTACK_CLASSES = [
    "BENIGN",
    "DDOS",
    "BRUTE_FORCE",
    "BOTNET",
    "PORT_SCAN",
    "INFILTRATION",
    "WEB_ATTACK",
]

# Ordered feature vector the models are trained on. The backend sends these keys.
FEATURE_ORDER = [
    "flowDuration",
    "packetCount",
    "byteCount",
    "packetRate",
    "byteRate",
    "avgPacketSize",
    "fwdPackets",
    "bwdPackets",
    "synCount",
    "ackCount",
    "finCount",
    "rstCount",
    "pshCount",
    "urgCount",
]

PORT = int(os.getenv("ML_PORT", "8000"))
