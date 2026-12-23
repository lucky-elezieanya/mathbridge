
"use client";
import PdfPreviewModal from "@/components/admin/progress-reports/PdfPreviewModal";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FileText,
  Loader2,
  Mail,
  MailCheck,
  MailX,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  Users,
} from "lucide-react";

type DeliveryStatus = "pending" | "sending" | "sent" | "failed";

type ReportStatus =
  | "generated"
  | "no_activity"
  | "sent"
  | "failed";

type ReportData = {
  schemaVersion: 1;
  learner: {
    id?: string;
    fullName: string;
    email: string | null;
    guardianName?: string | null;
    guardianEmail?: string | null;
  };
  class: {
    id: string;
    name: string;
    programmeName: string;
    classLevelName: string;
    subjectName: string;
  };
  period: {
    type: "weekly" | "monthly";
    start: string;
    end: string;
    timeZone: "Africa/Lagos";
  };
  summary: {
    activityStatus: "activity" | "no_activity";
    assessmentsCompleted: number;
    totalMarksEarned: number;
    totalMarksAvailable: number;
    overallPercentage: number | null;
    averageTimeSpentSeconds: number | null;
    bestAssessment: unknown;
    weakestAssessment: unknown;
    performanceChange: number | null;
  };
  assessments: unknown[];
  topics: {
    available: boolean;
    strengths: unknown[];
    areasForImprovement: unknown[];
  };
  generatedAt: string;
};

type Batch = {
  id: string;
  teachingClass: {
    id: string;
    name: string;
  };
  periodType: "weekly" | "monthly";
  periodStart: string;
  periodEnd: string;
  version: number;
  status: "generated" | "partially_sent" | "sent";
  learnerCount: number;
  generatedReportCount: number;
  noActivityCount: number;
  generatedAt: string;
  createdAt: string;
  updatedAt: string;
};

type Report = {
  id: string;
  learnerId: string;
  status: ReportStatus;
  reportData: ReportData;
  pdf: {
    storageProvider: string | null;
    storageBucket: string | null;
    storageKey: string | null;
    mimeType: string | null;
    fileSizeBytes: number | null;
    checksumSha256: string | null;
    available: boolean;
  };
  generatedAt: string;
  createdAt: string;
};

type Pagination = {
  page: number;
  pageSize: number;
  hasMore: boolean;
  nextPage: number | null;
};

type DeliveryEvent = {
  id: string;
  eventType: string;
  occurredAt: string;
  providerEventId: string | null;
  providerMessageId: string | null;
  message: string | null;
  failureReason: string | null;
  actorUserId: string | null;
  actor: {
    id: string;
    fullName: string;
  } | null;
};

type Delivery = {
  id: string;
  reportId: string;
  recipientEmail: string;
  status: DeliveryStatus;
  provider?: string | null;
  providerMessageId?: string | null;
  attemptCount: number;
  lastAttemptAt?: string | null;
  sentAt?: string | null;
  failureReason?: string | null;
  createdAt?: string;
  updatedAt?: string;
  events?: DeliveryEvent[];
};

type DeliveryCounts = {
  pending: number;
  sending: number;
  sent: number;
  failed: number;
};

type BatchResponse = {
  batch: Batch;
  reports: Report[];
  pagination: Pagination;
};

type DeliveryResponse = {
  totalReports: number;
  deliveryCount: number;
  missingDeliveryCount: number;
  statusCounts: DeliveryCounts;
  deliveries: Delivery[];
  eventCount: number;
};

type ApiMessage = {
  message?: string;
};

type SendResponse = {
  message: string;
  processedCount: number;
  sentCount: number;
  failedCount: number;
  uncertainCount: number;
  skippedCount: number;
  remainingPendingCount: number;
  hasMore: boolean;
  deliveryCounts: DeliveryCounts;
  batchStatus: Batch["status"];
};

const PAGE_SIZE = 20;
const MAX_SEND_ROUNDS = 50;

const RECOVERY_FAILURE_REASON =
  "The email sending operation exceeded the recovery timeout. Its delivery outcome is unknown. Check the Resend delivery history before retrying.";

function formatDate(
  value: string,
  includeTime = false,
): string {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    ...(includeTime ? { timeStyle: "short" as const } : {}),
    timeZone: "Africa/Lagos",
  }).format(date);
}

function formatPeriod(batch: Batch): string {
  const start = new Date(batch.periodStart);
  const end = new Date(
    new Date(batch.periodEnd).getTime() - 1,
  );

  const formatter = new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });

  return `${formatter.format(start)} – ${formatter.format(end)}`;
}

function formatPercentage(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return "—";
  }

  return `${value.toFixed(1)}%`;
}

