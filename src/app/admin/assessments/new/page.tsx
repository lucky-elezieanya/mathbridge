
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import AssessmentFormClient from "@/components/admin/AssessmentFormClient";
import AssessmentFormSkeleton from "@/components/admin/AssessmentFormSkeleton";

export default function NewAssessmentPage() {
  return (
    <Suspense fallback={<AssessmentFormSkeleton />}>
      <NewAssessmentContent />
    </Suspense>
  );
}

async function NewAssessmentContent() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return <AssessmentFormClient />;
}
