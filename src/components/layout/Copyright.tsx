"use client"

export default function Copyright() {

  const currentYear = new Date().getFullYear();

  return (
    <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
      <p>© {currentYear} MathBridge Academy. All rights reserved.</p>
      <p>Learn with Confidence. Excel with Excellence.</p>
    </div>
  );
}
