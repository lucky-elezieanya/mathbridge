
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import AssessmentEditorClient from "@/components/admin/AssessmentEditorClient";
import AssessmentEditorSkeleton from "@/components/admin/AssessmentEditorSkeleton";

export default function EditAssessmentPage() {
  return (
    <Suspense fallback={<AssessmentEditorSkeleton />}>
      <EditAssessmentContent />
    </Suspense>
  );
}

async function EditAssessmentContent() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return <AssessmentEditorClient />;
}
