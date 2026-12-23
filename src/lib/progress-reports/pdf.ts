
import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";

import type { ProgressReportData } from "./calculation";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;

const MARGIN = 42;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const FOOTER_HEIGHT = 42;
const BOTTOM_LIMIT = MARGIN + FOOTER_HEIGHT;
const TOP_LIMIT = PAGE_HEIGHT - MARGIN;

const COLORS = {
  navy: rgb(0.075, 0.13, 0.25),
  navyLight: rgb(0.12, 0.21, 0.36),
  blue: rgb(0.16, 0.39, 0.72),
  blueLight: rgb(0.91, 0.95, 0.99),
  gold: rgb(0.88, 0.68, 0.29),
  goldLight: rgb(0.99, 0.97, 0.91),
  green: rgb(0.13, 0.48, 0.34),
  greenLight: rgb(0.91, 0.96, 0.93),
  red: rgb(0.72, 0.25, 0.25),
  redLight: rgb(0.99, 0.93, 0.92),
  ink: rgb(0.15, 0.19, 0.25),
  muted: rgb(0.42, 0.47, 0.55),
  border: rgb(0.87, 0.89, 0.92),
  background: rgb(0.97, 0.98, 0.99),
  white: rgb(1, 1, 1),
};

type Fonts = {
  regular: PDFFont;
  bold: PDFFont;
};

type Layout = {
  page: PDFPage;
  y: number;
};

type TableColumn = {
  label: string;
  width: number;
  align?: "left" | "right" | "center";
};

function safeNumber(value: number | null | undefined): number {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 0;
  }

  return value;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-NG", {
    maximumFractionDigits: 1,
  }).format(safeNumber(value));
}

function formatPercentage(value: number | null): string {
  return value === null ? "—" : `${formatNumber(value)}%`;
}

function formatDate(
  value: string,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
  },
): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-GB", {
    ...options,
    timeZone: "Africa/Lagos",
  }).format(date);
}

/**
 * The stored period end is exclusive. Subtracting one millisecond
 * produces the actual final calendar date displayed to the learner.
 */
function formatPeriodEnd(exclusiveEnd: string): string {
  const date = new Date(exclusiveEnd);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  date.setTime(date.getTime() - 1);

  return formatDate(date.toISOString());
}

function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) {
    return "—";
  }

  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  return `${minutes} min`;
}

