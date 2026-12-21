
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

const MARGIN = 44;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const COLORS = {
  navy: rgb(0.09, 0.16, 0.29),
  blue: rgb(0.13, 0.35, 0.68),
  lightBlue: rgb(0.91, 0.95, 0.99),
  text: rgb(0.16, 0.19, 0.24),
  muted: rgb(0.42, 0.46, 0.52),
  border: rgb(0.86, 0.88, 0.91),
  background: rgb(0.96, 0.97, 0.98),
  white: rgb(1, 1, 1),
  green: rgb(0.12, 0.43, 0.30),
  red: rgb(0.68, 0.23, 0.23),
};

type PdfContext = {
  document: PDFDocument;
  regular: PDFFont;
  bold: PDFFont;
  page: PDFPage;
  y: number;
  pages: PDFPage[];
};

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(date);
}

function formatPercentage(value: number | null): string {
  return value === null ? "N/A" : `${value.toFixed(1)}%`;
}

function formatNumber(value: number): string {
  return Number(value.toFixed(2)).toLocaleString("en-GB");
}

function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) {
    return "N/A";
  }

  const minutes = Math.round(seconds / 60);

  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return remainingMinutes > 0
    ? `${hours} hr ${remainingMinutes} min`
    : `${hours} hr`;
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const candidate = currentLine
      ? `${currentLine} ${word}`
      : word;

    if (
      currentLine &&
      font.widthOfTextAtSize(candidate, fontSize) > maxWidth
    ) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = candidate;
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines.length > 0 ? lines : [""];
}

function drawText(
  context: PdfContext,
  text: string,
  x: number,
  y: number,
  options?: {
    font?: PDFFont;
    size?: number;
    color?: ReturnType<typeof rgb>;
  },
): void {
  context.page.drawText(text, {
    x,
    y,
    size: options?.size ?? 9,
    font: options?.font ?? context.regular,
    color: options?.color ?? COLORS.text,
  });
}

function drawWrappedText(
  context: PdfContext,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  options?: {
    font?: PDFFont;
    size?: number;
    color?: ReturnType<typeof rgb>;
    lineHeight?: number;
  },
): number {
  const font = options?.font ?? context.regular;
  const size = options?.size ?? 9;
  const lineHeight = options?.lineHeight ?? size * 1.45;

  const lines = wrapText(text, font, size, maxWidth);

  for (const line of lines) {
    drawText(context, line, x, y, {
      font,
      size,
      color: options?.color,
    });

    y -= lineHeight;
  }

  return y;
}

function addPage(context: PdfContext): void {
  const page = context.document.addPage([
    PAGE_WIDTH,
    PAGE_HEIGHT,
  ]);

  context.page = page;
  context.pages.push(page);
  context.y = PAGE_HEIGHT - MARGIN;

  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - 94,
    width: PAGE_WIDTH,
    height: 94,
    color: COLORS.navy,
  });

  drawText(context, "MATHBRIDGE ACADEMY", MARGIN, PAGE_HEIGHT - 43, {
    font: context.bold,
    size: 15,
    color: COLORS.white,
  });

  drawText(
    context,
    "LEARN WITH CONFIDENCE. GROW WITH MATHEMATICS.",
    MARGIN,
    PAGE_HEIGHT - 61,
    {
      size: 7,
      color: COLORS.white,
    },
  );

  context.y = PAGE_HEIGHT - 118;
}

function ensureSpace(
  context: PdfContext,
  requiredHeight: number,
): void {
  if (context.y - requiredHeight < MARGIN + 20) {
    addPage(context);
  }
}

function drawSectionHeading(
  context: PdfContext,
  heading: string,
): void {
  ensureSpace(context, 34);

  context.y -= 5;

  drawText(context, heading.toUpperCase(), MARGIN, context.y, {
    font: context.bold,
    size: 10,
    color: COLORS.blue,
  });

  context.y -= 9;

  context.page.drawLine({
    start: { x: MARGIN, y: context.y },
    end: { x: PAGE_WIDTH - MARGIN, y: context.y },
    thickness: 0.7,
    color: COLORS.border,
  });

  context.y -= 17;
}

function drawLabelValue(
  context: PdfContext,
  label: string,
  value: string,
  x: number,
  y: number,
  width: number,
): void {
  drawText(context, label, x, y, {
    size: 7.5,
    color: COLORS.muted,
  });

  drawWrappedText(
    context,
    value,
    x,
    y - 15,
    width,
    {
      font: context.bold,
      size: 9,
      lineHeight: 12,
    },
  );
}

