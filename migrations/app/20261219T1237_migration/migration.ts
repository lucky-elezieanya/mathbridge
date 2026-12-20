#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/c673378bc80781cb59113499c2d47f088ba1b65231633b822eb107483226c7f9/contract';
import endContract from '../../snapshots/c673378bc80781cb59113499c2d47f088ba1b65231633b822eb107483226c7f9/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/fee9d180e555f1fa2e27e0e7b9899a0eb8c499e9f039edf81e51095576cb5aba/contract';
import startContract from '../../snapshots/fee9d180e555f1fa2e27e0e7b9899a0eb8c499e9f039edf81e51095576cb5aba/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Programme',
        column: col('assessmentFeatures', 'text[]', {
          notNull: true,
          default: lit([]),
          codecRef: { codecId: 'pg/text@1', many: true },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Programme',
        column: col('introduction', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Programme',
        column: col('learningFeatures', 'text[]', {
          notNull: true,
          default: lit([]),
          codecRef: { codecId: 'pg/text@1', many: true },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Programme',
        column: col('objectives', 'text[]', {
          notNull: true,
          default: lit([]),
          codecRef: { codecId: 'pg/text@1', many: true },
        }),
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'Programme',
        column: 'category',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'Programme',
        column: 'shortName',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Programme',
        constraint: 'Programme_assessmentFeatures_elem_not_null_fe0b311e',
        expression: sql`array_position("assessmentFeatures", NULL) IS NULL`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Programme',
        constraint: 'Programme_learningFeatures_elem_not_null_6c4a3330',
        expression: sql`array_position("learningFeatures", NULL) IS NULL`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Programme',
        constraint: 'Programme_objectives_elem_not_null_18a755f7',
        expression: sql`array_position("objectives", NULL) IS NULL`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