function truncateText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string {
  if (font.widthOfTextAtSize(text, fontSize) <= maxWidth) {
    return text;
  }

  let result = text;

  while (
    result.length > 1 &&
    font.widthOfTextAtSize(`${result}...`, fontSize) > maxWidth
  ) {
    result = result.slice(0, -1);
  }

  return `${result.trimEnd()}...`;
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  const words = String(text ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return [""];
  }

  const lines: string[] = [];
  let currentLine = "";

  for (const originalWord of words) {
    let word = originalWord;

    if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
      if (currentLine) {
        lines.push(currentLine);
        currentLine = "";
      }

      while (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
        let splitAt = word.length;

        while (
          splitAt > 1 &&
          font.widthOfTextAtSize(word.slice(0, splitAt), fontSize) >
            maxWidth
        ) {
          splitAt -= 1;
        }

        lines.push(word.slice(0, splitAt));
        word = word.slice(splitAt);
      }
    }

    const candidate = currentLine ? `${currentLine} ${word}` : word;

    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      currentLine = candidate;
    } else {
      if (currentLine) {
        lines.push(currentLine);
      }

      currentLine = word;
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

function drawText(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  font: PDFFont,
  fontSize: number,
  color = COLORS.ink,
): void {
  page.drawText(text, {
    x,
    y,
    size: fontSize,
    font,
    color,
  });
}

function drawWrappedText(
  page: PDFPage,
  text: string,
  x: number,
  topY: number,
  width: number,
  font: PDFFont,
  fontSize: number,
  color = COLORS.ink,
  lineHeight = fontSize * 1.4,
): number {
  const lines = wrapText(text, font, fontSize, width);

  lines.forEach((line, index) => {
    drawText(
      page,
      line,
      x,
      topY - fontSize - index * lineHeight,
      font,
      fontSize,
      color,
    );
  });

  return lines.length * lineHeight;
}

function drawRoundedCard(
  page: PDFPage,
  x: number,
  topY: number,
  width: number,
  height: number,
  fill: ReturnType<typeof rgb>,
  border = COLORS.border,
): void {
  page.drawRectangle({
    x,
    y: topY - height,
    width,
    height,
    color: fill,
    borderColor: border,
    borderWidth: 0.7,
  });
}

function drawSectionHeading(
  layout: Layout,
  fonts: Fonts,
  title: string,
  subtitle?: string,
): void {
  ensureSpace(layout, 42, fonts);

  drawText(
    layout.page,
    title,
    MARGIN,
    layout.y - 15,
    fonts.bold,
    12,
    COLORS.navy,
  );

  layout.y -= 23;

  if (subtitle) {
    drawText(
      layout.page,
      subtitle,
      MARGIN,
      layout.y - 10,
      fonts.regular,
      8,
      COLORS.muted,
    );

    layout.y -= 15;
  }

  layout.page.drawLine({
    start: { x: MARGIN, y: layout.y },
    end: { x: PAGE_WIDTH - MARGIN, y: layout.y },
    thickness: 0.7,
    color: COLORS.border,
  });

  layout.y -= 13;
}

function addPage(layout: Layout, fonts: Fonts): void {
  layout.page = layout.page.doc.addPage([
    PAGE_WIDTH,
    PAGE_HEIGHT,
  ]);

  drawContinuationHeader(layout.page, fonts);
  layout.y = TOP_LIMIT - 48;
}

function ensureSpace(
  layout: Layout,
  requiredHeight: number,
  fonts: Fonts,
): void {
  if (layout.y - requiredHeight < BOTTOM_LIMIT) {
    addPage(layout, fonts);
  }
}

function drawBrandMark(
  page: PDFPage,
  x: number,
  y: number,
  fonts: Fonts,
): void {
  page.drawRectangle({
    x,
    y,
    width: 30,
    height: 30,
    color: COLORS.white,
  });

  drawText(page, "M", x + 7.5, y + 7, fonts.bold, 18, COLORS.navy);
}

function drawContinuationHeader(page: PDFPage, fonts: Fonts): void {
  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - 55,
    width: PAGE_WIDTH,
    height: 55,
    color: COLORS.navy,
  });

  drawBrandMark(page, MARGIN, PAGE_HEIGHT - 44, fonts);

  drawText(
    page,
    "MATHBRIDGE ACADEMY",
    MARGIN + 42,
    PAGE_HEIGHT - 30,
    fonts.bold,
    10,
    COLORS.white,
  );

  drawText(
    page,
    "LEARNER PROGRESS REPORT",
    MARGIN + 42,
    PAGE_HEIGHT - 43,
    fonts.regular,
    7,
    rgb(0.82, 0.87, 0.94),
  );
}

function drawFirstPageHeader(
  page: PDFPage,
  data: ProgressReportData,
  fonts: Fonts,
): number {
  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - 154,
    width: PAGE_WIDTH,
    height: 154,
    color: COLORS.navy,
  });

  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - 158,
    width: PAGE_WIDTH,
    height: 4,
    color: COLORS.gold,
  });

  drawBrandMark(page, MARGIN, PAGE_HEIGHT - 76, fonts);

  drawText(
    page,
    "MATHBRIDGE ACADEMY",
    MARGIN + 42,
    PAGE_HEIGHT - 53,
    fonts.bold,
    13,
    COLORS.white,
  );

  drawText(
    page,
    "BUILDING CONFIDENCE THROUGH MATHEMATICS",
    MARGIN + 42,
    PAGE_HEIGHT - 68,
    fonts.regular,
    7,
    rgb(0.82, 0.87, 0.94),
  );

  drawText(
    page,
    "LEARNER PROGRESS REPORT",
    MARGIN,
    PAGE_HEIGHT - 111,
    fonts.bold,
    19,
    COLORS.white,
  );

  const periodLabel =
    data.period.type === "weekly" ? "WEEKLY REPORT" : "MONTHLY REPORT";

  drawText(
    page,
    periodLabel,
    MARGIN,
    PAGE_HEIGHT - 130,
    fonts.regular,
    8,
    rgb(0.85, 0.89, 0.96),
  );

  const generatedLabel = `Generated ${formatDate(data.generatedAt)}`;
  const generatedWidth = fonts.regular.widthOfTextAtSize(
    generatedLabel,
    7,
  );

  drawText(
    page,
    generatedLabel,
    PAGE_WIDTH - MARGIN - generatedWidth,
    PAGE_HEIGHT - 130,
    fonts.regular,
    7,
    rgb(0.85, 0.89, 0.96),
  );

  return PAGE_HEIGHT - 177;
}

