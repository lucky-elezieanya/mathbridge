#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/9f5a9469aed9630eb977a74fd856b01d4507240095f1753ecfc977ecfd27be54/contract';
import endContract from '../../snapshots/9f5a9469aed9630eb977a74fd856b01d4507240095f1753ecfc977ecfd27be54/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ad94af56f648f1402e8546eefb471f89eec14659c0d4eb66abae0c08bc9c853d/contract';
import startContract from '../../snapshots/ad94af56f648f1402e8546eefb471f89eec14659c0d4eb66abae0c08bc9c853d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'EnrollmentEvent',
        columns: [
          col('actorUserId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('enrollmentId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('eventType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('occurredAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('source', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'EnrollmentEvent',
        index: 'EnrollmentEvent_actorUserId_idx_96dac96c',
        columns: ['actorUserId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'EnrollmentEvent',
        index: 'EnrollmentEvent_actorUserId_occurredAt_idx_8d9e9738',
        columns: ['actorUserId', 'occurredAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'EnrollmentEvent',
        index: 'EnrollmentEvent_enrollmentId_idx_ee5e79c5',
        columns: ['enrollmentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'EnrollmentEvent',
        index: 'EnrollmentEvent_enrollmentId_occurredAt_idx_27f597f5',
        columns: ['enrollmentId', 'occurredAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'EnrollmentEvent',
        index: 'EnrollmentEvent_eventType_occurredAt_idx_d85e1cc5',
        columns: ['eventType', 'occurredAt'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'EnrollmentEvent',
        foreignKey: {
          name: 'EnrollmentEvent_actorUserId_fkey',
          columns: ['actorUserId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'EnrollmentEvent',
        foreignKey: {
          name: 'EnrollmentEvent_enrollmentId_fkey',
          columns: ['enrollmentId'],
          references: { schema: 'public', table: 'Enrollment', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
