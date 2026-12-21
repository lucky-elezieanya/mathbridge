#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/8232c14438e2d477daa1d6deaa7dad2be1991b6027c40731ee7f065ee644e731/contract';
import endContract from '../../snapshots/8232c14438e2d477daa1d6deaa7dad2be1991b6027c40731ee7f065ee644e731/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/e50e66dfe16be092d60bd9ba9ec100d11bb15863f90722252da04edaa4bedba6/contract';
import startContract from '../../snapshots/e50e66dfe16be092d60bd9ba9ec100d11bb15863f90722252da04edaa4bedba6/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropIndex({
        schema: 'public',
        table: 'ProgressReportDelivery',
        index: 'ProgressReportDelivery_reportId_idx_d163019e',
      }),
      this.addColumn({
        schema: 'public',
        table: 'ProgressReportDeliveryEvent',
        column: col('providerEventId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProgressReportDelivery',
        constraint: 'ProgressReportDelivery_reportId_key',
        columns: ['reportId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProgressReportDeliveryEvent',
        constraint: 'ProgressReportDeliveryEvent_providerEventId_key',
        columns: ['providerEventId'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
