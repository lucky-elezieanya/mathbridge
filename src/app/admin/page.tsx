
import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  BookOpen,
  ClipboardList,
  Users,
  Settings,
  ArrowRight,
} from "lucide-react";
import { getCurrentAdmin } from "@/lib/auth";
import LogoutButton from "@/components/admin/LogoutButton";

const sections = [
  {
    title: "Question Bank",
    description: "Create, review, edit, publish and archive questions.",
    href: "/admin/questions",
    icon: BookOpen,
  },
  {
    title: "Assessments",
    description: "Manage quizzes and examination practice.",
    href: "/admin/assessments",
    icon: ClipboardList,
  },
  {
    title: "Learners",
    description: "View and manage learner accounts.",
    href: "/admin/learners",
    icon: Users,
  },
  {
    title: "Settings",
    description: "Manage academy administration settings.",
    href: "/admin/settings",
    icon: Settings,
  },
];

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-slate-50 px-5 py-20">
          <div className="mx-auto max-w-7xl">
            <p className="text-sm text-slate-500">
              Loading administration dashboard...
            </p>
          </div>
        </main>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}

async function AdminDashboardContent() {
  await io();

  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5">
          <div>
            <div className="flex items-center gap-2">
              <LayoutDashboard className="text-blue-600" size={22} />
              <h1 className="text-xl font-bold text-slate-900">
                MathBridge Admin
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Administration dashboard
            </p>
          </div>

          <div className="text-right">
            <p className="text-sm font-semibold text-slate-800">
              {admin.fullName}
            </p>
            <p className="text-xs text-slate-500">{admin.email}</p>
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-10">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-slate-900">
            Welcome back, {admin.fullName.split(" ")[0]}.
          </h2>
          <p className="mt-2 text-slate-600">
            Manage your learning content and academy operations.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {sections.map((section) => {
            const Icon = section.icon;

            return (
              <Link
                key={section.title}
                href={section.href}
                className="group rounded-xl border border-slate-200 bg-white p-6 transition hover:border-blue-300 hover:shadow-sm"
              >
                <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Icon size={22} />
                </div>

                <h3 className="font-semibold text-slate-900">
                  {section.title}
                </h3>

                <p className="mt-2 min-h-12 text-sm leading-6 text-slate-500">
                  {section.description}
                </p>

                <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-blue-600">
                  Open section
                  <ArrowRight
                    size={16}
                    className="transition group-hover:translate-x-1"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </main>
  );
}
