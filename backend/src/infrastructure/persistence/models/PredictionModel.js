'use strict';

const { Schema, model } = require('mongoose');
const { AttackType, Severity, VotingMode } = require('../../../domain/enums');

const shapFeatureSchema = new Schema(
  { feature: String, contribution: Number },
  { _id: false },
);

const predictionSchema = new Schema(
  {
    flowId: { type: String, required: true, index: true },
    attackType: { type: String, enum: Object.values(AttackType), required: true },
    confidence: { type: Number, required: true }, // 0..1 ensemble confidence
    modelProbs: { type: Schema.Types.Mixed }, // { xgboost: {...}, lightgbm: {...}, catboost: {...} }
    votingMode: { type: String, enum: Object.values(VotingMode), default: VotingMode.WEIGHTED },
    threatScore: { type: Number, required: true }, // 0..100 hybrid
    severity: { type: String, enum: Object.values(Severity), required: true },
    shap: { topFeatures: { type: [shapFeatureSchema], default: [] } },
    mlUnavailable: { type: Boolean, default: false },
    sourceIP: { type: String, index: true }, // denormalized for queries
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false },
);

predictionSchema.index({ attackType: 1, timestamp: -1 });
predictionSchema.index({ severity: 1, timestamp: -1 });
predictionSchema.index({ sourceIP: 1, timestamp: -1 });

const PredictionModel = model('Prediction', predictionSchema);

module.exports = { PredictionModel };
