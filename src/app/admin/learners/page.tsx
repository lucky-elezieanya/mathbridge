import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentAdmin } from "@/lib/auth";
import LearnersClient from "@/components/admin/LearnersClient";

function LearnersLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <p className="text-sm text-slate-500">Loading learners...</p>
    </div>
  );
}

export default function AdminLearnersPage() {
  return (
    <Suspense fallback={<LearnersLoading />}>
      <LearnersPage />
    </Suspense>
  );
}

async function LearnersPage() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return <LearnersClient />;
}