'use strict';

const { BaseRepository } = require('./BaseRepository');
const { PredictionModel } = require('./models/PredictionModel');

class PredictionRepository extends BaseRepository {
  constructor() {
    super(PredictionModel);
  }

  /** Attack-type breakdown within a window. */
  async attackBreakdown(since) {
    return this.model.aggregate([
      { $match: { timestamp: { $gte: since } } },
      { $group: { _id: '$attackType', count: { $sum: 1 } } },
      { $project: { _id: 0, attackType: '$_id', count: 1 } },
    ]);
  }

  /** Severity breakdown within a window. */
  async severityBreakdown(since) {
    return this.model.aggregate([
      { $match: { timestamp: { $gte: since } } },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
      { $project: { _id: 0, severity: '$_id', count: 1 } },
    ]);
  }

  /** Attack timeline bucketed by minute. */
  async attackTimeline(since, attacksOnly = true) {
    const match = { timestamp: { $gte: since } };
    if (attacksOnly) match.attackType = { $ne: 'BENIGN' };
    return this.model.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $dateTrunc: { date: '$timestamp', unit: 'minute' } },
          count: { $sum: 1 },
          avgScore: { $avg: '$threatScore' },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, bucket: '$_id', count: 1, avgScore: 1 } },
    ]);
  }

  async avgThreatScore(since) {
    const [row] = await this.model.aggregate([
      { $match: { timestamp: { $gte: since } } },
      { $group: { _id: null, avg: { $avg: '$threatScore' } } },
    ]);
    return row?.avg ?? 0;
  }
}

module.exports = { PredictionRepository };
