
export default function AttemptHistorySkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-56 rounded-lg bg-gray-200" />
        <div className="h-4 w-80 max-w-full rounded bg-gray-200" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="rounded-2xl border border-gray-200 bg-white p-5"
          >
            <div className="h-4 w-24 rounded bg-gray-200" />
            <div className="mt-4 h-8 w-16 rounded bg-gray-200" />
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 p-5">
          <div className="h-5 w-40 rounded bg-gray-200" />
        </div>

        <div className="divide-y divide-gray-100">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex-1 space-y-3">
                <div className="h-5 w-48 max-w-full rounded bg-gray-200" />
                <div className="h-4 w-32 rounded bg-gray-200" />
              </div>

              <div className="flex gap-3">
                <div className="h-8 w-20 rounded-full bg-gray-200" />
                <div className="h-8 w-20 rounded-lg bg-gray-200" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
