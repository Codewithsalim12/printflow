"use client";

import React, { useState, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  QrCode,
  Printer,
  Upload,
  CreditCard,
  Zap,
  CheckCircle2,
  Sparkles,
  ChevronDown,
  Lock,
  Copy,
  Check,
  ExternalLink,
  Menu,
  X,
  AlertCircle,
} from "lucide-react";

const subscribeDpdp = (onStoreChange: () => void) => {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("printflow-dpdp-change", onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("printflow-dpdp-change", onStoreChange);
  };
};

const getDpdpSnapshot = (): boolean => {
  try {
    return localStorage.getItem("printflow_dpdp_agreed") === "1";
  } catch {
    return false;
  }
};

const getDpdpServerSnapshot = (): boolean => false;

export default function HomePage() {
  const [activeFaq, setActiveFaq] = useState<number | null>(0);
  const [showInquiryModal, setShowInquiryModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Demo Modal state (lightweight instant onboarding)
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [demoOwnerName, setDemoOwnerName] = useState("");
  const [demoPhone, setDemoPhone] = useState("");
  const [demoPhoneExists, setDemoPhoneExists] = useState(false);
  const [demoShopName, setDemoShopName] = useState("");
  const [demoAddress, setDemoAddress] = useState("");
  const [demoEmail, setDemoEmail] = useState("");
  const [demoWindowsPc, setDemoWindowsPc] = useState(false);
  const [demoTerms, setDemoTerms] = useState(false);
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [demoError, setDemoError] = useState("");
  const [demoCreds, setDemoCreds] = useState<{ shopId: string; password: string; slug: string } | null>(null);
  const [demoCopied, setDemoCopied] = useState<string | null>(null);

  // Inquiry form state
  const [inqName, setInqName] = useState("");
  const [inqMobile, setInqMobile] = useState("");
  const [inqMsg, setInqMsg] = useState("");
  const [inqSubmitting, setInqSubmitting] = useState(false);
  const [inqError, setInqError] = useState("");
  const [inqSuccess, setInqSuccess] = useState(false);

  // DPDP Notice Bar (persisted in localStorage)
  const dpdpAgreed = useSyncExternalStore(subscribeDpdp, getDpdpSnapshot, getDpdpServerSnapshot);

  // Live promo countdown (counts down to end of today)
  const [countdownText, setCountdownText] = useState("--:--:--");

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const endOfDay = new Date(now);
      endOfDay.setHours(23, 59, 59, 999);
      const diffSec = Math.max(0, Math.floor((endOfDay.getTime() - now.getTime()) / 1000));
      const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
      const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
      const s = String(diffSec % 60).padStart(2, "0");
      setCountdownText(`${h}:${m}:${s}`);
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleDpdpAgree = () => {
    try {
      localStorage.setItem("printflow_dpdp_agreed", "1");
      window.dispatchEvent(new Event("printflow-dpdp-change"));
    } catch {}
  };

  const copyPromo = () => {
    navigator.clipboard.writeText("PRINT50");
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const openDemoModal = () => {
    setDemoError("");
    setDemoPhoneExists(false);
    setDemoCreds(null);
    setShowDemoModal(true);
  };

  const handleDemoPhoneChange = async (raw: string) => {
    const clean = raw.replace(/\D/g, "").slice(0, 10);
    setDemoPhone(clean);
    setDemoPhoneExists(false);
    setDemoError("");
    if (clean.length === 10 && /^[6-9]\d{9}$/.test(clean)) {
      try {
        const res = await fetch(`/api/auth/check-phone?phone=${clean}`);
        if (res.ok) {
          const data = await res.json();
          if (data.registered) {
            setDemoPhoneExists(true);
            setDemoError("A demo has already been taken on this number. Please register a paid plan or log in to continue.");
          }
        }
      } catch {}
    }
  };

  const handleQuickDemoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoOwnerName.trim() || !demoShopName.trim() || !demoEmail.trim()) {
      setDemoError("Please fill in your name, shop name, and email address.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(demoPhone)) {
      setDemoError("Please enter a valid 10-digit Indian mobile/WhatsApp number.");
      return;
    }
    if (demoPhoneExists) {
      setDemoError("A demo has already been taken on this number. Please register a paid plan or log in to continue.");
      return;
    }
    if (!demoWindowsPc || !demoTerms) {
      setDemoError("Please confirm the Windows PC requirement and accept Terms & Privacy Policy.");
      return;
    }

    const generatedPassword = `${demoPhone.slice(0, 4)}${Math.floor(1000 + Math.random() * 9000)}`;
    setDemoSubmitting(true);
    setDemoError("");
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName: demoShopName.trim(),
          ownerName: demoOwnerName.trim(),
          phone: demoPhone,
          email: demoEmail.trim(),
          address: demoAddress.trim() || "Main Market",
          city: demoAddress.trim(),
          password: generatedPassword,
          plan: "FREE_TRIAL",
          initialBwRate: 2,
          initialColorRate: 10,
          acceptedTerms: true,
          windowsPcConfirmed: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setDemoError(data.error || "Could not start free demo.");
        return;
      }
      setDemoCreds({
        shopId: data.shop.id,
        password: generatedPassword,
        slug: data.shop.slug,
      });
    } catch {
      setDemoError("Network error. Please try again.");
    } finally {
      setDemoSubmitting(false);
    }
  };

  const openInquiryModal = () => {
    setInqError("");
    setInqSuccess(false);
    setShowInquiryModal(true);
  };

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = inqMobile.replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setInqError("Please enter a valid 10-digit Indian mobile/WhatsApp number.");
      return;
    }
    if (!inqName.trim() || !inqMsg.trim()) {
      setInqError("Please enter your name and message.");
      return;
    }

    setInqSubmitting(true);
    setInqError("");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "BUSINESS_INQUIRY",
          name: inqName.trim(),
          phone: cleanPhone,
          message: inqMsg.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setInqError(data.error || "Could not submit inquiry. Please try again.");
        return;
      }

      setInqSuccess(true);
      setInqName("");
      setInqMobile("");
      setInqMsg("");
      setTimeout(() => {
        setShowInquiryModal(false);
        setInqSuccess(false);
      }, 2200);
    } catch {
      setInqError("Network error. Please try again.");
    } finally {
      setInqSubmitting(false);
    }
  };

  const faqs = [
    {
      q: "QR Se Print kya hai?",
      a: "QR Se Print ek smart cyber café aur print shop automation software hai. Customer aapki dukaan ka QR code phone se scan karta hai, file upload karta hai, payment karta hai — aur aapke Windows printer se bina computer ko chhue print nikal jata hai. Na WhatsApp mangna, na pendrive virus ka khatra.",
    },
    {
      q: "Customer ko koi app download karni padegi kya?",
      a: "Bilkul nahi! Customer sirf phone ke camera ya Google Lens se scan karega aur direct chrome/safari browser me khul jayega. Zero download, zero login.",
    },
    {
      q: "Kaun-kaun se printer chalenge? Kya Wi-Fi printer zaroori hai?",
      a: "Wi-Fi printer ki koi zaroorat nahi hai. Agar aapka printer normal USB cable se aapke Windows PC par print karta hai (HP 1020, Epson L3210, Canon, Brother, etc.), to 100% chalega.",
    },
    {
      q: "Single-sided aur Duplex (Dono taraf) print ka hisaab kaise hoga?",
      a: "Software me automatic duplex support hai. Agar customer dono side print select karega, to aapke set kiye huye rate (jaise ₹3 dono taraf) ke hisaab se payment banega.",
    },
    {
      q: "Customer ka payment kis account me aayega?",
      a: "Paisa seedha aapke account me aayega. 0% platform commission hai. Customer counter par cash bhi de sakta hai, shopkeeper screen par bas 1-click 'Approve & Print' dabana hai.",
    },
    {
      q: "Agar internet slow ya band ho gaya to?",
      a: "Print jobs queue me safe rehti hain. Jaise hi internet connect hoga, Windows agent jobs ko automatically spool karke print kar dega.",
    },
  ];

  return (
    <div className="min-h-screen text-[#111114] selection:bg-[#ffd22e] selection:text-[#111114]">
      {/* 1. TOP PROMO BANNER (Controlled Promo Bar) */}
      <div className="bg-gradient-to-r from-[#e11d48] via-[#ff2e63] to-[#ea580c] text-white py-2 px-3 sm:px-6 shadow-md sticky top-0 z-50">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-bold flex-wrap justify-center sm:justify-start">
            <span className="bg-white/20 px-2 py-0.5 rounded-full text-[10px] uppercase tracking-wider font-black">
              🔥 SPECIAL LAUNCH OFFER
            </span>
            <span>Get 50% Flat OFF on Paid Plans with PRINT50!</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="bg-black/30 px-2.5 py-1 rounded-lg font-mono text-[11px] text-[#fef08a] font-bold">
              ⏳ Ends today: {countdownText}
            </div>
            <button
              onClick={copyPromo}
              className="bg-white text-[#be123c] font-black px-2.5 py-1 rounded-lg text-[11px] hover:bg-slate-100 transition shadow-sm flex items-center gap-1"
            >
              {copiedCode ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              <span>{copiedCode ? "COPIED!" : "Code: PRINT50"}</span>
            </button>
            <a
              href="#pricing"
              className="bg-[#0f172a] text-white font-bold px-3 py-1 rounded-lg text-[11px] hover:bg-slate-800 transition"
            >
              Claim Offer ➔
            </a>
          </div>
        </div>
      </div>

      {/* 2. STICKY FROSTED NAVBAR */}
      <header className="sticky top-[37px] z-40 bg-[#fffdf8]/90 backdrop-blur-md border-b border-[#ece3d2] shadow-sm">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-2">
          {/* Brand */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-[#ff2e63] to-[#ff6b35] flex items-center justify-center text-white shadow-md shadow-[#ff2e63]/30 shrink-0">
              <Printer className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-black text-lg sm:text-xl tracking-tight text-[#111114] truncate">
                  PrintFlow
                </span>
                <span className="hidden min-[380px]:inline-block text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#ff2e63]/10 text-[#ff2e63] shrink-0">
                  QR Se Print
                </span>
              </div>
              <p className="text-[10px] font-bold tracking-wider text-[#6b7280] hidden sm:block uppercase">
                SCAN • UPLOAD • PAY • PRINT
              </p>
            </div>
          </div>

          {/* Nav Links */}
          <nav className="hidden lg:flex items-center gap-1 text-sm font-bold text-[#3a3f47]">
            <a href="#how-it-works" className="px-2.5 py-1.5 rounded-xl hover:text-[#ff2e63] hover:bg-[#ffd22e]/20 transition">
              How it works
            </a>
            <a href="#features" className="px-2.5 py-1.5 rounded-xl hover:text-[#ff2e63] hover:bg-[#ffd22e]/20 transition">
              Features
            </a>
            <a href="#pricing" className="px-2.5 py-1.5 rounded-xl hover:text-[#ff2e63] hover:bg-[#ffd22e]/20 transition">
              Pricing
            </a>
            <Link href="/setup-guide" className="px-2.5 py-1.5 rounded-xl hover:text-[#ff2e63] hover:bg-[#ffd22e]/20 transition">
              How to Setup
            </Link>
            <Link href="/about" className="px-2.5 py-1.5 rounded-xl hover:text-[#ff2e63] hover:bg-[#ffd22e]/20 transition">
              About
            </Link>
            <Link href="/contact" className="px-2.5 py-1.5 rounded-xl hover:text-[#ff2e63] hover:bg-[#ffd22e]/20 transition">
              Contact
            </Link>
          </nav>

          {/* Action CTAs */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/login"
              className="text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white text-[#111114] border border-[#111114] hover:bg-[#111114] hover:text-white transition shadow-sm whitespace-nowrap shrink-0"
            >
              <span className="sm:hidden">Login</span>
              <span className="hidden sm:inline">Shop Login</span>
            </Link>
            <Link
              href="/signup"
              className="text-[11px] sm:text-xs font-black px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff6b35] text-white shadow-md shadow-[#ff2e63]/30 hover:opacity-95 transition flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span className="sm:hidden">Register</span>
              <span className="hidden sm:inline">🚀 Register Shop</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="lg:hidden p-1.5 sm:p-2 rounded-xl border border-[#ece3d2] bg-white text-[#111114] hover:bg-slate-50 shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav className="lg:hidden border-t border-[#ece3d2] bg-[#fffdf8] px-4 py-3 flex flex-col gap-1 text-sm font-bold text-[#3a3f47]">
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl hover:bg-[#ffd22e]/20">
              How it works
            </a>
            <a href="#features" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl hover:bg-[#ffd22e]/20">
              Features
            </a>
            <a href="#pricing" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl hover:bg-[#ffd22e]/20">
              Pricing
            </a>
            <Link href="/setup-guide" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl hover:bg-[#ffd22e]/20">
              How to Setup
            </Link>
            <Link href="/about" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl hover:bg-[#ffd22e]/20">
              About
            </Link>
            <Link href="/contact" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl hover:bg-[#ffd22e]/20">
              Contact
            </Link>
          </nav>
        )}
      </header>

      {/* 3. HERO SECTION (EXACT 2-COLUMN SPLIT WITH 3D PHONE + LASER SWEEP + 3D PRINTER) */}
      <section className="relative pt-8 pb-14 px-4 overflow-hidden">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Content Column */}
            <div className="lg:col-span-7 space-y-5 text-left">
              {/* Badge */}
              <div className="inline-flex flex-col items-start">
                <div className="flex items-center gap-2 bg-[#fff2f5] border border-[#fed7e2] px-3 py-1.5 rounded-full text-xs font-black text-[#ff2e63]">
                  <Sparkles className="w-3.5 h-3.5 text-[#ff2e63]" />
                  <span>SMART AUTOMATIC PRINTING PLATFORM</span>
                </div>
                <div className="text-[11px] font-black tracking-widest text-[#6b7280] mt-1.5 uppercase">
                  — SCAN <span className="text-[#ff2e63]">•</span> UPLOAD <span className="text-[#ea580c]">•</span> PAY <span className="text-[#7c3aed]">•</span> PRINT —
                </div>
              </div>

              {/* Headline */}
              <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.18] text-[#16162e]">
                Customer QR scan karega,<br />
                <span className="bg-gradient-to-r from-[#ff2e63] to-[#7c3aed] bg-clip-text text-transparent">
                  print seedha niklega
                </span>
              </h1>

              {/* Bullet row */}
              <div className="flex items-center gap-3 text-sm sm:text-base font-bold text-[#2c2c3a] flex-wrap">
                <span className="flex items-center gap-1 text-[#059669]">
                  <CheckCircle2 className="w-4 h-4" /> No WhatsApp
                </span>
                <span className="text-[#ff2e63]">•</span>
                <span className="flex items-center gap-1 text-[#059669]">
                  <CheckCircle2 className="w-4 h-4" /> No Pendrive Virus
                </span>
                <span className="text-[#ff2e63]">•</span>
                <span className="flex items-center gap-1 text-[#059669]">
                  <CheckCircle2 className="w-4 h-4" /> No File Transfer
                </span>
              </div>

              {/* 4 Interactive Micro Step Circles */}
              <div className="grid grid-cols-4 gap-2 sm:gap-3 max-w-md pt-2">
                <div className="text-center group cursor-pointer">
                  <div className="w-14 h-14 rounded-full bg-white border border-[#e8e2f2] shadow-sm flex items-center justify-center mx-auto mb-1.5 group-hover:-translate-y-1 group-hover:border-[#ff2e63] group-hover:shadow-lg group-hover:shadow-[#ff2e63]/20 transition-all">
                    <QrCode className="w-6 h-6 text-[#ff2e63]" />
                  </div>
                  <div className="text-[11px] font-black uppercase text-[#111114]">SCAN</div>
                  <div className="text-[10px] text-[#717182] font-semibold">QR Code</div>
                </div>

                <div className="text-center group cursor-pointer">
                  <div className="w-14 h-14 rounded-full bg-white border border-[#e8e2f2] shadow-sm flex items-center justify-center mx-auto mb-1.5 group-hover:-translate-y-1 group-hover:border-[#7c3aed] group-hover:shadow-lg group-hover:shadow-[#7c3aed]/20 transition-all">
                    <Upload className="w-6 h-6 text-[#7c3aed]" />
                  </div>
                  <div className="text-[11px] font-black uppercase text-[#111114]">UPLOAD</div>
                  <div className="text-[10px] text-[#717182] font-semibold">Document</div>
                </div>

                <div className="text-center group cursor-pointer">
                  <div className="w-14 h-14 rounded-full bg-white border border-[#e8e2f2] shadow-sm flex items-center justify-center mx-auto mb-1.5 group-hover:-translate-y-1 group-hover:border-[#ff2e63] group-hover:shadow-lg group-hover:shadow-[#ff2e63]/20 transition-all">
                    <CreditCard className="w-6 h-6 text-[#ff2e63]" />
                  </div>
                  <div className="text-[11px] font-black uppercase text-[#111114]">PAY</div>
                  <div className="text-[10px] text-[#717182] font-semibold">Online/Cash</div>
                </div>

                <div className="text-center group cursor-pointer">
                  <div className="w-14 h-14 rounded-full bg-white border border-[#e8e2f2] shadow-sm flex items-center justify-center mx-auto mb-1.5 group-hover:-translate-y-1 group-hover:border-[#7c3aed] group-hover:shadow-lg group-hover:shadow-[#7c3aed]/20 transition-all">
                    <Printer className="w-6 h-6 text-[#7c3aed]" />
                  </div>
                  <div className="text-[11px] font-black uppercase text-[#111114]">AUTO PRINT</div>
                  <div className="text-[10px] text-[#717182] font-semibold">Instantly</div>
                </div>
              </div>

              {/* CTAs */}
              <div className="flex items-center gap-3 pt-3 flex-wrap">
                <a
                  href="#pricing"
                  className="px-6 py-3.5 rounded-full bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-extrabold text-sm sm:text-base shadow-xl shadow-[#ff2e63]/30 hover:-translate-y-0.5 hover:shadow-[#ff2e63]/45 transition flex items-center gap-2"
                >
                  <span>💰 See Setup Price ↓</span>
                </a>

                <button
                  type="button"
                  onClick={openDemoModal}
                  className="px-6 py-3.5 rounded-full bg-white border-2 border-[#ff1a60] text-[#ff1a60] font-extrabold text-sm sm:text-base shadow-sm hover:bg-[#fff5f8] hover:-translate-y-0.5 transition flex items-center gap-2"
                >
                  <span>🎯 Register Demo</span>
                </button>

                <Link
                  href="/print/sharma-cyber-cafe"
                  className="text-xs font-bold text-[#64748b] hover:text-[#ff2e63] underline flex items-center gap-1 ml-1"
                >
                  <span>Try Customer Mobile Scan</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {/* Right Artwork Column (3D Phone + Laser Sweep + 3D Printer Animation) */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center relative pt-6 mt-4 lg:mt-0">
              {/* Floating Auto-Print Badge */}
              <div className="absolute top-0 right-4 sm:right-10 bg-gradient-to-r from-[#ffd22e] to-[#ffc000] text-[#111114] text-xs font-extrabold px-3.5 py-1.5 rounded-full shadow-lg shadow-[#ffd22e]/40 z-20 anim-float flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 fill-current" />
                <span>Auto Print</span>
              </div>

              {/* 3D Smartphone Card */}
              <div className="w-[220px] sm:w-[240px] bg-white border-[5px] border-[#efe9f6] rounded-[28px] shadow-2xl p-3 relative -rotate-3 z-10">
                <div className="flex items-center justify-between mb-2 px-1 text-[11px] font-bold text-slate-700">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#ff2e63]" />
                    <span>PrintFlow Scan</span>
                  </div>
                  <span className="text-[10px] text-slate-400">Sharma Cyber</span>
                </div>

                <div className="bg-[#fffdf8] border border-[#fef3c7] rounded-2xl p-3 text-center relative overflow-hidden">
                  {/* Live Laser Sweep Line */}
                  <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#ff2e63] to-transparent shadow-[0_0_12px_#ff2e63] anim-laser z-10" />

                  {/* QR Image */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/api/qr/sharma-cyber-cafe"
                    alt="Demo QR"
                    className="w-36 h-36 mx-auto object-contain"
                  />

                  <div className="text-[11px] font-extrabold text-emerald-600 mt-2 flex items-center justify-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Document Sent ✓</span>
                  </div>
                </div>
              </div>

              {/* 3D Modern Printer Unit */}
              <div className="w-[280px] sm:w-[310px] relative z-0 -mt-8">
                {/* Feeder stacked sheets */}
                <div className="flex justify-center gap-1.5 -mb-2 relative z-0">
                  <div className="w-12 h-8 bg-white border border-slate-200 rounded-t shadow-sm -rotate-6 translate-y-1" />
                  <div className="w-14 h-10 bg-white border border-slate-200 rounded-t shadow-sm" />
                  <div className="w-12 h-8 bg-white border border-slate-200 rounded-t shadow-sm rotate-6 translate-y-1" />
                </div>

                {/* Printer Body */}
                <div className="bg-gradient-to-b from-[#1e293b] to-[#0f172a] rounded-2xl p-4 shadow-2xl relative z-10 text-white">
                  {/* Paper Exit Slot */}
                  <div className="h-2 bg-[#020617] rounded-full mb-3" />

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[10px] font-black tracking-widest text-slate-400">
                      <span className="w-2 h-2 rounded-full bg-[#ff2e63] anim-led shadow-[0_0_8px_#ff2e63]" />
                      <span>PRINTING...</span>
                    </div>

                    <div className="flex gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#ffd22e]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-600" />
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-600" />
                    </div>
                  </div>
                </div>

                {/* Printed paper sliding out */}
                <div className="w-[200px] bg-white border border-slate-200 rounded-b-xl p-3 mx-auto -mt-1 shadow-lg relative z-20 anim-paper">
                  <div className="text-[10px] font-black text-slate-900 flex items-center gap-1 mb-1.5">
                    <Printer className="w-3 h-3 text-[#ff2e63]" />
                    <span>Sharma Cyber Cafe • Token #TK-492</span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-1 bg-slate-200 rounded-full" />
                    <div className="h-1 bg-slate-200 rounded-full" />
                    <div className="h-1 bg-slate-200 rounded-full w-2/3" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4. FLOATING 5-FEATURE BAR */}
          <div className="mt-12 bg-white border border-[#efe9f6] rounded-2xl shadow-xl shadow-[#5a328c]/10 p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-5 gap-4 items-center">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#fdf2f8] text-[#db2777] flex items-center justify-center text-lg shrink-0">
                📱
              </div>
              <div className="text-xs font-bold leading-tight">
                Smart Solution for <span className="text-[#ff2e63]">Print Shops & CSC Centers</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center text-lg shrink-0">
                🖨️
              </div>
              <div className="text-xs font-bold leading-tight">
                <b>All Printers</b> Supported (HP, Epson, Canon)
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#f5f3ff] text-[#7c3aed] flex items-center justify-center text-lg shrink-0">
                📶
              </div>
              <div className="text-xs font-bold leading-tight">
                <b>No Wi-Fi Printer</b> Required
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#faf5ff] text-[#9333ea] flex items-center justify-center text-lg shrink-0">
                🎨
              </div>
              <div className="text-xs font-bold leading-tight">
                <b>Black &amp; White</b> &amp; Color Print
              </div>
            </div>

            <div className="flex items-center gap-3 col-span-2 lg:col-span-1">
              <div className="w-10 h-10 rounded-xl bg-[#eef2ff] text-[#4f46e5] flex items-center justify-center text-lg shrink-0">
                ⏱️
              </div>
              <div className="text-xs font-bold leading-tight">
                <b>Setup in</b> 2 Minutes
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. DARK PURPLE STATS STRIP (Exact Reference Match) */}
      <section className="bg-gradient-to-r from-[#1a1336] via-[#3a1a5f] to-[#5a1d6e] text-white py-8 px-4">
        <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div>
            <div className="text-3xl sm:text-4xl font-black">376+</div>
            <div className="text-xs font-semibold text-[#cbb9e0] mt-1">Active Print Shops</div>
          </div>
          <div>
            <div className="text-3xl sm:text-4xl font-black">9K+</div>
            <div className="text-xs font-semibold text-[#cbb9e0] mt-1">Daily Pages Printed</div>
          </div>
          <div>
            <div className="text-3xl sm:text-4xl font-black">98%+</div>
            <div className="text-xs font-semibold text-[#cbb9e0] mt-1">Customer Satisfaction</div>
          </div>
          <div>
            <div className="text-3xl sm:text-4xl font-black">🇮🇳</div>
            <div className="text-xs font-semibold text-[#cbb9e0] mt-1">Made in India for Bharat</div>
          </div>
        </div>
      </section>

      {/* 6. HOW IT WORKS (4 Steps, Zero Jhanjhat) */}
      <section id="how-it-works" className="py-16 px-4 bg-[#fff9ec]/60 border-b border-[#ece3d2]">
        <div className="max-w-6xl mx-auto text-center space-y-4">
          <span className="text-[#ff2e63] font-black text-xs uppercase tracking-widest">
            HOW IT WORKS
          </span>
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-[#111114]">
            4 Steps, Zero Jhanjhat
          </h2>
          <p className="text-sm text-[#54595f] max-w-xl mx-auto">
            Aapki dukaan par sirf ek kaam bacha hai — counter par QR code chipkana. Baaki sab automatic.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-8 text-center">
            {/* Step 1 */}
            <div className="bg-white border-2 border-[#ece3d2] hover:border-[#ffd22e] rounded-2xl p-6 relative transition hover:-translate-y-1 shadow-sm">
              <span className="w-8 h-8 rounded-full bg-gradient-to-r from-[#ff2e63] to-[#ff6b35] text-white font-black text-sm flex items-center justify-center absolute -top-4 left-1/2 -translate-x-1/2 shadow-md">
                1
              </span>
              <div className="text-4xl my-3">📱</div>
              <h3 className="font-extrabold text-base text-[#111114]">Customer QR Scan Kare</h3>
              <p className="text-xs text-[#54595f] mt-1.5">
                Dukaan ke display par laga QR code customer apne phone camera se scan karta hai.
              </p>
            </div>

            {/* Step 2 */}
            <div className="bg-white border-2 border-[#ece3d2] hover:border-[#ffd22e] rounded-2xl p-6 relative transition hover:-translate-y-1 shadow-sm">
              <span className="w-8 h-8 rounded-full bg-gradient-to-r from-[#ff2e63] to-[#ff6b35] text-white font-black text-sm flex items-center justify-center absolute -top-4 left-1/2 -translate-x-1/2 shadow-md">
                2
              </span>
              <div className="text-4xl my-3">📤</div>
              <h3 className="font-extrabold text-base text-[#111114]">Document Upload Kare</h3>
              <p className="text-xs text-[#54595f] mt-1.5">
                PDF, JPG ya photo browser me upload karta hai — koi app download karne ki zaroorat nahi.
              </p>
            </div>

            {/* Step 3 */}
            <div className="bg-white border-2 border-[#ece3d2] hover:border-[#ffd22e] rounded-2xl p-6 relative transition hover:-translate-y-1 shadow-sm">
              <span className="w-8 h-8 rounded-full bg-gradient-to-r from-[#ff2e63] to-[#ff6b35] text-white font-black text-sm flex items-center justify-center absolute -top-4 left-1/2 -translate-x-1/2 shadow-md">
                3
              </span>
              <div className="text-4xl my-3">💳</div>
              <h3 className="font-extrabold text-base text-[#111114]">Payment Kare</h3>
              <p className="text-xs text-[#54595f] mt-1.5">
                Online UPI/Card ya counter par cash — aapka roz ka hisaab dashboard par khud ban jata hai.
              </p>
            </div>

            {/* Step 4 */}
            <div className="bg-white border-2 border-[#ece3d2] hover:border-[#ffd22e] rounded-2xl p-6 relative transition hover:-translate-y-1 shadow-sm">
              <span className="w-8 h-8 rounded-full bg-gradient-to-r from-[#ff2e63] to-[#ff6b35] text-white font-black text-sm flex items-center justify-center absolute -top-4 left-1/2 -translate-x-1/2 shadow-md">
                4
              </span>
              <div className="text-4xl my-3">🖨️</div>
              <h3 className="font-extrabold text-base text-[#111114]">Print Auto Nikal Jata Hai</h3>
              <p className="text-xs text-[#54595f] mt-1.5">
                Shop ka PC print agent job uthata hai aur printer se paper print hokar nikal jata hai.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. FEATURES (Poore Dukaan Ka System) */}
      <section id="features" className="py-16 px-4">
        <div className="max-w-6xl mx-auto space-y-4 text-center">
          <span className="text-[#ff2e63] font-black text-xs uppercase tracking-widest">
            SIRF PRINT NAHI
          </span>
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-[#111114]">
            Poori Dukaan Ka Complete System
          </h2>
          <p className="text-sm text-[#54595f] max-w-xl mx-auto">
            Jo-jo features Indian Xerox shops ko chahiye, sab ek jagah built-in hai.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8 text-left">
            <div className="bg-white border border-[#ece3d2] p-6 rounded-2xl hover:shadow-lg transition">
              <div className="w-12 h-12 rounded-xl bg-[#fff2f5] text-[#ff2e63] flex items-center justify-center text-2xl mb-4">
                📄
              </div>
              <h3 className="font-bold text-base text-[#111114]">Multi-File Printing</h3>
              <p className="text-xs text-[#54595f] mt-1.5">
                Customer ek saath 5–10 files bheje (PDF + photo mix) — ek single payment me sahi sequence me print.
              </p>
            </div>

            <div className="bg-white border border-[#ece3d2] p-6 rounded-2xl hover:shadow-lg transition">
              <div className="w-12 h-12 rounded-xl bg-[#f5f3ff] text-[#7c3aed] flex items-center justify-center text-2xl mb-4">
                🔒
              </div>
              <h3 className="font-bold text-base text-[#111114]">Aadhaar / Locked PDF Support</h3>
              <p className="text-xs text-[#54595f] mt-1.5">
                Password protected e-Aadhaar ya bank statement aate hi mobile screen par password mangega. Zero silent hangup.
              </p>
            </div>

            <div className="bg-white border border-[#ece3d2] p-6 rounded-2xl hover:shadow-lg transition">
              <div className="w-12 h-12 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center text-2xl mb-4">
                📐
              </div>
              <h3 className="font-bold text-base text-[#111114]">Duplex (Both Sides) &amp; Legal</h3>
              <p className="text-xs text-[#54595f] mt-1.5">
                Single side (₹2) vs back-to-back duplex (₹3) aur Legal size ke alag pricing rules automatically calculate hote hain.
              </p>
            </div>

            <div className="bg-white border border-[#ece3d2] p-6 rounded-2xl hover:shadow-lg transition">
              <div className="w-12 h-12 rounded-xl bg-[#ecfdf5] text-[#059669] flex items-center justify-center text-2xl mb-4">
                💳
              </div>
              <h3 className="font-bold text-base text-[#111114]">Paisa Seedha Aapke Account</h3>
              <p className="text-xs text-[#54595f] mt-1.5">
                UPI aur online payment seedha aapke account me. 0% platform commission, unlimited print jobs.
              </p>
            </div>

            <div className="bg-white border border-[#ece3d2] p-6 rounded-2xl hover:shadow-lg transition">
              <div className="w-12 h-12 rounded-xl bg-[#fef2f2] text-[#dc2626] flex items-center justify-center text-2xl mb-4">
                🛡️
              </div>
              <h3 className="font-bold text-base text-[#111114]">Customer Privacy Auto-Purge</h3>
              <p className="text-xs text-[#54595f] mt-1.5">
                Print complete hote hi customer ki file server aur PC se turant permanently delete ho jati hai.
              </p>
            </div>

            <div className="bg-white border border-[#ece3d2] p-6 rounded-2xl hover:shadow-lg transition">
              <div className="w-12 h-12 rounded-xl bg-[#fffbeb] text-[#d97706] flex items-center justify-center text-2xl mb-4">
                📶
              </div>
              <h3 className="font-bold text-base text-[#111114]">Internet Disconnect Safe</h3>
              <p className="text-xs text-[#54595f] mt-1.5">
                Internet chala jaye to bhi jobs queue me safe rehti hain. Net wapas aate hi sab bari-bari print ho jata hai.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 8. COMPARISON TABLE (WhatsApp vs PrintFlow) */}
      <section id="comparison" className="py-16 px-4 bg-[#fff9ec]/60 border-y border-[#ece3d2]">
        <div className="max-w-4xl mx-auto space-y-4 text-center">
          <span className="text-[#ff2e63] font-black text-xs uppercase tracking-widest">
            PEHLE VS AB
          </span>
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-[#111114]">
            WhatsApp aur Pendrive Ka Jamana Gaya
          </h2>

          <div className="mt-8 bg-white border border-[#ece3d2] rounded-2xl overflow-x-auto shadow-lg">
            <table className="w-full min-w-[440px] text-left text-xs sm:text-sm">
              <thead className="bg-[#111114] text-white text-xs uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4 sm:px-6">Features</th>
                  <th className="py-3.5 px-4 sm:px-6 text-[#ef4444]">📱 WhatsApp / Pendrive</th>
                  <th className="py-3.5 px-4 sm:px-6 text-[#10b981]">⚡ PrintFlow QR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ece3d2]">
                <tr className="hover:bg-slate-50">
                  <td className="py-3 px-4 sm:px-6 font-bold">File Lena</td>
                  <td className="py-3 px-4 sm:px-6 text-[#6b7280]">Apna number do, chat dhundo</td>
                  <td className="py-3 px-4 sm:px-6 font-bold text-[#15803d]">QR scan — zero number share</td>
                </tr>
                <tr className="hover:bg-slate-50">
                  <td className="py-3 px-4 sm:px-6 font-bold">Payment lena</td>
                  <td className="py-3 px-4 sm:px-6 text-[#6b7280]">Yaad rakho kaun baaki hai</td>
                  <td className="py-3 px-4 sm:px-6 font-bold text-[#15803d]">Hisaab &amp; Record khud banta hai</td>
                </tr>
                <tr className="hover:bg-slate-50">
                  <td className="py-3 px-4 sm:px-6 font-bold">Shopkeeper ka time</td>
                  <td className="py-3 px-4 sm:px-6 text-[#6b7280]">Har print me manual download</td>
                  <td className="py-3 px-4 sm:px-6 font-bold text-[#15803d]">Print khud printer se nikalta hai</td>
                </tr>
                <tr className="hover:bg-slate-50">
                  <td className="py-3 px-4 sm:px-6 font-bold">Virus risk</td>
                  <td className="py-3 px-4 sm:px-6 text-[#ef4444] font-medium">Pendrive = Bada khatra</td>
                  <td className="py-3 px-4 sm:px-6 font-bold text-[#15803d]">Zero — safe phone cloud scan</td>
                </tr>
                <tr className="hover:bg-slate-50">
                  <td className="py-3 px-4 sm:px-6 font-bold">Platform Commission</td>
                  <td className="py-3 px-4 sm:px-6 text-[#6b7280]">—</td>
                  <td className="py-3 px-4 sm:px-6 font-bold text-[#15803d]">0% — Saara paisa aapka</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 9. TRANSPARENT PRICING GRID (Exact 5 Plans from Reference) */}
      <section id="pricing" className="py-16 px-4">
        <div className="max-w-6xl mx-auto space-y-4 text-center">
          <span className="text-[#ff2e63] font-black text-xs uppercase tracking-widest">
            PRICING PLANS
          </span>
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-[#111114]">
            Simple, Transparent Pricing
          </h2>
          <p className="text-sm text-[#54595f] max-w-xl mx-auto">
            All plans include unlimited print jobs, QR customer portal, desktop sync, and zero commission.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-8 text-left items-stretch">
            {/* 1. Free Trial */}
            <div className="bg-white border-1.5 border-[#ece3d2] rounded-2xl p-5 flex flex-col justify-between shadow-sm relative hover:-translate-y-1 transition">
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[#10b981] to-[#059669] text-white text-[10px] font-black px-2.5 py-0.5 rounded-full shadow-sm whitespace-nowrap">
                🎉 LAUNCH OFFER
              </span>
              <div>
                <h3 className="font-extrabold text-base text-[#111114]">Free Demo</h3>
                <div className="text-3xl font-black text-[#ff2e63] my-2">₹0</div>
                <div className="text-xs font-bold text-slate-800">2 Days access</div>
                <div className="text-[11px] text-slate-500 mb-4">No card needed, test immediately</div>
                <ul className="text-xs space-y-2 border-t border-slate-100 pt-3 text-slate-700 font-medium">
                  <li>✓ Unlimited print jobs</li>
                  <li>✓ QR customer portal</li>
                  <li>✓ Desktop auto-print</li>
                </ul>
              </div>
              <Link
                href="/signup?plan=FREE_TRIAL"
                className="w-full mt-5 py-2.5 rounded-xl border border-slate-300 font-bold text-xs hover:border-[#ff2e63] hover:text-[#ff2e63] transition text-center block"
              >
                Start 2-Day Free Demo
              </Link>
            </div>

            {/* 2. Monthly */}
            <div className="bg-white border-1.5 border-[#ece3d2] rounded-2xl p-5 flex flex-col justify-between shadow-sm hover:-translate-y-1 transition">
              <div>
                <h3 className="font-extrabold text-base text-[#111114]">Monthly</h3>
                <div className="text-3xl font-black text-[#ff2e63] my-2">₹49</div>
                <div className="text-xs font-bold text-slate-800">30 days access</div>
                <div className="text-[11px] text-slate-500 mb-4">Try it out for a full month</div>
                <ul className="text-xs space-y-2 border-t border-slate-100 pt-3 text-slate-700 font-medium">
                  <li>✓ Unlimited print jobs</li>
                  <li>✓ QR customer portal</li>
                  <li>✓ Desktop auto-print</li>
                  <li>✓ Priority support</li>
                </ul>
              </div>
              <Link
                href="/signup?plan=BASIC"
                className="w-full mt-5 py-2.5 rounded-xl border border-slate-300 font-bold text-xs hover:border-[#ff2e63] hover:text-[#ff2e63] transition text-center block"
              >
                Get Started
              </Link>
            </div>

            {/* 3. 6 Months (MOST POPULAR) */}
            <div className="bg-white border-2 border-[#ff2e63] rounded-2xl p-5 flex flex-col justify-between shadow-xl shadow-[#ff2e63]/15 relative scale-105 z-10">
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[#ff2e63] to-[#ff6b35] text-white text-[10px] font-black px-3 py-0.5 rounded-full shadow-md whitespace-nowrap">
                🔥 MOST POPULAR
              </span>
              <div>
                <h3 className="font-extrabold text-base text-[#111114]">6 Months</h3>
                <div className="text-3xl font-black text-[#ff2e63] my-2">₹249</div>
                <div className="text-xs font-bold text-slate-800">180 days access</div>
                <div className="text-[11px] text-slate-500 mb-4">Half-year top value saver</div>
                <ul className="text-xs space-y-2 border-t border-slate-100 pt-3 text-slate-700 font-medium">
                  <li>✓ Unlimited print jobs</li>
                  <li>✓ QR customer portal</li>
                  <li>✓ Desktop auto-print</li>
                  <li>✓ Priority WhatsApp support</li>
                </ul>
              </div>
              <Link
                href="/signup?plan=STANDARD"
                className="w-full mt-5 py-2.5 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#e11d48] text-white font-extrabold text-xs shadow-md shadow-[#ff2e63]/30 hover:opacity-95 transition text-center block"
              >
                Get Started
              </Link>
            </div>

            {/* 4. 1 Year */}
            <div className="bg-white border-1.5 border-[#ece3d2] rounded-2xl p-5 flex flex-col justify-between shadow-sm hover:-translate-y-1 transition">
              <div>
                <h3 className="font-extrabold text-base text-[#111114]">1 Year</h3>
                <div className="text-3xl font-black text-[#ff2e63] my-2">₹499</div>
                <div className="text-xs font-bold text-slate-800">365 days access</div>
                <div className="text-[11px] text-slate-500 mb-4">Best value for regular shops</div>
                <ul className="text-xs space-y-2 border-t border-slate-100 pt-3 text-slate-700 font-medium">
                  <li>✓ Unlimited print jobs</li>
                  <li>✓ QR customer portal</li>
                  <li>✓ Desktop auto-print</li>
                  <li>✓ Dedicated phone support</li>
                </ul>
              </div>
              <Link
                href="/signup?plan=PRO&coupon=PRINT50"
                className="w-full mt-5 py-2.5 rounded-xl border border-slate-300 font-bold text-xs hover:border-[#ff2e63] hover:text-[#ff2e63] transition text-center block"
              >
                Get 50% OFF (₹249)
              </Link>
            </div>

            {/* 5. Lifetime */}
            <div className="bg-white border-1.5 border-[#ece3d2] rounded-2xl p-5 flex flex-col justify-between shadow-sm relative hover:-translate-y-1 transition">
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[#9333ea] to-[#7e22ce] text-white text-[10px] font-black px-2.5 py-0.5 rounded-full shadow-sm whitespace-nowrap">
                👑 VIP LIFETIME
              </span>
              <div>
                <h3 className="font-extrabold text-base text-[#111114]">Lifetime</h3>
                <div className="text-3xl font-black text-[#ff2e63] my-2">₹1499</div>
                <div className="text-xs font-bold text-slate-800">Never expires</div>
                <div className="text-[11px] text-slate-500 mb-4">Pay once, use forever</div>
                <ul className="text-xs space-y-2 border-t border-slate-100 pt-3 text-slate-700 font-medium">
                  <li>✓ Unlimited print jobs</li>
                  <li>✓ Free future upgrades</li>
                  <li>✓ Desktop auto-print</li>
                  <li>✓ VIP priority support</li>
                </ul>
              </div>
              <Link
                href="/signup?plan=LIFETIME&coupon=PRINT50"
                className="w-full mt-5 py-2.5 rounded-xl border border-slate-300 font-bold text-xs hover:border-[#9333ea] hover:text-[#9333ea] transition text-center block"
              >
                Get 50% OFF (₹749)
              </Link>
            </div>
          </div>

          {/* 100% SECURE PAYMENTS TRUST CARD */}
          <div className="max-w-2xl mx-auto bg-white border border-[#e2e8f0] rounded-3xl p-6 text-center shadow-sm mt-10">
            <div className="inline-flex items-center gap-2 text-[#047857] font-bold text-sm">
              <Lock className="w-4 h-4" />
              <span>100% Secure Payments via Razorpay &amp; Cashfree</span>
            </div>
            <p className="text-xs text-[#64748b] mt-1 mb-4">
              Direct UPI, Google Pay, PhonePe, Paytm, Debit Card &amp; Net Banking support.
            </p>
            <div className="flex items-center justify-center gap-4 text-xs font-extrabold text-slate-400">
              <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-700">RAZORPAY</span>
              <span>•</span>
              <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-700">CASHFREE</span>
              <span>•</span>
              <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-700">BHIM UPI</span>
            </div>
            <p className="text-[11px] text-[#64748b] mt-3 max-w-lg mx-auto">
              Card aur UPI detail seedha secure banking page par jaati hai. PrintFlow kabhi koi credential store nahi karta.
            </p>
          </div>
        </div>
      </section>

      {/* 10. RECOUP CALCULATOR (Kitne din me wasool?) */}
      <section className="py-14 px-4 bg-[#fff9ec]/60 border-t border-[#ece3d2]">
        <div className="max-w-4xl mx-auto text-center space-y-3">
          <span className="text-[#ff2e63] font-black text-xs uppercase tracking-widest">
            HISAAB LAGAO
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-[#111114]">
            Kitne Din Me Setup Wasool?
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 text-center">
            <div className="bg-white border border-[#ece3d2] p-4 rounded-2xl">
              <div className="text-3xl font-black text-[#ff2e63]">15</div>
              <div className="text-xs text-[#54595f] mt-1 font-semibold">Roz ke print (min.)</div>
            </div>
            <div className="bg-white border border-[#ece3d2] p-4 rounded-2xl">
              <div className="text-3xl font-black text-[#ff2e63]">₹75</div>
              <div className="text-xs text-[#54595f] mt-1 font-semibold">Roz ki kamai (15 × ₹5)</div>
            </div>
            <div className="bg-white border border-[#ece3d2] p-4 rounded-2xl">
              <div className="text-3xl font-black text-[#ff2e63]">₹2,250</div>
              <div className="text-xs text-[#54595f] mt-1 font-semibold">Mahine ki kamai</div>
            </div>
            <div className="bg-white border border-[#ece3d2] p-4 rounded-2xl">
              <div className="text-3xl font-black text-[#16a34a]">2 Hafte</div>
              <div className="text-xs text-[#54595f] mt-1 font-semibold">Pura software wasool ✅</div>
            </div>
          </div>
        </div>
      </section>

      {/* 11. PARTNER CTA BANNER */}
      <section className="py-14 px-4 bg-gradient-to-r from-[#17171b] via-[#2e1065] to-[#17171b] text-white text-center">
        <div className="max-w-3xl mx-auto space-y-3">
          <span className="text-[#ffd22e] font-black text-xs uppercase tracking-widest">
            SAATH MILKAR KAMAO
          </span>
          <h2 className="text-2xl sm:text-4xl font-black">
            Become an Agent / Partner — Earn Lifetime
          </h2>
          <p className="text-sm text-[#cbd5e1] max-w-xl mx-auto">
            Har dukaan onboard karne par ₹200 instant commission + apna installation margin. Koi investment nahi.
          </p>
          <div className="pt-4 flex justify-center gap-3">
            <button
              onClick={openInquiryModal}
              className="px-6 py-3 rounded-full bg-gradient-to-r from-[#ff2e63] to-[#ff6b35] text-white font-extrabold text-sm shadow-lg hover:opacity-95 transition"
            >
              Agent Program Join Karein
            </button>
            <button
              onClick={openInquiryModal}
              className="px-6 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-sm border border-white/20 transition"
            >
              White Label Inquiry
            </button>
          </div>
        </div>
      </section>

      {/* 12. FAQ ACCORDION */}
      <section id="faq" className="py-16 px-4">
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="text-center space-y-2">
            <span className="text-[#ff2e63] font-black text-xs uppercase tracking-widest">
              FAQ
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-[#111114]">
              Aksar Pooche Jaane Wale Sawaal
            </h2>
          </div>

          <div className="pt-6 space-y-3">
            {faqs.map((faq, idx) => (
              <div
                key={idx}
                className="bg-white border border-[#ece3d2] rounded-2xl overflow-hidden shadow-sm"
              >
                <button
                  onClick={() => setActiveFaq(activeFaq === idx ? null : idx)}
                  className="w-full p-4 sm:p-5 text-left font-bold text-sm sm:text-base flex items-center justify-between gap-4 text-[#111114]"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#ff2e63] transition-transform ${
                      activeFaq === idx ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {activeFaq === idx && (
                  <div className="px-4 sm:px-5 pb-5 text-xs sm:text-sm text-[#54595f] leading-relaxed border-t border-slate-50 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 13. BOTTOM FINAL CTA */}
      <section className="py-16 px-4 bg-[#fff9ec] border-t border-[#ece3d2] text-center">
        <div className="max-w-2xl mx-auto space-y-4">
          <h2 className="text-2xl sm:text-3xl font-black text-[#111114]">
            2 Minute Me Apni Dukaan Ko Smart Banao
          </h2>
          <p className="text-sm text-[#54595f]">
            Free demo ke saath shuru karo — apne hi printer par 2 din free test karo, phir decide karo.
          </p>
          <div className="pt-3 flex justify-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={openDemoModal}
              className="px-8 py-3.5 rounded-full bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-extrabold text-sm shadow-xl shadow-[#ff2e63]/30 hover:opacity-95 transition"
            >
              Start Free Demo
            </button>
            <button
              onClick={openInquiryModal}
              className="px-6 py-3.5 rounded-full bg-white border border-[#111114] text-[#111114] font-bold text-sm hover:bg-[#111114] hover:text-white transition"
            >
              💼 Business Inquiry
            </button>
          </div>
        </div>
      </section>

      {/* 14. 3-COLUMN FOOTER */}
      <footer className="bg-[#17171b] text-slate-400 pt-12 pb-20 px-4 border-t border-slate-800 text-xs">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 pb-8 border-b border-slate-800">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-white font-black text-base">
              <div className="w-7 h-7 rounded-lg bg-[#ff2e63] flex items-center justify-center text-white">
                <Printer className="w-4 h-4" />
              </div>
              <span>PrintFlow SaaS</span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              India&apos;s Zero-Commission QR Self-Service Printing Platform for Cyber Cafes, Photocopy Shops &amp; Stationery Stores.
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-white font-black uppercase tracking-wider text-[11px]">Product</div>
            <div className="flex flex-col gap-1.5">
              <Link href="/signup" className="hover:text-white transition">Register Print Shop</Link>
              <Link href="/login" className="hover:text-white transition">Shopkeeper Login</Link>
              <Link href="/setup-guide" className="hover:text-white transition">8-Step Setup Guide</Link>
              <Link href="/print/sharma-cyber-cafe" className="hover:text-white transition">Live Customer Scan Demo</Link>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-white font-black uppercase tracking-wider text-[11px]">Legal &amp; Policies</div>
            <div className="flex flex-col gap-1.5">
              <Link href="/about" className="hover:text-white transition">About PrintFlow</Link>
              <Link href="/privacy" className="hover:text-white transition">Privacy Policy (DPDP 2023)</Link>
              <Link href="/terms" className="hover:text-white transition">Terms of Service</Link>
              <Link href="/refund" className="hover:text-white transition">Refund &amp; Cancellation</Link>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-white font-black uppercase tracking-wider text-[11px]">Contact &amp; Support</div>
            <div className="space-y-1.5">
              <p>Email: support@printflow.in</p>
              <p>WhatsApp Support: +91 98765 43210</p>
              <p>Mon–Sat • 9:00 AM – 7:00 PM IST</p>
              <Link href="/contact" className="inline-block text-[#ffd22e] font-bold hover:underline pt-1">
                Open Support Form →
              </Link>
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <div>© 2026 PrintFlow SaaS. Made in India.</div>
          <div>0% Commission • Direct Razorpay &amp; Counter UPI Settlement</div>
        </div>
      </footer>

      {/* FLOATING WHATSAPP CHAT WIDGET */}
      <a
        href="https://wa.me/919876543210?text=Hi%20PrintFlow%2C%20I%20want%20to%20know%20more%20about%20QR%20auto-print%20for%20my%20shop."
        target="_blank"
        rel="noreferrer"
        className={`fixed ${
          dpdpAgreed ? "bottom-5" : "bottom-16"
        } right-4 z-40 px-4 py-2.5 rounded-full bg-[#10b981] hover:bg-[#059669] text-white font-black text-xs shadow-xl flex items-center gap-2 transition`}
      >
        <span>💬 Chat on WhatsApp</span>
      </a>

      {/* STICKY DPDP ACT 2023 PRIVACY BAR */}
      {!dpdpAgreed && (
        <div className="fixed bottom-0 inset-x-0 z-40 bg-[#111114]/95 backdrop-blur-md text-white border-t border-white/10 px-4 py-2.5">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 text-center sm:text-left">
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-black uppercase text-[10px] shrink-0">
                DPDP Act 2023 Verified
              </span>
              <span className="text-slate-300">
                100% Privacy: Customer files auto-delete immediately after printing or 10 min expiry.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link href="/privacy" className="text-[#ffd22e] font-bold hover:underline">
                Policy →
              </Link>
              <button
                type="button"
                onClick={handleDpdpAgree}
                className="px-3 py-1 rounded-lg bg-[#ff2e63] hover:bg-[#e11d48] text-white font-black"
              >
                I Agree ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIGHTWEIGHT 2-DAY FREE DEMO MODAL */}
      {showDemoModal && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 text-left shadow-2xl relative border border-[#ece3d2] max-h-[92vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setShowDemoModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 text-sm font-bold"
            >
              ✕
            </button>

            <div className="text-center space-y-1.5 mb-4">
              <h3 className="text-xl font-black text-[#111114]">🎯 2-Day Free Demo</h3>
              <p className="text-xs text-slate-500">
                Fill in the details — your Shop ID and password appear right here, instantly.
              </p>
              <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                🔒 Secure form • No payment • No card
              </div>
            </div>

            {demoCreds ? (
              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-[#f5f3ff] border border-[#ddd6fe] flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-black uppercase text-indigo-700">SHOP ID</div>
                    <div className="font-mono font-black text-base text-[#111114]">{demoCreds.shopId}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(demoCreds.shopId);
                      setDemoCopied("id");
                      setTimeout(() => setDemoCopied(null), 1500);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-black flex items-center gap-1"
                  >
                    {demoCopied === "id" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{demoCopied === "id" ? "Copied" : "Copy"}</span>
                  </button>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-black uppercase text-slate-500">PASSWORD</div>
                    <div className="font-mono font-black text-base text-[#111114]">{demoCreds.password}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(demoCreds.password);
                      setDemoCopied("pass");
                      setTimeout(() => setDemoCopied(null), 1500);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-black flex items-center gap-1"
                  >
                    {demoCopied === "pass" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{demoCopied === "pass" ? "Copied" : "Copy"}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`SHOP ID: ${demoCreds.shopId}\nPASSWORD: ${demoCreds.password}`);
                    setDemoCopied("both");
                    setTimeout(() => setDemoCopied(null), 1800);
                  }}
                  className="w-full py-2.5 rounded-xl border-2 border-dashed border-indigo-300 text-indigo-700 font-black text-xs flex items-center justify-center gap-1.5 hover:bg-indigo-50"
                >
                  {demoCopied === "both" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{demoCopied === "both" ? "Copied Both!" : "Copy both"}</span>
                </button>

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Link
                    href="/dashboard"
                    className="py-3 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-xs text-center shadow"
                  >
                    Open Dashboard →
                  </Link>
                  <Link
                    href={`/print/${demoCreds.slug}`}
                    target="_blank"
                    className="py-3 rounded-xl bg-[#111114] text-white font-black text-xs text-center"
                  >
                    Test QR Scan ↗
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleQuickDemoSubmit} className="space-y-3">
                {demoError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold text-center">
                    {demoError}
                    {demoPhoneExists && (
                      <div className="mt-1.5 flex justify-center gap-3">
                        <Link href="/signup?plan=BASIC" className="underline font-black">Register Paid Plan</Link>
                        <Link href="/login" className="underline font-black">Log In</Link>
                      </div>
                    )}
                  </div>
                )}

                <input
                  type="text"
                  required
                  placeholder="Your name"
                  value={demoOwnerName}
                  onChange={(e) => setDemoOwnerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#fffdf8] border border-slate-300 rounded-xl focus:border-[#ff2e63] focus:outline-none"
                />

                <div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    placeholder="WhatsApp number (10 digits)"
                    value={demoPhone}
                    onChange={(e) => void handleDemoPhoneChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#fffdf8] border border-slate-300 rounded-xl focus:border-[#ff2e63] focus:outline-none"
                  />
                  {/^[6-9]\d{9}$/.test(demoPhone) && !demoPhoneExists && (
                    <div className="text-[11px] font-bold text-emerald-700 mt-1">
                      ✅ Number looks good — we will send your Shop ID here too
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  required
                  placeholder="Shop name"
                  value={demoShopName}
                  onChange={(e) => setDemoShopName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#fffdf8] border border-slate-300 rounded-xl focus:border-[#ff2e63] focus:outline-none"
                />

                <input
                  type="text"
                  placeholder="Shop address / city"
                  value={demoAddress}
                  onChange={(e) => setDemoAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#fffdf8] border border-slate-300 rounded-xl focus:border-[#ff2e63] focus:outline-none"
                />

                <input
                  type="email"
                  required
                  placeholder="Email address"
                  value={demoEmail}
                  onChange={(e) => setDemoEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#fffdf8] border border-slate-300 rounded-xl focus:border-[#ff2e63] focus:outline-none"
                />

                <div className="px-3.5 py-2.5 text-xs font-bold bg-slate-100 border border-slate-200 rounded-xl text-slate-600">
                  🖨️ Default Printer (Auto-selected)
                </div>

                <label className="flex items-start gap-2 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={demoWindowsPc}
                    onChange={(e) => setDemoWindowsPc(e.target.checked)}
                    className="mt-0.5 accent-[#ff2e63]"
                  />
                  <span>I have a Windows PC/laptop to run the PrintFlow Agent.</span>
                </label>

                <label className="flex items-start gap-2 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={demoTerms}
                    onChange={(e) => setDemoTerms(e.target.checked)}
                    className="mt-0.5 accent-[#ff2e63]"
                  />
                  <span>
                    I agree to{" "}
                    <Link href="/terms" className="text-[#ff2e63] font-bold underline">Terms</Link>{" "}
                    &amp;{" "}
                    <Link href="/privacy" className="text-[#ff2e63] font-bold underline">Privacy Policy</Link>.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={demoSubmitting || demoPhoneExists}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-xs shadow-lg disabled:opacity-50"
                >
                  {demoSubmitting ? "Creating Demo Shop..." : "Start the Demo — Free ›"}
                </button>
                <div className="text-center text-[11px] text-slate-500">
                  Want a paid plan right away?{" "}
                  <Link href="/signup" className="text-[#ff2e63] font-bold underline">
                    Full Registration →
                  </Link>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* BUSINESS INQUIRY MODAL */}
      {showInquiryModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 text-left shadow-2xl relative border border-[#ece3d2]">
            <button
              onClick={() => setShowInquiryModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 text-sm font-bold"
            >
              ✕
            </button>

            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-[#fff2f5] text-[#ff2e63] flex items-center justify-center font-bold">
                💼
              </div>
              <h3 className="text-lg font-black text-[#111114]">Partner / White-Label Inquiry</h3>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Apna message chhoriye — hamari team aapse turant connect karegi.
            </p>

            {inqSuccess ? (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl text-center text-xs font-bold space-y-1">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <p>Inquiry Sent Successfully!</p>
                <p className="text-slate-500 font-normal">Hum aapse WhatsApp par sampark karenge.</p>
              </div>
            ) : (
              <form onSubmit={handleInquirySubmit} className="space-y-3">
                {inqError && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{inqError}</span>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Aapka Naam</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rajesh Kumar"
                    value={inqName}
                    onChange={(e) => setInqName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-[#ff2e63] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mobile / WhatsApp</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    pattern="[6-9][0-9]{9}"
                    required
                    placeholder="10-digit e.g. 9876543210"
                    value={inqMobile}
                    onChange={(e) => setInqMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-[#ff2e63] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Message</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Aap kis city me kaam karte hain ya white-label chahiye..."
                    value={inqMsg}
                    onChange={(e) => setInqMsg(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-[#ff2e63] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={inqSubmitting}
                  className="w-full py-3 rounded-xl bg-[#111114] text-white font-black text-xs hover:bg-slate-800 disabled:opacity-50 transition mt-2"
                >
                  {inqSubmitting ? "Sending Inquiry..." : "Send Inquiry"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
