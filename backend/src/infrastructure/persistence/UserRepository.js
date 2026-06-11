'use strict';

const { BaseRepository } = require('./BaseRepository');
const { UserModel } = require('./models/UserModel');

/**
 * User data access. Most reads here intentionally include the passwordHash /
 * refreshTokens (auth needs them), so they bypass the JSON transform by using lean().
 */
class UserRepository extends BaseRepository {
  constructor() {
    super(UserModel);
  }

  async findByEmail(email) {
    const doc = await this.model.findOne({ email: email.toLowerCase() }).lean().exec();
    return this.toDomain(doc);
  }

  async addRefreshToken(userId, entry) {
    await this.model.findByIdAndUpdate(userId, { $push: { refreshTokens: entry } }).exec();
  }

  async replaceRefreshToken(userId, oldHash, entry) {
    await this.model
      .findByIdAndUpdate(userId, { $pull: { refreshTokens: { tokenHash: oldHash } } })
      .exec();
    await this.model.findByIdAndUpdate(userId, { $push: { refreshTokens: entry } }).exec();
  }

  async removeRefreshToken(userId, tokenHash) {
    await this.model
      .findByIdAndUpdate(userId, { $pull: { refreshTokens: { tokenHash } } })
      .exec();
  }

  async hasRefreshToken(userId, tokenHash) {
    const doc = await this.model
      .findOne({ _id: userId, 'refreshTokens.tokenHash': tokenHash })
      .select('_id')
      .lean()
      .exec();
    return doc != null;
  }
}

module.exports = { UserRepository };
