import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import QuestionsClient from "@/components/admin/QuestionsClient";
import { io } from "next/cache";
import { Suspense } from "react";

export default async function AdminQuestionsPage() {
  await io();
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return (
  <Suspense
        fallback={
          <main className="min-h-screen bg-slate-50 px-5 py-20">
            <div className="mx-auto max-w-7xl">
              <p className="text-sm text-slate-500">
                Loading Admin settings...
              </p>
            </div>
          </main>
        }
      >
        <QuestionsClient />
      </Suspense>)
}
