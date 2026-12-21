#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/9f5a9469aed9630eb977a74fd856b01d4507240095f1753ecfc977ecfd27be54/contract';
import startContract from '../../snapshots/9f5a9469aed9630eb977a74fd856b01d4507240095f1753ecfc977ecfd27be54/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e50e66dfe16be092d60bd9ba9ec100d11bb15863f90722252da04edaa4bedba6/contract';
import endContract from '../../snapshots/e50e66dfe16be092d60bd9ba9ec100d11bb15863f90722252da04edaa4bedba6/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'ProgressReport',
        columns: [
          col('batchId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('checksumSha256', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('fileSizeBytes', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('generatedAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('learnerId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('mimeType', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('reportData', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('generated'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('storageBucket', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('storageKey', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('storageProvider', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'ProgressReport_status_check_329aaea2',
            sql`"status" IN ('generated', 'no_activity', 'sent', 'failed')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProgressReportBatch',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('generatedAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('generatedById', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('generatedReportCount', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('learnerCount', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('noActivityCount', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('periodEnd', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('periodStart', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('periodType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('generated'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('teachingClassId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('version', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'ProgressReportBatch_periodType_check_bfb1e023',
            sql`"periodType" IN ('weekly', 'monthly')`,
          ),
          checkExpression(
            'ProgressReportBatch_status_check_2bd0979e',
            sql`"status" IN ('generated', 'partially_sent', 'sent')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProgressReportDelivery',
        columns: [
          col('attemptCount', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('failureReason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('idempotencyKey', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('lastAttemptAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('provider', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('providerMessageId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('recipientEmail', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('reportId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('requestedById', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('sentAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('pending'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'ProgressReportDelivery_status_check_57dbf97e',
            sql`"status" IN ('pending', 'sending', 'sent', 'failed')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProgressReportDeliveryEvent',
        columns: [
          col('actorUserId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('deliveryId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('eventType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('failureReason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('message', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('occurredAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('providerMessageId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'AttemptQuestion',
        column: col('topicIdSnapshot', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'AttemptQuestion',
        column: col('topicNameSnapshot', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProgressReport',
        constraint: 'ProgressReport_batchId_learnerId_key',
        columns: ['batchId', 'learnerId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProgressReportBatch',
        constraint: 'ProgressReportBatch_teachingClassId_periodType_periodStart_peri',
        columns: ['teachingClassId', 'periodType', 'periodStart', 'periodEnd', 'version'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProgressReportDelivery',
        constraint: 'ProgressReportDelivery_idempotencyKey_key',
        columns: ['idempotencyKey'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReport',
        index: 'ProgressReport_batchId_idx_84d4b0b9',
        columns: ['batchId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReport',
        index: 'ProgressReport_batchId_status_idx_a1ac997b',
        columns: ['batchId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReport',
        index: 'ProgressReport_learnerId_generatedAt_idx_d265b678',
        columns: ['learnerId', 'generatedAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReport',
        index: 'ProgressReport_learnerId_idx_a2f7d5dc',
        columns: ['learnerId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReport',
        index: 'ProgressReport_learnerId_status_idx_a3fcc523',
        columns: ['learnerId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportBatch',
        index: 'ProgressReportBatch_generatedById_idx_d83f6a87',
        columns: ['generatedById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportBatch',
        index: 'ProgressReportBatch_status_generatedAt_idx_48663870',
        columns: ['status', 'generatedAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportBatch',
        index: 'ProgressReportBatch_teachingClassId_generatedAt_idx_ff530cbd',
        columns: ['teachingClassId', 'generatedAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportBatch',
        index: 'ProgressReportBatch_teachingClassId_idx_754daa83',
        columns: ['teachingClassId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportBatch',
        index: 'prb_period_dates_idx',
        columns: ['periodType', 'periodStart', 'periodEnd'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportDelivery',
        index: 'ProgressReportDelivery_reportId_idx_d163019e',
        columns: ['reportId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportDelivery',
        index: 'ProgressReportDelivery_reportId_status_idx_79d493b7',
        columns: ['reportId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportDelivery',
        index: 'ProgressReportDelivery_requestedById_createdAt_idx_760c8d91',
        columns: ['requestedById', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportDelivery',
        index: 'ProgressReportDelivery_requestedById_idx_f9a56c66',
        columns: ['requestedById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportDelivery',
        index: 'ProgressReportDelivery_status_createdAt_idx_58610442',
        columns: ['status', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportDeliveryEvent',
        index: 'ProgressReportDeliveryEvent_actorUserId_idx_96dac96c',
        columns: ['actorUserId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportDeliveryEvent',
        index: 'ProgressReportDeliveryEvent_actorUserId_occurredAt_idx_8d9e9738',
        columns: ['actorUserId', 'occurredAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportDeliveryEvent',
        index: 'ProgressReportDeliveryEvent_deliveryId_idx_ebc950f6',
        columns: ['deliveryId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportDeliveryEvent',
        index: 'ProgressReportDeliveryEvent_deliveryId_occurredAt_idx_9afad96e',
        columns: ['deliveryId', 'occurredAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgressReportDeliveryEvent',
        index: 'ProgressReportDeliveryEvent_eventType_occurredAt_idx_d85e1cc5',
        columns: ['eventType', 'occurredAt'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProgressReport',
        foreignKey: {
          name: 'ProgressReport_batchId_fkey',
          columns: ['batchId'],
          references: { schema: 'public', table: 'ProgressReportBatch', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProgressReport',
        foreignKey: {
          name: 'ProgressReport_learnerId_fkey',
          columns: ['learnerId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProgressReportBatch',
        foreignKey: {
          name: 'ProgressReportBatch_generatedById_fkey',
          columns: ['generatedById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProgressReportBatch',
        foreignKey: {
          name: 'ProgressReportBatch_teachingClassId_fkey',
          columns: ['teachingClassId'],
          references: { schema: 'public', table: 'TeachingClass', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProgressReportDelivery',
        foreignKey: {
          name: 'ProgressReportDelivery_reportId_fkey',
          columns: ['reportId'],
          references: { schema: 'public', table: 'ProgressReport', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProgressReportDelivery',
        foreignKey: {
          name: 'ProgressReportDelivery_requestedById_fkey',
          columns: ['requestedById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProgressReportDeliveryEvent',
        foreignKey: {
          name: 'ProgressReportDeliveryEvent_actorUserId_fkey',
          columns: ['actorUserId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProgressReportDeliveryEvent',
        foreignKey: {
          name: 'ProgressReportDeliveryEvent_deliveryId_fkey',
          columns: ['deliveryId'],
          references: { schema: 'public', table: 'ProgressReportDelivery', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
