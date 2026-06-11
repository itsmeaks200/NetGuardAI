'use strict';

const { Schema, model } = require('mongoose');
const { Severity } = require('../../../domain/enums');

const EVENT_TYPES = [
  'BLOCKLIST_HIT',
  'ALLOWLIST_HIT',
  'RULE_MATCH',
  'RATE_LIMIT',
  'PORT_SCAN',
  'AUTH',
  'POLICY_CHANGE',
];

const securityEventSchema = new Schema(
  {
    eventType: { type: String, enum: EVENT_TYPES, required: true, index: true },
    severity: { type: String, enum: Object.values(Severity), default: Severity.INFO },
    sourceIP: { type: String, index: true },
    actor: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    description: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false },
);

securityEventSchema.index({ eventType: 1, timestamp: -1 });
securityEventSchema.index({ sourceIP: 1, timestamp: -1 });

const SecurityEventModel = model('SecurityEvent', securityEventSchema);

module.exports = { SecurityEventModel, EVENT_TYPES };
