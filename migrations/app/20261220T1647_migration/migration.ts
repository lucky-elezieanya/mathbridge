#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/3f77070ea2e97b09cda1e7d96901d31bfab476ef8817f2bbe84ab0414143c426/contract';
import startContract from '../../snapshots/3f77070ea2e97b09cda1e7d96901d31bfab476ef8817f2bbe84ab0414143c426/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/6997f7237f40846eb2a91f1570af4f757e35eea535fdc26fc154663dddcc9433/contract';
import endContract from '../../snapshots/6997f7237f40846eb2a91f1570af4f757e35eea535fdc26fc154663dddcc9433/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'ClassMembershipEvent',
        columns: [
          col('classId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('eventType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('occurredAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('userId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ClassMembershipEvent',
        index: 'ClassMembershipEvent_classId_userId_idx_22f174fa',
        columns: ['classId', 'userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ClassMembershipEvent',
        index: 'ClassMembershipEvent_classId_userId_occurredAt_idx_993c8cbf',
        columns: ['classId', 'userId', 'occurredAt'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ClassMembershipEvent',
        foreignKey: {
          name: 'ClassMembershipEvent_classId_userId_fkey',
          columns: ['classId', 'userId'],
          references: {
            schema: 'public',
            table: 'ClassMembership',
            columns: ['classId', 'userId'],
          },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
