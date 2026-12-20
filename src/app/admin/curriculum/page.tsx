import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import CurriculumClient from "@/components/admin/CurriculumClient";

function CurriculumSkeleton() {
  return (
    <main className="min-h-screen bg-gray-50 px-5 py-10">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="space-y-2">
          <div className="h-8 w-72 animate-pulse rounded-lg bg-gray-200" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-gray-200" />
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-12 animate-pulse rounded-lg bg-gray-100"
              />
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6">
          <div className="mb-5 h-6 w-48 animate-pulse rounded bg-gray-200" />
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="h-16 animate-pulse rounded-lg bg-gray-100"
              />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

async function CurriculumPageContent() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return <CurriculumClient />;
}

export default function CurriculumPage() {
  return (
    <Suspense fallback={<CurriculumSkeleton />}>
      <CurriculumPageContent />
    </Suspense>
  );
}
