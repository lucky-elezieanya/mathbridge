
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  GraduationCap,
  Menu,
  X,
  Loader2,
} from "lucide-react";

import LogoutButton, {
  type UserRole,
} from "@/components/admin/LogoutButton";

const navigation = [
  { label: "Home", href: "/#home" },
  { label: "Programmes", href: "/programmes" },
  { label: "Practice Centre", href: "/practice" },
  { label: "About Us", href: "/#about" },
  { label: "Contact", href: "/#contact" },
];

const SESSION_CHECK_INTERVAL = 10_000;

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [userName, setUserName] = useState<string>("");
  const [sessionChecked, setSessionChecked] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  const checkSession = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/session", {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Unable to verify session.");
      }

      const data: {
        authenticated: boolean;
        role: UserRole | null;
        name?: string;
      } = await response.json();

      setUserRole(
        data.authenticated &&
          (data.role === "admin" || data.role === "learner")
          ? data.role
          : null,
      );
      setUserName(data.name || "");
    } catch {
      // Keep the last known state if a temporary network error occurs.
    } finally {
      setSessionChecked(true);
    }
  }, []);

useEffect(() => {
  const initialCheck = window.setTimeout(() => {
    void checkSession();
  }, 0);

  const interval = window.setInterval(() => {
    void checkSession();
  }, SESSION_CHECK_INTERVAL);

  function handleVisibilityChange() {
    if (document.visibilityState === "visible") {
      void checkSession();
    }
  }

  function handleAuthChange() {
    void checkSession();
  }

  window.addEventListener("focus", handleAuthChange);
  window.addEventListener("pageshow", handleAuthChange);
  window.addEventListener(
    "mathbridge:auth-changed",
    handleAuthChange,
  );
  document.addEventListener(
    "visibilitychange",
    handleVisibilityChange,
  );

  return () => {
    window.clearTimeout(initialCheck);
    window.clearInterval(interval);
    window.removeEventListener("focus", handleAuthChange);
    window.removeEventListener("pageshow", handleAuthChange);
    window.removeEventListener(
      "mathbridge:auth-changed",
      handleAuthChange,
    );
    document.removeEventListener(
      "visibilitychange",
      handleVisibilityChange,
    );
  };
}, [checkSession]);

  function handleLoggedOut() {
    setUserRole(null);
    closeMenu();

    // Refresh server-rendered content after the session cookie is cleared.
    window.dispatchEvent(new Event("mathbridge:auth-changed"));
  }

  const authAction = (
    <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
      {!sessionChecked ? (
        <span className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-3 text-sm text-slate-500">
          <Loader2 size={15} className="animate-spin" />
          Checking...
        </span>
      ) : userRole ? (
        <LogoutButton
          role={userRole}
          name={userName}
          onLoggedOut={handleLoggedOut}
        />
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
          </div>
        </nav>
      )}
    </header>
  );
}
