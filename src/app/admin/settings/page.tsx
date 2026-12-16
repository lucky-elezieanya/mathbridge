
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import SettingsClient from "@/components/admin/SettingsClient";
import { Suspense } from "react";


export default async function AdminSettingsPage() {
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
      <AdminSettingsContent />
    </Suspense>
  );
}


async function AdminSettingsContent() {
  await io();

  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <p className="text-sm font-medium text-blue-600">
            Administration
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">
            Academy Settings
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Configure practice question quantities, learner permissions,
            question presentation and assessment behaviour.
          </p>
        </div>

        <SettingsClient />
      </div>
    </main>
  );
}