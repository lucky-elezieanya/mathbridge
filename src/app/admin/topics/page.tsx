
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import TopicsClient from "@/components/admin/TopicsClient";

function TopicsSkeleton() {
  return (
    <main className="min-h-screen bg-gray-50 px-5 py-10">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-8 w-64 animate-pulse rounded bg-gray-200" />
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="h-[520px] animate-pulse rounded-xl border border-gray-200 bg-white" />
          <div className="h-96 animate-pulse rounded-xl border border-gray-200 bg-white" />
        </div>
      </div>
    </main>
  );
}

async function TopicsPageContent() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:py-10">
        <TopicsClient />
      </div>
    </main>
  );
}

export default function TopicsPage() {
  return (
    <Suspense fallback={<TopicsSkeleton />}>
      <TopicsPageContent />
    </Suspense>
  );
}
