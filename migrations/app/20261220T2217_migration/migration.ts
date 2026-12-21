#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/6997f7237f40846eb2a91f1570af4f757e35eea535fdc26fc154663dddcc9433/contract';
import startContract from '../../snapshots/6997f7237f40846eb2a91f1570af4f757e35eea535fdc26fc154663dddcc9433/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/ad94af56f648f1402e8546eefb471f89eec14659c0d4eb66abae0c08bc9c853d/contract';
import endContract from '../../snapshots/ad94af56f648f1402e8546eefb471f89eec14659c0d4eb66abae0c08bc9c853d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Enrollment',
        column: col('enrolledById', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Enrollment',
        column: col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Enrollment',
        column: col('paymentAmount', 'numeric(10,2)', {
          codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Enrollment',
        column: col('paymentCurrency', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Enrollment',
        column: col('paymentProvider', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Enrollment',
        column: col('paymentReference', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Enrollment',
        column: col('source', 'text', {
          notNull: true,
          default: lit('manual'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'Enrollment',
        constraint: 'Enrollment_paymentReference_key',
        columns: ['paymentReference'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Enrollment',
        index: 'Enrollment_enrolledById_idx_de13f8ed',
        columns: ['enrolledById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Enrollment',
        index: 'Enrollment_source_status_idx_312e0a43',
        columns: ['source', 'status'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Enrollment',
        foreignKey: {
          name: 'Enrollment_enrolledById_fkey',
          columns: ['enrolledById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