function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) {
    return "—";
  }

  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getErrorMessage(
  error: unknown,
  fallback: string,
): string {
  return error instanceof Error ? error.message : fallback;
}

function StatusBadge({
  status,
}: {
  status: string;
}) {
  const styles: Record<string, string> = {
    generated: "bg-blue-50 text-blue-700 ring-blue-200",
    no_activity: "bg-amber-50 text-amber-700 ring-amber-200",
    pending: "bg-amber-50 text-amber-700 ring-amber-200",
    sending: "bg-blue-50 text-blue-700 ring-blue-200",
    sent: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    failed: "bg-red-50 text-red-700 ring-red-200",
    partially_sent: "bg-orange-50 text-orange-700 ring-orange-200",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${
        styles[status] ?? "bg-muted text-muted-foreground ring-border"
      }`}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}

function SummaryCard({
  label,
  value,
  icon: Icon,
  description,
}: {
  label: string;
  value: string | number;
  icon: typeof FileText;
  description?: string;
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">
          {label}
        </p>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition group-hover:bg-blue-50 group-hover:text-blue-700">
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
        {value}
      </p>

      {description && (
        <p className="mt-1 text-xs text-slate-500">
          {description}
        </p>
      )}
    </div>
  );
}

function getEventAppearance(eventType: string) {
  const type = eventType.toLowerCase();

  if (
    type.includes("delivered") ||
    type.includes("sent") ||
    type.includes("accepted")
  ) {
    return {
      icon: CheckCircle2,
      color: "text-emerald-700",
      background: "bg-emerald-50",
      border: "border-emerald-200",
      label: "Success",
    };
  }

  if (
    type.includes("failed") ||
    type.includes("bounced") ||
    type.includes("recovery")
  ) {
    return {
      icon: AlertCircle,
      color: "text-red-700",
      background: "bg-red-50",
      border: "border-red-200",
      label: "Attention",
    };
  }

  if (
    type.includes("uncertain") ||
    type.includes("unknown")
  ) {
    return {
      icon: ShieldAlert,
      color: "text-amber-800",
      background: "bg-amber-50",
      border: "border-amber-200",
      label: "Review",
    };
  }

  if (
    type.includes("retry") ||
    type.includes("pending")
  ) {
    return {
      icon: RotateCcw,
      color: "text-blue-700",
      background: "bg-blue-50",
      border: "border-blue-200",
      label: "Activity",
    };
  }

  return {
    icon: Mail,
    color: "text-slate-600",
    background: "bg-slate-100",
    border: "border-slate-200",
    label: "Event",
  };
}

function formatEventName(eventType: string) {
  return eventType
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function DeliveryTimeline({
  delivery,
}: {
  delivery: Delivery;
}) {
  const events = delivery.events ?? [];

  const copyReference = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard access may be unavailable in some browser contexts.
    }
  };

  if (events.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-400 shadow-sm">
          <Clock className="h-5 w-5" />
        </div>
        <p className="mt-3 text-sm font-semibold text-slate-800">
          No delivery activity yet
        </p>
        <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
          Events will appear here as this report moves through the email delivery process.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">
            Delivery activity
          </h4>
          <p className="mt-1 text-xs text-slate-500">
            Complete audit history for this learner&apos;s report.
          </p>
        </div>

        <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold tabular-nums text-slate-600">
          {events.length} {events.length === 1 ? "event" : "events"}
        </span>
      </div>

      <div className="relative space-y-0">
        {events.map((event, index) => {
          const appearance = getEventAppearance(event.eventType);
          const Icon = appearance.icon;
          const isLast = index === events.length - 1;

          return (
            <div
              key={event.id}
              className="relative flex gap-3 pb-6 last:pb-0"
            >
              {!isLast && (
                <div className="absolute bottom-0 left-4 top-9 w-px bg-slate-200" />
              )}

              <div
                className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${appearance.background}`}
              >
                <Icon className={`h-4 w-4 ${appearance.color}`} />
              </div>

              <div className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {formatEventName(event.eventType)}
                      </p>

                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${appearance.color} ${appearance.background} ${appearance.border}`}
                      >
                        {appearance.label}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-slate-500">
                      {formatDate(event.occurredAt, true)}
                    </p>
                  </div>
                </div>

                {event.message && (
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600">
                    {event.message}
                  </p>
                )}

                {event.failureReason && (
                  <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                    <p className="font-semibold">
                      Failure details
                    </p>
                    <p className="mt-1 break-words leading-relaxed">
                      {event.failureReason}
                    </p>
                  </div>
                )}

                {(event.providerEventId ||
                  event.providerMessageId ||
                  event.actor) && (
                  <div className="mt-3 space-y-3 border-t border-slate-200 pt-3">
                    {event.providerMessageId && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            Provider message ID
                          </p>
                          <p className="mt-1 break-all font-mono text-xs text-slate-700">
                            {event.providerMessageId}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            void copyReference(event.providerMessageId!)
                          }
                          title="Copy provider message ID"
                          aria-label="Copy provider message ID"
                          className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    {event.providerEventId && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            Provider event ID
                          </p>
                          <p className="mt-1 break-all font-mono text-xs text-slate-700">
                            {event.providerEventId}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            void copyReference(event.providerEventId!)
                          }
                          title="Copy provider event ID"
                          aria-label="Copy provider event ID"
                          className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    {event.actor && (
                      <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-2">
                        <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <p className="text-xs text-slate-600">
                          Action performed by:{" "}
                          <span className="font-semibold text-slate-900">
                            {event.actor.fullName}
                          </span>
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ProgressReportsBatchClient({
  batchId,
}: {
  batchId: string;
}) {
  const [batch, setBatch] = useState<Batch | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    pageSize: PAGE_SIZE,
    hasMore: false,
    nextPage: null,
  });

  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [deliveryCounts, setDeliveryCounts] =
    useState<DeliveryCounts>({
      pending: 0,
      sending: 0,
      sent: 0,
      failed: 0,
    });
  const [missingDeliveryCount, setMissingDeliveryCount] =
    useState(0);
  const [deliveryPrepared, setDeliveryPrepared] = useState(false);

  const [loading, setLoading] = useState(true);
  const [deliveryLoading, setDeliveryLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [action, setAction] = useState<
    | "pdf"
    | "prepare"
    | "send"
    | "retry"
    | "retry-uncertain"
    | "recover"
    | "download"
    | null
  >(null);

  const [previewReport, setPreviewReport] = useState<Report | null>(null);
const [previewUrl, setPreviewUrl] = useState<string | null>(null);
const [previewLoading, setPreviewLoading] = useState(false);
const [previewError, setPreviewError] = useState("");

  const [busyReportId, setBusyReportId] = useState<string | null>(
    null,
  );
  const [busyDeliveryId, setBusyDeliveryId] = useState<string | null>(
    null,
  );
  const [page, setPage] = useState(1);
  const [expandedDeliveryIds, setExpandedDeliveryIds] =
    useState<string[]>([]);

  const deliveryByReportId = useMemo(
    () =>
      new Map(
        deliveries.map((delivery) => [
          delivery.reportId,
          delivery,
        ]),
      ),
    [deliveries],
  );

  const ordinaryFailedDeliveries = useMemo(
    () =>
      deliveries.filter(
        (delivery) =>
          delivery.status === "failed" &&
          delivery.failureReason !== RECOVERY_FAILURE_REASON,
      ),
    [deliveries],
  );

  const uncertainFailedDeliveries = useMemo(
    () =>
      deliveries.filter(
        (delivery) =>
          delivery.status === "failed" &&
          delivery.failureReason === RECOVERY_FAILURE_REASON,
      ),
    [deliveries],
  );

  const loadBatch = useCallback(
    async (signal?: AbortSignal) => {
      const response = await fetch(
        `/api/admin/progress-reports/${batchId}?page=${page}&pageSize=${PAGE_SIZE}`,
        {
          cache: "no-store",
          signal,
        },
      );

      const data = (await response.json()) as
        | BatchResponse
        | ApiMessage;

      if (!response.ok) {
        throw new Error(
          "message" in data && data.message
            ? data.message
            : "Unable to load progress report batch.",
        );
      }

      const result = data as BatchResponse;

      setBatch(result.batch);
      setReports(result.reports);
      setPagination(result.pagination);
    },
    [batchId, page],
  );

  const loadDeliveries = useCallback(
    async (signal?: AbortSignal) => {
      setDeliveryLoading(true);

      try {
        const response = await fetch(
          `/api/admin/progress-reports/${batchId}/deliveries`,
          {
            cache: "no-store",
            signal,
          },
        );

        const data = (await response.json()) as
          | DeliveryResponse
          | ApiMessage;

        if (!response.ok) {
          throw new Error(
            "message" in data && data.message
              ? data.message
              : "Unable to load delivery statuses.",
          );
        }

        const result = data as DeliveryResponse;

        setDeliveries(result.deliveries);
        setDeliveryCounts(result.statusCounts);
        setMissingDeliveryCount(result.missingDeliveryCount);
        setDeliveryPrepared(
          result.deliveryCount === result.totalReports &&
            result.missingDeliveryCount === 0,
        );
      } finally {
        setDeliveryLoading(false);
      }
    },
    [batchId],
  );

  const toggleDeliveryTimeline = useCallback(
    (deliveryId: string) => {
      setExpandedDeliveryIds((current) =>
        current.includes(deliveryId)
          ? current.filter((id) => id !== deliveryId)
          : [...current, deliveryId],
      );
    },
    [],
  );

  const refreshAll = useCallback(async () => {
    setActionError("");
    setNotice("");

    const controller = new AbortController();

    try {
      await Promise.all([
        loadBatch(controller.signal),
        loadDeliveries(controller.signal),
      ]);
    } catch (error) {
      if (!controller.signal.aborted) {
        setPageError(
          getErrorMessage(
            error,
            "Unable to refresh progress reports.",
          ),
        );
      }
    }
  }, [loadBatch, loadDeliveries]);

  useEffect(() => {
    const controller = new AbortController();

    const fetchData = async () => {
      setLoading(true);
      setPageError("");

      try {
        await Promise.all([
          loadBatch(controller.signal),
          loadDeliveries(controller.signal),
        ]);
      } catch (error) {
        if (!controller.signal.aborted) {
          setPageError(
            getErrorMessage(
              error,
              "Unable to load progress reports.",
            ),
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void fetchData();

    return () => controller.abort();
  }, [loadBatch, loadDeliveries]);

  const runAction = useCallback(
    async (
      name: NonNullable<typeof action>,
      operation: () => Promise<void>,
    ) => {
      setAction(name);
      setActionError("");
      setNotice("");

      try {
        await operation();
      } catch (error) {
        setActionError(
          getErrorMessage(error, "The operation could not be completed."),
        );
      } finally {
        setAction(null);
      }
    },
    [],
  );

  const generatePdfs = useCallback(async () => {
    await runAction("pdf", async () => {
      const response = await fetch(
        `/api/admin/progress-reports/${batchId}/pdf`,
        {
          method: "POST",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to generate report PDFs.",
        );
      }

      const summary = data.summary as {
        total: number;
        generated: number;
        failed: number;
      };

      setNotice(
        `PDF generation completed: ${summary.generated} generated, ${summary.failed} failed out of ${summary.total}.`,
      );

      await loadBatch();
    });
  }, [batchId, loadBatch, runAction]);

  const prepareDeliveries = useCallback(async () => {
    await runAction("prepare", async () => {
      const response = await fetch(
        `/api/admin/progress-reports/${batchId}/deliveries`,
        {
          method: "POST",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        const invalidCount =
          typeof data.invalidReportCount === "number"
            ? ` ${data.invalidReportCount} report(s) have invalid email addresses.`
            : "";

        throw new Error(
          `${data.message || "Unable to prepare deliveries."}${invalidCount}`,
        );
      }

      setNotice(
        data.createdCount > 0
          ? `${data.createdCount} delivery records prepared successfully.`
          : "Delivery records were already prepared.",
      );

      await loadDeliveries();
    });
  }, [batchId, loadDeliveries, runAction]);

  const sendReports = useCallback(async () => {
    if (!deliveryPrepared) {
      setActionError("Prepare deliveries before sending reports.");
      return;
    }

    if (deliveryCounts.pending === 0) {
      setActionError("There are no pending deliveries to send.");
      return;
    }

    const confirmed = window.confirm(
      `Send progress report emails to ${deliveryCounts.pending} pending recipient(s)? This action will send real emails.`,
    );

    if (!confirmed) {
      return;
    }

    await runAction("send", async () => {
      let totalSent = 0;
      let totalFailed = 0;
      let totalUncertain = 0;
      let totalSkipped = 0;
      let stoppedReason = "";

      for (let round = 0; round < MAX_SEND_ROUNDS; round += 1) {
        const response = await fetch(
          `/api/admin/progress-reports/${batchId}/send`,
          {
            method: "POST",
          },
        );

        const data = (await response.json()) as
          | SendResponse
          | ApiMessage;

        if (!response.ok) {
          throw new Error(
            "message" in data && data.message
              ? data.message
              : "Unable to send progress report emails.",
          );
        }

        const result = data as SendResponse;

        totalSent += result.sentCount;
        totalFailed += result.failedCount;
        totalUncertain += result.uncertainCount;
        totalSkipped += result.skippedCount;

        if (result.uncertainCount > 0) {
          stoppedReason =
            "Sending stopped because one or more email outcomes are uncertain. Review Resend delivery history before retrying.";
          break;
        }

        if (result.skippedCount > 0) {
          stoppedReason =
            "Sending stopped because some deliveries were skipped, possibly due to another concurrent request. Refresh delivery statuses before continuing.";
          break;
        }

        if (result.remainingPendingCount === 0) {
          break;
        }

        if (!result.hasMore) {
          break;
        }

        if (round === MAX_SEND_ROUNDS - 1) {
          stoppedReason =
            "The safety limit was reached. Some pending deliveries may remain.";
        }
      }

      await Promise.all([loadDeliveries(), loadBatch()]);

      setNotice(
        `Sending finished. Sent: ${totalSent}. Failed: ${totalFailed}. Uncertain: ${totalUncertain}. Skipped: ${totalSkipped}.${stoppedReason ? ` ${stoppedReason}` : ""}`,
      );
    });
  }, [
    batchId,
    deliveryCounts.pending,
    deliveryPrepared,
    loadBatch,
    loadDeliveries,
    runAction,
  ]);

  const retryFailed = useCallback(async () => {
    const ordinaryFailedCount = ordinaryFailedDeliveries.length;

    if (ordinaryFailedCount === 0) {
      setActionError(
        "There are no ordinary failed deliveries to retry. Uncertain deliveries require individual review.",
      );
      return;
    }

    const confirmed = window.confirm(
      `Return ${ordinaryFailedCount} confirmed failed delivery(s) to the pending queue? Recovery-flagged deliveries with unknown outcomes will not be retried. This does not send emails yet.`,
    );

    if (!confirmed) {
      return;
    }

    await runAction("retry", async () => {
      const response = await fetch(
        `/api/admin/progress-reports/${batchId}/retry`,
        {
          method: "POST",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retry failed deliveries.",
        );
      }

      setNotice(
        `${data.retriedCount} ordinary failed delivery(s) returned to the pending queue. ${data.uncertainDeliveryCount ?? 0} uncertain delivery(s) remain blocked pending individual review. Use Send Reports to send the pending deliveries.`,
      );

      await Promise.all([loadDeliveries(), loadBatch()]);
    });
  }, [
    batchId,
    ordinaryFailedDeliveries.length,
    loadBatch,
    loadDeliveries,
    runAction,
  ]);

  const authorizeUncertainRetry = useCallback(
    async (delivery: Delivery) => {
      if (
        delivery.status !== "failed" ||
        delivery.failureReason !== RECOVERY_FAILURE_REASON
      ) {
        setActionError(
          "This delivery is no longer marked as an uncertain recovery failure. Refresh the delivery records.",
        );
        return;
      }

      const confirmed = window.confirm(
        `Before continuing, check this recipient's delivery history in Resend. Have you verified that Resend did not accept or send this email to ${delivery.recipientEmail}?\n\nOnly choose OK if you have verified that no email was accepted. If the outcome is still uncertain, choose Cancel and do not retry.`,
      );

      if (!confirmed) {
        return;
      }

      await runAction("retry-uncertain", async () => {
        setBusyDeliveryId(delivery.id);

        try {
          const response = await fetch(
            `/api/admin/progress-reports/${batchId}/retry-uncertain`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                deliveryId: delivery.id,
                confirmation:
                  "resend_history_checked_and_no_email_was_accepted",
              }),
            },
          );

          const data = await response.json();

          if (!response.ok) {
            throw new Error(
              data.message ||
                "Unable to authorize this uncertain delivery retry.",
            );
          }

          setNotice(
            `Retry authorized for ${delivery.recipientEmail}. The delivery is pending; no email has been sent yet. Use Send Reports to process it.`,
          );

          await Promise.all([loadDeliveries(), loadBatch()]);
        } finally {
          setBusyDeliveryId(null);
        }
      });
    },
    [batchId, loadBatch, loadDeliveries, runAction],
  );

  const recoverStale = useCallback(async () => {
    const confirmed = window.confirm(
      "Check for email operations that have remained in the sending state for more than 15 minutes? Their outcomes will be marked for review, not automatically resent.",
    );

    if (!confirmed) {
      return;
    }

    await runAction("recover", async () => {
      const response = await fetch(
        `/api/admin/progress-reports/${batchId}/recover`,
        {
          method: "POST",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to recover stale deliveries.",
        );
      }

      setNotice(
        `${data.recoveredCount} stale delivery(s) flagged for administrator review.${data.hasMore ? " More stale deliveries remain; run recovery again." : ""}`,
      );

      await Promise.all([loadDeliveries(), loadBatch()]);
    });
  }, [batchId, loadBatch, loadDeliveries, runAction]);

