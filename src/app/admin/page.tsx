
import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  BookOpen,
  ClipboardList,
  Users,
  UsersRound,
  Settings,
  ArrowRight,
  GraduationCap,
  Tags,
  Layers,
  BadgeDollarSign,
  School,
  UserCheck,
  FileText,
} from "lucide-react";
import { getCurrentAdmin } from "@/lib/auth";

const sections = [
  {
    title: "Question Bank",
    description: "Create, review, edit, publish and archive questions.",
    href: "/admin/questions",
    icon: BookOpen,
  },
  {
    title: "Subjects",
    description:
      "Create and manage the academic subjects offered by the academy.",
    href: "/admin/subjects",
    icon: GraduationCap,
  },
  {
    title: "Programme Management",
    description:
      "Create and manage learning programmes, pricing and payment checkout links.",
    href: "/admin/programmes",
    icon: BadgeDollarSign,
  },
  {
    title: "Topics Management",
    description:
      "Create, edit and organize topics and their subtopics by subject.",
    href: "/admin/topics",
    icon: Tags,
  },
  {
    title: "Curriculum Management",
    description:
      "Organize topics into class-level and examination-specific curricula.",
    href: "/admin/curriculum",
    icon: Layers,
  },
  {
    title: "Class Level Management",
    description:
      "Create, edit, organize and manage academic class levels such as Basic 5, JSS3 and SS3.",
    href: "/admin/class-levels",
    icon: School,
  },
  {
    title: "Teaching Class Management",
    description:
      "Create and manage teaching batches, assign programmes and academic levels, and organize learner groups.",
    href: "/admin/teaching-classes",
    icon: UsersRound,
  },
  {
    title: "Enrollment Management",
    description:
      "Enroll learners into programmes, manage enrollment statuses and review enrollment history.",
    href: "/admin/enrollments",
    icon: UserCheck,
  },
  {
    title: "Progress Reports",
    description:
      "Generate learner progress reports, review PDF reports, send emails and manage delivery status.",
    href: "/admin/progress-reports",
    icon: FileText,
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

function AdminDashboardSkeleton() {
  return (
    <main className="min-h-screen bg-slate-50 px-5 py-10">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 h-8 w-64 animate-pulse rounded bg-slate-200" />

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: sections.length }).map((_, index) => (
            <div
              key={index}
              className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      </div>
    </main>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<AdminDashboardSkeleton />}>
      <AdminDashboardContent />
    </Suspense>
  );
}

async function AdminDashboardContent() {
  const admin = await getCurrentAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-5 py-10">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
