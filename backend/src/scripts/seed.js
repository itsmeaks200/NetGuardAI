'use strict';

/**
 * Idempotent seed script: bootstraps an admin user, a few starter detection rules, and
 * an example blocklist entry. Safe to run multiple times. Usage: `npm run seed`.
 */
const argon2 = require('argon2');
const { connectMongo, disconnectMongo } = require('../infrastructure/persistence/mongoose');
const { UserModel } = require('../infrastructure/persistence/models/UserModel');
const { RuleModel } = require('../infrastructure/persistence/models/RuleModel');
const { FilterPolicyModel } = require('../infrastructure/persistence/models/FilterPolicyModel');
const { Role, Severity } = require('../domain/enums');
const { logger } = require('../shared/logger');

const ADMIN = { name: 'Admin', email: 'admin@netguard.local', password: 'ChangeMe123!' };

const RULES = [
  {
    ruleName: 'Possible SYN Flood',
    description: 'High SYN count with high packet rate',
    severity: Severity.HIGH,
    conditions: [
      { field: 'features.synCount', operator: '>', value: 1000 },
      { field: 'features.packetRate', operator: '>', value: 5000 },
    ],
    matchLogic: 'ALL',
    action: 'ALERT',
    priority: 10,
  },
  {
    ruleName: 'Aggressive Port Scan',
    description: 'Very short flows with elevated packet rate',
    severity: Severity.MEDIUM,
    conditions: [
      { field: 'features.flowDuration', operator: '<', value: 0.1 },
      { field: 'features.packetRate', operator: '>', value: 2000 },
    ],
    matchLogic: 'ALL',
    action: 'ALERT',
    priority: 20,
  },
  {
    ruleName: 'Brute Force Indicator',
    description: 'Many RST flags suggest repeated failed connections',
    severity: Severity.MEDIUM,
    conditions: [{ field: 'features.rstCount', operator: '>', value: 100 }],
    matchLogic: 'ALL',
    action: 'ALERT',
    priority: 30,
  },
];

async function main() {
  await connectMongo();

  let admin = await UserModel.findOne({ email: ADMIN.email });
  if (!admin) {
    admin = await UserModel.create({
      name: ADMIN.name,
      email: ADMIN.email,
      passwordHash: await argon2.hash(ADMIN.password),
      role: Role.ADMIN,
    });
    logger.info(`Seeded admin: ${ADMIN.email} / ${ADMIN.password}`);
  } else {
    logger.info('Admin already exists, skipping');
  }

  for (const rule of RULES) {
    const exists = await RuleModel.findOne({ ruleName: rule.ruleName });
    if (!exists) {
      await RuleModel.create({ ...rule, createdBy: admin._id });
      logger.info(`Seeded rule: ${rule.ruleName}`);
    }
  }

  const blocked = '185.100.87.23';
  if (!(await FilterPolicyModel.findOne({ type: 'BLOCKLIST', ip: blocked }))) {
    await FilterPolicyModel.create({ type: 'BLOCKLIST', ip: blocked, reason: 'Known malicious (seed)', skipMl: false, createdBy: admin._id });
    logger.info(`Seeded blocklist entry: ${blocked}`);
  }

  await disconnectMongo();
  logger.info('Seed complete');
  process.exit(0);
}

main().catch((err) => {
  logger.fatal({ err }, 'Seed failed');
  process.exit(1);
});
