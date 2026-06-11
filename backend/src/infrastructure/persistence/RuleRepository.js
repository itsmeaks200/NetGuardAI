'use strict';

const { BaseRepository } = require('./BaseRepository');
const { RuleModel } = require('./models/RuleModel');

class RuleRepository extends BaseRepository {
  constructor() {
    super(RuleModel);
  }

  /** Enabled rules ordered by priority (lower first) for the rule engine. */
  async enabledByPriority() {
    const docs = await this.model.find({ enabled: true }).sort({ priority: 1 }).lean().exec();
    return docs.map((d) => this.toDomain(d));
  }

  async toggle(id, enabled) {
    return this.updateById(id, { enabled });
  }
}

module.exports = { RuleRepository };
