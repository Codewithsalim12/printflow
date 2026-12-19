"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Printer,
  Lock,
  Mail,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  Key,
  X,
  Eye,
  EyeOff,
  ArrowLeft,
} from "lucide-react";

function ShopLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionExpired = searchParams.get("reason") === "session_expired";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Forgot Password state
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetIdentifier, setResetIdentifier] = useState("");
  const [resetStep, setResetStep] = useState<"request" | "verify" | "done">("request");
  const [resetOtp, setResetOtp] = useState("");
  const [resetNewPass, setResetNewPass] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetDevHint, setResetDevHint] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data.shop) {
          if (data.shop.status === "PENDING_PAYMENT") {
            router.replace(
              `/setup-payment/${encodeURIComponent(data.shop.id)}?plan=${data.shop.plan || "BASIC"}`
            );
          } else {
            router.replace("/dashboard");
          }
        }
      })
      .catch(() => {});
  }, [router]);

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

      if (data.shop?.status === "PENDING_PAYMENT") {
        router.push(`/setup-payment/${encodeURIComponent(data.shop.id)}?plan=${data.shop.plan || "BASIC"}`);
      } else {
        router.push("/dashboard");
      }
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

  const sendResetOtp = async () => {
    setResetBusy(true);
    setResetError("");
    setResetDevHint("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request", identifier: resetIdentifier.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResetError(data.error || "Could not generate reset OTP.");
        return;
      }
      if (data.devOtp) {
        setResetDevHint(`Dev Sandbox OTP: ${data.devOtp}`);
      }
      setResetStep("verify");
    } catch {
      setResetError("Network error. Please retry.");
    } finally {
      setResetBusy(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendResetOtp();
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetBusy(true);
    setResetError("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset",
          identifier: resetIdentifier,
          otpCode: resetOtp,
          newPassword: resetNewPass,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResetError(data.error || "Invalid or expired OTP.");
        return;
      }
      setResetStep("done");
    } catch {
      setResetError("Network error. Please retry.");
    } finally {
      setResetBusy(false);
    }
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

          {sessionExpired && !error && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>Your session expired for security. Please log in again to continue.</span>
            </div>
          )}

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
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-black text-[#111114]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetIdentifier(identifier);
                    setResetStep("request");
                    setResetError("");
                    setResetDevHint("");
                    setShowForgotModal(true);
                  }}
                  className="text-[11px] font-bold text-[#ff2e63] hover:underline"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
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

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-[#ece3d2] space-y-4 relative">
            <button
              type="button"
              onClick={() => setShowForgotModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>

            <h2 className="text-lg font-black text-[#111114]">Reset Shop Password</h2>

            {resetError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                {resetError}
              </div>
            )}

            {resetDevHint && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-mono font-bold">
                {resetDevHint}
              </div>
            )}

            {resetStep === "request" ? (
              <form onSubmit={handleRequestOtp} className="space-y-3">
                <p className="text-xs text-slate-500">
                  Enter your registered Email or Shop ID to generate a 6-digit password reset OTP.
                </p>
                <input
                  type="text"
                  required
                  value={resetIdentifier}
                  onChange={(e) => setResetIdentifier(e.target.value)}
                  placeholder="Email or Shop ID"
                  className="w-full px-3 py-2 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                />
                <button
                  type="submit"
                  disabled={resetBusy}
                  className="w-full py-2.5 rounded-xl bg-[#ff2e63] text-white text-xs font-black"
                >
                  {resetBusy ? "Sending OTP..." : "Get Reset OTP"}
                </button>
              </form>
            ) : resetStep === "verify" ? (
              <form onSubmit={handleConfirmReset} className="space-y-3">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  pattern="\d{6}"
                  required
                  value={resetOtp}
                  onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Enter 6-digit OTP"
                  className="w-full px-3 py-2 text-xs font-mono font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                />
                <div className="relative">
                  <input
                    type={showResetPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={resetNewPass}
                    onChange={(e) => setResetNewPass(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    className="w-full pl-3 pr-9 py-2 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((prev) => !prev)}
                    aria-label={showResetPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700"
                  >
                    {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={resetBusy}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black disabled:opacity-50"
                >
                  {resetBusy ? "Updating..." : "Reset Password"}
                </button>
                <div className="flex items-center justify-between pt-1 text-[11px] font-bold">
                  <button
                    type="button"
                    disabled={resetBusy}
                    onClick={() => {
                      setResetStep("request");
                      setResetError("");
                    }}
                    className="text-slate-500 hover:text-slate-800 flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={resetBusy}
                    onClick={sendResetOtp}
                    className="text-[#ff2e63] hover:underline disabled:opacity-50"
                  >
                    Resend OTP
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <p className="text-xs font-bold text-slate-700">
                  Password updated! You can now log in with your new password.
                </p>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black"
                >
                  Back to Login
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <footer className="text-center text-[11px] text-slate-400 py-3">
        PrintFlow SaaS •{" "}
        <Link href="/privacy" className="hover:text-slate-600">Privacy</Link> •{" "}
        <Link href="/terms" className="hover:text-slate-600">Terms</Link> •{" "}
        <Link href="/refund" className="hover:text-slate-600">Refunds</Link> •{" "}
        <Link href="/contact" className="hover:text-slate-600">Contact</Link>
      </footer>
    </div>
  );
}

export default function ShopLoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#fffdf8] flex items-center justify-center text-xs font-bold text-slate-500">
          Loading login...
        </div>
      }
    >
      <ShopLoginContent />
    </React.Suspense>
  );
}
