
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import ProgressReportsBatchClient from "@/components/admin/ProgressReportsBatchClient";

type PageProps = {
  params: Promise<{
    batchId: string;
  }>;
};

function BatchPageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
      <div className="h-32 animate-pulse rounded-xl bg-muted" />
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

export default function ProgressReportsBatchPage({
  params,
}: PageProps) {
  return (
    <Suspense fallback={<BatchPageSkeleton />}>
      <ProgressReportsBatchContent params={params} />
    </Suspense>
  );
}

async function ProgressReportsBatchContent({
  params,
}: PageProps) {
  await connection();

  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  const { batchId } = await params;

  if (!batchId?.trim()) {
    redirect("/admin/progress-reports");
  }

  return (
    <ProgressReportsBatchClient batchId={batchId} />
  );
}
