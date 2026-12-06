"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Printer,
  IndianRupee,
  Layers,
  CheckCircle2,
  Clock,
  QrCode,
  Copy,
  RefreshCw,
  Download,
  Check,
  Smartphone,
  LayoutDashboard,
  Save,
  CreditCard,
  Sliders,
  LogOut,
  BarChart3,
  FileSpreadsheet
} from "lucide-react";

interface PrintJob {
  id: string;
  originalFileName: string;
  totalPages: number;
  copies: number;
  paperSize: string;
  isColor: boolean;
  isDuplex: boolean;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  printStatus: string;
  customerPhone?: string;
  createdAt: string;
}

interface PricingRuleItem {
  paperSize: string;
  isColor: boolean;
  isDuplex: boolean;
  perPagePrice: number;
  minimumOrder?: number;
}

interface PrinterItem {
  id: string;
  name: string;
  isColor: boolean;
  status: string;
}

interface ShopPayload {
  id?: string;
  slug?: string;
  apiToken?: string;
  counterCode?: string;
  ownerName?: string;
  name?: string;
  plan?: string;
  subscriptionExpiresAt?: string;
  upiId?: string;
  defaultBwPrinter?: string;
  defaultColorPrinter?: string;
  printers?: PrinterItem[];
  pricingRules?: PricingRuleItem[];
}