function drawLearnerPanel(
  layout: Layout,
  data: ProgressReportData,
  fonts: Fonts,
): void {
  const panelHeight = 91;

  ensureSpace(layout, panelHeight + 10, fonts);

  drawRoundedCard(
    layout.page,
    MARGIN,
    layout.y,
    CONTENT_WIDTH,
    panelHeight,
    COLORS.background,
  );

  const left = MARGIN + 15;
  const top = layout.y - 15;

  drawText(
    layout.page,
    "LEARNER",
    left,
    top - 8,
    fonts.bold,
    7,
    COLORS.muted,
  );

  drawText(
    layout.page,
    truncateText(data.learner.fullName, fonts.bold, 15, 285),
    left,
    top - 29,
    fonts.bold,
    15,
    COLORS.navy,
  );

  drawText(
    layout.page,
    `${data.class.classLevelName}  •  ${data.class.subjectName}`,
    left,
    top - 45,
    fonts.regular,
    9,
    COLORS.ink,
  );

  drawText(
    layout.page,
    truncateText(data.class.name, fonts.regular, 8, 285),
    left,
    top - 60,
    fonts.regular,
    8,
    COLORS.muted,
  );

  const dividerX = MARGIN + 340;

  layout.page.drawLine({
    start: { x: dividerX, y: layout.y - 12 },
    end: { x: dividerX, y: layout.y - panelHeight + 12 },
    thickness: 0.7,
    color: COLORS.border,
  });

  const detailsX = dividerX + 14;

  drawText(
    layout.page,
    "REPORTING PERIOD",
    detailsX,
    top - 8,
    fonts.bold,
    7,
    COLORS.muted,
  );

  drawWrappedText(
    layout.page,
    `${formatDate(data.period.start)} – ${formatPeriodEnd(data.period.end)}`,
    detailsX,
    top - 17,
    175,
    fonts.bold,
    8,
    COLORS.navy,
    11,
  );

  drawText(
    layout.page,
    "PROGRAMME",
    detailsX,
    top - 49,
    fonts.bold,
    7,
    COLORS.muted,
  );

  drawWrappedText(
    layout.page,
    data.class.programmeName,
    detailsX,
    top - 57,
    175,
    fonts.regular,
    8,
    COLORS.ink,
    10,
  );

  layout.y -= panelHeight + 17;
}

function drawMetricCard(
  page: PDFPage,
  x: number,
  topY: number,
  width: number,
  label: string,
  value: string,
  description: string,
  accent: ReturnType<typeof rgb>,
  fonts: Fonts,
): void {
  const height = 78;

  drawRoundedCard(
    page,
    x,
    topY,
    width,
    height,
    COLORS.white,
  );

  page.drawRectangle({
    x,
    y: topY - height,
    width: 3,
    height,
    color: accent,
  });

  drawText(
    page,
    label.toUpperCase(),
    x + 10,
    topY - 17,
    fonts.bold,
    6.5,
    COLORS.muted,
  );

  drawText(
    page,
    value,
    x + 10,
    topY - 43,
    fonts.bold,
    17,
    COLORS.navy,
  );

  drawText(
    page,
    description,
    x + 10,
    topY - 59,
    fonts.regular,
    7,
    COLORS.muted,
  );
}

function drawSummaryCards(
  layout: Layout,
  data: ProgressReportData,
  fonts: Fonts,
): void {
  ensureSpace(layout, 135, fonts);

  drawSectionHeading(
    layout,
    fonts,
    "Performance at a glance",
    "A summary of the learner's activity during this reporting period.",
  );

  const gap = 9;
  const cardWidth = (CONTENT_WIDTH - gap * 3) / 4;
  const topY = layout.y;

  const percentage = data.summary.overallPercentage;
  const performanceColor =
    percentage === null
      ? COLORS.muted
      : percentage >= 70
        ? COLORS.green
        : percentage >= 50
          ? COLORS.blue
          : COLORS.red;

  const metrics = [
    {
      label: "Assessments",
      value: String(data.summary.assessmentsCompleted),
      description: "Completed",
      accent: COLORS.blue,
    },
    {
      label: "Overall score",
      value: formatPercentage(percentage),
      description: "Weighted average",
      accent: performanceColor,
    },
    {
      label: "Marks earned",
      value: formatNumber(data.summary.totalMarksEarned),
      description: `Out of ${formatNumber(data.summary.totalMarksAvailable)}`,
      accent: COLORS.gold,
    },
    {
      label: "Average time",
      value: formatDuration(data.summary.averageTimeSpentSeconds),
      description: "Per assessment",
      accent: COLORS.green,
    },
  ];

  metrics.forEach((metric, index) => {
    drawMetricCard(
      layout.page,
      MARGIN + index * (cardWidth + gap),
      topY,
      cardWidth,
      metric.label,
      metric.value,
      metric.description,
      metric.accent,
      fonts,
    );
  });

  layout.y -= 93;
}

