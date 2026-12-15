
export default function QuizLoading() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-bold">Practice Quiz</h1>
      <p className="mt-2 text-gray-600">
        Preparing your questions...
      </p>

      <div className="mt-10 animate-pulse space-y-6">
        <div className="h-5 w-32 rounded bg-gray-200" />
        <div className="h-24 rounded-xl bg-gray-100" />
        <div className="h-14 rounded-xl bg-gray-100" />
        <div className="h-14 rounded-xl bg-gray-100" />
        <div className="h-14 rounded-xl bg-gray-100" />
      </div>
    </main>
  );
}
