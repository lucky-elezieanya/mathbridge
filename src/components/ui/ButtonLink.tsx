
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

type ButtonLinkProps = {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "gold";
  showArrow?: boolean;
  className?: string;
};

const variants = {
  primary: "bg-navy text-white hover:bg-navy-dark",
  secondary:
    "border border-slate-300 bg-white text-navy hover:border-gold",
  gold: "bg-gold text-navy-dark hover:bg-[#edc875]",
};

export default function ButtonLink({
  href,
  children,
  variant = "primary",
  showArrow = true,
  className = "",
}: ButtonLinkProps) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-6 py-3.5 text-sm font-bold transition ${variants[variant]} ${className}`}
    >
      {children}
      {showArrow && <ArrowRight size={17} />}
    </Link>
  );
}
