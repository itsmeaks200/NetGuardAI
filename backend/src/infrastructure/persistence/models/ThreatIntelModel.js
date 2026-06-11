'use strict';

const { Schema, model } = require('mongoose');

const threatIntelSchema = new Schema(
  {
    sourceIP: { type: String, required: true, unique: true, index: true },
    country: String,
    region: String,
    asn: String,
    attackCount: { type: Number, default: 0 },
    attackTypes: { type: Schema.Types.Mixed, default: {} }, // { DDOS: 12, PORT_SCAN: 3 }
    reputation: { type: Number, default: 0 }, // 0..100, higher = worse
    firstSeen: { type: Date, default: Date.now },
    lastSeen: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

threatIntelSchema.index({ reputation: -1 });
threatIntelSchema.index({ lastSeen: -1 });

const ThreatIntelModel = model('ThreatIntel', threatIntelSchema);

module.exports = { ThreatIntelModel };
