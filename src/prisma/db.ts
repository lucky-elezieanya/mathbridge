
import 'dotenv/config';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d.js';
import contractJson from './contract.json' with { type: 'json' };

export const contract = contractFromJson<Contract>(contractJson);

function createDatabase() {
  return postgres({
    contract,
    url: process.env['DATABASE_URL']!,
  });
}

type DatabaseClient = ReturnType<typeof createDatabase>;

const globalForMathBridge = globalThis as typeof globalThis & {
  mathBridgeDb?: DatabaseClient;
};

export const db =
  globalForMathBridge.mathBridgeDb ?? createDatabase();

if (process.env.NODE_ENV !== 'production') {
  globalForMathBridge.mathBridgeDb = db;
}
