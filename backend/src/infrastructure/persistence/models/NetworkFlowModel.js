'use strict';

const { Schema, model } = require('mongoose');
const { Protocol } = require('../../../domain/enums');

/** Extracted per-flow feature vector consumed by the ML service. */
const featuresSchema = new Schema(
  {
    flowDuration: Number, // seconds
    packetCount: Number,
    byteCount: Number,
    packetRate: Number, // packets/sec
    byteRate: Number, // bytes/sec
    avgPacketSize: Number,
    fwdPackets: Number,
    bwdPackets: Number,
    synCount: Number,
    ackCount: Number,
    finCount: Number,
    rstCount: Number,
    pshCount: Number,
    urgCount: Number,
  },
  { _id: false },
);

const networkFlowSchema = new Schema(
  {
    flowId: { type: String, required: true, unique: true, index: true },
    sourceIP: { type: String, required: true },
    destinationIP: { type: String, required: true },
    sourcePort: { type: Number, required: true },
    destinationPort: { type: Number, required: true },
    protocol: { type: String, enum: Object.values(Protocol), required: true },
    features: { type: featuresSchema, required: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false },
);

// Hot query paths (see DATABASE_SCHEMA.md).
networkFlowSchema.index({ sourceIP: 1, timestamp: -1 });
networkFlowSchema.index({ protocol: 1, timestamp: -1 });
networkFlowSchema.index({ destinationPort: 1, timestamp: -1 });
networkFlowSchema.index({ timestamp: -1 });

const NetworkFlowModel = model('NetworkFlow', networkFlowSchema);

module.exports = { NetworkFlowModel };
