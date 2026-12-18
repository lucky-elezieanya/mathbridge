
export default function AssessmentEditorSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 animate-pulse">
      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-3">
          <div className="h-4 w-32 rounded bg-gray-200 dark:bg-gray-700" />
          <div className="h-8 w-64 max-w-full rounded-lg bg-gray-200 dark:bg-gray-700" />
          <div className="h-4 w-80 max-w-full rounded bg-gray-100 dark:bg-gray-800" />
        </div>

        <div className="flex gap-3">
          <div className="h-10 w-24 rounded-lg bg-gray-200 dark:bg-gray-700" />
          <div className="h-10 w-28 rounded-lg bg-gray-200 dark:bg-gray-700" />
        </div>
      </div>

      {/* Assessment status */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gray-200 p-4 dark:border-gray-800">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-gray-200 dark:bg-gray-700" />
          <div className="space-y-2">
            <div className="h-4 w-36 rounded bg-gray-200 dark:bg-gray-700" />
            <div className="h-3 w-24 rounded bg-gray-100 dark:bg-gray-800" />
          </div>
        </div>
        <div className="h-7 w-20 rounded-full bg-gray-200 dark:bg-gray-700" />
      </div>

      {/* Editor tabs */}
      <div className="flex gap-6 overflow-hidden border-b border-gray-200 dark:border-gray-800">
        {[1, 2, 3, 4, 5].map((item) => (
          <div
            key={item}
            className="h-11 w-20 shrink-0 rounded-t-lg bg-gray-100 dark:bg-gray-800"
          />
        ))}
      </div>

      {/* Editor content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Main configuration panel */}
          <div className="rounded-xl border border-gray-200 p-5 dark:border-gray-800 sm:p-6">
            <div className="mb-6 space-y-2">
              <div className="h-5 w-48 rounded bg-gray-200 dark:bg-gray-700" />
              <div className="h-4 w-72 max-w-full rounded bg-gray-100 dark:bg-gray-800" />
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <div className="h-4 w-28 rounded bg-gray-200 dark:bg-gray-700" />
                <div className="h-11 w-full rounded-lg bg-gray-100 dark:bg-gray-800" />
              </div>

              <div className="space-y-2">
                <div className="h-4 w-24 rounded bg-gray-200 dark:bg-gray-700" />
                <div className="h-28 w-full rounded-lg bg-gray-100 dark:bg-gray-800" />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[1, 2].map((item) => (
                  <div key={item} className="space-y-2">
                    <div className="h-4 w-24 rounded bg-gray-200 dark:bg-gray-700" />
                    <div className="h-11 w-full rounded-lg bg-gray-100 dark:bg-gray-800" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Secondary configuration panel */}
          <div className="rounded-xl border border-gray-200 p-5 dark:border-gray-800 sm:p-6">
            <div className="mb-5 space-y-2">
              <div className="h-5 w-40 rounded bg-gray-200 dark:bg-gray-700" />
              <div className="h-4 w-64 max-w-full rounded bg-gray-100 dark:bg-gray-800" />
            </div>

            <div className="space-y-4">
              {[1, 2, 3].map((item) => (
                <div key={item} className="flex items-center gap-3">
                  <div className="h-5 w-5 rounded bg-gray-200 dark:bg-gray-700" />
                  <div className="h-4 w-48 max-w-full rounded bg-gray-100 dark:bg-gray-800" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar summary */}
        <aside className="space-y-6">
          <div className="rounded-xl border border-gray-200 p-5 dark:border-gray-800">
            <div className="mb-5 h-5 w-32 rounded bg-gray-200 dark:bg-gray-700" />
            <div className="space-y-4">
              {[1, 2, 3, 4].map((item) => (
                <div key={item} className="flex justify-between gap-4">
                  <div className="h-4 w-24 rounded bg-gray-100 dark:bg-gray-800" />
                  <div className="h-4 w-20 rounded bg-gray-200 dark:bg-gray-700" />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 p-5 dark:border-gray-800">
            <div className="mb-4 h-5 w-36 rounded bg-gray-200 dark:bg-gray-700" />
            <div className="h-10 w-full rounded-lg bg-gray-100 dark:bg-gray-800" />
          </div>
        </aside>
      </div>
    </div>
  );
}
