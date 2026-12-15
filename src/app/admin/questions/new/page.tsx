
import { redirect } from "next/navigation";
import QuestionForm from "@/components/admin/QuestionForm";
import { getCurrentAdmin } from "@/lib/auth";

export default async function NewQuestionPage() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return <QuestionForm />;
}
