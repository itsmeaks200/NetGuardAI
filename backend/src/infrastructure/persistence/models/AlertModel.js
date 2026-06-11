'use strict';

const { Schema, model } = require('mongoose');
const { AttackType, Severity, AlertStatus } = require('../../../domain/enums');

const escalationSchema = new Schema(
  {
    from: { type: String, enum: Object.values(Severity) },
    to: { type: String, enum: Object.values(Severity) },
    reason: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const alertSchema = new Schema(
  {
    severity: { type: String, enum: Object.values(Severity), required: true, index: true },
    attackType: { type: String, enum: Object.values(AttackType) },
    sourceIP: { type: String, index: true },
    threatScore: { type: Number, default: 0 },
    description: { type: String, required: true },
    evidence: { type: Schema.Types.Mixed }, // rule hits, flow refs, ml snapshot
    status: { type: String, enum: Object.values(AlertStatus), default: AlertStatus.OPEN },
    escalations: { type: [escalationSchema], default: [] },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false },
);

alertSchema.index({ status: 1, severity: 1, timestamp: -1 });
alertSchema.index({ sourceIP: 1, timestamp: -1 });

const AlertModel = model('Alert', alertSchema);

module.exports = { AlertModel };