function drawSummaryCards(
  context: PdfContext,
  data: ProgressReportData,
): void {
  const summary = data.summary;
  const gap = 9;
  const cardWidth = (CONTENT_WIDTH - gap * 3) / 4;
  const cardHeight = 65;

  const cards = [
    {
      label: "ASSESSMENTS",
      value: String(summary.assessmentsCompleted),
    },
    {
      label: "OVERALL SCORE",
      value: formatPercentage(summary.overallPercentage),
    },
    {
      label: "MARKS EARNED",
      value: `${formatNumber(summary.totalMarksEarned)} / ${formatNumber(summary.totalMarksAvailable)}`,
    },
    {
      label: "AVG. TIME",
      value: formatDuration(summary.averageTimeSpentSeconds),
    },
  ];

  ensureSpace(context, cardHeight + 15);

  cards.forEach((card, index) => {
    const x = MARGIN + index * (cardWidth + gap);

    context.page.drawRectangle({
      x,
      y: context.y - cardHeight,
      width: cardWidth,
      height: cardHeight,
      color: COLORS.lightBlue,
      borderColor: COLORS.border,
      borderWidth: 0.5,
    });

    drawText(context, card.label, x + 9, context.y - 19, {
      size: 6.5,
      font: context.bold,
      color: COLORS.muted,
    });

    drawWrappedText(
      context,
      card.value,
      x + 9,
      context.y - 39,
      cardWidth - 18,
      {
        size: 11,
        font: context.bold,
        color: COLORS.navy,
        lineHeight: 13,
      },
    );
  });

  context.y -= cardHeight + 19;
}

function drawAssessmentTable(
  context: PdfContext,
  data: ProgressReportData,
): void {
  drawSectionHeading(context, "Assessment results");

  if (data.assessments.length === 0) {
    drawWrappedText(
      context,
      "No finalized assessment results were recorded for this reporting period.",
      MARGIN,
      context.y,
      CONTENT_WIDTH,
      { size: 9, color: COLORS.muted },
    );

    context.y -= 32;
    return;
  }

  const columns = {
    assessment: MARGIN + 7,
    date: MARGIN + 278,
    score: MARGIN + 375,
    percentage: MARGIN + 448,
  };

  const widths = {
    assessment: 255,
    date: 88,
    score: 65,
    percentage: 70,
  };

  const drawHeader = () => {
    ensureSpace(context, 30);

    context.page.drawRectangle({
      x: MARGIN,
      y: context.y - 20,
      width: CONTENT_WIDTH,
      height: 23,
      color: COLORS.background,
    });

    drawText(context, "ASSESSMENT", columns.assessment, context.y - 13, {
      size: 7,
      font: context.bold,
      color: COLORS.muted,
    });

    drawText(context, "DATE", columns.date, context.y - 13, {
      size: 7,
      font: context.bold,
      color: COLORS.muted,
    });

    drawText(context, "SCORE", columns.score, context.y - 13, {
      size: 7,
      font: context.bold,
      color: COLORS.muted,
    });

    drawText(
      context,
      "RESULT",
      columns.percentage,
      context.y - 13,
      {
        size: 7,
        font: context.bold,
        color: COLORS.muted,
      },
    );

    context.y -= 29;
  };

  drawHeader();

  for (const assessment of data.assessments) {
    const titleLines = wrapText(
      assessment.assessmentTitle,
      context.regular,
      8,
      widths.assessment,
    );

    const rowHeight = Math.max(25, titleLines.length * 11 + 12);

    ensureSpace(context, rowHeight + 5);

    if (context.y - rowHeight < MARGIN + 20) {
      addPage(context);
      drawHeader();
    }

    drawWrappedText(
      context,
      assessment.assessmentTitle,
      columns.assessment,
      context.y - 10,
      widths.assessment,
      { size: 8, lineHeight: 11 },
    );

    drawText(
      context,
      formatDate(assessment.completedAt),
      columns.date,
      context.y - 10,
      { size: 7.5 },
    );

    drawText(
      context,
      `${formatNumber(assessment.score)} / ${formatNumber(assessment.totalMarks)}`,
      columns.score,
      context.y - 10,
      { size: 7.5 },
    );

    drawText(
      context,
      formatPercentage(assessment.percentage),
      columns.percentage,
      context.y - 10,
      {
        size: 7.5,
        font: context.bold,
        color:
          assessment.percentage >= 50
            ? COLORS.green
            : COLORS.red,
      },
    );

    context.y -= rowHeight;

    context.page.drawLine({
      start: { x: MARGIN, y: context.y },
      end: { x: PAGE_WIDTH - MARGIN, y: context.y },
      thickness: 0.4,
      color: COLORS.border,
    });

    context.y -= 5;
  }

  context.y -= 10;
}

