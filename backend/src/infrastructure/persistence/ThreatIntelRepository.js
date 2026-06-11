'use strict';

const { BaseRepository } = require('./BaseRepository');
const { ThreatIntelModel } = require('./models/ThreatIntelModel');

class ThreatIntelRepository extends BaseRepository {
  constructor() {
    super(ThreatIntelModel);
  }

  async findByIP(sourceIP) {
    const doc = await this.model.findOne({ sourceIP }).lean().exec();
    return this.toDomain(doc);
  }

  /**
   * Atomically record an attack from a source IP: bump counts, per-type tally,
   * lastSeen, and reputation (clamped 0..100). Upserts a new profile if unseen.
   */
  async recordAttack(sourceIP, attackType, reputationDelta, geo = {}) {
    const now = new Date();
    const inc = { attackCount: 1, [`attackTypes.${attackType}`]: 1 };
    const doc = await this.model
      .findOneAndUpdate(
        { sourceIP },
        {
          $inc: inc,
          $set: { lastSeen: now, ...geo },
          $setOnInsert: { firstSeen: now },
          $max: { reputation: 0 }, // ensure field exists
        },
        { new: true, upsert: true },
      )
      .lean()
      .exec();

    // Reputation adjusted in a second step so we can clamp.
    const reputation = Math.min(100, Math.max(0, (doc.reputation ?? 0) + reputationDelta));
    const updated = await this.model
      .findOneAndUpdate({ sourceIP }, { $set: { reputation } }, { new: true })
      .lean()
      .exec();
    return this.toDomain(updated);
  }

  /** Top repeat offenders by reputation. */
  async topOffenders(limit = 20) {
    const docs = await this.model.find({}).sort({ reputation: -1, attackCount: -1 }).limit(limit).lean().exec();
    return docs.map((d) => this.toDomain(d));
  }
}

module.exports = { ThreatIntelRepository };
