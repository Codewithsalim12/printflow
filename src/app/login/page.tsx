"use client";

import React, { useState, useEffect, useRef } from "react";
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
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (showForgotModal && resetStep === "verify") {
      const timer = setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [showForgotModal, resetStep]);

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
    if (resetOtp.length !== 6) {
      setResetError("Please enter the full 6-digit verification code.");
      return;
    }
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

      if (data.autoLoggedIn && data.shop) {
        setShowForgotModal(false);
        if (data.shop.status === "PENDING_PAYMENT") {
          router.push(
            `/setup-payment/${encodeURIComponent(data.shop.id)}?plan=${data.shop.plan || "BASIC"}`
          );
        } else {
          router.push("/dashboard");
        }
        router.refresh();
        return;
      }

      setResetStep("done");
    } catch {
      setResetError("Network error. Please retry.");
    } finally {
      setResetBusy(false);
    }
  };

  const handleOtpDigitChange = (index: number, rawValue: string) => {
    const digit = rawValue.replace(/\D/g, "").slice(-1);
    const chars = Array.from({ length: 6 }, (_, i) => resetOtp[i] || "");
    chars[index] = digit;
    setResetOtp(chars.join(""));
    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      const chars = Array.from({ length: 6 }, (_, i) => resetOtp[i] || "");
      if (chars[index]) {
        chars[index] = "";
        setResetOtp(chars.join(""));
      } else if (index > 0) {
        chars[index - 1] = "";
        setResetOtp(chars.join(""));
        otpInputRefs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === "ArrowLeft" && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    setResetOtp(pasted);
    const nextIdx = Math.min(pasted.length, 5);
    otpInputRefs.current[nextIdx]?.focus();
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
                    setResetOtp("");
                    setResetNewPass("");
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
        <div className="fixed inset-0 bg-black/55 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-7 shadow-2xl border border-slate-100 space-y-5 relative">
            <button
              type="button"
              onClick={() => setShowForgotModal(false)}
              aria-label="Close modal"
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-start gap-3.5 pr-6">
              <div className="w-11 h-11 rounded-xl bg-red-50 text-[#eb3b3b] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#111114] leading-tight">
                  Reset shop password
                </h2>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {resetStep === "request"
                    ? "Enter your registered email or shop ID to receive a 6-digit verification code."
                    : resetStep === "verify"
                    ? "Enter the verification code and create a new password."
                    : "Your shop password has been updated."}
                </p>
              </div>
            </div>

            {resetError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {resetError}
              </div>
            )}

            {resetDevHint && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-mono font-bold">
                {resetDevHint}
              </div>
            )}

            {resetStep === "request" ? (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-[#111114]">
                    Email or shop ID
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={resetIdentifier}
                      onChange={(e) => setResetIdentifier(e.target.value)}
                      placeholder="Enter email or shop ID"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm font-medium bg-white border border-slate-300 rounded-xl text-[#111114] placeholder:text-slate-400 focus:outline-none focus:border-[#eb3b3b] focus:ring-2 focus:ring-[#eb3b3b]/15 transition-all"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={resetBusy}
                  className="w-full py-3 rounded-xl bg-[#eb3b3b] hover:bg-[#dc2626] text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {resetBusy ? "Sending verification code..." : "Send verification code"}
                </button>
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to sign in</span>
                  </button>
                </div>
              </form>
            ) : resetStep === "verify" ? (
              <form onSubmit={handleConfirmReset} className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-[#111114]">
                    Verification code
                  </label>
                  <div className="grid grid-cols-6 gap-2.5">
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <input
                        key={idx}
                        ref={(el) => {
                          otpInputRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        autoComplete={idx === 0 ? "one-time-code" : "off"}
                        maxLength={1}
                        value={resetOtp[idx] || ""}
                        onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        onPaste={handleOtpPaste}
                        aria-label={`Verification code digit ${idx + 1}`}
                        className="w-full h-12 text-center text-base font-bold text-[#111114] bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-[#eb3b3b] focus:ring-2 focus:ring-[#eb3b3b]/20 transition-all"
                      />
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={resetBusy}
                      onClick={sendResetOtp}
                      className="text-xs font-semibold text-[#dc2626] hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      Resend code
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-[#111114]">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      type={showResetPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={resetNewPass}
                      onChange={(e) => setResetNewPass(e.target.value)}
                      placeholder="Enter new password"
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm font-medium bg-white border border-slate-300 rounded-xl text-[#111114] placeholder:text-slate-400 focus:outline-none focus:border-[#eb3b3b] focus:ring-2 focus:ring-[#eb3b3b]/15 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword((prev) => !prev)}
                      aria-label={showResetPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={resetBusy}
                  className="w-full py-3 rounded-xl bg-[#eb3b3b] hover:bg-[#dc2626] text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {resetBusy ? "Resetting password..." : "Reset password"}
                </button>

                <div className="pt-1 text-center">
                  <button
                    type="button"
                    disabled={resetBusy}
                    onClick={() => {
                      setResetStep("request");
                      setResetError("");
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4 text-center pt-1">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  Password updated! You can now sign in with your new password.
                </p>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
                >
                  Back to sign in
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
