'use strict';

const { Schema, model } = require('mongoose');
const { Severity } = require('../../../domain/enums');

const OPERATORS = ['>', '>=', '<', '<=', '==', '!=', 'in', 'contains'];

const conditionSchema = new Schema(
  {
    field: { type: String, required: true }, // dot-path into the flow/feature object
    operator: { type: String, enum: OPERATORS, required: true },
    value: { type: Schema.Types.Mixed, required: true },
  },
  { _id: false },
);

const ruleSchema = new Schema(
  {
    ruleName: { type: String, required: true },
    description: { type: String, default: '' },
    severity: { type: String, enum: Object.values(Severity), required: true },
    conditions: { type: [conditionSchema], required: true },
    matchLogic: { type: String, enum: ['ALL', 'ANY'], default: 'ALL' },
    priority: { type: Number, default: 100 }, // lower = evaluated first
    action: { type: String, enum: ['ALERT', 'BLOCK', 'TAG'], default: 'ALERT' },
    enabled: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

ruleSchema.index({ enabled: 1, priority: 1 });

const RuleModel = model('Rule', ruleSchema);

module.exports = { RuleModel, OPERATORS };