function drawProgressBar(
  page: PDFPage,
  x: number,
  y: number,
  width: number,
  height: number,
  percentage: number,
  fill: ReturnType<typeof rgb>,
): void {
  page.drawRectangle({
    x,
    y,
    width,
    height,
    color: COLORS.border,
  });

  const boundedPercentage = Math.max(0, Math.min(100, percentage));

  if (boundedPercentage > 0) {
    page.drawRectangle({
      x,
      y,
      width: width * (boundedPercentage / 100),
      height,
      color: fill,
    });
  }
}

function drawPerformanceTrend(
  layout: Layout,
  data: ProgressReportData,
  fonts: Fonts,
): void {
  if (data.assessments.length === 0) {
    return;
  }

  ensureSpace(layout, 155, fonts);

  drawSectionHeading(
    layout,
    fonts,
    "Performance trend",
    "Assessment scores in chronological order.",
  );

  const chartTop = layout.y;

  const chartLeft = MARGIN + 34;
  const chartRight = PAGE_WIDTH - MARGIN - 15;
  const chartBottom = chartTop - 82;
  const chartWidth = chartRight - chartLeft;

  [0, 50, 100].forEach((value) => {
    const y = chartBottom + (value / 100) * 66;

    layout.page.drawLine({
      start: { x: chartLeft, y },
      end: { x: chartRight, y },
      thickness: 0.5,
      color: COLORS.border,
    });

    drawText(
      layout.page,
      String(value),
      MARGIN,
      y - 2,
      fonts.regular,
      6.5,
      COLORS.muted,
    );
  });

  const assessments = data.assessments;
  const step =
    assessments.length === 1
      ? 0
      : chartWidth / (assessments.length - 1);

  const points = assessments.map((assessment, index) => ({
    x: chartLeft + index * step,
    y:
      chartBottom +
      (Math.max(0, Math.min(100, assessment.percentage)) / 100) * 66,
    percentage: assessment.percentage,
  }));

  if (points.length === 1) {
    const point = points[0];

    layout.page.drawCircle({
      x: point.x,
      y: point.y,
      size: 3.5,
      color: COLORS.blue,
    });
  } else {
    for (let index = 0; index < points.length - 1; index += 1) {
      const current = points[index];
      const next = points[index + 1];

      layout.page.drawLine({
        start: { x: current.x, y: current.y },
        end: { x: next.x, y: next.y },
        thickness: 2,
        color: COLORS.blue,
      });
    }

    points.forEach((point) => {
      layout.page.drawCircle({
        x: point.x,
        y: point.y,
        size: 3,
        color: COLORS.white,
        borderColor: COLORS.blue,
        borderWidth: 1.5,
      });
    });
  }

  const labelIndexes =
    assessments.length <= 5
      ? assessments.map((_, index) => index)
      : [
          0,
          Math.floor((assessments.length - 1) / 2),
          assessments.length - 1,
        ];

  labelIndexes.forEach((index) => {
    const assessment = assessments[index];
    const point = points[index];

    const label = formatDate(assessment.completedAt, {
      day: "numeric",
      month: "short",
    });

    const labelWidth = fonts.regular.widthOfTextAtSize(label, 6.5);

    drawText(
      layout.page,
      label,
      Math.max(
        chartLeft - labelWidth / 2,
        Math.min(point.x - labelWidth / 2, chartRight - labelWidth),
      ),
      chartBottom - 14,
      fonts.regular,
      6.5,
      COLORS.muted,
    );
  });

  layout.y = chartBottom - 30;
}

