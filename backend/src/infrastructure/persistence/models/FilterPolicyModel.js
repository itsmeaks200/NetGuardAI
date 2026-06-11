'use strict';

const { Schema, model } = require('mongoose');

const filterPolicySchema = new Schema(
  {
    type: { type: String, enum: ['ALLOWLIST', 'BLOCKLIST'], required: true },
    ip: { type: String },
    cidr: { type: String }, // optional range, e.g. "10.0.0.0/24"
    reason: { type: String, default: '' },
    skipMl: { type: Boolean, default: false }, // blocklist: short-circuit ML inference
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

filterPolicySchema.index({ type: 1, ip: 1 });

const FilterPolicyModel = model('FilterPolicy', filterPolicySchema);

module.exports = { FilterPolicyModel };
