
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import ClassLevelsClient from "@/components/admin/ClassLevelsClient";
import {
  Layers,
  GraduationCap,
} from "lucide-react";

function ClassLevelsSkeleton() {
  return (
    <main className="min-h-screen bg-slate-50 px-5 py-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 h-8 w-64 animate-pulse rounded bg-slate-200" />
        <div className="mb-6 h-24 animate-pulse rounded-xl bg-white" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      </div>
    </main>
  );
}

export default function ClassLevelsPage() {
  return (
    <Suspense fallback={<ClassLevelsSkeleton />}>
      <ClassLevelsContent />
    </Suspense>
  );
}

async function ClassLevelsContent() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-blue-600">
              <Layers size={17} />
              Academic Structure
            </div>

            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Class Level Management
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Manage the academic class levels available across MathBridge
              Academy programmes and curricula.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
            <GraduationCap size={19} className="text-blue-600" />
            <span>Administrator: {admin.fullName}</span>
          </div>
        </div>

        <ClassLevelsClient />
      </div>
    </main>
  );
}