function drawHighlightCard(
  page: PDFPage,
  x: number,
  topY: number,
  width: number,
  title: string,
  assessment: ProgressReportData["summary"]["bestAssessment"],
  accent: ReturnType<typeof rgb>,
  background: ReturnType<typeof rgb>,
  fonts: Fonts,
): void {
  const height = 67;

  drawRoundedCard(page, x, topY, width, height, background);

  page.drawRectangle({
    x,
    y: topY - height,
    width: 3,
    height,
    color: accent,
  });

  drawText(
    page,
    title.toUpperCase(),
    x + 11,
    topY - 16,
    fonts.bold,
    7,
    accent,
  );

  if (!assessment) {
    drawText(
      page,
      "Not available",
      x + 11,
      topY - 38,
      fonts.regular,
      9,
      COLORS.muted,
    );
    return;
  }

  drawWrappedText(
    page,
    assessment.assessmentTitle,
    x + 11,
    topY - 23,
    width - 22,
    fonts.bold,
    8,
    COLORS.navy,
    10,
  );

  drawText(
    page,
    `${formatPercentage(assessment.percentage)}  •  ${formatNumber(assessment.score)}/${formatNumber(assessment.totalMarks)} marks`,
    x + 11,
    topY - 55,
    fonts.regular,
    7,
    COLORS.muted,
  );
}

function drawHighlights(
  layout: Layout,
  data: ProgressReportData,
  fonts: Fonts,
): void {
  const hasPerformanceChange = data.summary.performanceChange !== null;

  ensureSpace(layout, hasPerformanceChange ? 170 : 125, fonts);

  drawSectionHeading(
    layout,
    fonts,
    "Performance highlights",
  );

  const gap = 12;
  const width = (CONTENT_WIDTH - gap) / 2;
  const topY = layout.y;

  drawHighlightCard(
    layout.page,
    MARGIN,
    topY,
    width,
    "Best assessment",
    data.summary.bestAssessment,
    COLORS.green,
    COLORS.greenLight,
    fonts,
  );

  drawHighlightCard(
    layout.page,
    MARGIN + width + gap,
    topY,
    width,
    "Area to revisit",
    data.summary.weakestAssessment,
    COLORS.red,
    COLORS.redLight,
    fonts,
  );

  layout.y -= 82;

  if (data.summary.performanceChange !== null) {
    const change = data.summary.performanceChange;
    const isPositive = change > 0;
    const isNeutral = change === 0;

    const message = isNeutral
      ? "Performance remained consistent between the first and most recent assessments."
      : `Performance ${isPositive ? "increased" : "decreased"} by ${formatNumber(Math.abs(change))} percentage points between the first and most recent assessments.`;

    const background = isNeutral
      ? COLORS.blueLight
      : isPositive
        ? COLORS.greenLight
        : COLORS.goldLight;

    drawRoundedCard(
      layout.page,
      MARGIN,
      layout.y,
      CONTENT_WIDTH,
      34,
      background,
      background,
    );

    drawWrappedText(
      layout.page,
      message,
      MARGIN + 12,
      layout.y - 9,
      CONTENT_WIDTH - 24,
      fonts.regular,
      8,
      COLORS.ink,
      11,
    );

    layout.y -= 45;
  }
}
function drawTableHeader(
  layout: Layout,
  columns: TableColumn[],
  fonts: Fonts,
  rowHeight = 25,
): void {
  ensureSpace(layout, rowHeight + 8, fonts);

  layout.page.drawRectangle({
    x: MARGIN,
    y: layout.y - rowHeight,
    width: CONTENT_WIDTH,
    height: rowHeight,
    color: COLORS.navy,
  });

  let x = MARGIN;

  columns.forEach((column) => {
    const labelWidth = fonts.bold.widthOfTextAtSize(
      column.label,
      7,
    );

    let textX = x + 8;

    if (column.align === "right") {
      textX = x + column.width - labelWidth - 8;
    } else if (column.align === "center") {
      textX = x + (column.width - labelWidth) / 2;
    }

    drawText(
      layout.page,
      column.label,
      textX,
      layout.y - 16,
      fonts.bold,
      7,
      COLORS.white,
    );

    x += column.width;
  });

  layout.y -= rowHeight;
}

