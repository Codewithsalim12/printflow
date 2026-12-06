"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Printer,
  Lock,
  Mail,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  Key
} from "lucide-react";

export default function ShopLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const performLogin = async (loginId: string, loginPass: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: loginId, password: loginPass }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Invalid credentials");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(identifier, password);
  };

  const handleDemoLogin = async () => {
    setIdentifier("sharma@printflow.in");
    setPassword("demo1234");
    await performLogin("sharma@printflow.in", "demo1234");
  };

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#111114] flex flex-col justify-between p-4 selection:bg-[#ffd22e]">
      {/* Top Header */}
      <header className="max-w-5xl w-full mx-auto py-3 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#ff2e63] to-[#ff6b35] flex items-center justify-center text-white shadow-md shadow-[#ff2e63]/30">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-black text-lg tracking-tight text-[#111114]">PrintFlow</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#ff2e63]/10 text-[#ff2e63]">
                QR Se Print
              </span>
            </div>
          </div>
        </Link>

        <Link
          href="/signup"
          className="text-xs font-black px-4 py-2 rounded-xl bg-[#111114] text-white hover:bg-slate-800 transition"
        >
          Register New Shop →
        </Link>
      </header>

      {/* Center Card */}
      <main className="max-w-md w-full mx-auto my-8">
        <div className="bg-white border-2 border-[#ece3d2] rounded-3xl p-6 sm:p-8 shadow-2xl shadow-[#ff2e63]/5 space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fff2f5] border border-[#fed7e2] text-[#ff2e63] text-[11px] font-black">
              <Sparkles className="w-3.5 h-3.5" />
              <span>SHOP OWNER PORTAL</span>
            </div>
            <h1 className="text-2xl font-black text-[#111114]">Shopkeeper Login</h1>
            <p className="text-xs text-[#64748b]">
              Apne Email ya Shop ID se login karein aur counter queue manage karein
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-black text-[#111114] mb-1.5">
                Email Address or Shop ID
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. sharma@printflow.in or shop_sharma_001"
                  className="w-full pl-10 pr-3.5 py-2.5 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-[#111114] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] hover:opacity-95 disabled:opacity-50 text-white font-black text-sm shadow-lg shadow-[#ff2e63]/25 transition flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Logging in...</span>
                </>
              ) : (
                <>
                  <span>Login to Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Demo Shortcut Box */}
          <div className="bg-[#fff9ec] border border-[#f0e2ba] rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-black text-[#111114] flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-[#ff2e63]" />
                <span>Quick Demo Account</span>
              </span>
              <span className="text-[10px] font-mono text-slate-500">sharma@printflow.in</span>
            </div>
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#17171b] hover:bg-black text-white font-bold text-xs transition flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>1-Click Demo Login (Sharma Cyber Cafe)</span>
            </button>
          </div>

          <div className="text-center text-xs text-slate-500 pt-2 border-t border-slate-100">
            Nayi dukaan register karni hai?{" "}
            <Link href="/signup" className="text-[#ff2e63] font-black hover:underline">
              Create Free Shop Account →
            </Link>
          </div>
        </div>
      </main>

      <footer className="text-center text-[11px] text-slate-400 py-3">
        PrintFlow SaaS • Zero Commission Automated Xerox Platform
      </footer>
    </div>
  );
}
