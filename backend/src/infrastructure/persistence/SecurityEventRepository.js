'use strict';

const { BaseRepository } = require('./BaseRepository');
const { SecurityEventModel } = require('./models/SecurityEventModel');

class SecurityEventRepository extends BaseRepository {
  constructor() {
    super(SecurityEventModel);
  }
}

module.exports = { SecurityEventRepository };
