
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import AssessmentsClient from "@/components/admin/AssessmentsClient";
import AssessmentListSkeleton from "@/components/admin/AssessmentListSkeleton";

export default function AdminAssessmentsPage() {
  return (
    <Suspense fallback={<AssessmentListSkeleton />}>
      <AdminAssessmentsContent />
    </Suspense>
  );
}

async function AdminAssessmentsContent() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return <AssessmentsClient />;
}
