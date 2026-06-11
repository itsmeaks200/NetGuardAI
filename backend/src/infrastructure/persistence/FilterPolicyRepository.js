'use strict';

const { BaseRepository } = require('./BaseRepository');
const { FilterPolicyModel } = require('./models/FilterPolicyModel');

class FilterPolicyRepository extends BaseRepository {
  constructor() {
    super(FilterPolicyModel);
  }

  async listByType(type) {
    const docs = await this.model.find({ type }).lean().exec();
    return docs.map((d) => this.toDomain(d));
  }

  /** All allow + block entries (used to refresh the in-memory policy cache). */
  async all() {
    const docs = await this.model.find({}).lean().exec();
    return docs.map((d) => this.toDomain(d));
  }
}

module.exports = { FilterPolicyRepository };