function drawTableRow(
  layout: Layout,
  columns: TableColumn[],
  values: string[],
  fonts: Fonts,
  options: {
    fontSize?: number;
    rowPadding?: number;
    minimumHeight?: number;
    alternate?: boolean;
  } = {},
): number {
  const fontSize = options.fontSize ?? 7.5;
  const rowPadding = options.rowPadding ?? 7;
  const minimumHeight = options.minimumHeight ?? 25;

  const wrappedValues = values.map((value, index) =>
    wrapText(
      value,
      fonts.regular,
      fontSize,
      columns[index].width - 16,
    ),
  );

  const maximumLines = Math.max(
    1,
    ...wrappedValues.map((lines) => lines.length),
  );

  const rowHeight = Math.max(
    minimumHeight,
    maximumLines * (fontSize * 1.35) + rowPadding * 2,
  );

  if (layout.y - rowHeight < BOTTOM_LIMIT) {
    addPage(layout, fonts);
    drawTableHeader(layout, columns, fonts);
  }

  if (options.alternate) {
    layout.page.drawRectangle({
      x: MARGIN,
      y: layout.y - rowHeight,
      width: CONTENT_WIDTH,
      height: rowHeight,
      color: COLORS.background,
    });
  }

  let x = MARGIN;

  wrappedValues.forEach((lines, index) => {
    const column = columns[index];

    lines.forEach((line, lineIndex) => {
      const textWidth = fonts.regular.widthOfTextAtSize(
        line,
        fontSize,
      );

      let textX = x + 8;

      if (column.align === "right") {
        textX = x + column.width - textWidth - 8;
      } else if (column.align === "center") {
        textX = x + (column.width - textWidth) / 2;
      }

      drawText(
        layout.page,
        line,
        textX,
        layout.y - rowPadding - fontSize - lineIndex * fontSize * 1.35,
        fonts.regular,
        fontSize,
        COLORS.ink,
      );
    });

    x += column.width;
  });

  layout.page.drawLine({
    start: { x: MARGIN, y: layout.y - rowHeight },
    end: { x: PAGE_WIDTH - MARGIN, y: layout.y - rowHeight },
    thickness: 0.45,
    color: COLORS.border,
  });

  layout.y -= rowHeight;

  return rowHeight;
}

function drawAssessmentsTable(
  layout: Layout,
  data: ProgressReportData,
  fonts: Fonts,
): void {
  ensureSpace(layout, 100, fonts);
  drawSectionHeading(
    layout,
    fonts,
    "Assessment results",
    "Scores recorded from completed assessments during this period.",
  );

  if (data.assessments.length === 0) {
    drawEmptyState(
      layout,
      fonts,
      "No completed assessments were recorded during this reporting period.",
    );
    return;
  }

  const columns: TableColumn[] = [
    { label: "ASSESSMENT", width: 230 },
    { label: "DATE", width: 91 },
    { label: "SCORE", width: 74, align: "right" },
    { label: "RESULT", width: 74, align: "right" },
    { label: "TIME", width: 42, align: "right" },
  ];

  drawTableHeader(layout, columns, fonts);

  data.assessments.forEach((assessment, index) => {
    drawTableRow(
      layout,
      columns,
      [
        assessment.assessmentTitle,
        formatDate(assessment.completedAt, {
          day: "numeric",
          month: "short",
          year: "2-digit",
        }),
        `${formatNumber(assessment.score)}/${formatNumber(assessment.totalMarks)}`,
        formatPercentage(assessment.percentage),
        formatDuration(assessment.timeSpentSeconds),
      ],
      fonts,
      {
        fontSize: 7,
        alternate: index % 2 === 1,
        minimumHeight: 27,
      },
    );
  });

  layout.y -= 17;
}

function drawTopicTable(
  layout: Layout,
  fonts: Fonts,
  title: string,
  topics: ProgressReportData["topics"]["strengths"],
  accent: ReturnType<typeof rgb>,
): void {
  ensureSpace(layout, 100, fonts);
  drawSectionHeading(layout, fonts, title);

  if (topics.length === 0) {
    drawEmptyState(
      layout,
      fonts,
      "There is not enough topic-level information to display this section.",
    );
    return;
  }

  const columns: TableColumn[] = [
    { label: "TOPIC", width: 275 },
    { label: "QUESTIONS", width: 80, align: "right" },
    { label: "MARKS", width: 75, align: "right" },
    { label: "RESULT", width: 81, align: "right" },
  ];

  drawTableHeader(layout, columns, fonts);

  topics.forEach((topic, index) => {
    drawTableRow(
      layout,
      columns,
      [
        topic.topicName,
        String(topic.questionsAttempted),
        `${formatNumber(topic.marksEarned)}/${formatNumber(topic.totalMarks)}`,
        formatPercentage(topic.percentage),
      ],
      fonts,
      {
        fontSize: 7.5,
        alternate: index % 2 === 1,
      },
    );

    const barWidth = CONTENT_WIDTH - 16;
    const barX = MARGIN + 8;
    const barY = layout.y + 5;

    drawProgressBar(
      layout.page,
      barX,
      barY,
      barWidth,
      2,
      topic.percentage,
      accent,
    );

    layout.y -= 5;
  });

  layout.y -= 12;
}

