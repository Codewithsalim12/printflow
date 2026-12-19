"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Printer,
  Store,
  User,
  Phone,
  Mail,
  MapPin,
  Lock,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  QrCode,
  IndianRupee,
  Tag,
  Gift,
  Eye,
  EyeOff,
  Monitor,
  Copy,
  Check,
} from "lucide-react";
import { PLAN_CATALOG, calculatePlanCheckoutAmount } from "@/lib/plans";

function ShopSignupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawPlanParam = (searchParams.get("plan") || "").toUpperCase();
  const initialPlan = PLAN_CATALOG.some((p) => p.id === rawPlanParam)
    ? rawPlanParam
    : "FREE_TRIAL";
  const initialCoupon = (searchParams.get("coupon") || "").trim().toUpperCase();

  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [upiId, setUpiId] = useState("");
  const [initialBwRate, setInitialBwRate] = useState("2");
  const [initialColorRate, setInitialColorRate] = useState("10");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [plan, setPlan] = useState(initialPlan);
  const [couponInput, setCouponInput] = useState(initialCoupon);
  const [appliedCoupon, setAppliedCoupon] = useState(initialCoupon);
  const [referralCode, setReferralCode] = useState("");
  const [windowsPcConfirmed, setWindowsPcConfirmed] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [createdShop, setCreatedShop] = useState<{
    id: string;
    name: string;
    slug: string;
    apiToken: string;
    counterCode: string;
  } | null>(null);

  const effectiveCoupon = couponInput.trim().toUpperCase();
  const planCalc = calculatePlanCheckoutAmount(plan, effectiveCoupon);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }

    const bwRateNum = Number(initialBwRate);
    const colorRateNum = Number(initialColorRate);
    if (!Number.isFinite(bwRateNum) || bwRateNum <= 0 || !Number.isFinite(colorRateNum) || colorRateNum <= 0) {
      setError("B&W and Colour print rates must be greater than 0.");
      return;
    }

    if (password.trim().length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match. Please re-enter.");
      return;
    }

    if (!windowsPcConfirmed) {
      setError("Please confirm that you have a Windows PC/laptop for the PrintFlow Printer Agent.");
      return;
    }

    if (!acceptedTerms) {
      setError("Please accept Terms of Service & Privacy Policy to continue.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName: shopName.trim(),
          ownerName: ownerName.trim(),
          phone: cleanPhone,
          email: email.trim(),
          city: city.trim(),
          address: address.trim(),
          upiId: upiId.trim(),
          initialBwRate: bwRateNum,
          initialColorRate: colorRateNum,
          password,
          plan,
          couponCode: effectiveCoupon,
          referralCode: referralCode.trim().toUpperCase(),
          acceptedTerms,
          windowsPcConfirmed,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Could not create shop account.");
        return;
      }

      if (data.requiresPayment && data.shop?.id) {
        const q = new URLSearchParams({
          plan,
          ...(effectiveCoupon ? { coupon: effectiveCoupon } : {}),
        });
        router.push(`/setup-payment/${encodeURIComponent(data.shop.id)}?${q.toString()}`);
        return;
      }

      setCreatedShop(data.shop);
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#111114] flex flex-col justify-between p-4 selection:bg-[#ffd22e]">
      {/* Header */}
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
          href="/login"
          className="text-xs font-bold px-4 py-2 rounded-xl bg-white border border-[#111114] text-[#111114] hover:bg-[#111114] hover:text-white transition"
        >
          Already Registered? Login
        </Link>
      </header>

      <main className="max-w-2xl w-full mx-auto my-6">
        {createdShop ? (
          /* Success Onboarding Card (Free Trial / Zero-Cost Activation) */
          <div className="bg-white border-2 border-[#10b981] rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-emerald-50 border-2 border-emerald-500 flex items-center justify-center mx-auto text-emerald-600">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div>
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black uppercase">
                Shop Activated Instantly
              </span>
              <h1 className="text-2xl font-black text-[#111114] mt-2">
                Badhai ho! {createdShop.name} Ready Hai
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Aapka unique Shop ID, Counter QR link aur Windows Agent Token generate ho chuka hai.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left bg-[#fff9ec] border border-[#ece3d2] rounded-2xl p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Your Shop ID</div>
                  <div className="font-mono font-black text-sm text-[#ff2e63] mt-0.5">{createdShop.id}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(createdShop.id);
                    setCopiedField("id");
                    setTimeout(() => setCopiedField(null), 1500);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-[#ece3d2] text-[11px] font-bold flex items-center gap-1"
                >
                  {copiedField === "id" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedField === "id" ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Counter Code</div>
                  <div className="font-mono font-black text-sm text-[#111114] mt-0.5">{createdShop.counterCode}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(
                      `Shop ID: ${createdShop.id}\nEmail: ${email}\nPassword: ${password}\nCounter Code: ${createdShop.counterCode}`
                    );
                    setCopiedField("both");
                    setTimeout(() => setCopiedField(null), 1800);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#111114] text-white text-[11px] font-bold flex items-center gap-1"
                >
                  {copiedField === "both" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedField === "both" ? "Copied All" : "Copy All"}</span>
                </button>
              </div>
              <div className="sm:col-span-2 pt-2 border-t border-[#ece3d2]">
                <div className="text-[10px] font-bold uppercase text-slate-500">Customer QR Portal Link</div>
                <div className="font-mono font-bold text-xs text-emerald-700 mt-0.5 break-all">
                  /print/{createdShop.slug}
                </div>
              </div>
              <div className="sm:col-span-2 pt-2 border-t border-[#ece3d2]">
                <div className="text-[10px] font-bold uppercase text-slate-500">Windows Print Agent Token</div>
                <div className="font-mono font-bold text-xs text-slate-800 mt-0.5 break-all">
                  {createdShop.apiToken}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => {
                  router.push("/dashboard");
                  router.refresh();
                }}
                className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-sm shadow-lg flex items-center justify-center gap-2 hover:opacity-95 transition"
              >
                <span>Open Shop Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                href={`/print/${createdShop.slug}`}
                target="_blank"
                className="px-5 py-3.5 rounded-2xl bg-[#17171b] text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-black transition"
              >
                <QrCode className="w-4 h-4 text-[#ffd22e]" />
                <span>Test Customer Scan</span>
              </Link>
            </div>
          </div>
        ) : (
          /* Registration Form */
          <div className="bg-white border-2 border-[#ece3d2] rounded-3xl p-6 sm:p-8 shadow-2xl shadow-[#ff2e63]/5 space-y-6">
            <div className="text-center space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fff2f5] border border-[#fed7e2] text-[#ff2e63] text-[11px] font-black">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {plan === "FREE_TRIAL"
                    ? "FREE DEMO ACTIVATION • NO CARD REQUIRED"
                    : "30-SECOND SHOP REGISTRATION"}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#111114]">
                {plan === "FREE_TRIAL"
                  ? "Activate Your 2-Day Free Demo Shop"
                  : "Apni Dukaan Online Laye"}
              </h1>
              <p className="text-xs text-[#64748b]">
                Apna Shop ID, Counter QR Standee aur Silent Printer Agent turant paayein
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black text-[#111114] mb-1">
                    Shop / Cyber Cafe Name *
                  </label>
                  <div className="relative">
                    <Store className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="e.g. City Xerox & Prints"
                      className="w-full pl-9 pr-3 py-2 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-black text-[#111114] mb-1">
                    Owner Name *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="e.g. Amit Verma"
                      className="w-full pl-9 pr-3 py-2 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-black text-[#111114] mb-1">
                    WhatsApp / Mobile Number *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      pattern="[6-9][0-9]{9}"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      placeholder="10-digit e.g. 9876543210"
                      className="w-full pl-9 pr-3 py-2 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-black text-[#111114] mb-1">
                    Email Address (For Login) *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. cityxerox@gmail.com"
                      className="w-full pl-9 pr-3 py-2 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-black text-[#111114] mb-1">
                    City / Shop Area
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Laxmi Nagar, Delhi"
                      className="w-full pl-9 pr-3 py-2 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-black text-[#111114] mb-1">
                    Shop Address (Optional)
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="e.g. Shop 12, Main Market"
                      className="w-full pl-9 pr-3 py-2 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-black text-[#111114] mb-1">
                    Shop UPI ID (Optional)
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="e.g. 9876543210@paytm"
                      className="w-full pl-9 pr-3 py-2 text-xs font-mono font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>

                {/* Inline Initial B&W and Colour Print Rates */}
                <div>
                  <label className="block text-xs font-black text-[#111114] mb-1">
                    B&amp;W Print Rate (₹ / page)
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={initialBwRate}
                    onChange={(e) => setInitialBwRate(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs font-black bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-[#111114] mb-1">
                    Colour Print Rate (₹ / page)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={initialColorRate}
                    onChange={(e) => setInitialColorRate(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs font-black bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black text-[#111114] mb-1">
                    Create Password (min. 6 characters) *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Choose a strong password"
                      className="w-full pl-9 pr-9 py-2 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-black text-[#111114] mb-1">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full pl-9 pr-9 py-2 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Plan Selection */}
              <div>
                <label className="block text-xs font-black text-[#111114] mb-2">
                  Select Plan
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {PLAN_CATALOG.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setPlan(p.id)}
                      className={`p-2.5 rounded-xl border-2 text-left transition ${
                        plan === p.id
                          ? "border-[#ff2e63] bg-[#fff2f5]"
                          : "border-[#ece3d2] bg-[#fffdf8] hover:border-slate-300"
                      }`}
                    >
                      <div className="text-[9px] font-black text-[#ff2e63] uppercase truncate">
                        {p.badge}
                      </div>
                      <div className="text-xs font-black text-[#111114] mt-0.5">{p.name}</div>
                      <div className="text-xs font-bold text-slate-600">{p.priceLabel}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Coupon & Referral */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-black text-[#111114] mb-1">
                    Coupon Code (Optional)
                  </label>
                  <div className="flex gap-1.5">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="e.g. PRINT50"
                        value={couponInput}
                        onChange={(e) => {
                          const val = e.target.value.toUpperCase();
                          setCouponInput(val);
                          setAppliedCoupon(val.trim());
                        }}
                        className="w-full pl-8 pr-2 py-2 text-xs font-mono font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setAppliedCoupon(couponInput.trim().toUpperCase())}
                      className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-black shrink-0"
                    >
                      {appliedCoupon && planCalc.couponValid ? "Applied ✓" : "Apply"}
                    </button>
                  </div>
                  {planCalc.couponMessage && (
                    <p
                      className={`text-[10px] font-bold mt-1 ${
                        planCalc.couponValid ? "text-emerald-600" : "text-red-500"
                      }`}
                    >
                      {planCalc.couponMessage}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-black text-[#111114] mb-1">
                    Referral Code (Optional)
                  </label>
                  <div className="relative">
                    <Gift className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="e.g. PARTNER123"
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      className="w-full pl-8 pr-3 py-2 text-xs font-mono font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>
              </div>

              {/* Windows PC Confirmation */}
              <label className="flex items-start gap-2.5 text-[11px] text-slate-700 bg-[#fff9ec] border border-[#ece3d2] rounded-xl p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={windowsPcConfirmed}
                  onChange={(e) => setWindowsPcConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[#ff2e63]"
                />
                <span className="flex items-start gap-1.5">
                  <Monitor className="w-3.5 h-3.5 text-[#ff2e63] shrink-0 mt-0.5" />
                  <span>
                    I confirm I have a <strong>Windows PC / Laptop</strong> connected to my printer (required for the PrintFlow Auto-Print Agent).
                  </span>
                </span>
              </label>

              {/* Terms Checkbox */}
              <label className="flex items-start gap-2 text-[11px] text-slate-600 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 accent-[#ff2e63]"
                />
                <span>
                  I agree to PrintFlow{" "}
                  <Link href="/terms" className="text-[#ff2e63] font-bold hover:underline mx-0.5">
                    Terms of Service
                  </Link>{" "}
                  and{" "}
                  <Link href="/privacy" className="text-[#ff2e63] font-bold hover:underline mx-0.5">
                    Privacy Policy
                  </Link>{" "}
                  (DPDP Act 2023 compliant).
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] hover:opacity-95 disabled:opacity-50 text-white font-black text-sm shadow-lg shadow-[#ff2e63]/25 transition flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Creating Your Print Shop...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {planCalc.finalAmount > 0
                        ? `Continue to Pay ₹${planCalc.finalAmount} & Activate`
                        : "Create Shop & Get QR Code"}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        )}
      </main>

      <footer className="text-center text-[11px] text-slate-400 py-3">
        PrintFlow SaaS •{" "}
        <Link href="/setup-guide" className="hover:text-slate-600">Setup Guide</Link> •{" "}
        <Link href="/privacy" className="hover:text-slate-600">Privacy</Link> •{" "}
        <Link href="/terms" className="hover:text-slate-600">Terms</Link> •{" "}
        <Link href="/refund" className="hover:text-slate-600">Refunds</Link> •{" "}
        <Link href="/contact" className="hover:text-slate-600">Contact</Link>
      </footer>
    </div>
  );
}

export default function ShopSignupPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#fffdf8] flex items-center justify-center text-xs font-bold text-slate-500">
          Loading registration...
        </div>
      }
    >
      <ShopSignupContent />
    </React.Suspense>
  );
}
