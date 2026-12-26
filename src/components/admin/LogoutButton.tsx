
"use client";

import Link from "next/link";
import { useState } from "react";
import { LogOut, Loader2, LayoutDashboard } from "lucide-react";

export type UserRole = "admin" | "learner";

type LogoutButtonProps = {
  role: UserRole;
  name: string;
  onLoggedOut: () => void;
  className?: string;
};

export default function LogoutButton({
  role,
  name,
  onLoggedOut,
  className = "",
}: LogoutButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const dashboardUrl = role === "admin" ? "/admin" : "/learner";

  const initial = name?.trim().charAt(0).toUpperCase() || "?";

  async function handleLogout() {
    if (loading) return;

    setLoading(true);
    setError("");

    try {
      const endpoint =
        role === "admin"
          ? "/api/admin/auth/logout"
          : "/api/learner/auth/logout";

      const response = await fetch(endpoint, {
        method: "POST",
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Logout failed. Please try again.");
      }

      onLoggedOut();
    } catch {
      setError("Unable to log out. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`flex flex-col items-stretch gap-1 ${className}`}>
      <div className="flex items-center gap-2">
        {/* Profile / Dashboard link */}
        <Link
          href={dashboardUrl}
          title={`Go to ${role} dashboard`}
          aria-label={`Go to ${role} dashboard`}
          className="group flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-blue-100 bg-blue-50 text-base font-bold text-blue-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-100 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          <span className="transition-transform group-hover:scale-110">
            {initial}
          </span>
        </Link>

        {/* Logout */}
        <button
          type="button"
          onClick={handleLogout}
          disabled={loading}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <LogOut size={16} />
          )}
          {loading ? "Signing out..." : "Log out"}
        </button>
      </div>

      {error && (
        <p role="alert" className="text-center text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
