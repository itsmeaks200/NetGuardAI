'use strict';

const { BaseRepository } = require('./BaseRepository');
const { NetworkFlowModel } = require('./models/NetworkFlowModel');

class FlowRepository extends BaseRepository {
  constructor() {
    super(NetworkFlowModel);
  }

  /** Most recent N flows (for the live feed / cache warmup). */
  async recent(limit = 50) {
    const docs = await this.model.find({}).sort({ timestamp: -1 }).limit(limit).lean().exec();
    return docs.map((d) => this.toDomain(d));
  }

  /** Protocol distribution within a time window, via aggregation. */
  async protocolDistribution(since) {
    return this.model.aggregate([
      { $match: { timestamp: { $gte: since } } },
      { $group: { _id: '$protocol', count: { $sum: 1 } } },
      { $project: { _id: 0, protocol: '$_id', count: 1 } },
    ]);
  }

  /** Top source IPs by flow volume. */
  async topSources(since, limit = 10) {
    return this.model.aggregate([
      { $match: { timestamp: { $gte: since } } },
      { $group: { _id: '$sourceIP', count: { $sum: 1 }, bytes: { $sum: '$features.byteCount' } } },
      { $sort: { count: -1 } },
      { $limit: limit },
      { $project: { _id: 0, sourceIP: '$_id', count: 1, bytes: 1 } },
    ]);
  }

  /** Top destination ports by flow volume. */
  async topDestinationPorts(since, limit = 10) {
    return this.model.aggregate([
      { $match: { timestamp: { $gte: since } } },
      { $group: { _id: '$destinationPort', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: limit },
      { $project: { _id: 0, port: '$_id', count: 1 } },
    ]);
  }
}

module.exports = { FlowRepository };
