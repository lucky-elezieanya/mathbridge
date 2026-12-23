import { Suspense } from "react";
import { redirect } from "next/navigation";
import QuestionForm from "@/components/admin/QuestionForm";
import { getCurrentAdmin } from "@/lib/auth";

type EditQuestionPageProps = {
  params: Promise<{ id: string }>;
};

export default function EditQuestionPage({ params }: EditQuestionPageProps) {
  return (
    <Suspense>
      <EditQuestionContent params={params} />
    </Suspense>
  );
}

async function EditQuestionContent({ params }: EditQuestionPageProps) {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  const { id } = await params;

  return <QuestionForm questionId={id} />;
}