
"use client";

import { useEffect, type ReactNode } from "react";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";

type DeleteConfirmationModalProps = {
  isOpen: boolean;
  title?: string;
  description?: string;
  itemName?: string;
  itemDetails?: ReactNode;
  warningMessage?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDeleting?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export default function DeleteConfirmationModal({
  isOpen,
  title = "Delete this item?",
  description = "Are you sure you want to delete this item? This action cannot be undone.",
  itemName,
  itemDetails,
  warningMessage,
  confirmLabel = "Yes, delete",
  cancelLabel = "Cancel",
  isDeleting = false,
  onConfirm,
  onClose,
}: DeleteConfirmationModalProps) {
  useEffect(() => {
    if (!isOpen || isDeleting) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isDeleting, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/50 p-4"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !isDeleting
        ) {
          onClose();
        }
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-confirmation-title"
        aria-describedby="delete-confirmation-description"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <AlertTriangle size={24} />
        </div>

        <h2
          id="delete-confirmation-title"
          className="mt-4 text-lg font-bold text-gray-900"
        >
          {title}
        </h2>

        <p
          id="delete-confirmation-description"
          className="mt-2 text-sm leading-6 text-gray-600"
        >
          {description}
        </p>

        {itemName && (
          <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-4">
            <p className="font-semibold text-gray-900">
              {itemName}
            </p>

            {itemDetails && (
              <div className="mt-1 text-xs text-gray-600">
                {itemDetails}
              </div>
            )}
          </div>
        )}

        {warningMessage && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="text-xs leading-5 text-amber-800">
              {warningMessage}
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeleting ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Trash2 size={16} />
            )}

            {isDeleting ? "Processing..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
