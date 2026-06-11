'use strict';

/**
 * Mongoose-backed generic repository (Repository Pattern). Concrete repositories
 * extend this and add domain-specific query methods. Reads return lean POJOs (not
 * hydrated documents) on the hot path; `toDomain` maps `_id` → `id`.
 *
 * @template TDoc
 */
class BaseRepository {
  /** @param {import('mongoose').Model<any>} model */
  constructor(model) {
    this.model = model;
  }

  /** @protected */
  toDomain(doc) {
    if (!doc) return null;
    const { __v, _id, ...rest } = doc;
    return { id: String(_id), ...rest };
  }

  async create(data) {
    const created = await this.model.create(data);
    return this.toDomain(created.toObject());
  }

  async findById(id) {
    const doc = await this.model.findById(id).lean().exec();
    return this.toDomain(doc);
  }

  async findOne(filter) {
    const doc = await this.model.findOne(filter).lean().exec();
    return this.toDomain(doc);
  }

  /**
   * Paginated query. `query` = { page, limit, sort }.
   * @returns {Promise<{ items: any[], total: number, page: number, limit: number }>}
   */
  async find(filter = {}, query = {}) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(200, Math.max(1, query.limit ?? 25));
    const sort = query.sort ?? { _id: -1 };

    const [docs, total] = await Promise.all([
      this.model
        .find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);

    return { items: docs.map((d) => this.toDomain(d)), total, page, limit };
  }

  async updateById(id, patch) {
    const doc = await this.model.findByIdAndUpdate(id, patch, { new: true }).lean().exec();
    return this.toDomain(doc);
  }

  async deleteById(id) {
    const res = await this.model.findByIdAndDelete(id).exec();
    return res != null;
  }

  async count(filter = {}) {
    return this.model.countDocuments(filter).exec();
  }
}

module.exports = { BaseRepository };
