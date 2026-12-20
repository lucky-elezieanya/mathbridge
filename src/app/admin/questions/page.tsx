import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import QuestionsClient from "@/components/admin/QuestionsClient";

function AdminFallback() {
  return (
    <main className="min-h-screen bg-slate-50 px-5 py-20">
      <div className="mx-auto max-w-7xl">
        <p className="text-sm text-slate-500">Loading Admin settings...</p>
      </div>
    </main>
  );
}

async function AdminQuestionsGuard() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return <QuestionsClient />;
}

export default function AdminQuestionsPage() {
  return (
    <Suspense fallback={<AdminFallback />}>
      <AdminQuestionsGuard />
    </Suspense>
  );
}