function drawEmptyState(
  layout: Layout,
  fonts: Fonts,
  message: string,
): void {
  const height = 43;

  ensureSpace(layout, height + 5, fonts);

  drawRoundedCard(
    layout.page,
    MARGIN,
    layout.y,
    CONTENT_WIDTH,
    height,
    COLORS.background,
  );

  drawWrappedText(
    layout.page,
    message,
    MARGIN + 12,
    layout.y - 12,
    CONTENT_WIDTH - 24,
    fonts.regular,
    8,
    COLORS.muted,
    12,
  );

  layout.y -= height + 12;
}

function drawNoActivity(
  layout: Layout,
  fonts: Fonts,
): void {
  const height = 104;

  ensureSpace(layout, height + 12, fonts);

  drawRoundedCard(
    layout.page,
    MARGIN,
    layout.y,
    CONTENT_WIDTH,
    height,
    COLORS.blueLight,
    COLORS.blueLight,
  );

  drawText(
    layout.page,
    "A period for a fresh start",
    MARGIN + 17,
    layout.y - 27,
    fonts.bold,
    13,
    COLORS.navy,
  );

  drawWrappedText(
    layout.page,
    "No completed assessments were recorded for this learner during the reporting period. This is an opportunity to establish a regular practice routine and identify topics that need attention.",
    MARGIN + 17,
    layout.y - 39,
    CONTENT_WIDTH - 34,
    fonts.regular,
    8.5,
    COLORS.ink,
    13,
  );

  layout.y -= height + 16;
}

function drawRecommendations(
  layout: Layout,
  data: ProgressReportData,
  fonts: Fonts,
): void {
  drawSectionHeading(
    layout,
    fonts,
    "Learning focus for the next period",
    "Suggested actions based on the recorded assessment activity.",
  );

  const recommendations: string[] = [];

  if (data.summary.activityStatus === "no_activity") {
    recommendations.push(
      "Complete at least one practice assessment during the next reporting period.",
    );
    recommendations.push(
      "Set aside short, consistent mathematics practice sessions during the week.",
    );
  } else {
    const weakestTopics = data.topics.areasForImprovement.slice(0, 2);

    weakestTopics.forEach((topic) => {
      recommendations.push(
        `Revise ${topic.topicName} and practise more questions on this topic.`,
      );
    });

    if (data.summary.overallPercentage !== null) {
      if (data.summary.overallPercentage < 50) {
        recommendations.push(
          "Review worked examples and foundational concepts before attempting timed assessments.",
        );
      } else if (data.summary.overallPercentage < 70) {
        recommendations.push(
          "Strengthen accuracy by reviewing incorrect answers and practising similar questions.",
        );
      } else {
        recommendations.push(
          "Maintain consistent practice and attempt more challenging questions to build confidence.",
        );
      }
    }

    if (recommendations.length === 0) {
      recommendations.push(
        "Continue practising consistently and review assessment feedback after each attempt.",
      );
    }
  }

  const gap = 8;
  let itemTop = layout.y;

  recommendations.forEach((recommendation, index) => {
    const lines = wrapText(
      recommendation,
      fonts.regular,
      8,
      CONTENT_WIDTH - 39,
    );

    const itemHeight = Math.max(24, lines.length * 11 + 12);

    ensureSpace(layout, itemHeight + 4, fonts);

    itemTop = layout.y;

    layout.page.drawCircle({
      x: MARGIN + 11,
      y: itemTop - 14,
      size: 8,
      color: COLORS.blueLight,
    });

    const number = String(index + 1);
    const numberWidth = fonts.bold.widthOfTextAtSize(number, 7);

    drawText(
      layout.page,
      number,
      MARGIN + 11 - numberWidth / 2,
      itemTop - 16.5,
      fonts.bold,
      7,
      COLORS.blue,
    );

    drawWrappedText(
      layout.page,
      recommendation,
      MARGIN + 27,
      itemTop - 7,
      CONTENT_WIDTH - 39,
      fonts.regular,
      8,
      COLORS.ink,
      11,
    );

    layout.y -= itemHeight + gap;
  });

  layout.y -= 5;
}

