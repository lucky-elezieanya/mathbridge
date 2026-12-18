
export default function AssessmentListSkeleton() {
  return (
    <main
      className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8"
      aria-busy="true"
      aria-label="Loading assessment management"
    >
      <div className="mx-auto max-w-7xl animate-pulse">
        <div className="mb-6 h-4 w-36 rounded bg-slate-200" />

        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-3">
            <div className="h-4 w-40 rounded bg-slate-200" />
            <div className="h-8 w-64 rounded bg-slate-300" />
            <div className="h-4 w-80 max-w-full rounded bg-slate-200" />
          </div>
          <div className="flex gap-2">
            <div className="h-10 w-24 rounded-lg bg-slate-200" />
            <div className="h-10 w-44 rounded-lg bg-slate-300" />
          </div>
        </div>

        <div className="mb-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex justify-between">
                <div className="h-4 w-28 rounded bg-slate-200" />
                <div className="h-9 w-9 rounded-lg bg-slate-100" />
              </div>
              <div className="mt-4 h-8 w-14 rounded bg-slate-300" />
            </div>
          ))}
        </div>

        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 h-5 w-40 rounded bg-slate-200" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="h-10 rounded-lg bg-slate-100 lg:col-span-2" />
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-10 rounded-lg bg-slate-100"
              />
            ))}
          </div>
        </div>

        <div className="mb-4 h-5 w-40 rounded bg-slate-200" />

        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex justify-between gap-4">
                <div className="flex-1 space-y-3">
                  <div className="h-5 w-2/5 rounded bg-slate-200" />
                  <div className="h-4 w-3/5 rounded bg-slate-100" />
                  <div className="h-3 w-1/3 rounded bg-slate-100" />
                </div>
                <div className="flex gap-2">
                  <div className="h-9 w-20 rounded-lg bg-slate-100" />
                  <div className="h-9 w-20 rounded-lg bg-slate-100" />
                </div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
                {Array.from({ length: 4 }).map((_, itemIndex) => (
                  <div
                    key={itemIndex}
                    className="h-10 rounded-lg bg-slate-100"
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
