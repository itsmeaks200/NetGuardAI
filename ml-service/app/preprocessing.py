"""Feature vectorization shared by training and inference."""
import numpy as np
from .config import FEATURE_ORDER


def vectorize(features: dict) -> np.ndarray:
    """Map a feature dict to the fixed-order model input vector. Missing -> 0.0."""
    return np.array([[float(features.get(name, 0.0) or 0.0) for name in FEATURE_ORDER]], dtype=np.float64)


def vectorize_batch(rows: list[dict]) -> np.ndarray:
    return np.vstack([vectorize(r) for r in rows]) if rows else np.empty((0, len(FEATURE_ORDER)))
