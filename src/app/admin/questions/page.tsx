import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import QuestionsClient from "@/components/admin/QuestionsClient";

export default async function AdminQuestionsPage() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return <QuestionsClient />;
}
