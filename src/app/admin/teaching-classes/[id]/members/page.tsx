import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, UsersRound } from "lucide-react";
import { getCurrentAdmin } from "@/lib/auth";
import TeachingClassMembersClient from "@/components/admin/TeachingClassMembersClient";

type PageProps = {
  params: Promise<{ id: string }>;
};

function MembersPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-5 w-40 animate-pulse rounded bg-gray-200" />
      <div className="h-32 animate-pulse rounded-2xl bg-gray-100" />
      <div className="h-16 animate-pulse rounded-xl bg-gray-100" />
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-20 animate-pulse rounded-xl bg-gray-100"
          />
        ))}
      </div>
    </div>
  );
}

async function MembersPageContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Opt into dynamic rendering inside the Suspense boundary, not at the page root.
  await connection();

  const [{ id }, admin] = await Promise.all([params, getCurrentAdmin()]);

  if (!admin) {
    redirect("/admin/login");
  }

  return <TeachingClassMembersClient classId={id} />;
}

export default function TeachingClassMembersPage({ params }: PageProps) {
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <Link
          href="/admin/teaching-classes"
          className="inline-flex items-center gap-2 text-sm font-medium text-gray-600 transition hover:text-gray-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Teaching Classes
        </Link>

        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
            <UsersRound className="h-6 w-6" />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
              Class Members
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Manage learner assignments, membership status, and history.
            </p>
          </div>
        </div>

        <Suspense fallback={<MembersPageSkeleton />}>
          <MembersPageContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}