function drawTopicTable(
  context: PdfContext,
  heading: string,
  topics: ProgressReportData["topics"]["strengths"],
): void {
  drawSectionHeading(context, heading);

  if (topics.length === 0) {
    drawWrappedText(
      context,
      "There is not enough topic-level assessment data to display this analysis.",
      MARGIN,
      context.y,
      CONTENT_WIDTH,
      { size: 8.5, color: COLORS.muted },
    );

    context.y -= 30;
    return;
  }

  const nameWidth = 280;
  const questionsX = MARGIN + 300;
  const marksX = MARGIN + 365;
  const percentageX = MARGIN + 450;

  context.page.drawRectangle({
    x: MARGIN,
    y: context.y - 19,
    width: CONTENT_WIDTH,
    height: 22,
    color: COLORS.background,
  });

  drawText(context, "TOPIC", MARGIN + 7, context.y - 12, {
    size: 7,
    font: context.bold,
    color: COLORS.muted,
  });

  drawText(context, "QUESTIONS", questionsX, context.y - 12, {
    size: 7,
    font: context.bold,
    color: COLORS.muted,
  });

  drawText(context, "MARKS", marksX, context.y - 12, {
    size: 7,
    font: context.bold,
    color: COLORS.muted,
  });

  drawText(context, "RESULT", percentageX, context.y - 12, {
    size: 7,
    font: context.bold,
    color: COLORS.muted,
  });

  context.y -= 29;

  for (const topic of topics) {
    const lines = wrapText(
      topic.topicName,
      context.regular,
      8,
      nameWidth,
    );

    const rowHeight = Math.max(24, lines.length * 11 + 10);

    ensureSpace(context, rowHeight + 5);

    if (context.y - rowHeight < MARGIN + 20) {
      addPage(context);
    }

    drawWrappedText(
      context,
      topic.topicName,
      MARGIN + 7,
      context.y - 10,
      nameWidth,
      { size: 8, lineHeight: 11 },
    );

    drawText(
      context,
      String(topic.questionsAttempted),
      questionsX,
      context.y - 10,
      { size: 8 },
    );

    drawText(
      context,
      `${formatNumber(topic.marksEarned)} / ${formatNumber(topic.totalMarks)}`,
      marksX,
      context.y - 10,
      { size: 8 },
    );

    drawText(
      context,
      formatPercentage(topic.percentage),
      percentageX,
      context.y - 10,
      {
        size: 8,
        font: context.bold,
        color:
          topic.percentage >= 50
            ? COLORS.green
            : COLORS.red,
      },
    );

    context.y -= rowHeight;

    context.page.drawLine({
      start: { x: MARGIN, y: context.y },
      end: { x: PAGE_WIDTH - MARGIN, y: context.y },
      thickness: 0.4,
      color: COLORS.border,
    });

    context.y -= 5;
  }

  context.y -= 10;
}

function drawPerformanceHighlights(
  context: PdfContext,
  data: ProgressReportData,
): void {
  drawSectionHeading(context, "Performance highlights");

  const best = data.summary.bestAssessment;
  const weakest = data.summary.weakestAssessment;

  const drawHighlight = (
    label: string,
    assessment: typeof best,
  ) => {
    ensureSpace(context, 48);

    drawText(context, label, MARGIN, context.y, {
      size: 7.5,
      font: context.bold,
      color: COLORS.muted,
    });

    context.y -= 13;

    if (!assessment) {
      drawText(context, "Not available", MARGIN, context.y, {
        size: 8.5,
        color: COLORS.muted,
      });

      context.y -= 22;
      return;
    }

    context.y = drawWrappedText(
      context,
      `${assessment.assessmentTitle} — ${formatPercentage(assessment.percentage)}`,
      MARGIN,
      context.y,
      CONTENT_WIDTH,
      { size: 8.5, font: context.bold },
    );

    context.y -= 8;
  };

  drawHighlight("BEST ASSESSMENT", best);
  drawHighlight("AREA NEEDING MOST ATTENTION", weakest);

  const change = data.summary.performanceChange;

  if (change !== null) {
    ensureSpace(context, 25);

    const direction =
      change > 0
        ? "improved"
        : change < 0
          ? "declined"
          : "remained unchanged";

    drawWrappedText(
      context,
      `Performance ${direction} by ${Math.abs(change).toFixed(1)} percentage points between the first and last completed assessments of this period.`,
      MARGIN,
      context.y,
      CONTENT_WIDTH,
      { size: 8, color: COLORS.muted },
    );

    context.y -= 17;
  }
}

function drawNoActivityMessage(context: PdfContext): void {
  ensureSpace(context, 100);

  context.page.drawRectangle({
    x: MARGIN,
    y: context.y - 82,
    width: CONTENT_WIDTH,
    height: 82,
    color: COLORS.lightBlue,
    borderColor: COLORS.border,
    borderWidth: 0.6,
  });

  drawText(
    context,
    "NO ASSESSMENT ACTIVITY RECORDED",
    MARGIN + 14,
    context.y - 25,
    {
      size: 9,
      font: context.bold,
      color: COLORS.navy,
    },
  );

  drawWrappedText(
    context,
    "No finalized assessment results were recorded for this learner during the reporting period. Encourage regular practice and participation in upcoming assessments.",
    MARGIN + 14,
    context.y - 43,
    CONTENT_WIDTH - 28,
    {
      size: 8,
      color: COLORS.text,
      lineHeight: 12,
    },
  );

  context.y -= 100;
}

