
import { Temporal } from "temporal-polyfill";

export const REPORTING_TIME_ZONE = "Africa/Lagos";

export type ProgressReportPeriodType = "weekly" | "monthly";

export type ProgressReportPeriod = {
  periodType: ProgressReportPeriodType;
  periodStart: Date;
  periodEnd: Date;
  startDate: string;
  endDate: string;
  endDateExclusive: string;
};

export function getProgressReportPeriod(
  periodType: ProgressReportPeriodType,
  dateInput: string,
): ProgressReportPeriod {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    throw new Error("Date must use YYYY-MM-DD format.");
  }

  const anchorDate = Temporal.PlainDate.from(dateInput);

  if (anchorDate.toString() !== dateInput) {
    throw new Error("Invalid reporting date.");
  }

  let startDate: Temporal.PlainDate;
  let endDateExclusive: Temporal.PlainDate;

  if (periodType === "weekly") {
    // Temporal uses Monday = 1 and Sunday = 7.
    startDate = anchorDate.subtract({
      days: anchorDate.dayOfWeek - 1,
    });

    endDateExclusive = startDate.add({ days: 7 });
  } else {
    startDate = anchorDate.with({ day: 1 });

    endDateExclusive = startDate.add({ months: 1 });
  }

  const startZoned = startDate.toZonedDateTime({
    timeZone: REPORTING_TIME_ZONE,
    plainTime: Temporal.PlainTime.from("00:00"),
  });

  const endZoned = endDateExclusive.toZonedDateTime({
    timeZone: REPORTING_TIME_ZONE,
    plainTime: Temporal.PlainTime.from("00:00"),
  });

  return {
    periodType,
    periodStart: new Date(
      startZoned.toInstant().epochMilliseconds,
    ),
    periodEnd: new Date(
      endZoned.toInstant().epochMilliseconds,
    ),
    startDate: startDate.toString(),
    endDate: endDateExclusive.subtract({ days: 1 }).toString(),
    endDateExclusive: endDateExclusive.toString(),
  };
}

/**
 * Checks whether a class membership overlaps a reporting period.
 *
 * Reporting periods use [periodStart, periodEnd).
 * A membership ending exactly at periodStart does not overlap.
 * A membership starting exactly at periodEnd does not overlap.
 */
export function membershipOverlapsPeriod(
  joinedAt: Date,
  leftAt: Date | null,
  periodStart: Date,
  periodEnd: Date,
): boolean {
  return (
    joinedAt < periodEnd &&
    (leftAt === null || leftAt > periodStart)
  );
}