const closePdfPreview = useCallback(() => {
  setPreviewReport(null);
  setPreviewUrl(null);
  setPreviewLoading(false);
  setPreviewError("");
}, []);

const openPdf = useCallback(
  async (report: Report) => {
    setPreviewReport(report);
    setPreviewUrl(null);
    setPreviewError("");
    setPreviewLoading(true);

    await runAction("download", async () => {
      setBusyReportId(report.id);

      try {
        const response = await fetch(
          `/api/admin/progress-reports/${batchId}/pdf/${report.id}`,
          {
            cache: "no-store",
          },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to create PDF preview link.",
          );
        }

        if (typeof data.downloadUrl !== "string") {
          throw new Error("The PDF download URL is unavailable.");
        }

        setPreviewUrl(data.downloadUrl);
      } catch (error) {
        const message = getErrorMessage(
          error,
          "Unable to load this PDF report.",
        );

        setPreviewError(message);
        throw error;
      } finally {
        setPreviewLoading(false);
        setBusyReportId(null);
      }
    });
  },
  [batchId, runAction],
);

  const isBusy = action !== null;

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        <div className="h-8 w-72 animate-pulse rounded-lg bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-2xl bg-slate-100"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
      </div>
    );
  }

  if (pageError && !batch) {
    return (
      <div className="mx-auto max-w-4xl p-4 sm:p-6">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h2 className="font-semibold">
                Unable to load progress report batch
              </h2>
              <p className="mt-1 text-sm">{pageError}</p>
              <button
                type="button"
                onClick={() => void refreshAll()}
                className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-800"
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!batch) {
    return null;
  }

  const totalReports = batch.learnerCount;
  const hasMissingDeliveries = missingDeliveryCount > 0;
  const hasSendingDeliveries = deliveryCounts.sending > 0;
  const hasUncertainFailedDeliveries =
    uncertainFailedDeliveries.length > 0;

  return (
    <>
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50">
      <div className="mx-auto w-full max-w-7xl space-y-7 p-4 pb-12 sm:p-6 lg:p-8">
        <header className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <Link
              href="/admin/progress-reports"
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-blue-700"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Progress Reports
            </Link>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                REPORT MANAGEMENT
              </span>
              <span className="text-xs text-slate-400">
                Batch version {batch.version}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Review Progress Reports
            </h1>

            <p className="mt-2 text-sm text-slate-600">
              {batch.teachingClass.name} ·{" "}
              {batch.periodType === "weekly" ? "Weekly" : "Monthly"}{" "}
              report · {formatPeriod(batch)}
            </p>

            <p className="mt-1 text-xs text-slate-400">
              Generated {formatDate(batch.generatedAt, true)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void refreshAll()}
            disabled={isBusy || loading || deliveryLoading}
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50 lg:self-center"
          >
            <RefreshCw
              className={`h-4 w-4 ${
                deliveryLoading ? "animate-spin" : ""
              }`}
            />
            Refresh
          </button>
        </header>

        {pageError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {pageError}
          </div>
        )}

        {actionError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {actionError}
          </div>
        )}

        {notice && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            {notice}
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Learner reports"
            value={totalReports}
            icon={Users}
            description="Reports in this batch"
          />
          <SummaryCard
            label="PDF reports"
            value={reports.filter((report) => report.pdf.available).length}
            icon={FileText}
            description="Available on this page"
          />
          <SummaryCard
            label="No activity"
            value={batch.noActivityCount}
            icon={Clock}
            description="Learners without completed assessments"
          />
          <SummaryCard
            label="Batch status"
            value={batch.status.replaceAll("_", " ")}
            icon={MailCheck}
            description="Email delivery status"
          />
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold text-slate-900">
                  PDF reports
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Generate or regenerate PDFs from the immutable report snapshots.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void generatePdfs()}
              disabled={isBusy || reports.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {action === "pdf" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
              Generate PDFs
            </button>
          </div>

          <p className="px-5 py-3 text-xs text-slate-500">
            Generating PDFs does not send emails or change delivery statuses.
          </p>
        </section>

        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold text-slate-900">
                  Email delivery management
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Review recipients, prepare deliveries, and explicitly control sending.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void prepareDeliveries()}
                disabled={isBusy || reports.length === 0}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                {action === "prepare" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Mail className="h-4 w-4" />
                )}
                Prepare deliveries
              </button>

              <button
                type="button"
                onClick={() => void sendReports()}
                disabled={
                  isBusy ||
                  deliveryLoading ||
                  !deliveryPrepared ||
                  hasMissingDeliveries ||
                  deliveryCounts.pending === 0
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {action === "send" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Send Reports
              </button>
            </div>
          </div>

          {deliveryLoading ? (
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading delivery statuses...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <SummaryCard
                  label="Pending"
                  value={deliveryCounts.pending}
                  icon={Clock}
                />
                <SummaryCard
                  label="Sending"
                  value={deliveryCounts.sending}
                  icon={Mail}
                />
                <SummaryCard
                  label="Sent"
                  value={deliveryCounts.sent}
                  icon={CheckCircle2}
                />
                <SummaryCard
                  label="Failed"
                  value={deliveryCounts.failed}
                  icon={MailX}
                />
              </div>

              {hasMissingDeliveries && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">
                      Delivery preparation required
                    </p>
                    <p className="mt-1 text-xs leading-relaxed">
                      {missingDeliveryCount} report(s) do not yet have delivery records. Use Prepare deliveries before sending.
                    </p>
                  </div>
                </div>
              )}

              {hasSendingDeliveries && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">
                      Delivery operations in progress
                    </p>
                    <p className="mt-1 text-xs leading-relaxed">
                      {deliveryCounts.sending} delivery(s) are currently in the sending state. Their final outcome may not yet be known. Use recovery to flag stale operations for review.
                    </p>
                  </div>
                </div>
              )}

              {hasUncertainFailedDeliveries && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <p className="font-semibold">
                      {uncertainFailedDeliveries.length} uncertain delivery(s) require reconciliation.
                    </p>
                    <p className="mt-1 text-xs leading-relaxed">
                      Check each recipient in Resend. Do not authorize a retry unless you verify that the email was not accepted. These deliveries are excluded from Retry failed.
                    </p>
                  </div>
                </div>
              )}

              {deliveryCounts.failed > 0 && (
                <div className="flex flex-col gap-4 rounded-xl border border-red-200 bg-red-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3 text-sm text-red-900">
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                    <div>
                      <p className="font-semibold">
                        {deliveryCounts.failed} failed delivery(s)
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-red-800">
                        {ordinaryFailedDeliveries.length} ordinary failure(s) can be retried together. {uncertainFailedDeliveries.length} recovery-flagged delivery(s) require individual Resend-history verification.
                      </p>
                    </div>
                  </div>

                  {ordinaryFailedDeliveries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void retryFailed()}
                      disabled={isBusy}
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                    >
                      {action === "retry" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RotateCcw className="h-4 w-4" />
                      )}
                      Retry ordinary failures ({ordinaryFailedDeliveries.length})
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Stale delivery recovery
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Flags operations stuck in sending for more than 15 minutes. It never resends automatically.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void recoverStale()}
                  disabled={isBusy || deliveryCounts.sending === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  {action === "recover" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Check stale deliveries
                </button>
              </div>
            </>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-2 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <Users className="h-4 w-4" />
                </div>
                <h2 className="font-semibold text-slate-900">
                  Learner reports
                </h2>
              </div>
              <p className="mt-2 text-sm text-slate-500">
                Review each report, PDF availability, recipient and delivery state.
              </p>
            </div>

            <p className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
              Page {pagination.page}
            </p>
          </div>

          {reports.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <FileText className="h-7 w-7" />
              </div>
              <p className="mt-4 font-semibold text-slate-900">
                No reports found
              </p>
              <p className="mt-1 text-sm text-slate-500">
                This batch does not contain any learner reports.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {reports.map((report) => {
                const data = report.reportData;
                const delivery = deliveryByReportId.get(report.id);
                const pdfBusy =
                  action === "download" &&
                  busyReportId === report.id;
                const isUncertainDelivery =
                  delivery?.status === "failed" &&
                  delivery.failureReason === RECOVERY_FAILURE_REASON;
                const uncertainRetryBusy =
                  action === "retry-uncertain" &&
                  busyDeliveryId === delivery?.id;
                const timelineExpanded = delivery
                  ? expandedDeliveryIds.includes(delivery.id)
                  : false;

                return (
                  <article
                    key={report.id}
                    className="space-y-4 p-5 transition-colors hover:bg-slate-50/60 sm:p-6"
                  >
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold tracking-tight text-slate-900">
                            {data.learner.fullName}
                          </h3>
                          <StatusBadge status={report.status} />
                          {delivery && (
                            <StatusBadge status={delivery.status} />
                          )}
                        </div>

                        <p className="mt-1.5 break-all text-sm text-slate-500">
                          {delivery?.recipientEmail ??
                            data.learner.email ??
                            "No email address"}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1.5">
                            <FileText className="h-3.5 w-3.5" />
                            {data.summary.assessmentsCompleted} assessment(s)
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {formatPercentage(
                              data.summary.overallPercentage,
                            )}{" "}
                            overall
                          </span>
                          <span className="font-medium tabular-nums text-slate-700">
                            {data.summary.totalMarksEarned} /{" "}
                            {data.summary.totalMarksAvailable} marks
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {report.pdf.available ? (
                          <button
                            type="button"
                            onClick={() => void openPdf(report)}
                            disabled={isBusy}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
                          >
                                              {pdfBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                  Preview PDF
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2.5 text-xs font-medium text-slate-500">
                            <FileText className="h-4 w-4" />
                            PDF unavailable
                          </span>
                        )}

                        {isUncertainDelivery && delivery && (
                          <button
                            type="button"
                            onClick={() =>
                              void authorizeUncertainRetry(delivery)
                            }
                            disabled={isBusy}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm font-semibold text-amber-900 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {uncertainRetryBusy ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <ShieldAlert className="h-4 w-4" />
                            )}
                            Review and authorize retry
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          Activity
                        </p>
                        <p className="mt-1.5 text-sm font-semibold capitalize text-slate-800">
                          {data.summary.activityStatus.replaceAll("_", " ")}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          PDF size
                        </p>
                        <p className="mt-1.5 text-sm font-semibold text-slate-800">
                          {formatBytes(report.pdf.fileSizeBytes)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          Email attempts
                        </p>
                        <p className="mt-1.5 text-sm font-semibold text-slate-800">
                          {delivery?.attemptCount ?? 0}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          Last email attempt
                        </p>
                        <p className="mt-1.5 text-sm font-semibold text-slate-800">
                          {delivery?.lastAttemptAt
                            ? formatDate(delivery.lastAttemptAt, true)
                            : "Not attempted"}
                        </p>
                      </div>
                    </div>

                    {delivery?.status === "sent" && delivery.sentAt && (
                      <p className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                        <MailCheck className="h-4 w-4" />
                        Email accepted/delivered according to recorded provider event on{" "}
                        {formatDate(delivery.sentAt, true)}.
                      </p>
                    )}

                    {delivery?.status === "failed" &&
                      delivery.failureReason && (
                        <div
                          className={`rounded-xl border p-4 text-xs ${
                            isUncertainDelivery
                              ? "border-amber-300 bg-amber-50 text-amber-950"
                              : "border-red-200 bg-red-50 text-red-800"
                          }`}
                        >
                          <p className="font-semibold">
                            {isUncertainDelivery
                              ? "Unknown email outcome — administrator review required"
                              : "Delivery failure reason"}
                          </p>
                          <p className="mt-1.5 break-words leading-relaxed">
                            {delivery.failureReason}
                          </p>
                          {isUncertainDelivery && (
                            <p className="mt-2 font-medium leading-relaxed">
                              Check this delivery in Resend before using Review and authorize retry. If Resend accepted the email, refresh this page and do not retry.
                            </p>
                          )}
                        </div>
                      )}

                    {delivery?.status === "sending" && (
                      <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-800">
                        <ShieldAlert className="h-4 w-4" />
                        Delivery is still being processed. Do not retry until its outcome is reconciled.
                      </p>
                    )}

                    {delivery && (
                      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                        <button
                          type="button"
                          onClick={() => toggleDeliveryTimeline(delivery.id)}
                          aria-expanded={timelineExpanded}
                          className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-slate-50"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                              <Clock className="h-5 w-5" />
                            </div>

                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900">
                                Email activity history
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                {delivery.events?.length ?? 0} recorded event(s)
                                {" · "}
                                {delivery.attemptCount} email attempt(s)
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className="hidden text-xs font-semibold text-slate-500 sm:inline">
                              {timelineExpanded ? "Hide history" : "View history"}
                            </span>

                            <ChevronDown
                              className={`h-4 w-4 text-slate-500 transition-transform ${
                                timelineExpanded ? "rotate-180" : ""
                              }`}
                            />
                          </div>
                        </button>

                        {timelineExpanded && (
                          <div className="border-t border-slate-100 bg-slate-50/60 p-3 sm:p-4">
                            <DeliveryTimeline delivery={delivery} />
                          </div>
                        )}
                      </div>
                    )}

                    {!delivery && (
                      <p className="flex items-center gap-2 text-xs font-medium text-amber-700">
                        <AlertCircle className="h-4 w-4" />
                        Delivery record has not been prepared.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 p-4">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || isBusy}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>

            <span className="text-xs font-medium text-slate-500">
              Page {pagination.page}
            </span>

            <button
              type="button"
              onClick={() => {
                if (pagination.nextPage) {
                  setPage(pagination.nextPage);
                }
              }}
              disabled={!pagination.hasMore || isBusy}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>
    </div>
      <PdfPreviewModal
        open={previewReport !== null}
        title="Learner progress report"
        learnerName={
          previewReport?.reportData.learner.fullName ?? ""
        }
        periodLabel={batch ? formatPeriod(batch) : ""}
        pdfUrl={previewUrl}
        loading={previewLoading}
        error={previewError}
        onClose={closePdfPreview}
      />
    
    </>
  );
}
