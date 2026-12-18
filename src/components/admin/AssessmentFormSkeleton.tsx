
export default function AssessmentFormSkeleton() {
  return (
    <main
      className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8"
      aria-busy="true"
      aria-label="Loading assessment form"
    >
      <div className="mx-auto max-w-4xl animate-pulse">
        <div className="mb-6 h-4 w-36 rounded bg-slate-200" />

        <div className="mb-7 space-y-3">
          <div className="h-4 w-40 rounded bg-slate-200" />
          <div className="h-8 w-64 rounded bg-slate-300" />
          <div className="h-4 w-80 max-w-full rounded bg-slate-200" />
        </div>

        {[1, 2, 3].map((section) => (
          <section
            key={section}
            className="mb-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-7"
          >
            <div className="mb-6 flex items-center gap-3">
              <div className="h-11 w-11 rounded-lg bg-slate-100" />
              <div className="space-y-2">
                <div className="h-5 w-40 rounded bg-slate-200" />
                <div className="h-3 w-64 max-w-full rounded bg-slate-100" />
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {Array.from({ length: section === 1 ? 4 : 3 }).map(
                (_, index) => (
                  <div
                    key={index}
                    className={`space-y-2 ${section === 1 && index === 3 ? "sm:col-span-2" : ""}`}
                  >
                    <div className="h-4 w-28 rounded bg-slate-200" />
                    <div className="h-11 rounded-lg bg-slate-100" />
                  </div>
                ),
              )}
            </div>
          </section>
        ))}

        <div className="flex justify-end gap-3">
          <div className="h-11 w-24 rounded-lg bg-slate-200" />
          <div className="h-11 w-48 rounded-lg bg-slate-300" />
        </div>
      </div>
    </main>
  );
}
