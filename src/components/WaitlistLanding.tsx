"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Printer,
  Sparkles,
  Mail,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function WaitlistLanding() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [joinedEmail, setJoinedEmail] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.error || "Unable to join waitlist. Please try again.");
        return;
      }
      setJoinedEmail(data.email || cleanEmail);
      setEmail("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#111114] flex flex-col justify-between selection:bg-[#ffd22e] selection:text-[#111114]">
      {/* Minimal Header */}
      <header className="border-b border-[#ece3d2] bg-white/85 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#ff2e63] to-[#ff6b35] flex items-center justify-center text-white shadow-md shadow-[#ff2e63]/25">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <span className="font-black text-lg tracking-tight text-[#111114]">
                PrintFlow
              </span>
              <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#ff2e63]/10 text-[#ff2e63]">
                Early Access
              </span>
            </div>
          </div>

          <Link
            href="/privacy"
            className="text-xs font-bold text-slate-600 hover:text-[#ff2e63] transition"
          >
            Privacy Policy
          </Link>
        </div>
      </header>

      {/* Centered Waitlist Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border-2 border-[#ece3d2] rounded-3xl p-6 sm:p-8 shadow-2xl shadow-[#ff2e63]/5 space-y-6 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fff2f5] border border-[#fed7e2] text-[#ff2e63] text-[11px] font-black">
            <Sparkles className="w-3.5 h-3.5" />
            <span>LAUNCHING SOON • EARLY ACCESS</span>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#16162e] leading-tight">
              Smart QR Self-Service Printing for Shops
            </h1>
            <p className="text-xs sm:text-sm text-[#54595f] leading-relaxed">
              Scan QR, upload PDFs or photos, pay directly, and auto-print with zero commission. Join the waitlist for early access.
            </p>
          </div>

          {joinedEmail ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-2 text-center">
              <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto" />
              <div className="text-sm font-black text-emerald-900">
                You&apos;re on the waitlist!
              </div>
              <p className="text-xs text-emerald-800 leading-relaxed">
                We&apos;ve added <span className="font-bold">{joinedEmail}</span> to our early access list and will notify you as soon as we launch.
              </p>
              <button
                type="button"
                onClick={() => setJoinedEmail(null)}
                className="mt-1 text-[11px] font-bold text-emerald-700 hover:underline"
              >
                Register another email
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-3 text-left">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label htmlFor="waitlist-email" className="sr-only">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    id="waitlist-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="Enter your email address"
                    className="w-full pl-10 pr-4 py-3 text-sm font-medium bg-[#fffdf8] border border-[#d1d5db] rounded-2xl focus:outline-none focus:border-[#ff2e63] transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] hover:opacity-95 disabled:opacity-50 text-white font-black text-sm shadow-lg shadow-[#ff2e63]/25 transition flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Joining Waitlist...</span>
                  </>
                ) : (
                  <>
                    <span>Join Waitlist</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          <div className="pt-2 border-t border-[#ece3d2] flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              No spam ever. Protected under our{" "}
              <Link href="/privacy" className="text-[#ff2e63] font-bold hover:underline">
                Privacy Policy
              </Link>
              .
            </span>
          </div>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[#ece3d2] bg-white/70 py-5 px-4 text-xs text-slate-500">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <span>© 2026 PrintFlow. All rights reserved.</span>
          <Link href="/privacy" className="font-bold text-slate-600 hover:text-[#ff2e63] transition">
            Privacy Policy
          </Link>
        </div>
      </footer>
    </div>
  );
}
