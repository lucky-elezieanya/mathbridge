#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/44addd1f2230482bca4cf0064358af9e5045a4d944833ebf2f48d5b073efd42a/contract';
import endContract from '../../snapshots/44addd1f2230482bca4cf0064358af9e5045a4d944833ebf2f48d5b073efd42a/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/fb74010aa96b528964cddb7be2a886de78591c9a7a3f943229373c911efc9ee1/contract';
import startContract from '../../snapshots/fb74010aa96b528964cddb7be2a886de78591c9a7a3f943229373c911efc9ee1/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropConstraint({
        schema: 'public',
        table: 'CurriculumTopic',
        constraint: 'CurriculumTopic_classLevelId_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'CurriculumTopic',
        constraint: 'CurriculumTopic_examBodyId_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'CurriculumTopic',
        constraint: 'CurriculumTopic_topicId_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'Topic',
        constraint: 'Topic_parentTopicId_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'Topic',
        constraint: 'Topic_subjectId_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'CurriculumTopic',
        constraint: 'CurriculumTopic_classLevelId_examBodyId_topicId_key',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'Topic',
        constraint: 'Topic_subjectId_slug_key',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'CurriculumTopic',
        index: 'CurriculumTopic_classLevelId_idx_19b39c7a',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'CurriculumTopic',
        index: 'CurriculumTopic_examBodyId_idx_726ae59d',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'CurriculumTopic',
        index: 'CurriculumTopic_topicId_idx_6f05808f',
      }),
      this.dropColumn({ schema: 'public', table: 'CurriculumTopic', column: 'classLevelId' }),
      this.dropColumn({ schema: 'public', table: 'CurriculumTopic', column: 'examBodyId' }),
      this.dropColumn({ schema: 'public', table: 'CurriculumTopic', column: 'topicId' }),
      this.dropIndex({
        schema: 'public',
        table: 'Topic',
        index: 'Topic_parentTopicId_idx_5e5b47a5',
      }),
      this.dropColumn({ schema: 'public', table: 'Topic', column: 'parentTopicId' }),
      this.dropIndex({ schema: 'public', table: 'Topic', index: 'Topic_subjectId_idx_84df2a1d' }),
      this.dropColumn({ schema: 'public', table: 'Topic', column: 'subjectId' }),
      this.createTable({
        schema: 'public',
        table: 'Curriculum',
        columns: [
          col('classLevelId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('subjectId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'CurriculumTopic',
        column: col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addRequiredColumnToEmptyTable({
        schema: 'public',
        table: 'CurriculumTopic',
        column: 'curriculumId',
        type: 'uuid',
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'CurriculumTopic',
        column: 'name',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addRequiredColumnToEmptyTable({
        schema: 'public',
        table: 'CurriculumTopic',
        column: 'slug',
        type: 'text',
      }),
      this.addRequiredColumnToEmptyTable({
        schema: 'public',
        table: 'Topic',
        column: 'curriculumTopicId',
        type: 'uuid',
      }),
      this.addUnique({
        schema: 'public',
        table: 'Curriculum',
        constraint: 'Curriculum_classLevelId_subjectId_key',
        columns: ['classLevelId', 'subjectId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'CurriculumTopic',
        constraint: 'CurriculumTopic_curriculumId_slug_key',
        columns: ['curriculumId', 'slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Topic',
        constraint: 'Topic_curriculumTopicId_slug_key',
        columns: ['curriculumTopicId', 'slug'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Curriculum',
        index: 'Curriculum_classLevelId_idx_19b39c7a',
        columns: ['classLevelId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Curriculum',
        index: 'Curriculum_subjectId_idx_84df2a1d',
        columns: ['subjectId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CurriculumTopic',
        index: 'CurriculumTopic_curriculumId_idx_b3062be9',
        columns: ['curriculumId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CurriculumTopic',
        index: 'CurriculumTopic_curriculumId_sequence_idx_3d01fd86',
        columns: ['curriculumId', 'sequence'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Topic',
        index: 'Topic_curriculumTopicId_idx_7f170911',
        columns: ['curriculumTopicId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Topic',
        index: 'Topic_curriculumTopicId_sortOrder_idx_c90aaaae',
        columns: ['curriculumTopicId', 'sortOrder'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Curriculum',
        foreignKey: {
          name: 'Curriculum_classLevelId_fkey',
          columns: ['classLevelId'],
          references: { schema: 'public', table: 'ClassLevel', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Curriculum',
        foreignKey: {
          name: 'Curriculum_subjectId_fkey',
          columns: ['subjectId'],
          references: { schema: 'public', table: 'Subject', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CurriculumTopic',
        foreignKey: {
          name: 'CurriculumTopic_curriculumId_fkey',
          columns: ['curriculumId'],
          references: { schema: 'public', table: 'Curriculum', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Topic',
        foreignKey: {
          name: 'Topic_curriculumTopicId_fkey',
          columns: ['curriculumTopicId'],
          references: { schema: 'public', table: 'CurriculumTopic', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
