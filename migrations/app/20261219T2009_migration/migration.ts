#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/3f77070ea2e97b09cda1e7d96901d31bfab476ef8817f2bbe84ab0414143c426/contract';
import endContract from '../../snapshots/3f77070ea2e97b09cda1e7d96901d31bfab476ef8817f2bbe84ab0414143c426/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/c673378bc80781cb59113499c2d47f088ba1b65231633b822eb107483226c7f9/contract';
import startContract from '../../snapshots/c673378bc80781cb59113499c2d47f088ba1b65231633b822eb107483226c7f9/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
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
        table: 'ClassMembership',
        columns: [
          col('classId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('joinedAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('leftAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('active'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('userId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['classId', 'userId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'TeachingClass',
        columns: [
          col('classLevelId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('programmeId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('active'),
            codecRef: { codecId: 'pg/text@1' },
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
        table: 'ClassMembership',
        index: 'ClassMembership_classId_idx_0089e5e7',
        columns: ['classId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ClassMembership',
        index: 'ClassMembership_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ClassMembership',
        index: 'ClassMembership_userId_status_idx_e4a128ba',
        columns: ['userId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TeachingClass',
        index: 'TeachingClass_classLevelId_idx_19b39c7a',
        columns: ['classLevelId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TeachingClass',
        index: 'TeachingClass_classLevelId_status_idx_7bb17721',
        columns: ['classLevelId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TeachingClass',
        index: 'TeachingClass_programmeId_idx_40326e44',
        columns: ['programmeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TeachingClass',
        index: 'TeachingClass_programmeId_status_idx_8bf434b8',
        columns: ['programmeId', 'status'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ClassMembership',
        foreignKey: {
          name: 'ClassMembership_classId_fkey',
          columns: ['classId'],
          references: { schema: 'public', table: 'TeachingClass', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ClassMembership',
        foreignKey: {
          name: 'ClassMembership_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TeachingClass',
        foreignKey: {
          name: 'TeachingClass_classLevelId_fkey',
          columns: ['classLevelId'],
          references: { schema: 'public', table: 'ClassLevel', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TeachingClass',
        foreignKey: {
          name: 'TeachingClass_programmeId_fkey',
          columns: ['programmeId'],
          references: { schema: 'public', table: 'Programme', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