function drawReportInformation(
  layout: Layout,
  data: ProgressReportData,
  fonts: Fonts,
): void {
  ensureSpace(layout, 57, fonts);

  drawSectionHeading(layout, fonts, "Report information");

  drawText(
    layout.page,
    `Report generated: ${formatDate(data.generatedAt)}`,
    MARGIN,
    layout.y - 2,
    fonts.regular,
    7,
    COLORS.muted,
  );

  drawText(
    layout.page,
    `Reporting timezone: ${data.period.timeZone}`,
    MARGIN,
    layout.y - 14,
    fonts.regular,
    7,
    COLORS.muted,
  );

  drawText(
    layout.page,
    "This report reflects assessment records available when it was generated.",
    MARGIN,
    layout.y - 26,
    fonts.regular,
    7,
    COLORS.muted,
  );

  layout.y -= 39;
}

function drawFooters(
  pages: PDFPage[],
  fonts: Fonts,
): void {
  pages.forEach((page, index) => {
    page.drawLine({
      start: { x: MARGIN, y: MARGIN + 23 },
      end: { x: PAGE_WIDTH - MARGIN, y: MARGIN + 23 },
      thickness: 0.7,
      color: COLORS.border,
    });

    drawText(
      page,
      "MATHBRIDGE ACADEMY",
      MARGIN,
      MARGIN + 9,
      fonts.bold,
      7,
      COLORS.navy,
    );

    drawText(
      page,
      "LEARN • PRACTISE • IMPROVE",
      MARGIN + 110,
      MARGIN + 9,
      fonts.regular,
      6.5,
      COLORS.muted,
    );

    const pageLabel = `Page ${index + 1} of ${pages.length}`;
    const labelWidth = fonts.regular.widthOfTextAtSize(
      pageLabel,
      7,
    );

    drawText(
      page,
      pageLabel,
      PAGE_WIDTH - MARGIN - labelWidth,
      MARGIN + 9,
      fonts.regular,
      7,
      COLORS.muted,
    );
  });
}

export async function generateProgressReportPdf(
  data: ProgressReportData,
): Promise<Uint8Array> {
  const document = await PDFDocument.create();

  document.setTitle(
    `${data.learner.fullName} - Mathematics Progress Report`,
  );
  document.setAuthor("MathBridge Academy");
  document.setSubject(
    `${data.period.type} learner progress report`,
  );
  document.setCreator("MathBridge Academy");
  document.setProducer("MathBridge Academy");

  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);

  const fonts: Fonts = {
    regular,
    bold,
  };

  const firstPage = document.addPage([
    PAGE_WIDTH,
    PAGE_HEIGHT,
  ]);

  const layout: Layout = {
    page: firstPage,
    y: drawFirstPageHeader(firstPage, data, fonts),
  };

  drawLearnerPanel(layout, data, fonts);
  drawSummaryCards(layout, data, fonts);

  if (data.summary.activityStatus === "no_activity") {
    drawNoActivity(layout, fonts);
  } else {
    drawPerformanceTrend(layout, data, fonts);
    drawHighlights(layout, data, fonts);
  }

  drawAssessmentsTable(layout, data, fonts);

  if (data.topics.available) {
    drawTopicTable(
      layout,
      fonts,
      "Topic strengths",
      data.topics.strengths,
      COLORS.green,
    );

    drawTopicTable(
      layout,
      fonts,
      "Areas for improvement",
      data.topics.areasForImprovement,
      COLORS.gold,
    );
  } else {
    drawSectionHeading(
      layout,
      fonts,
      "Topic performance",
    );

    drawEmptyState(
      layout,
      fonts,
      "Topic-level analysis is unavailable for some or all assessment records in this reporting period.",
    );
  }

  drawRecommendations(layout, data, fonts);
  drawReportInformation(layout, data, fonts);

  drawFooters(document.getPages(), fonts);

  return document.save();
}