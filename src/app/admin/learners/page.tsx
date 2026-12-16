import { redirect } from "next/navigation";
import { Suspense } from "react";
import { io } from "next/cache";

import { getCurrentAdmin } from "@/lib/auth";
import LearnersClient from "@/components/admin/LearnersClient";

export default async function AdminLearnersPage() {
  await io();

  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-slate-500">Loading learners...</p>
        </div>
      }
    >
      <LearnersClient />
    </Suspense>
  );
}
