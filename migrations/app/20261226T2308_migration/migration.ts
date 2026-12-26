#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/8232c14438e2d477daa1d6deaa7dad2be1991b6027c40731ee7f065ee644e731/contract';
import startContract from '../../snapshots/8232c14438e2d477daa1d6deaa7dad2be1991b6027c40731ee7f065ee644e731/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/fb74010aa96b528964cddb7be2a886de78591c9a7a3f943229373c911efc9ee1/contract';
import endContract from '../../snapshots/fb74010aa96b528964cddb7be2a886de78591c9a7a3f943229373c911efc9ee1/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'ContactEnquiry',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('emailFailureReason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('emailProviderId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('emailSentAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('emailStatus', 'text', {
            notNull: true,
            default: lit('pending'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('examinationGoal', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('learnerClass', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('marketingConsent', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('marketingConsentAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('message', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('parentName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('phone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('sheetsFailureReason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('sheetsStatus', 'text', {
            notNull: true,
            default: lit('pending'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('sheetsSyncedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ContactEnquiry',
        index: 'ContactEnquiry_createdAt_idx_9575dbd7',
        columns: ['createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ContactEnquiry',
        index: 'ContactEnquiry_emailStatus_createdAt_idx_d05e1c0a',
        columns: ['emailStatus', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ContactEnquiry',
        index: 'ContactEnquiry_email_createdAt_idx_6e3c0d8a',
        columns: ['email', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ContactEnquiry',
        index: 'ContactEnquiry_marketingConsent_createdAt_idx_fd0a0305',
        columns: ['marketingConsent', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ContactEnquiry',
        index: 'ContactEnquiry_sheetsStatus_createdAt_idx_8fa9e933',
        columns: ['sheetsStatus', 'createdAt'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
