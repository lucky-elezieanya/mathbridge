import { redirect } from "next/navigation";
import QuestionForm from "@/components/admin/QuestionForm";
import { getCurrentAdmin } from "@/lib/auth";

type EditQuestionPageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditQuestionPage({
  params,
}: EditQuestionPageProps) {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  const { id } = await params;

  return <QuestionForm questionId={id} />;
}
