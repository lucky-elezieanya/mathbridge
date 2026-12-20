
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import QuestionImportClient from "@/components/admin/QuestionImportClient";

function QuestionImportSkeleton() {
  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-6">
          <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />
          <div className="mt-5 h-8 w-64 animate-pulse rounded bg-slate-200" />
          <div className="mt-3 h-4 w-96 max-w-full animate-pulse rounded bg-slate-100" />
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 px-5 py-8">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
          </div>
          <div className="mt-6 h-11 w-48 animate-pulse rounded-lg bg-slate-200" />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="h-5 w-56 animate-pulse rounded bg-slate-200" />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="h-36 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-36 animate-pulse rounded-lg bg-slate-100" />
          </div>
        </section>
      </div>
    </main>
  );
}

async function QuestionImportPageContent() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return <QuestionImportClient />;
}

export default function QuestionImportPage() {
  return (
    <Suspense fallback={<QuestionImportSkeleton />}>
      <QuestionImportPageContent />
    </Suspense>
  );
}