export default function ShopkeeperDashboard() {
  const router = useRouter();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<"queue" | "reports" | "settings">("queue");
  const [reportRange, setReportRange] = useState<"today" | "7d" | "all">("today");
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [showStandee, setShowStandee] = useState(false);
  const [showAgentModal, setShowAgentModal] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [printers, setPrinters] = useState<PrinterItem[]>([]);

  // Authenticated Shop Context
  const [shopId, setShopId] = useState("shop_sharma_001");
  const [shopSlug, setShopSlug] = useState("sharma-cyber-cafe");
  const [agentToken, setAgentToken] = useState("agent_sharma_cyber_live_token_99x");
  const [counterCode, setCounterCode] = useState("7890");
  const [ownerName, setOwnerName] = useState("Rakesh Sharma");
  const [shopPlan, setShopPlan] = useState("PRO");
  const [subscriptionExpiresAt, setSubscriptionExpiresAt] = useState<string | undefined>(undefined);

  // Shop Settings State
  const [shopName, setShopName] = useState("Sharma Cyber Cafe & Xerox Center");
  const [shopUpiId, setShopUpiId] = useState("sharma.cyber@upi");
  const [defaultBwPrinter, setDefaultBwPrinter] = useState("");
  const [defaultColorPrinter, setDefaultColorPrinter] = useState("");
  const [rates, setRates] = useState({
    bwSingle: 2.0,
    bwDuplex: 3.0,
    colorSingle: 10.0,
    colorDuplex: 18.0,
    legalBw: 3.0,
    minOrder: 2.0,
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState(false);

  const applyShopPayload = useCallback((shop: ShopPayload, syncFormFields = true) => {
    if (!shop) return;
    if (shop.id) setShopId(shop.id);
    if (shop.slug) setShopSlug(shop.slug);
    if (shop.apiToken) setAgentToken(shop.apiToken);
    if (shop.counterCode) setCounterCode(shop.counterCode);
    if (shop.ownerName) setOwnerName(shop.ownerName);
    if (shop.plan) setShopPlan(shop.plan);
    if (shop.subscriptionExpiresAt !== undefined) setSubscriptionExpiresAt(shop.subscriptionExpiresAt);
    if (shop.printers) setPrinters(shop.printers);

    if (!syncFormFields) return;

    if (shop.name) setShopName(shop.name);
    if (shop.upiId !== undefined) setShopUpiId(shop.upiId);
    if (shop.defaultBwPrinter !== undefined) setDefaultBwPrinter(shop.defaultBwPrinter);
    if (shop.defaultColorPrinter !== undefined) setDefaultColorPrinter(shop.defaultColorPrinter);

    if (shop.pricingRules && Array.isArray(shop.pricingRules)) {
      const rules = shop.pricingRules;
      const bwS = rules.find((r) => r.paperSize === "A4" && !r.isColor && !r.isDuplex);
      const bwD = rules.find((r) => r.paperSize === "A4" && !r.isColor && r.isDuplex);
      const colS = rules.find((r) => r.paperSize === "A4" && r.isColor && !r.isDuplex);
      const colD = rules.find((r) => r.paperSize === "A4" && r.isColor && r.isDuplex);
      const leg = rules.find((r) => r.paperSize === "Legal");

      setRates({
        bwSingle: bwS?.perPagePrice ?? 2.0,
        bwDuplex: bwD?.perPagePrice ?? 3.0,
        colorSingle: colS?.perPagePrice ?? 10.0,
        colorDuplex: colD?.perPagePrice ?? 18.0,
        legalBw: leg?.perPagePrice ?? 3.0,
        minOrder: bwS?.minimumOrder ?? 2.0,
      });
    }
  }, []);

  const fetchShopData = useCallback(async (slugToLoad: string, syncFormFields = false) => {
    try {
      const res = await fetch(`/api/shops/${slugToLoad}`);
      if (res.ok) {
        const data = await res.json();
        if (data.shop) {
          applyShopPayload(data.shop, syncFormFields);
        }
      }
    } catch {}
  }, [applyShopPayload]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSuccess(false);
    try {
      const pricingRules = [
        { paperSize: "A4", isColor: false, isDuplex: false, perPagePrice: Number(rates.bwSingle), minimumOrder: Number(rates.minOrder) },
        { paperSize: "A4", isColor: false, isDuplex: true, perPagePrice: Number(rates.bwDuplex), minimumOrder: Number(rates.minOrder) },
        { paperSize: "A4", isColor: true, isDuplex: false, perPagePrice: Number(rates.colorSingle), minimumOrder: Number(rates.minOrder) },
        { paperSize: "A4", isColor: true, isDuplex: true, perPagePrice: Number(rates.colorDuplex), minimumOrder: Number(rates.minOrder) },
        { paperSize: "Legal", isColor: false, isDuplex: false, perPagePrice: Number(rates.legalBw), minimumOrder: Number(rates.minOrder) },
        { paperSize: "Legal", isColor: false, isDuplex: true, perPagePrice: Number(rates.legalBw * 1.6), minimumOrder: Number(rates.minOrder) },
      ];

      const res = await fetch(`/api/shops/${shopSlug}/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: shopName,
          upiId: shopUpiId,
          defaultBwPrinter,
          defaultColorPrinter,
          pricingRules,
        }),
      });

      if (res.ok) {
        setSettingsSuccess(true);
        setTimeout(() => setSettingsSuccess(false), 3000);
      } else {
        alert("Failed to update settings");
      }
    } catch (err) {
      console.error("Save settings error:", err);
      alert("Error saving settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const fetchJobs = useCallback(async (idToLoad: string) => {
    try {
      const res = await fetch(`/api/jobs?shopId=${encodeURIComponent(idToLoad)}`);
      if (res.ok) {
        const data = await res.json();
        setJobs(data.jobs || []);
      }
    } catch (err) {
      console.error("Failed to fetch jobs:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    let interval: ReturnType<typeof setInterval> | null = null;

    async function initDashboard() {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) {
          router.replace("/login");
          return;
        }
        const data = await res.json();
        if (!data.authenticated || !data.shop) {
          router.replace("/login");
          return;
        }

        if (!mounted) return;
        applyShopPayload(data.shop);
        setCheckingAuth(false);

        const activeShopId = data.shop.id;
        const activeSlug = data.shop.slug;
        await fetchJobs(activeShopId);

        interval = setInterval(() => {
          fetchJobs(activeShopId);
          fetchShopData(activeSlug, false);
        }, 3000);
      } catch {
        router.replace("/login");
      }
    }

    initDashboard();

    return () => {
      mounted = false;
      if (interval) clearInterval(interval);
    };
  }, [router, applyShopPayload, fetchJobs, fetchShopData]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const handleApprove = async (jobId: string) => {
    setApprovingId(jobId);
    try {
      const res = await fetch(`/api/jobs/${jobId}/counter-approve`, {
        method: "POST",
      });
      if (res.ok) {
        await fetchJobs(shopId);
      }
    } catch (err) {
      console.error("Approval failed:", err);
    } finally {
      setApprovingId(null);
    }
  };

  const copyToken = () => {
    navigator.clipboard.writeText(agentToken);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#fff9ec] flex flex-col items-center justify-center p-4 text-slate-600">
        <RefreshCw className="w-8 h-8 text-[#ff2e63] animate-spin mb-3" />
        <p className="text-sm font-bold text-[#111114]">Verifying shop session...</p>
      </div>
    );
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

  const pendingCount = jobs.filter((j) => j.printStatus === "AWAITING_PAYMENT").length;
  const todaysPaidJobs = jobs.filter(
    (j) =>
      (j.printStatus === "PRINTED" || j.paymentStatus === "PAID") &&
      new Date(j.createdAt).getTime() >= startOfToday
  );
  const todayRevenue = todaysPaidJobs.reduce((sum, j) => sum + j.totalAmount, 0);
  const totalPagesPrinted = todaysPaidJobs.reduce((sum, j) => sum + j.totalPages * j.copies, 0);

  const filteredReportJobs = jobs.filter((j) => {
    const t = new Date(j.createdAt).getTime();
    if (reportRange === "today") return t >= startOfToday;
    if (reportRange === "7d") return t >= sevenDaysAgo;
    return true;
  });

  const reportPaidJobs = filteredReportJobs.filter(
    (j) => j.paymentStatus === "PAID" || j.printStatus === "PRINTED"
  );
  const reportTotalRevenue = reportPaidJobs.reduce((s, j) => s + j.totalAmount, 0);
  const reportUpiRevenue = reportPaidJobs
    .filter((j) => j.paymentMethod === "UPI")
    .reduce((s, j) => s + j.totalAmount, 0);
  const reportCashRevenue = reportPaidJobs
    .filter((j) => j.paymentMethod !== "UPI")
    .reduce((s, j) => s + j.totalAmount, 0);
  const reportBwPages = reportPaidJobs
    .filter((j) => !j.isColor)
    .reduce((s, j) => s + j.totalPages * j.copies, 0);
  const reportColorPages = reportPaidJobs
    .filter((j) => j.isColor)
    .reduce((s, j) => s + j.totalPages * j.copies, 0);

  const exportDaybookCsv = () => {
    const header = [
      "Token",
      "Date",
      "Document",
      "Pages",
      "Copies",
      "ColorMode",
      "Sides",
      "PaperSize",
      "AmountINR",
      "PaymentMethod",
      "PaymentStatus",
      "PrintStatus",
    ];
    const sanitizeCsvCell = (val: string) => {
      const escaped = val.replace(/"/g, '""');
      const formulaSafe = /^[=+\-@]/.test(escaped) ? `'${escaped}` : escaped;
      return `"${formulaSafe}"`;
    };
    const rows = filteredReportJobs.map((j) => [
      j.id,
      new Date(j.createdAt).toLocaleString("en-IN").replace(/,/g, ""),
      sanitizeCsvCell(j.originalFileName),
      j.totalPages,
      j.copies,
      j.isColor ? "Colour" : "B&W",
      j.isDuplex ? "Duplex" : "Single",
      j.paperSize,
      j.totalAmount.toFixed(2),
      j.paymentMethod,
      j.paymentStatus,
      j.printStatus,
    ]);
    const csv = "\uFEFF" + [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `PrintFlow-Daybook-${shopSlug}-${reportRange}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#fff9ec] text-[#111114] flex flex-col md:flex-row selection:bg-[#ffd22e]">
      {/* 1. LEFT SIDEBAR */}
      <aside className="w-full md:w-64 bg-[#17171b] text-slate-300 p-5 flex flex-col justify-between shrink-0 border-r border-[#26262e]">
        <div className="space-y-6">
          {/* Brand */}
          <div className="flex items-center gap-3 pb-4 border-b border-[#26262e]">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#ff2e63] to-[#ff6b35] flex items-center justify-center text-white shadow-md">
              <Printer className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-black text-white text-base">PrintFlow</div>
              <div className="text-[10px] text-slate-400 font-bold truncate">{shopName}</div>
            </div>
          </div>

          {/* Nav Items */}
          <nav className="space-y-1 text-xs font-bold">
            <button
              onClick={() => setActiveTab("queue")}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition text-left ${
                activeTab === "queue"
                  ? "bg-[#ff2e63]/20 text-[#ff2e63] border-l-4 border-[#ff2e63]"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Live Print Queue</span>
            </button>

            <button
              onClick={() => setActiveTab("reports")}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition text-left ${
                activeTab === "reports"
                  ? "bg-[#ff2e63]/20 text-[#ff2e63] border-l-4 border-[#ff2e63]"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <span>Reports &amp; Daybook</span>
            </button>

            <button
              onClick={() => setActiveTab("settings")}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition text-left ${
                activeTab === "settings"
                  ? "bg-[#ff2e63]/20 text-[#ff2e63] border-l-4 border-[#ff2e63]"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Sliders className="w-4 h-4 text-[#ffd22e]" />
              <span>Rates &amp; Payment Settings</span>
            </button>

            <button
              onClick={() => setShowStandee(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition text-left"
            >
              <QrCode className="w-4 h-4 text-emerald-400" />
              <span>Counter QR Standee</span>
            </button>

            <Link
              href={`/print/${shopSlug}`}
              target="_blank"
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition"
            >
              <Smartphone className="w-4 h-4 text-cyan-400" />
              <span>Customer Mobile Scan</span>
            </Link>
          </nav>

          {/* Connected Printers Box */}
          <div className="bg-[#1f1f25] border border-[#2e2e38] rounded-2xl p-3.5 space-y-2 text-xs">
            <div className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center justify-between">
              <span>Connected Printers</span>
              <span className="w-2 h-2 rounded-full bg-[#10b981] animate-pulse" />
            </div>
            <div className="space-y-1.5 text-[11px]">
              {printers.length === 0 ? (
                <div className="text-slate-500 text-[10px] py-1">Connecting to print agent...</div>
              ) : (
                printers.slice(0, 4).map((p) => (
                  <div key={p.id} className="flex justify-between items-center text-white font-medium">
                    <span className="truncate max-w-[130px]" title={p.name}>
                      {p.name}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                        p.isColor ? "bg-amber-950 text-amber-400" : "bg-emerald-950 text-emerald-400"
                      }`}
                    >
                      {p.isColor ? "Colour" : "B&W"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Agent Status Strip */}
        <div className="bg-[#1f1f25] border border-[#2e2e38] rounded-2xl p-3 text-xs space-y-2.5 mt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-400 font-bold">
              <span className={`w-2.5 h-2.5 rounded-full ${printers.length > 0 ? "bg-emerald-500 shadow-[0_0_8px_#10b981]" : "bg-amber-400 animate-pulse"}`} />
              <span>{printers.length > 0 ? "Agent Online" : "Agent Offline"}</span>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">
              {printers.length} printer{printers.length === 1 ? "" : "s"}
            </span>
          </div>

          <button
            onClick={() => setShowAgentModal(true)}
            className="w-full py-1.5 rounded-lg bg-gradient-to-r from-[#ff2e63] to-[#ff5722] hover:opacity-90 text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition shadow"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Agent (.zip)</span>
          </button>

          <button
            onClick={copyToken}
            className="w-full py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 text-[10px] font-bold flex items-center justify-center gap-1 transition"
          >
            {copiedToken ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copiedToken ? "Token Copied!" : "Copy Pairing Token"}</span>
          </button>

          <button
            onClick={handleLogout}
            className="w-full py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 text-[10px] font-bold flex items-center justify-center gap-1 transition border border-red-500/20"
          >
            <LogOut className="w-3 h-3" />
            <span>Logout ({ownerName.split(" ")[0]})</span>
          </button>
        </div>
      </aside>

      {/* 2. MAIN CONTENT AREA */}
      <main className="flex-1 p-4 sm:p-8 space-y-6">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#ece3d2] rounded-2xl p-4 shadow-sm">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-black text-[#111114]">
                {shopName}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-[#ffd22e] text-[10px] font-mono font-black">
                Shop ID: {shopId}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#10b981]/15 text-[#047857] border border-[#10b981]/30 text-xs font-black">
                Counter Code: {counterCode}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ffd22e]/30 text-[#111114] text-[10px] font-black uppercase">
                Plan: {shopPlan}
              </span>
            </div>
            <p className="text-xs text-[#64748b] mt-0.5">
              Live automated Xerox counter • Zero WhatsApp downloads
              {subscriptionExpiresAt
                ? ` • Valid till ${new Date(subscriptionExpiresAt).toLocaleDateString("en-IN")}`
                : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold border border-slate-200">
              <button
                onClick={() => setActiveTab("queue")}
                className={`px-3 py-1.5 rounded-lg transition ${
                  activeTab === "queue"
                    ? "bg-white shadow text-[#ff2e63] font-black"
                    : "text-slate-600 hover:text-black"
                }`}
              >
                Queue ({jobs.length})
              </button>
              <button
                onClick={() => setActiveTab("reports")}
                className={`px-3 py-1.5 rounded-lg transition ${
                  activeTab === "reports"
                    ? "bg-white shadow text-[#ff2e63] font-black"
                    : "text-slate-600 hover:text-black"
                }`}
              >
                Reports
              </button>
              <button
                onClick={() => setActiveTab("settings")}
                className={`px-3 py-1.5 rounded-lg transition ${
                  activeTab === "settings"
                    ? "bg-white shadow text-[#ff2e63] font-black"
                    : "text-slate-600 hover:text-black"
                }`}
              >
                Rates &amp; UPI
              </button>
            </div>

            <button
              onClick={() => setShowAgentModal(true)}
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-black text-white font-bold text-xs shadow-sm flex items-center gap-1.5 transition"
            >
              <Printer className="w-4 h-4 text-[#ffd22e]" />
              <span>Connect Printer</span>
            </button>
            <button
              onClick={() => setShowStandee(true)}
              className="px-3.5 py-2 rounded-xl bg-[#ffd22e] hover:bg-[#ffc000] text-[#111114] font-extrabold text-xs shadow-sm flex items-center gap-1.5 transition"
            >
              <QrCode className="w-4 h-4" />
              <span>Print Standee QR</span>
            </button>
            <button
              onClick={() => fetchJobs(shopId)}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              title="Refresh Queue"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4 Stat Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#ece3d2] rounded-2xl p-4 shadow-sm">
            <div className="flex justify-between items-center text-xs text-[#64748b] font-bold">
              <span>Today&apos;s Income</span>
              <IndianRupee className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-3xl font-black text-[#ff2e63] mt-2">
              ₹{todayRevenue.toFixed(2)}
            </div>
            <div className="text-[11px] text-[#059669] font-bold mt-1">
              ✓ Direct to shopkeeper
            </div>
          </div>

          <div className="bg-white border-2 border-[#ff6b35] rounded-2xl p-4 shadow-md shadow-[#ff6b35]/10">
            <div className="flex justify-between items-center text-xs text-[#64748b] font-bold">
              <span>Counter Approval Pending</span>
              <Clock className="w-4 h-4 text-[#ea580c]" />
            </div>
            <div className="text-3xl font-black text-[#ea580c] mt-2">
              {pendingCount}
            </div>
            <div className="text-[11px] text-[#ea580c] font-bold mt-1">
              Needs 1-click &quot;Approve&quot;
            </div>
          </div>

          <div className="bg-white border border-[#ece3d2] rounded-2xl p-4 shadow-sm">
            <div className="flex justify-between items-center text-xs text-[#64748b] font-bold">
              <span>Pages Printed</span>
              <Layers className="w-4 h-4 text-[#7c3aed]" />
            </div>
            <div className="text-3xl font-black text-[#111114] mt-2">
              {totalPagesPrinted}
            </div>
            <div className="text-[11px] text-slate-500 font-bold mt-1">
              Single &amp; Duplex sheets
            </div>
          </div>

          <div className="bg-white border border-[#ece3d2] rounded-2xl p-4 shadow-sm">
            <div className="flex justify-between items-center text-xs text-[#64748b] font-bold">
              <span>Active Agent Status</span>
              <span className="w-2 h-2 rounded-full bg-[#10b981] animate-pulse" />
            </div>
            <div className="text-base font-black text-[#111114] mt-3">
              {printers.length > 0 ? `${printers.length} Printers Online` : "Ready & Polling"}
            </div>
            <div className="text-[11px] text-emerald-600 font-bold mt-0.5 truncate">
              {printers.length > 0
                ? `${printers[0].name}${printers.length > 1 ? ` (+${printers.length - 1} more)` : ""}`
                : "SumatraPDF CLI Spooler"}
            </div>
          </div>
        </div>

        {/* TAB 1: LIVE INCOMING QUEUE */}
        {activeTab === "queue" ? (
          <div id="queue" className="bg-white border border-[#ece3d2] rounded-3xl overflow-hidden shadow-xl">
            <div className="p-4 sm:p-5 border-b border-[#ece3d2] flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-[#111114]">
                  Live Counter Print Queue
                </h2>
                <p className="text-xs text-[#64748b] mt-0.5">
                  New customer uploads appear here in real-time
                </p>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#ff2e63]/10 text-[#ff2e63]">
                {jobs.length} Total Jobs
              </span>
            </div>

            {loading ? (
              <div className="p-12 text-center text-slate-500 text-sm font-bold">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#ff2e63] mb-2" />
                Loading print queue...
              </div>
            ) : jobs.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-sm font-medium">
                <Printer className="w-10 h-10 mx-auto text-slate-400 mb-2" />
                <p className="font-bold text-[#111114]">No print jobs in queue right now.</p>
                <p className="text-xs text-slate-400 mt-1">
                  Scan the counter QR on your phone to send a test document!
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#17171b] text-white uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Token</th>
                      <th className="py-3 px-4">Document</th>
                      <th className="py-3 px-4">Settings</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Payment</th>
                      <th className="py-3 px-4">Print Status</th>
                      <th className="py-3 px-4 text-right">Counter Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ece3d2]">
                    {jobs.map((job) => (
                      <tr key={job.id} className="hover:bg-[#fffdf8] transition">
                        <td className="py-3.5 px-4 font-mono font-black text-[#ff2e63] text-sm">
                          {job.id}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#111114] max-w-[200px] truncate">
                          {job.originalFileName}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 font-semibold">
                          <span>{job.totalPages} pgs</span> × {job.copies}{" "}
                          {job.isDuplex && (
                            <span className="text-[#ff2e63] bg-[#fff2f5] px-1.5 py-0.5 rounded text-[10px] ml-1 font-bold">
                              Duplex
                            </span>
                          )}
                          {job.isColor ? (
                            <span className="text-[#ea580c] bg-[#fff7ed] px-1.5 py-0.5 rounded text-[10px] ml-1 font-bold">
                              Colour
                            </span>
                          ) : (
                            <span className="text-slate-600 text-[10px] ml-1 font-medium">B&amp;W</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-black text-sm text-[#111114]">
                          ₹{job.totalAmount.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                              job.paymentStatus === "PAID"
                                ? "bg-[#dcfce7] text-[#15803d]"
                                : "bg-[#fef3c7] text-[#b45309]"
                            }`}
                          >
                            {job.paymentStatus} ({job.paymentMethod})
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                              job.printStatus === "PRINTED"
                                ? "bg-[#dcfce7] text-[#15803d]"
                                : job.printStatus === "PRINTING"
                                ? "bg-[#fef3c7] text-[#b45309] animate-pulse"
                                : job.printStatus === "QUEUED"
                                ? "bg-[#eff6ff] text-[#1d4ed8]"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {job.printStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {job.printStatus === "AWAITING_PAYMENT" ? (
                            <button
                              onClick={() => handleApprove(job.id)}
                              disabled={approvingId === job.id}
                              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] hover:opacity-95 disabled:opacity-50 text-white font-black text-xs shadow-md transition inline-flex items-center gap-1.5"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {approvingId === job.id ? "Approving..." : "Approve & Print"}
                              </span>
                            </button>
                          ) : job.printStatus === "FAILED" ? (
                            <button
                              onClick={() => handleApprove(job.id)}
                              disabled={approvingId === job.id}
                              className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-black text-xs shadow transition inline-flex items-center gap-1"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Retry</span>
                            </button>
                          ) : job.printStatus === "QUEUED" ? (
                            <span className="text-[#1d4ed8] font-bold text-xs italic">
                              Queued for Agent
                            </span>
                          ) : job.printStatus === "PRINTED" ? (
                            <span className="text-[#15803d] font-bold text-xs">
                              ✓ Printed
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs">-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : activeTab === "settings" ? (
          /* TAB 2: SHOP RATES & PAYMENT SETTINGS */
          <form onSubmit={handleSaveSettings} className="bg-white border border-[#ece3d2] rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#ece3d2]">
              <div>
                <h2 className="text-xl font-black text-[#111114] flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-[#ff2e63]" />
                  <span>Rates &amp; Payment Configuration</span>
                </h2>
                <p className="text-xs text-[#64748b] mt-1">
                  Customize customer prices per page and set your UPI ID for direct bank deposits
                </p>
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] hover:opacity-95 disabled:opacity-50 text-white font-black text-xs shadow-md transition flex items-center justify-center gap-2"
              >
                {savingSettings ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Saving Changes...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save All Changes</span>
                  </>
                )}
              </button>
            </div>

            {settingsSuccess && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Shop rates and UPI details updated successfully! Customer upload portal reflects new prices instantly.</span>
              </div>
            )}

            {/* Shop Identity & UPI ID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-black uppercase text-[#111114]">
                  Shop Display Name
                </label>
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="w-full bg-[#fffdf8] border border-[#ece3d2] rounded-xl px-3.5 py-2.5 text-xs font-bold text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                />
                <p className="text-[10px] text-slate-400">Shown to customers on the upload portal &amp; receipts</p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black uppercase text-[#111114]">
                  Shop UPI ID (Direct Bank Deposit)
                </label>
                <input
                  type="text"
                  value={shopUpiId}
                  onChange={(e) => setShopUpiId(e.target.value)}
                  placeholder="e.g. sharma.cyber@upi or 9876543210@paytm"
                  className="w-full bg-[#fffdf8] border border-[#ece3d2] rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                />
                <p className="text-[10px] text-slate-400">Customer GPay / PhonePe / Paytm payments go directly here</p>
              </div>
            </div>

            {/* Default Printer Selection (QR Se Print Auto-Routing) */}
            <div className="p-4 rounded-2xl bg-[#fff9ec] border border-[#ece3d2] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Printer className="w-4 h-4 text-[#ff2e63]" />
                  <h3 className="text-sm font-black text-[#111114]">
                    Default Physical Printers (Auto-Routing)
                  </h3>
                </div>
                <span className="text-[10px] font-bold text-slate-500">
                  {printers.length} synced from PC
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Default Black &amp; White Printer
                  </label>
                  <select
                    value={defaultBwPrinter}
                    onChange={(e) => setDefaultBwPrinter(e.target.value)}
                    className="w-full bg-white border border-[#d1d5db] rounded-xl px-3 py-2 text-xs font-bold text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                  >
                    <option value="">Auto-detect Laser / Brother</option>
                    {printers.map((p) => (
                      <option key={`bw_${p.id}`} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Default Colour Printer
                  </label>
                  <select
                    value={defaultColorPrinter}
                    onChange={(e) => setDefaultColorPrinter(e.target.value)}
                    className="w-full bg-white border border-[#d1d5db] rounded-xl px-3 py-2 text-xs font-bold text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                  >
                    <option value="">Auto-detect InkTank / Colour</option>
                    {printers.map((p) => (
                      <option key={`col_${p.id}`} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Pricing Matrix */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <IndianRupee className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-black text-[#111114]">Per-Page Rate Card (प्रति पेज दर)</h3>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                <div className="p-3.5 rounded-2xl bg-[#fffdf8] border border-[#ece3d2] space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">A4 B&amp;W Single (एक तरफ)</div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-black text-slate-400">₹</span>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={rates.bwSingle}
                      onChange={(e) => setRates({ ...rates, bwSingle: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-[#d1d5db] rounded-lg px-2.5 py-1.5 text-xs font-black text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#fffdf8] border border-[#ece3d2] space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">A4 B&amp;W Duplex (दोनों तरफ)</div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-black text-slate-400">₹</span>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={rates.bwDuplex}
                      onChange={(e) => setRates({ ...rates, bwDuplex: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-[#d1d5db] rounded-lg px-2.5 py-1.5 text-xs font-black text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#fffdf8] border border-[#ece3d2] space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">A4 Colour Single (कलर)</div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-black text-slate-400">₹</span>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={rates.colorSingle}
                      onChange={(e) => setRates({ ...rates, colorSingle: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-[#d1d5db] rounded-lg px-2.5 py-1.5 text-xs font-black text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#fffdf8] border border-[#ece3d2] space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">A4 Colour Duplex (दोनों तरफ)</div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-black text-slate-400">₹</span>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={rates.colorDuplex}
                      onChange={(e) => setRates({ ...rates, colorDuplex: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-[#d1d5db] rounded-lg px-2.5 py-1.5 text-xs font-black text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#fffdf8] border border-[#ece3d2] space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">Legal Paper (लीगल पेपर)</div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-black text-slate-400">₹</span>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={rates.legalBw}
                      onChange={(e) => setRates({ ...rates, legalBw: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-[#d1d5db] rounded-lg px-2.5 py-1.5 text-xs font-black text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#fffdf8] border border-[#ece3d2] space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">Minimum Order (न्यूनतम शुल्क)</div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-black text-slate-400">₹</span>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={rates.minOrder}
                      onChange={(e) => setRates({ ...rates, minOrder: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-[#d1d5db] rounded-lg px-2.5 py-1.5 text-xs font-black text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Razorpay Gateway Status */}
            <div className="p-4 rounded-2xl bg-[#17171b] text-white space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#ffd22e]" />
                  <span className="text-xs font-bold">Razorpay Online Gateway Integration</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-black">
                  Active (All UPI Apps &amp; Cards Supported)
                </span>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                When customers pay online, the money is captured via Razorpay and PrintFlow automatically sends the print command to your physical printer without you touching the keyboard.
              </p>

              <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-400 font-mono">
                <span>Webhook Endpoint: /api/webhooks/razorpay</span>
                <span className="text-emerald-400">Auto-Print Webhook Active ✓</span>
              </div>
            </div>
          </form>
        ) : (
          /* TAB 3: REPORTS & DAYBOOK */
          <div className="bg-white border border-[#ece3d2] rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#ece3d2]">
              <div>
                <h2 className="text-xl font-black text-[#111114] flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-[#ff2e63]" />
                  <span>Daily Accounting &amp; Daybook</span>
                </h2>
                <p className="text-xs text-[#64748b] mt-1">
                  Track Cash vs. Online UPI earnings, paper count, and export CSV reports
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold border border-slate-200">
                  {(["today", "7d", "all"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReportRange(r)}
                      className={`px-3 py-1.5 rounded-lg transition ${
                        reportRange === r
                          ? "bg-white shadow text-[#111114] font-black"
                          : "text-slate-500 hover:text-black"
                      }`}
                    >
                      {r === "today" ? "Today" : r === "7d" ? "Last 7 Days" : "All Time"}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={exportDaybookCsv}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] hover:opacity-95 text-white font-black text-xs shadow-md transition flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Export CSV Daybook</span>
                </button>
              </div>
            </div>

            {/* Financial Breakdown Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-[#fff9ec] border border-[#ece3d2]">
                <div className="text-[11px] font-bold text-slate-600">Total Collected</div>
                <div className="text-2xl font-black text-[#ff2e63] mt-1">
                  ₹{reportTotalRevenue.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500 mt-1 font-bold">
                  {reportPaidJobs.length} paid orders
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                <div className="text-[11px] font-bold text-emerald-800">Online UPI / Razorpay</div>
                <div className="text-2xl font-black text-emerald-700 mt-1">
                  ₹{reportUpiRevenue.toFixed(2)}
                </div>
                <div className="text-[10px] text-emerald-600 mt-1 font-bold">
                  0% fee direct to bank
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                <div className="text-[11px] font-bold text-amber-800">Cash / Counter QR</div>
                <div className="text-2xl font-black text-amber-700 mt-1">
                  ₹{reportCashRevenue.toFixed(2)}
                </div>
                <div className="text-[10px] text-amber-700 mt-1 font-bold">
                  Approved at counter
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-600">Paper Usage</div>
                <div className="text-2xl font-black text-[#111114] mt-1">
                  {reportBwPages + reportColorPages} pgs
                </div>
                <div className="text-[10px] text-slate-500 mt-1 font-bold">
                  {reportBwPages} B&amp;W • {reportColorPages} Colour
                </div>
              </div>
            </div>

            {/* Transaction Ledger */}
            {filteredReportJobs.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 font-bold bg-[#fffdf8] rounded-2xl border border-[#ece3d2]">
                No print transactions recorded for this period yet.
              </div>
            ) : (
              <div className="overflow-x-auto border border-[#ece3d2] rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#17171b] text-white uppercase text-[10px]">
                    <tr>
                      <th className="py-2.5 px-4">Token</th>
                      <th className="py-2.5 px-4">Time</th>
                      <th className="py-2.5 px-4">File</th>
                      <th className="py-2.5 px-4">Volume</th>
                      <th className="py-2.5 px-4">Mode</th>
                      <th className="py-2.5 px-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ece3d2]">
                    {filteredReportJobs.map((job) => (
                      <tr key={`rep_${job.id}`} className="hover:bg-[#fffdf8]">
                        <td className="py-2.5 px-4 font-mono font-bold text-[#ff2e63]">{job.id}</td>
                        <td className="py-2.5 px-4 text-slate-500">
                          {new Date(job.createdAt).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="py-2.5 px-4 font-bold max-w-[180px] truncate">{job.originalFileName}</td>
                        <td className="py-2.5 px-4 text-slate-600">
                          {job.totalPages * job.copies} pgs ({job.isColor ? "Colour" : "B&W"})
                        </td>
                        <td className="py-2.5 px-4 font-bold">{job.paymentMethod}</td>
                        <td className="py-2.5 px-4 text-right font-black">₹{job.totalAmount.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {/* 3. PRINTABLE COUNTER STANDEE MODAL */}
      {showStandee && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white text-[#111114] rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl relative border-4 border-[#ff2e63]">
            <button
              onClick={() => setShowStandee(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-800 text-sm font-black"
            >
              ✕
            </button>

            <div className="inline-block px-3 py-1 rounded-full bg-[#fff2f5] text-[#ff2e63] text-xs font-black mb-2">
              SELF-SERVICE XEROX COUNTER
            </div>

            <h3 className="text-xl font-black text-[#111114]">
              {shopName}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Scan with your Phone Camera or Google Lens
            </p>

            <div className="my-4 p-4 bg-[#fffdf8] rounded-2xl border-2 border-dashed border-[#ff2e63] inline-block shadow-inner">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/qr/${shopSlug}`}
                alt="Counter Print QR"
                className="w-52 h-52 mx-auto object-contain"
              />
            </div>

            <div className="space-y-1.5 text-xs text-slate-700 font-bold text-left bg-[#fff9ec] p-3 rounded-xl border border-[#ece3d2]">
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-[#ff2e63] text-white flex items-center justify-center text-[10px] font-black">
                  1
                </span>
                <span>QR scan karein aur file upload karein</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-[#ff2e63] text-white flex items-center justify-center text-[10px] font-black">
                  2
                </span>
                <span>Single / Duplex &amp; B&amp;W / Colour chunein</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-[#ff2e63] text-white flex items-center justify-center text-[10px] font-black">
                  3
                </span>
                <span>Online ya counter par pay karein aur print lein</span>
              </div>
            </div>

            <button
              onClick={() => window.print()}
              className="mt-4 w-full py-3 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-xs shadow-lg transition flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Print This Standee for Counter</span>
            </button>
          </div>
        </div>
      )}
      {/* 4. AGENT SETUP & PAIRING MODAL */}
      {showAgentModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#121216] border border-[#262630] text-white rounded-3xl max-w-xl w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setShowAgentModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white text-lg font-bold w-8 h-8 rounded-full bg-white/5 flex items-center justify-center"
            >
              ✕
            </button>

            {/* Modal Header */}
            <div className="flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#ff2e63] to-[#ff5722] flex items-center justify-center text-white shadow-lg">
                <Printer className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-white">
                  Connect Shop PC &amp; Printers
                </h3>
                <p className="text-xs text-slate-400">
                  Zero setup • Silent physical printing • Works with all USB / Wi-Fi printers
                </p>
              </div>
            </div>

            {/* Live Hardware Status */}
            <div className="mb-6 p-4 rounded-2xl bg-[#191920] border border-[#2a2a36]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-300">Live Hardware Status:</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black inline-flex items-center gap-1.5 ${
                    printers.length > 0
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                      : "bg-amber-500/15 text-amber-400 border border-amber-500/30 animate-pulse"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      printers.length > 0 ? "bg-emerald-400" : "bg-amber-400"
                    }`}
                  />
                  {printers.length > 0 ? `${printers.length} Printers Detected Online` : "Waiting for Agent..."}
                </span>
              </div>

              {printers.length > 0 ? (
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {printers.map((p) => (
                    <div
                      key={p.id}
                      className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center gap-2 text-xs"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="font-bold text-slate-200 truncate">{p.name}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 mt-1 italic">
                  Run the downloaded agent on your shop computer to connect your Brother, HP, or Epson printer automatically.
                </p>
              )}
            </div>

            {/* 3 Step Setup Guide */}
            <div className="space-y-3 mb-6">
              {/* Step 1 */}
              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                <div className="w-7 h-7 rounded-xl bg-[#ff2e63] text-white flex items-center justify-center text-xs font-black shrink-0">
                  1
                </div>
                <div className="flex-1">
                  <div className="font-bold text-sm text-white">Download PrintFlow Agent</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Pre-configured for {shopName} with Shop ID ({shopId}) &amp; security token embedded.
                  </div>
                  <a
                    href={`/api/agent/download?shopId=${encodeURIComponent(shopId)}`}
                    download={`PrintFlow-Agent-${shopSlug}.zip`}
                    className="inline-flex items-center gap-2 mt-2.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] hover:opacity-95 text-white font-black text-xs shadow-md transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download PrintFlow-Agent-{shopSlug}.zip</span>
                  </a>
                </div>
              </div>

              {/* Step 2 */}
              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                <div className="w-7 h-7 rounded-xl bg-slate-700 text-white flex items-center justify-center text-xs font-black shrink-0">
                  2
                </div>
                <div className="flex-1">
                  <div className="font-bold text-sm text-white">Extract &amp; Auto-Start</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Right-click the zip &rarr; <b>Extract All</b>. Double-click <b>install-autostart.bat</b>.
                  </div>
                  <div className="text-[11px] text-emerald-400 font-bold mt-1">
                    ✓ Automatically runs on Windows boot every morning in the background.
                  </div>
                </div>
              </div>

              {/* Step 3 */}
              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                <div className="w-7 h-7 rounded-xl bg-slate-700 text-white flex items-center justify-center text-xs font-black shrink-0">
                  3
                </div>
                <div className="flex-1">
                  <div className="font-bold text-sm text-white">Pairing Token (Pre-filled)</div>
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      readOnly
                      value={agentToken}
                      className="bg-black/40 border border-white/10 rounded-lg px-2.5 py-1 text-xs font-mono text-slate-300 w-full"
                    />
                    <button
                      onClick={copyToken}
                      className="px-3 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-bold shrink-0 transition"
                    >
                      {copiedToken ? "Copied!" : "Copy"}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-white/10">
              <span>Supports Windows 7, 8, 10, 11 (32-bit &amp; 64-bit)</span>
              <span>Lightweight (&lt; 25MB RAM)</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
