#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/fee9d180e555f1fa2e27e0e7b9899a0eb8c499e9f039edf81e51095576cb5aba/contract';
import endContract from '../../snapshots/fee9d180e555f1fa2e27e0e7b9899a0eb8c499e9f039edf81e51095576cb5aba/contract.json' with { type: 'json' };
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

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'Assessment',
        columns: [
          col('allowRetake', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('classLevelId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdById', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('durationSeconds', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('examBodyId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('isPublic', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('maxAttempts', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('mode', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('questionCount', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('selectionMode', 'text', {
            notNull: true,
            default: lit('fixed'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('showSolutionsAfterSubmission', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('draft'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('subjectId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Assessment_mode_check_28fd2abe',
            sql`"mode" IN ('topic_practice', 'timed_practice', 'full_exam')`,
          ),
          checkExpression(
            'Assessment_selectionMode_check_72c7f966',
            sql`"selectionMode" IN ('fixed', 'random')`,
          ),
          checkExpression(
            'Assessment_status_check_6db19c90',
            sql`"status" IN ('draft', 'published', 'archived')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'AssessmentQuestion',
        columns: [
          col('assessmentId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('marks', 'numeric(8,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('questionId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['assessmentId', 'questionId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'AssessmentTopic',
        columns: [
          col('assessmentId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('questionCount', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('topicId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('weightPercent', 'numeric(5,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 5, scale: 2 } },
          }),
        ],
        constraints: [primaryKey(['assessmentId', 'topicId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Attempt',
        columns: [
          col('assessmentId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('expiresAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('learnerId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('percentage', 'numeric(5,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 5, scale: 2 } },
          }),
          col('score', 'numeric(8,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('startedAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('in_progress'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('submittedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('timeSpentSeconds', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('totalMarks', 'numeric(8,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Attempt_status_check_9afa3095',
            sql`"status" IN ('in_progress', 'submitted', 'expired', 'abandoned')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'AttemptAnswer',
        columns: [
          col('answeredAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('attemptQuestionId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('awardedMarks', 'numeric(8,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('isCorrect', 'bool', { codecRef: { codecId: 'pg/bool@1' } }),
          col('selectedOptionId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'AttemptQuestion',
        columns: [
          col('attemptId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('explanationSnapshot', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('marksSnapshot', 'numeric(8,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('promptSnapshot', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('questionId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'AttemptQuestionMedia',
        columns: [
          col('altTextSnapshot', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('attemptQuestionId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('captionSnapshot', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('mediaAssetId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'AttemptQuestionOption',
        columns: [
          col('attemptQuestionId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('isCorrectSnapshot', 'bool', { notNull: true, codecRef: { codecId: 'pg/bool@1' } }),
          col('labelSnapshot', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('originalOptionId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'AttemptQuestionOptionMedia',
        columns: [
          col('altTextSnapshot', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('attemptQuestionOptionId', 'uuid', {
            notNull: true,
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('captionSnapshot', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('mediaAssetId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ClassLevel',
        columns: [
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('sortOrder', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'CurriculumTopic',
        columns: [
          col('classLevelId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('examBodyId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('isCore', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('sequence', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('topicId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Enrollment',
        columns: [
          col('completedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('enrolledAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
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
          col('userId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ExamBody',
        columns: [
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'LearnerProfile',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('currentClassLevelId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('guardianEmail', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('guardianName', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('guardianPhone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('userId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'MediaAsset',
        columns: [
          col('checksumSha256', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('fileSizeBytes', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('height', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('mimeType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('originalFileName', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('storageBucket', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('storageKey', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('storageProvider', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('width', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'PlatformSettings',
        columns: [
          col('allowLearnerQuestionCountChoice', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('allowPracticeRetakes', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('fullExamQuestionCount', 'int4', {
            notNull: true,
            default: lit(40),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('maxLearnerQuestionCount', 'int4', {
            notNull: true,
            default: lit(100),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('minLearnerQuestionCount', 'int4', {
            notNull: true,
            default: lit(5),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('mixedPracticeQuestionCount', 'int4', {
            notNull: true,
            default: lit(20),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('publicPracticeAllowRetakes', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('publicPracticeEnabled', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('publicPracticeIntroMessage', 'text', {
            notNull: true,
            default: lit('Test your mathematics skills with a free practice quiz.'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('publicPracticeQuestionCount', 'int4', {
            notNull: true,
            default: lit(10),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('publicPracticeShowSolutions', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('publicPracticeShuffleAnswerOptions', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('publicPracticeShuffleQuestions', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('showSolutionsAfterPractice', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('shuffleAnswerOptions', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('shuffleQuestions', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('timedPracticeDurationMinutes', 'int4', {
            notNull: true,
            default: lit(30),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('timedPracticeQuestionCount', 'int4', {
            notNull: true,
            default: lit(30),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('topicPracticeQuestionCount', 'int4', {
            notNull: true,
            default: lit(20),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Programme',
        columns: [
          col('checkoutUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('isActive', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('price', 'numeric(10,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('subjectId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProgrammeClassLevel',
        columns: [
          col('classLevelId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('programmeId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['programmeId', 'classLevelId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProgrammeExamBody',
        columns: [
          col('examBodyId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('programmeId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['programmeId', 'examBodyId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Question',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdById', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('difficulty', 'text', {
            notNull: true,
            default: lit('intermediate'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('explanation', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('marks', 'numeric(8,2)', {
            notNull: true,
            default: lit('1.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 8, scale: 2 } },
          }),
          col('prompt', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('sourceLabel', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('sourceReference', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('sourceYear', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('draft'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('topicId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Question_difficulty_check_160b9fc4',
            sql`"difficulty" IN ('beginner', 'intermediate', 'advanced')`,
          ),
          checkExpression(
            'Question_status_check_b13dc43e',
            sql`"status" IN ('draft', 'review', 'published', 'archived')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'QuestionCurriculum',
        columns: [
          col('curriculumTopicId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('questionId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['questionId', 'curriculumTopicId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'QuestionMedia',
        columns: [
          col('altText', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('caption', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('mediaAssetId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('questionId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'QuestionOption',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('isCorrect', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('label', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('questionId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'QuestionOptionMedia',
        columns: [
          col('altText', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('caption', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('mediaAssetId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('questionOptionId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Subject',
        columns: [
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Topic',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('parentTopicId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('sortOrder', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('subjectId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'User',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('emailVerifiedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('fullName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('isActive', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('passwordHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('role', 'text', {
            notNull: true,
            default: lit('learner'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('User_role_check_a7f40256', sql`"role" IN ('admin', 'learner')`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Assessment',
        constraint: 'Assessment_slug_key',
        columns: ['slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'AssessmentQuestion',
        constraint: 'AssessmentQuestion_assessmentId_position_key',
        columns: ['assessmentId', 'position'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'AttemptAnswer',
        constraint: 'AttemptAnswer_attemptQuestionId_key',
        columns: ['attemptQuestionId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'AttemptAnswer',
        constraint: 'AttemptAnswer_selectedOptionId_key',
        columns: ['selectedOptionId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'AttemptQuestion',
        constraint: 'AttemptQuestion_attemptId_position_key',
        columns: ['attemptId', 'position'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'AttemptQuestionMedia',
        constraint: 'AttemptQuestionMedia_attemptQuestionId_position_key',
        columns: ['attemptQuestionId', 'position'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'AttemptQuestionOption',
        constraint: 'AttemptQuestionOption_attemptQuestionId_position_key',
        columns: ['attemptQuestionId', 'position'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'AttemptQuestionOptionMedia',
        constraint: 'AttemptQuestionOptionMedia_attemptQuestionOptionId_position_key',
        columns: ['attemptQuestionOptionId', 'position'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ClassLevel',
        constraint: 'ClassLevel_code_key',
        columns: ['code'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'CurriculumTopic',
        constraint: 'CurriculumTopic_classLevelId_examBodyId_topicId_key',
        columns: ['classLevelId', 'examBodyId', 'topicId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Enrollment',
        constraint: 'Enrollment_userId_programmeId_key',
        columns: ['userId', 'programmeId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ExamBody',
        constraint: 'ExamBody_code_key',
        columns: ['code'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'LearnerProfile',
        constraint: 'LearnerProfile_userId_key',
        columns: ['userId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'MediaAsset',
        constraint: 'MediaAsset_storageProvider_storageBucket_storageKey_key',
        columns: ['storageProvider', 'storageBucket', 'storageKey'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Programme',
        constraint: 'Programme_slug_key',
        columns: ['slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'QuestionMedia',
        constraint: 'QuestionMedia_questionId_position_key',
        columns: ['questionId', 'position'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'QuestionOption',
        constraint: 'QuestionOption_questionId_position_key',
        columns: ['questionId', 'position'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'QuestionOptionMedia',
        constraint: 'QuestionOptionMedia_questionOptionId_position_key',
        columns: ['questionOptionId', 'position'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Subject',
        constraint: 'Subject_code_key',
        columns: ['code'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Topic',
        constraint: 'Topic_subjectId_slug_key',
        columns: ['subjectId', 'slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'User',
        constraint: 'User_email_key',
        columns: ['email'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Assessment',
        index: 'Assessment_classLevelId_idx_19b39c7a',
        columns: ['classLevelId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Assessment',
        index: 'Assessment_classLevelId_subjectId_status_idx_f6182bdd',
        columns: ['classLevelId', 'subjectId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Assessment',
        index: 'Assessment_createdById_idx_8bf640ed',
        columns: ['createdById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Assessment',
        index: 'Assessment_examBodyId_idx_726ae59d',
        columns: ['examBodyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Assessment',
        index: 'Assessment_isPublic_status_idx_3eaf7347',
        columns: ['isPublic', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Assessment',
        index: 'Assessment_mode_status_idx_464004e0',
        columns: ['mode', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Assessment',
        index: 'Assessment_subjectId_idx_84df2a1d',
        columns: ['subjectId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AssessmentQuestion',
        index: 'AssessmentQuestion_assessmentId_idx_1fe05216',
        columns: ['assessmentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AssessmentQuestion',
        index: 'AssessmentQuestion_questionId_idx_fdb42076',
        columns: ['questionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AssessmentTopic',
        index: 'AssessmentTopic_assessmentId_idx_1fe05216',
        columns: ['assessmentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AssessmentTopic',
        index: 'AssessmentTopic_topicId_idx_6f05808f',
        columns: ['topicId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Attempt',
        index: 'Attempt_assessmentId_idx_1fe05216',
        columns: ['assessmentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Attempt',
        index: 'Attempt_assessmentId_status_idx_e45a1f83',
        columns: ['assessmentId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Attempt',
        index: 'Attempt_learnerId_idx_a2f7d5dc',
        columns: ['learnerId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Attempt',
        index: 'Attempt_learnerId_status_idx_a3fcc523',
        columns: ['learnerId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AttemptQuestion',
        index: 'AttemptQuestion_attemptId_idx_94f50eb9',
        columns: ['attemptId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AttemptQuestion',
        index: 'AttemptQuestion_questionId_idx_fdb42076',
        columns: ['questionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AttemptQuestionMedia',
        index: 'AttemptQuestionMedia_attemptQuestionId_idx_46187d34',
        columns: ['attemptQuestionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AttemptQuestionMedia',
        index: 'AttemptQuestionMedia_mediaAssetId_idx_523c8890',
        columns: ['mediaAssetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AttemptQuestionOption',
        index: 'AttemptQuestionOption_attemptQuestionId_idx_46187d34',
        columns: ['attemptQuestionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AttemptQuestionOption',
        index: 'AttemptQuestionOption_originalOptionId_idx_20e57f77',
        columns: ['originalOptionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AttemptQuestionOptionMedia',
        index: 'AttemptQuestionOptionMedia_attemptQuestionOptionId_idx_29dd49b8',
        columns: ['attemptQuestionOptionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AttemptQuestionOptionMedia',
        index: 'AttemptQuestionOptionMedia_mediaAssetId_idx_523c8890',
        columns: ['mediaAssetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CurriculumTopic',
        index: 'CurriculumTopic_classLevelId_idx_19b39c7a',
        columns: ['classLevelId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CurriculumTopic',
        index: 'CurriculumTopic_examBodyId_idx_726ae59d',
        columns: ['examBodyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CurriculumTopic',
        index: 'CurriculumTopic_topicId_idx_6f05808f',
        columns: ['topicId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Enrollment',
        index: 'Enrollment_programmeId_idx_40326e44',
        columns: ['programmeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Enrollment',
        index: 'Enrollment_programmeId_status_idx_8bf434b8',
        columns: ['programmeId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Enrollment',
        index: 'Enrollment_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Enrollment',
        index: 'Enrollment_userId_status_idx_e4a128ba',
        columns: ['userId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LearnerProfile',
        index: 'LearnerProfile_currentClassLevelId_idx_8322884c',
        columns: ['currentClassLevelId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MediaAsset',
        index: 'MediaAsset_mimeType_idx_064291e0',
        columns: ['mimeType'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Programme',
        index: 'Programme_subjectId_idx_84df2a1d',
        columns: ['subjectId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgrammeClassLevel',
        index: 'ProgrammeClassLevel_classLevelId_idx_19b39c7a',
        columns: ['classLevelId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgrammeClassLevel',
        index: 'ProgrammeClassLevel_programmeId_idx_40326e44',
        columns: ['programmeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgrammeExamBody',
        index: 'ProgrammeExamBody_examBodyId_idx_726ae59d',
        columns: ['examBodyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProgrammeExamBody',
        index: 'ProgrammeExamBody_programmeId_idx_40326e44',
        columns: ['programmeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Question',
        index: 'Question_createdById_idx_8bf640ed',
        columns: ['createdById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Question',
        index: 'Question_difficulty_status_idx_a313fb9d',
        columns: ['difficulty', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Question',
        index: 'Question_topicId_idx_6f05808f',
        columns: ['topicId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Question',
        index: 'Question_topicId_status_idx_33ec5f78',
        columns: ['topicId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'QuestionCurriculum',
        index: 'QuestionCurriculum_curriculumTopicId_idx_7f170911',
        columns: ['curriculumTopicId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'QuestionCurriculum',
        index: 'QuestionCurriculum_questionId_idx_fdb42076',
        columns: ['questionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'QuestionMedia',
        index: 'QuestionMedia_mediaAssetId_idx_523c8890',
        columns: ['mediaAssetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'QuestionMedia',
        index: 'QuestionMedia_questionId_idx_fdb42076',
        columns: ['questionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'QuestionOption',
        index: 'QuestionOption_questionId_idx_fdb42076',
        columns: ['questionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'QuestionOptionMedia',
        index: 'QuestionOptionMedia_mediaAssetId_idx_523c8890',
        columns: ['mediaAssetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'QuestionOptionMedia',
        index: 'QuestionOptionMedia_questionOptionId_idx_7974ef6c',
        columns: ['questionOptionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Topic',
        index: 'Topic_parentTopicId_idx_5e5b47a5',
        columns: ['parentTopicId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Topic',
        index: 'Topic_subjectId_idx_84df2a1d',
        columns: ['subjectId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Assessment',
        foreignKey: {
          name: 'Assessment_classLevelId_fkey',
          columns: ['classLevelId'],
          references: { schema: 'public', table: 'ClassLevel', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Assessment',
        foreignKey: {
          name: 'Assessment_createdById_fkey',
          columns: ['createdById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Assessment',
        foreignKey: {
          name: 'Assessment_examBodyId_fkey',
          columns: ['examBodyId'],
          references: { schema: 'public', table: 'ExamBody', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Assessment',
        foreignKey: {
          name: 'Assessment_subjectId_fkey',
          columns: ['subjectId'],
          references: { schema: 'public', table: 'Subject', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AssessmentQuestion',
        foreignKey: {
          name: 'AssessmentQuestion_assessmentId_fkey',
          columns: ['assessmentId'],
          references: { schema: 'public', table: 'Assessment', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AssessmentQuestion',
        foreignKey: {
          name: 'AssessmentQuestion_questionId_fkey',
          columns: ['questionId'],
          references: { schema: 'public', table: 'Question', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AssessmentTopic',
        foreignKey: {
          name: 'AssessmentTopic_assessmentId_fkey',
          columns: ['assessmentId'],
          references: { schema: 'public', table: 'Assessment', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AssessmentTopic',
        foreignKey: {
          name: 'AssessmentTopic_topicId_fkey',
          columns: ['topicId'],
          references: { schema: 'public', table: 'Topic', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Attempt',
        foreignKey: {
          name: 'Attempt_assessmentId_fkey',
          columns: ['assessmentId'],
          references: { schema: 'public', table: 'Assessment', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Attempt',
        foreignKey: {
          name: 'Attempt_learnerId_fkey',
          columns: ['learnerId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AttemptAnswer',
        foreignKey: {
          name: 'AttemptAnswer_attemptQuestionId_fkey',
          columns: ['attemptQuestionId'],
          references: { schema: 'public', table: 'AttemptQuestion', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AttemptAnswer',
        foreignKey: {
          name: 'AttemptAnswer_selectedOptionId_fkey',
          columns: ['selectedOptionId'],
          references: { schema: 'public', table: 'AttemptQuestionOption', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AttemptQuestion',
        foreignKey: {
          name: 'AttemptQuestion_attemptId_fkey',
          columns: ['attemptId'],
          references: { schema: 'public', table: 'Attempt', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AttemptQuestion',
        foreignKey: {
          name: 'AttemptQuestion_questionId_fkey',
          columns: ['questionId'],
          references: { schema: 'public', table: 'Question', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AttemptQuestionMedia',
        foreignKey: {
          name: 'AttemptQuestionMedia_attemptQuestionId_fkey',
          columns: ['attemptQuestionId'],
          references: { schema: 'public', table: 'AttemptQuestion', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AttemptQuestionMedia',
        foreignKey: {
          name: 'AttemptQuestionMedia_mediaAssetId_fkey',
          columns: ['mediaAssetId'],
          references: { schema: 'public', table: 'MediaAsset', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AttemptQuestionOption',
        foreignKey: {
          name: 'AttemptQuestionOption_attemptQuestionId_fkey',
          columns: ['attemptQuestionId'],
          references: { schema: 'public', table: 'AttemptQuestion', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AttemptQuestionOption',
        foreignKey: {
          name: 'AttemptQuestionOption_originalOptionId_fkey',
          columns: ['originalOptionId'],
          references: { schema: 'public', table: 'QuestionOption', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AttemptQuestionOptionMedia',
        foreignKey: {
          name: 'AttemptQuestionOptionMedia_attemptQuestionOptionId_fkey',
          columns: ['attemptQuestionOptionId'],
          references: { schema: 'public', table: 'AttemptQuestionOption', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AttemptQuestionOptionMedia',
        foreignKey: {
          name: 'AttemptQuestionOptionMedia_mediaAssetId_fkey',
          columns: ['mediaAssetId'],
          references: { schema: 'public', table: 'MediaAsset', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CurriculumTopic',
        foreignKey: {
          name: 'CurriculumTopic_classLevelId_fkey',
          columns: ['classLevelId'],
          references: { schema: 'public', table: 'ClassLevel', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CurriculumTopic',
        foreignKey: {
          name: 'CurriculumTopic_examBodyId_fkey',
          columns: ['examBodyId'],
          references: { schema: 'public', table: 'ExamBody', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CurriculumTopic',
        foreignKey: {
          name: 'CurriculumTopic_topicId_fkey',
          columns: ['topicId'],
          references: { schema: 'public', table: 'Topic', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Enrollment',
        foreignKey: {
          name: 'Enrollment_programmeId_fkey',
          columns: ['programmeId'],
          references: { schema: 'public', table: 'Programme', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Enrollment',
        foreignKey: {
          name: 'Enrollment_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'LearnerProfile',
        foreignKey: {
          name: 'LearnerProfile_currentClassLevelId_fkey',
          columns: ['currentClassLevelId'],
          references: { schema: 'public', table: 'ClassLevel', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'LearnerProfile',
        foreignKey: {
          name: 'LearnerProfile_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Programme',
        foreignKey: {
          name: 'Programme_subjectId_fkey',
          columns: ['subjectId'],
          references: { schema: 'public', table: 'Subject', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProgrammeClassLevel',
        foreignKey: {
          name: 'ProgrammeClassLevel_classLevelId_fkey',
          columns: ['classLevelId'],
          references: { schema: 'public', table: 'ClassLevel', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProgrammeClassLevel',
        foreignKey: {
          name: 'ProgrammeClassLevel_programmeId_fkey',
          columns: ['programmeId'],
          references: { schema: 'public', table: 'Programme', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProgrammeExamBody',
        foreignKey: {
          name: 'ProgrammeExamBody_examBodyId_fkey',
          columns: ['examBodyId'],
          references: { schema: 'public', table: 'ExamBody', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProgrammeExamBody',
        foreignKey: {
          name: 'ProgrammeExamBody_programmeId_fkey',
          columns: ['programmeId'],
          references: { schema: 'public', table: 'Programme', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Question',
        foreignKey: {
          name: 'Question_createdById_fkey',
          columns: ['createdById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Question',
        foreignKey: {
          name: 'Question_topicId_fkey',
          columns: ['topicId'],
          references: { schema: 'public', table: 'Topic', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'QuestionCurriculum',
        foreignKey: {
          name: 'QuestionCurriculum_curriculumTopicId_fkey',
          columns: ['curriculumTopicId'],
          references: { schema: 'public', table: 'CurriculumTopic', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'QuestionCurriculum',
        foreignKey: {
          name: 'QuestionCurriculum_questionId_fkey',
          columns: ['questionId'],
          references: { schema: 'public', table: 'Question', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'QuestionMedia',
        foreignKey: {
          name: 'QuestionMedia_mediaAssetId_fkey',
          columns: ['mediaAssetId'],
          references: { schema: 'public', table: 'MediaAsset', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'QuestionMedia',
        foreignKey: {
          name: 'QuestionMedia_questionId_fkey',
          columns: ['questionId'],
          references: { schema: 'public', table: 'Question', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'QuestionOption',
        foreignKey: {
          name: 'QuestionOption_questionId_fkey',
          columns: ['questionId'],
          references: { schema: 'public', table: 'Question', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'QuestionOptionMedia',
        foreignKey: {
          name: 'QuestionOptionMedia_mediaAssetId_fkey',
          columns: ['mediaAssetId'],
          references: { schema: 'public', table: 'MediaAsset', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'QuestionOptionMedia',
        foreignKey: {
          name: 'QuestionOptionMedia_questionOptionId_fkey',
          columns: ['questionOptionId'],
          references: { schema: 'public', table: 'QuestionOption', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Topic',
        foreignKey: {
          name: 'Topic_parentTopicId_fkey',
          columns: ['parentTopicId'],
          references: { schema: 'public', table: 'Topic', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Topic',
        foreignKey: {
          name: 'Topic_subjectId_fkey',
          columns: ['subjectId'],
          references: { schema: 'public', table: 'Subject', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
