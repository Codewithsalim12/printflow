import React from "react";
import Link from "next/link";
import { Printer } from "lucide-react";

export function LegalShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const isWaitlistMode = process.env.WAITLIST_MODE?.trim().toLowerCase() === "true";

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#111114] flex flex-col justify-between">
      <header className="border-b border-[#ece3d2] bg-white/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#ff2e63] to-[#ff6b35] flex items-center justify-center text-white shadow-sm">
              <Printer className="w-4 h-4" />
            </div>
            <span className="font-black text-base text-[#111114]">PrintFlow</span>
          </Link>
          <div className="flex items-center gap-3 text-xs font-bold text-slate-600">
            <Link href="/" className="hover:text-[#ff2e63]">
              {isWaitlistMode ? "← Back to Waitlist" : "Home"}
            </Link>
            {!isWaitlistMode && (
              <Link href="/signup" className="px-3 py-1.5 rounded-lg bg-[#ff2e63] text-white font-black">
                Start Free
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-4xl w-full mx-auto px-4 py-8 sm:py-12">
        <div className="bg-white border border-[#ece3d2] rounded-3xl p-6 sm:p-10 shadow-sm space-y-6">
          <div className="border-b border-[#ece3d2] pb-5">
            <h1 className="text-2xl sm:text-3xl font-black text-[#111114]">{title}</h1>
            <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
          </div>
          <div className="space-y-5 text-sm text-slate-700 leading-relaxed">{children}</div>
        </div>
      </main>

      <footer className="bg-[#17171b] text-slate-400 py-6 px-4 text-xs">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>© 2026 PrintFlow SaaS. All rights reserved.</span>
          <div className="flex flex-wrap gap-4">
            {isWaitlistMode ? (
              <>
                <Link href="/" className="hover:text-white">Waitlist</Link>
                <Link href="/privacy" className="hover:text-white">Privacy Policy</Link>
              </>
            ) : (
              <>
                <Link href="/setup-guide" className="hover:text-white">Setup Guide</Link>
                <Link href="/about" className="hover:text-white">About</Link>
                <Link href="/privacy" className="hover:text-white">Privacy Policy</Link>
                <Link href="/terms" className="hover:text-white">Terms of Service</Link>
                <Link href="/refund" className="hover:text-white">Refund Policy</Link>
                <Link href="/contact" className="hover:text-white">Contact Us</Link>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
