
"use client";

import { useEffect } from "react";
import {
  AlertCircle,
  ExternalLink,
  FileText,
  LoaderCircle,
  X,
} from "lucide-react";

type PdfPreviewModalProps = {
  open: boolean;
  title: string;
  learnerName: string;
  periodLabel: string;
  pdfUrl: string | null;
  loading: boolean;
  error: string;
  onClose: () => void;
};

export default function PdfPreviewModal({
  open,
  title,
  learnerName,
  periodLabel,
  pdfUrl,
  loading,
  error,
  onClose,
}: PdfPreviewModalProps) {
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-0 backdrop-blur-sm sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdf-preview-title"
        className="flex h-full w-full max-w-7xl flex-col overflow-hidden bg-white shadow-2xl sm:h-[94vh] sm:rounded-2xl"
      >
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 sm:flex">
              <FileText className="h-5 w-5" />
            </div>

            <div className="min-w-0">
              <h2
                id="pdf-preview-title"
                className="truncate text-sm font-semibold text-slate-900 sm:text-base"
              >
                {title}
              </h2>

              <p className="mt-0.5 truncate text-xs text-slate-500">
                {learnerName} <span className="px-1">·</span> {periodLabel}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {pdfUrl && (
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <ExternalLink className="h-4 w-4" />
                <span className="hidden sm:inline">Open in new tab</span>
              </a>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close PDF preview"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        <div className="relative min-h-0 flex-1 bg-slate-100">
          {loading && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-100">
              <LoaderCircle className="h-8 w-8 animate-spin text-indigo-600" />
              <p className="text-sm font-medium text-slate-600">
                Preparing report preview...
              </p>
              <p className="text-xs text-slate-400">
                Securely retrieving the PDF
              </p>
            </div>
          )}

          {!loading && error && (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                <AlertCircle className="h-7 w-7" />
              </div>

              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Unable to preview this report
              </h3>

              <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
                {error}
              </p>
            </div>
          )}

          {!loading && !error && pdfUrl && (
            <iframe
              key={pdfUrl}
              src={pdfUrl}
              title={`Progress report for ${learnerName}`}
              className="h-full w-full border-0 bg-slate-200"
            />
          )}

          {!loading && !error && !pdfUrl && (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <FileText className="h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-700">
                No PDF is available to preview.
              </p>
            </div>
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
          <p className="text-xs text-slate-500">
            <span className="font-medium text-slate-700">
              MathBridge Academy
            </span>
            <span className="hidden sm:inline">
              {" "}· Confidential learner progress report
            </span>
          </p>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-2"
          >
            Close preview
          </button>
        </footer>
      </section>
    </div>
  );
}
