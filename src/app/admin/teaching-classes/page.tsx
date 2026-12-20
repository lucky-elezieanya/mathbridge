import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import TeachingClassesClient from "@/components/admin/TeachingClassesClient";

function TeachingClassesLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-64 rounded bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div key={item} className="h-28 rounded-xl bg-white border border-slate-200" />
        ))}
      </div>
      <div className="h-72 rounded-xl bg-white border border-slate-200" />
    </div>
  );
}

async function TeachingClassesContent() {
  await connection();

  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return <TeachingClassesClient />;
}

export default function TeachingClassesPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <Suspense fallback={<TeachingClassesLoading />}>
          <TeachingClassesContent />
        </Suspense>
      </div>
    </main>
  );
}
