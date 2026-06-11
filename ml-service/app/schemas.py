"""Request/response models for the inference API."""
from typing import Optional
from pydantic import BaseModel, Field


class PredictRequest(BaseModel):
    features: dict[str, float] = Field(..., description="Flow feature vector (subset OK; missing -> 0)")
    voting: Optional[str] = Field(None, description="'soft' | 'weighted' (overrides default)")


class ModelProb(BaseModel):
    # Per-model class probabilities, keyed by class name.
    probs: dict[str, float]


class PredictResponse(BaseModel):
    attackType: str
    confidence: float
    votingMode: str
    modelProbs: dict[str, dict[str, float]]
    ensembleProbs: dict[str, float]


class ShapFeature(BaseModel):
    feature: str
    contribution: float


class ExplainResponse(BaseModel):
    attackType: str
    confidence: float
    topFeatures: list[ShapFeature]


class HealthResponse(BaseModel):
    status: str
    modelsLoaded: bool
    classes: list[str]
    weights: dict[str, float]
    voting: str