function drawFooter(context: PdfContext): void {
  context.pages.forEach((page, index) => {
    page.drawLine({
      start: { x: MARGIN, y: 31 },
      end: { x: PAGE_WIDTH - MARGIN, y: 31 },
      thickness: 0.5,
      color: COLORS.border,
    });

    page.drawText("MathBridge Academy | Learner Progress Report", {
      x: MARGIN,
      y: 19,
      size: 7,
      font: context.regular,
      color: COLORS.muted,
    });

    page.drawText(`Page ${index + 1} of ${context.pages.length}`, {
      x: PAGE_WIDTH - MARGIN - 65,
      y: 19,
      size: 7,
      font: context.regular,
      color: COLORS.muted,
    });
  });
}

export async function generateProgressReportPdf(
  data: ProgressReportData,
): Promise<Uint8Array> {
  if (data.schemaVersion !== 1) {
    throw new Error(
      `Unsupported progress report schema version: ${data.schemaVersion}`,
    );
  }

  const document = await PDFDocument.create();

  document.setTitle(
    `Progress Report - ${data.learner.fullName}`,
  );

  document.setAuthor("MathBridge Academy");
  document.setSubject(
    `${data.period.type} learner progress report`,
  );
  document.setCreator("MathBridge Academy");
  document.setProducer("MathBridge Academy");

  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);

  const context: PdfContext = {
    document,
    regular,
    bold,
    page: document.addPage([PAGE_WIDTH, PAGE_HEIGHT]),
    y: 0,
    pages: [],
  };

  document.removePage(0);
  addPage(context);

  drawText(
    context,
    "LEARNER PROGRESS REPORT",
    MARGIN,
    context.y,
    {
      size: 15,
      font: bold,
      color: COLORS.navy,
    },
  );

  context.y -= 27;

  drawLabelValue(
    context,
    "LEARNER",
    data.learner.fullName,
    MARGIN,
    context.y,
    230,
  );

  drawLabelValue(
    context,
    "CLASS",
    data.class.name,
    MARGIN + 255,
    context.y,
    220,
  );

  context.y -= 45;

  drawLabelValue(
    context,
    "PROGRAMME",
    data.class.programmeName,
    MARGIN,
    context.y,
    150,
  );

  drawLabelValue(
    context,
    "CLASS LEVEL",
    data.class.classLevelName,
    MARGIN + 170,
    context.y,
    130,
  );

  drawLabelValue(
    context,
    "SUBJECT",
    data.class.subjectName,
    MARGIN + 340,
    context.y,
    160,
  );

  context.y -= 45;

  drawLabelValue(
    context,
    "REPORTING PERIOD",
    `${formatDate(data.period.start)} – ${formatDate(data.period.end)}`,
    MARGIN,
    context.y,
    260,
  );

  drawLabelValue(
    context,
    "REPORT TYPE",
    data.period.type === "weekly" ? "Weekly report" : "Monthly report",
    MARGIN + 290,
    context.y,
    200,
  );

  context.y -= 48;

  drawSummaryCards(context, data);

  if (data.summary.activityStatus === "no_activity") {
    drawNoActivityMessage(context);
  } else {
    drawAssessmentTable(context, data);
    drawPerformanceHighlights(context, data);

    if (data.topics.available) {
      drawTopicTable(
        context,
        "Topic strengths",
        data.topics.strengths,
      );

      drawTopicTable(
        context,
        "Areas for improvement",
        data.topics.areasForImprovement,
      );
    } else {
      drawSectionHeading(context, "Topic analysis");

      drawWrappedText(
        context,
        "Topic-level analysis is unavailable for some or all assessment attempts in this reporting period.",
        MARGIN,
        context.y,
        CONTENT_WIDTH,
        { size: 8.5, color: COLORS.muted },
      );

      context.y -= 30;
    }
  }

  ensureSpace(context, 45);

  drawSectionHeading(context, "Report information");

  drawWrappedText(
    context,
    `This report was generated on ${formatDate(data.generatedAt)}. It reflects finalized assessment results recorded during the reporting period. Historical results in this report are preserved as a snapshot.`,
    MARGIN,
    context.y,
    CONTENT_WIDTH,
    {
      size: 7.5,
      color: COLORS.muted,
      lineHeight: 11,
    },
  );

  drawFooter(context);

  return document.save();
}
