import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import ProgressReportsClient from "@/components/admin/ProgressReportsClient";

function ProgressReportsLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div>
        <div className="h-4 w-36 rounded bg-slate-200" />
        <div className="mt-3 h-8 w-72 rounded bg-slate-200" />
        <div className="mt-2 h-4 w-96 max-w-full rounded bg-slate-200" />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="h-6 w-48 rounded bg-slate-200" />
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-11 rounded-lg bg-slate-100"
            />
          ))}
        </div>
        <div className="mt-6 h-10 w-40 rounded-lg bg-slate-200" />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="h-6 w-48 rounded bg-slate-200" />
        <div className="mt-6 h-64 rounded-lg bg-slate-100" />
      </div>
    </div>
  );
}

async function ProgressReportsContent() {
  await connection();

  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return <ProgressReportsClient />;
}

export default function ProgressReportsPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Suspense fallback={<ProgressReportsLoading />}>
          <ProgressReportsContent />
        </Suspense>
      </div>
    </main>
  );
}
