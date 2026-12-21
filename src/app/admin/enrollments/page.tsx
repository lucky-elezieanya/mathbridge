
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { db } from "@/prisma/db";
import EnrollmentsClient from "@/components/admin/EnrollmentsClient";

function EnrollmentsLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="animate-pulse space-y-3">
        <div className="h-3 w-24 rounded bg-slate-200" />
        <div className="h-8 w-64 rounded bg-slate-200" />
        <div className="h-4 w-80 max-w-full rounded bg-slate-200" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div className="mb-4 h-10 w-10 rounded-xl bg-slate-200" />
            <div className="mb-2 h-3 w-24 rounded bg-slate-200" />
            <div className="h-7 w-16 rounded bg-slate-200" />
          </div>
        ))}
      </div>

      <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row">
          <div className="h-6 w-40 rounded bg-slate-200" />
          <div className="h-10 w-full rounded-xl bg-slate-200 sm:w-64" />
        </div>
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-10 rounded-xl bg-slate-100" />
          ))}
        </div>
        <div className="space-y-4">
          {[1, 2, 3, 4, 5].map((item) => (
            <div
              key={item}
              className="flex items-center gap-4 border-t border-slate-100 pt-4"
            >
              <div className="h-10 w-10 rounded-full bg-slate-200" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-40 rounded bg-slate-200" />
                <div className="h-3 w-56 max-w-full rounded bg-slate-100" />
              </div>
              <div className="hidden h-6 w-20 rounded-full bg-slate-200 sm:block" />
              <div className="h-8 w-20 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

async function EnrollmentsContent() {
  await connection();

  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  const programmes = await db.orm.public.Programme
    .where({ isActive: true })
    .select("id", "name", "shortName", "category")
    .orderBy((programme) => programme.name.asc())
    .all();

  return <EnrollmentsClient programmes={programmes} />;
}

export default function EnrollmentsPage() {
  return (
    <Suspense fallback={<EnrollmentsLoading />}>
      <EnrollmentsContent />
    </Suspense>
  );
}
