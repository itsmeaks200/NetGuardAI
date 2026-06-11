'use strict';

const { BaseRepository } = require('./BaseRepository');
const { AlertModel } = require('./models/AlertModel');
const { AlertStatus } = require('../../domain/enums');

class AlertRepository extends BaseRepository {
  constructor() {
    super(AlertModel);
  }

  async countActive() {
    return this.model.countDocuments({ status: { $ne: AlertStatus.RESOLVED } }).exec();
  }

  /** Most recent open alert for a source IP (used for escalation decisions). */
  async latestOpenForSource(sourceIP) {
    const doc = await this.model
      .findOne({ sourceIP, status: { $ne: AlertStatus.RESOLVED } })
      .sort({ timestamp: -1 })
      .lean()
      .exec();
    return this.toDomain(doc);
  }

  async pushEscalation(id, escalation, newSeverity) {
    const doc = await this.model
      .findByIdAndUpdate(
        id,
        { $push: { escalations: escalation }, $set: { severity: newSeverity } },
        { new: true },
      )
      .lean()
      .exec();
    return this.toDomain(doc);
  }

  async setStatus(id, status) {
    return this.updateById(id, { status });
  }
}

module.exports = { AlertRepository };
