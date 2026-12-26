
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  GraduationCap,
  Menu,
  X,
  LogOut,
  Loader2,
} from "lucide-react";

type UserRole = "admin" | "learner" | null;

const navigation = [
  { label: "Home", href: "/#home" },
  { label: "Programmes", href: "/programmes" },
  { label: "Practice Centre", href: "/practice" },
  { label: "About Us", href: "/#about" },
  { label: "Contact", href: "/#contact" },
];

export default function Navbar() {
  const router = useRouter();

  const [menuOpen, setMenuOpen] = useState(false);
  const [userRole, setUserRole] = useState<UserRole>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const response = await fetch("/api/auth/session", {
          method: "GET",
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Unable to verify session.");
        }

        const data = await response.json();

        if (!cancelled) {
          setUserRole(data.authenticated ? data.role : null);
        }
      } catch {
        if (!cancelled) {
          setUserRole(null);
        }
      } finally {
        if (!cancelled) {
          setSessionChecked(true);
        }
      }
    }

    checkSession();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLogout() {
    if (!userRole || loggingOut) return;

    setLoggingOut(true);
    setLogoutError("");

    try {
      const logoutEndpoint =
        userRole === "learner"
          ? "/api/learner/auth/logout"
          : "/api/admin/auth/logout";

      const response = await fetch(logoutEndpoint, {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Logout failed. Please try again.");
      }

      setUserRole(null);
      closeMenu();

      router.refresh();
    } catch {
      setLogoutError("Unable to log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  const authAction = (
    <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
      {!sessionChecked ? (
        <span className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-3 text-sm text-slate-500">
          <Loader2 size={15} className="animate-spin" />
          Checking...
        </span>
      ) : userRole ? (
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loggingOut ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <LogOut size={16} />
          )}
          {loggingOut ? "Signing out..." : "Log out"}
        </button>
      ) : (
        <Link
          href="/learner/login"
          onClick={closeMenu}
          className="inline-flex items-center justify-center rounded-lg border border-navy px-5 py-3 text-sm font-bold text-navy transition hover:bg-slate-50"
        >
          Sign In
        </Link>
      )}
    </div>
  );

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">
        <Link
          href="/"
          className="flex items-center gap-3"
          onClick={closeMenu}
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy text-gold shadow-sm">
            <GraduationCap size={27} strokeWidth={1.8} />
          </div>

          <div>
            <p className="text-[19px] font-extrabold leading-tight tracking-tight text-navy">
              MathBridge
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">
              Academy
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-8 lg:flex">
          {navigation.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={`text-sm font-medium transition hover:text-navy ${
                item.label === "Home"
                  ? "font-semibold text-navy"
                  : "text-slate-600"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <Link
            href="#contact"
            className="inline-flex items-center gap-2 rounded-lg bg-navy px-5 py-3 text-sm font-bold text-white transition hover:bg-navy-dark"
          >
            Enrol Now <ArrowRight size={16} />
          </Link>

          {authAction}
        </div>

        <button
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen((open) => !open)}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-navy lg:hidden"
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {menuOpen && (
        <nav
          id="mobile-navigation"
          className="border-t border-slate-100 bg-white px-5 py-5 shadow-lg lg:hidden"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {navigation.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={closeMenu}
                className="rounded-lg px-3 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-navy"
              >
                {item.label}
              </Link>
            ))}

            <Link
              href="#contact"
              onClick={closeMenu}
              className="mt-2 flex items-center justify-center gap-2 rounded-lg bg-navy px-5 py-3 font-bold text-white"
            >
              Enrol Now <ArrowRight size={16} />
            </Link>

            <div className="mt-2">
              {authAction}
            </div>

            {logoutError && (
              <p
                role="alert"
                className="mt-2 text-center text-xs text-red-600"
              >
                {logoutError}
              </p>
            )}
          </div>
        </nav>
      )}

      {logoutError && !menuOpen && (
        <p
          role="alert"
          className="border-t border-red-100 bg-red-50 px-5 py-2 text-center text-xs text-red-600"
        >
          {logoutError}
        </p>
      )}
    </header>
  );
}
