"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  IndianRupee
} from "lucide-react";

const PLANS = [
  { id: "FREE_TRIAL", name: "Free Demo", price: "₹0", badge: "24 Hours" },
  { id: "BASIC", name: "Starter", price: "₹49/mo", badge: "Popular" },
  { id: "STANDARD", name: "Shop Pro", price: "₹249/6m", badge: "Save 30%" },
  { id: "LIFETIME", name: "Lifetime", price: "₹1499", badge: "Best Value" },
];

export default function ShopSignupPage() {
  const router = useRouter();
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [upiId, setUpiId] = useState("");
  const [password, setPassword] = useState("");
  const [plan, setPlan] = useState("FREE_TRIAL");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [createdShop, setCreatedShop] = useState<{
    id: string;
    name: string;
    slug: string;
    apiToken: string;
    counterCode: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName,
          ownerName,
          phone,
          email,
          city,
          upiId,
          password,
          plan,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Could not create shop account.");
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
          /* Success Onboarding Card */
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
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Your Shop ID</div>
                <div className="font-mono font-black text-sm text-[#ff2e63] mt-0.5">{createdShop.id}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Counter Code</div>
                <div className="font-mono font-black text-sm text-[#111114] mt-0.5">{createdShop.counterCode}</div>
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
                <span>30-SECOND SHOP REGISTRATION</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#111114]">
                Apni Dukaan Online Laye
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
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 9876543210"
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
              </div>

              <div>
                <label className="block text-xs font-black text-[#111114] mb-1">
                  Create Password (min. 6 characters) *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Choose a strong password"
                    className="w-full pl-9 pr-3 py-2 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                  />
                </div>
              </div>

              {/* Plan Selection */}
              <div>
                <label className="block text-xs font-black text-[#111114] mb-2">
                  Select Plan (Like QR Se Print)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PLANS.map((p) => (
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
                      <div className="text-[10px] font-black text-[#ff2e63] uppercase">{p.badge}</div>
                      <div className="text-xs font-black text-[#111114] mt-0.5">{p.name}</div>
                      <div className="text-xs font-bold text-slate-600">{p.price}</div>
                    </button>
                  ))}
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
                    <span>Creating Your Print Shop...</span>
                  </>
                ) : (
                  <>
                    <span>Create Shop &amp; Get QR Code</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        )}
      </main>

      <footer className="text-center text-[11px] text-slate-400 py-3">
        PrintFlow SaaS • Instant QR Self-Service Printing Setup
      </footer>
    </div>
  );
}
