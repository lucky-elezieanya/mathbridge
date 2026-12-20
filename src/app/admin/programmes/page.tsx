
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import ProgrammesClient from "@/components/admin/ProgrammesClient";

function ProgrammesSkeleton() {
  return (
    <main className="min-h-screen bg-gray-50 px-5 py-10">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-8 w-72 animate-pulse rounded bg-gray-200" />

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="h-[500px] animate-pulse rounded-xl border border-gray-200 bg-white" />
          <div className="h-[500px] animate-pulse rounded-xl border border-gray-200 bg-white" />
        </div>
      </div>
    </main>
  );
}

async function ProgrammesPageContent() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:py-10">
        <ProgrammesClient />
      </div>
    </main>
  );
}

export default function ProgrammesPage() {
  return (
    <Suspense fallback={<ProgrammesSkeleton />}>
      <ProgrammesPageContent />
    </Suspense>
  );
}
