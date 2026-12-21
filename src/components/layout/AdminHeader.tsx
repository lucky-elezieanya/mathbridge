import React, { Suspense } from 'react'
import { LayoutDashboard } from 'lucide-react'
import LogoutButton from '@/components/admin/LogoutButton'
import BackButton from './BackButton'
import { getCurrentAdmin } from '@/lib/auth'
import Link from 'next/link'


export default function AdminHeader() {
  return (
    <Suspense fallback={<AdminHeaderSkeleton />}>
      <AdminHeaderContent />
    </Suspense>
  )
}

function AdminHeaderSkeleton() {
  return (
    <div className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
        <div className="h-10 w-48 animate-pulse rounded bg-slate-100" />
        <div className="h-10 w-32 animate-pulse rounded bg-slate-100" />
      </div>
    </div>
  )
}

async function AdminHeaderContent() {

  const admin = await getCurrentAdmin()

 async function getTimeGreeting(date = new Date()): Promise<string> {
    "use cache"
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}


  const greeting = await getTimeGreeting()
  const firstName = admin && admin.fullName?.trim().split(/\s+/)[0] || 'Admin'

  return (
    <section className="bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-blue-100">
                <LayoutDashboard size={19} />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  MathBridge Admin
                </h1>
                <p className="text-xs text-slate-500 sm:text-sm">
                  Administration dashboard
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
            <div className="min-w-0 sm:text-right">
              <p className="truncate text-sm font-semibold text-slate-800">
                {admin? admin.fullName: "Admin"}
              </p>
              <p className="truncate text-xs text-slate-500">{admin? admin.email: ""}</p>
            </div>
            <div className="shrink-0">
              <LogoutButton />
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pt-7 pb-2 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 rounded-xl border border-slate-200/80 p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0">
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {greeting}, {firstName || "Admin"}.
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Manage learning content, curricula, assessments, and academy operations.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-4 justify-end">
          <div className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600">
            <Link href="/admin">Dashboard</Link> 
            </div>  
            <BackButton />
          </div>
        </div>
      </div>
    </section>
  )
}