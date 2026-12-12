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
  FileSpreadsheet,
  Store,
  Image as ImageIcon,
  Megaphone,
  Lock,
  ShieldCheck,
  Sparkles,
  XCircle,
  Search,
  Menu,
  X,
  AlertCircle,
} from "lucide-react";
import { countPagesInRange } from "@/lib/pricing";

interface PrintJob {
  id: string;
  originalFileName: string;
  totalPages: number;
  pageRange?: string;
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
  status?: string;
  plan?: string;
  subscriptionExpiresAt?: string;
  upiId?: string;
  isOpen?: boolean;
  inkStatus?: string;
  noticeMessage?: string;
  logoUrl?: string;
  razorpayKeyId?: string;
  razorpayKeySecretMasked?: string;
  hasRazorpayKeys?: boolean;
  hasWebhookSecret?: boolean;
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
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [queueSearch, setQueueSearch] = useState("");
  const [queueStatusFilter, setQueueStatusFilter] = useState<string>("ALL");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [confirmClearRazorpay, setConfirmClearRazorpay] = useState(false);
  const [showStandee, setShowStandee] = useState(false);
  const [qrLoading, setQrLoading] = useState(true);
  const [qrError, setQrError] = useState(false);
  const [qrRetryKey, setQrRetryKey] = useState(0);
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
  const [shopUpiId, setShopUpiId] = useState("");
  const [shopIsOpen, setShopIsOpen] = useState(true);
  const [togglingShopOpen, setTogglingShopOpen] = useState(false);
  const [inkStatus, setInkStatus] = useState("READY");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [razorpayKeyId, setRazorpayKeyId] = useState("");
  const [razorpayKeySecret, setRazorpayKeySecret] = useState("");
  const [razorpayWebhookSecret, setRazorpayWebhookSecret] = useState("");
  const [hasRazorpayKeys, setHasRazorpayKeys] = useState(false);
  const [hasWebhookSecret, setHasWebhookSecret] = useState(false);
  const [defaultBwPrinter, setDefaultBwPrinter] = useState("");
  const [defaultColorPrinter, setDefaultColorPrinter] = useState("");

  // Password Change State
  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [changingPass, setChangingPass] = useState(false);
  const [passMessage, setPassMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [rates, setRates] = useState({
    bwSingle: 2.0,
    bwDuplex: 3.0,
    colorSingle: 10.0,
    colorDuplex: 18.0,
    legalBw: 3.0,
    a3Bw: 5.0,
    a3Color: 20.0,
    photo4x6: 15.0,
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

    if (typeof shop.isOpen === "boolean") setShopIsOpen(shop.isOpen);
    if (shop.name) setShopName(shop.name);
    if (shop.upiId !== undefined) setShopUpiId(shop.upiId);
    if (shop.inkStatus !== undefined) setInkStatus(shop.inkStatus);
    if (shop.noticeMessage !== undefined) setNoticeMessage(shop.noticeMessage);
    if (shop.logoUrl !== undefined) setLogoUrl(shop.logoUrl);
    if (shop.razorpayKeyId !== undefined) setRazorpayKeyId(shop.razorpayKeyId);
    if (shop.razorpayKeySecretMasked) setRazorpayKeySecret(shop.razorpayKeySecretMasked);
    if (typeof shop.hasRazorpayKeys === "boolean") setHasRazorpayKeys(shop.hasRazorpayKeys);
    if (typeof shop.hasWebhookSecret === "boolean") setHasWebhookSecret(shop.hasWebhookSecret);
    if (shop.defaultBwPrinter !== undefined) setDefaultBwPrinter(shop.defaultBwPrinter);
    if (shop.defaultColorPrinter !== undefined) setDefaultColorPrinter(shop.defaultColorPrinter);

    if (shop.pricingRules && Array.isArray(shop.pricingRules)) {
      const rules = shop.pricingRules;
      const bwS = rules.find((r) => r.paperSize === "A4" && !r.isColor && !r.isDuplex);
      const bwD = rules.find((r) => r.paperSize === "A4" && !r.isColor && r.isDuplex);
      const colS = rules.find((r) => r.paperSize === "A4" && r.isColor && !r.isDuplex);
      const colD = rules.find((r) => r.paperSize === "A4" && r.isColor && r.isDuplex);
      const leg = rules.find((r) => r.paperSize === "Legal" && !r.isColor);
      const a3B = rules.find((r) => r.paperSize === "A3" && !r.isColor);
      const a3C = rules.find((r) => r.paperSize === "A3" && r.isColor);
      const photo = rules.find((r) => r.paperSize === "4x6" && r.isColor);

      setRates({
        bwSingle: bwS?.perPagePrice ?? 2.0,
        bwDuplex: bwD?.perPagePrice ?? 3.0,
        colorSingle: colS?.perPagePrice ?? 10.0,
        colorDuplex: colD?.perPagePrice ?? 18.0,
        legalBw: leg?.perPagePrice ?? 3.0,
        a3Bw: a3B?.perPagePrice ?? 5.0,
        a3Color: a3C?.perPagePrice ?? 20.0,
        photo4x6: photo?.perPagePrice ?? 15.0,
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

  const showToast = useCallback((type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const openStandeeModal = useCallback(() => {
    setQrLoading(true);
    setQrError(false);
    setShowStandee(true);
  }, []);

  const handleToggleShopOpen = async () => {
    const nextState = !shopIsOpen;
    setTogglingShopOpen(true);
    try {
      const res = await fetch(`/api/shops/${shopSlug}/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isOpen: nextState }),
      });
      if (res.ok) {
        setShopIsOpen(nextState);
        showToast("ok", nextState ? "Shop is now Open for customer orders." : "Shop is now Closed.");
      } else {
        const err = await res.json().catch(() => ({}));
        showToast("err", err.error || "Failed to update shop Open/Closed state.");
      }
    } catch {
      showToast("err", "Network error toggling shop state.");
    } finally {
      setTogglingShopOpen(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("err", "Please choose a PNG, JPG, or WEBP image for your shop logo.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const size = 192;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        const dataUrl = canvas.toDataURL("image/png", 0.9);
        setLogoUrl(dataUrl);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) {
      showToast("err", "Shop Display Name cannot be empty.");
      return;
    }
    const trimmedUpi = shopUpiId.trim();
    if (trimmedUpi && !/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(trimmedUpi)) {
      showToast("err", "Please enter a valid UPI ID (e.g. name@upi or 9876543210@paytm).");
      return;
    }
    const perPageRates = [
      rates.bwSingle,
      rates.bwDuplex,
      rates.colorSingle,
      rates.colorDuplex,
      rates.legalBw,
      rates.a3Bw,
      rates.a3Color,
      rates.photo4x6,
    ];
    if (perPageRates.some((r) => !Number.isFinite(r) || r <= 0) || !Number.isFinite(rates.minOrder) || rates.minOrder < 0) {
      showToast("err", "All per-page rates must be greater than ₹0 and minimum order must be ₹0 or more.");
      return;
    }

    setSavingSettings(true);
    setSettingsSuccess(false);
    try {
      const pricingRules = [
        { paperSize: "A4", isColor: false, isDuplex: false, perPagePrice: Number(rates.bwSingle), minimumOrder: Number(rates.minOrder) },
        { paperSize: "A4", isColor: false, isDuplex: true, perPagePrice: Number(rates.bwDuplex), minimumOrder: Number(rates.minOrder) },
        { paperSize: "A4", isColor: true, isDuplex: false, perPagePrice: Number(rates.colorSingle), minimumOrder: Number(rates.minOrder) },
        { paperSize: "A4", isColor: true, isDuplex: true, perPagePrice: Number(rates.colorDuplex), minimumOrder: Number(rates.minOrder) },
        { paperSize: "Legal", isColor: false, isDuplex: false, perPagePrice: Number(rates.legalBw), minimumOrder: Number(rates.minOrder) },
        { paperSize: "Legal", isColor: false, isDuplex: true, perPagePrice: rates.legalBw === 3 ? 5.0 : Math.round(rates.legalBw * 1.67 * 2) / 2, minimumOrder: Number(rates.minOrder) },
        { paperSize: "Legal", isColor: true, isDuplex: false, perPagePrice: Number(rates.colorSingle) + 2, minimumOrder: Number(rates.minOrder) },
        { paperSize: "A3", isColor: false, isDuplex: false, perPagePrice: Number(rates.a3Bw), minimumOrder: Number(rates.minOrder) },
        { paperSize: "A3", isColor: false, isDuplex: true, perPagePrice: Math.round(Number(rates.a3Bw) * 1.6 * 2) / 2, minimumOrder: Number(rates.minOrder) },
        { paperSize: "A3", isColor: true, isDuplex: false, perPagePrice: Number(rates.a3Color), minimumOrder: Number(rates.minOrder) },
        { paperSize: "4x6", isColor: false, isDuplex: false, perPagePrice: Number(rates.photo4x6), minimumOrder: Number(rates.minOrder) },
        { paperSize: "4x6", isColor: true, isDuplex: false, perPagePrice: Number(rates.photo4x6), minimumOrder: Number(rates.minOrder) },
      ];

      const res = await fetch(`/api/shops/${shopSlug}/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: shopName.trim(),
          upiId: trimmedUpi,
          isOpen: shopIsOpen,
          inkStatus,
          noticeMessage,
          logoUrl,
          razorpayKeyId,
          razorpayKeySecret,
          ...(razorpayWebhookSecret.trim() ? { razorpayWebhookSecret: razorpayWebhookSecret.trim() } : {}),
          defaultBwPrinter,
          defaultColorPrinter,
          pricingRules,
        }),
      });

      if (res.ok) {
        const saved = await res.json();
        if (saved.shop) applyShopPayload(saved.shop, true);
        setRazorpayWebhookSecret("");
        setSettingsSuccess(true);
        showToast("ok", "Shop settings and rates saved!");
        setTimeout(() => setSettingsSuccess(false), 3000);
      } else {
        const err = await res.json().catch(() => ({}));
        showToast("err", err.error || "Failed to update settings.");
      }
    } catch (err) {
      console.error("Save settings error:", err);
      showToast("err", "Network error saving settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleClearRazorpayKeys = async () => {
    setSavingSettings(true);
    try {
      const res = await fetch(`/api/shops/${shopSlug}/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearRazorpayKeys: true }),
      });
      if (res.ok) {
        setRazorpayKeyId("");
        setRazorpayKeySecret("");
        setRazorpayWebhookSecret("");
        setHasRazorpayKeys(false);
        setHasWebhookSecret(false);
        setConfirmClearRazorpay(false);
        setSettingsSuccess(true);
        showToast("ok", "Saved Razorpay keys removed.");
        setTimeout(() => setSettingsSuccess(false), 3000);
      } else {
        const err = await res.json().catch(() => ({}));
        showToast("err", err.error || "Failed to remove Razorpay keys.");
      }
    } catch {
      showToast("err", "Network error removing Razorpay keys.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handlePasswordChange = async () => {
    setPassMessage(null);
    if (!currentPass || !newPass) {
      setPassMessage({ type: "err", text: "Enter current and new password." });
      return;
    }
    if (newPass.length < 6) {
      setPassMessage({ type: "err", text: "New password must be at least 6 characters." });
      return;
    }
    if (newPass !== confirmPass) {
      setPassMessage({ type: "err", text: "New passwords do not match." });
      return;
    }
    setChangingPass(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: currentPass, newPassword: newPass }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPassMessage({ type: "err", text: data.error || "Password update failed." });
        return;
      }
      setPassMessage({ type: "ok", text: "Password updated successfully!" });
      setCurrentPass("");
      setNewPass("");
      setConfirmPass("");
    } catch {
      setPassMessage({ type: "err", text: "Network error." });
    } finally {
      setChangingPass(false);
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
        if (data.shop.status === "PENDING_PAYMENT") {
          router.replace(
            `/setup-payment/${encodeURIComponent(data.shop.id)}?plan=${data.shop.plan || "BASIC"}`
          );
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
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast("ok", data.message || "Job queued for printing!");
        await fetchJobs(shopId);
      } else {
        showToast("err", data.error || "Unable to approve print job.");
        await fetchJobs(shopId);
      }
    } catch (err) {
      console.error("Approval failed:", err);
      showToast("err", "Network error approving job. Please try again.");
    } finally {
      setApprovingId(null);
    }
  };

  const handleCancelJob = async (jobId: string) => {
    setCancellingId(jobId);
    try {
      const res = await fetch(`/api/jobs/${jobId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast("ok", `Job ${jobId} cancelled and file deleted.`);
        await fetchJobs(shopId);
      } else {
        showToast("err", data.error || "Unable to cancel print job.");
        await fetchJobs(shopId);
      }
    } catch (err) {
      console.error("Cancel failed:", err);
      showToast("err", "Network error cancelling job.");
    } finally {
      setCancellingId(null);
    }
  };

  const copyToken = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(agentToken);
      } else {
        const el = document.createElement("textarea");
        el.value = agentToken;
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      }
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    } catch {
      showToast("err", "Could not copy token. Please copy it manually from Connect Printer.");
    }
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
      j.printStatus !== "CANCELLED" &&
      (j.printStatus === "PRINTED" || j.paymentStatus === "PAID") &&
      new Date(j.createdAt).getTime() >= startOfToday
  );
  const todayRevenue = todaysPaidJobs.reduce((sum, j) => sum + j.totalAmount, 0);
  const totalPagesPrinted = todaysPaidJobs.reduce(
    (sum, j) => sum + countPagesInRange(j.pageRange, j.totalPages) * j.copies,
    0
  );

  const filteredReportJobs = jobs.filter((j) => {
    const t = new Date(j.createdAt).getTime();
    if (reportRange === "today") return t >= startOfToday;
    if (reportRange === "7d") return t >= sevenDaysAgo;
    return true;
  });

  const reportPaidJobs = filteredReportJobs.filter(
    (j) => j.printStatus !== "CANCELLED" && (j.paymentStatus === "PAID" || j.printStatus === "PRINTED")
  );
  const reportTotalRevenue = reportPaidJobs.reduce((s, j) => s + j.totalAmount, 0);
  const reportUpiRevenue = reportPaidJobs
    .filter((j) => j.paymentMethod === "UPI" || j.paymentMethod === "RAZORPAY")
    .reduce((s, j) => s + j.totalAmount, 0);
  const reportCashRevenue = reportPaidJobs
    .filter((j) => j.paymentMethod !== "UPI" && j.paymentMethod !== "RAZORPAY")
    .reduce((s, j) => s + j.totalAmount, 0);
  const reportBwPages = reportPaidJobs
    .filter((j) => !j.isColor)
    .reduce((s, j) => s + countPagesInRange(j.pageRange, j.totalPages) * j.copies, 0);
  const reportColorPages = reportPaidJobs
    .filter((j) => j.isColor)
    .reduce((s, j) => s + countPagesInRange(j.pageRange, j.totalPages) * j.copies, 0);

  const filteredQueueJobs = jobs.filter((job) => {
    const matchesStatus =
      queueStatusFilter === "ALL" || job.printStatus === queueStatusFilter;
    const q = queueSearch.trim().toLowerCase();
    if (!q) return matchesStatus;
    return (
      matchesStatus &&
      (job.id.toLowerCase().includes(q) ||
        job.originalFileName.toLowerCase().includes(q) ||
        (job.customerPhone || "").toLowerCase().includes(q))
    );
  });

  const exportDaybookCsv = () => {
    const header = [
      "Token",
      "Date",
      "Document",
      "TotalPages",
      "PageRange",
      "PrintedPages",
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
      sanitizeCsvCell(j.id),
      new Date(j.createdAt).toLocaleString("en-IN").replace(/,/g, ""),
      sanitizeCsvCell(j.originalFileName),
      j.totalPages,
      sanitizeCsvCell(j.pageRange || "all"),
      countPagesInRange(j.pageRange, j.totalPages) * j.copies,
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
      {/* MOBILE HEADER BAR */}
      <div className="md:hidden bg-[#17171b] text-white px-4 py-3 flex items-center justify-between border-b border-[#26262e] print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#ff2e63] to-[#ff6b35] flex items-center justify-center text-white shrink-0">
            <Printer className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-black text-sm leading-tight">PrintFlow</div>
            <div className="text-[10px] text-slate-400 font-bold truncate">{shopName}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* 1. LEFT SIDEBAR */}
      <aside
        className={`${
          mobileMenuOpen ? "flex" : "hidden"
        } md:flex w-full md:w-64 bg-[#17171b] text-slate-300 p-5 flex-col justify-between shrink-0 border-r border-[#26262e] print:hidden`}
      >
        <div className="space-y-6">
          {/* Brand */}
          <div className="hidden md:flex items-center gap-3 pb-4 border-b border-[#26262e]">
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
              onClick={() => {
                setActiveTab("queue");
                setMobileMenuOpen(false);
              }}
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
              onClick={() => {
                setActiveTab("reports");
                setMobileMenuOpen(false);
              }}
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
              onClick={() => {
                setActiveTab("settings");
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition text-left ${
                activeTab === "settings"
                  ? "bg-[#ff2e63]/20 text-[#ff2e63] border-l-4 border-[#ff2e63]"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Sliders className="w-4 h-4 text-[#ffd22e]" />
              <span>Rates &amp; Settings</span>
            </button>

            <button
              onClick={() => {
                openStandeeModal();
                setMobileMenuOpen(false);
              }}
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
      <main className="flex-1 p-4 sm:p-8 space-y-6 print:hidden">
        {toast && (
          <div
            role="status"
            className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 shadow-sm ${
              toast.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-slate-500 hover:text-slate-800 font-black px-1"
              aria-label="Dismiss notification"
            >
              ✕
            </button>
          </div>
        )}
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#ece3d2] rounded-2xl p-4 shadow-sm">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt={shopName}
                  className="w-8 h-8 rounded-xl object-cover border border-[#ece3d2]"
                />
              )}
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
              <button
                type="button"
                onClick={handleToggleShopOpen}
                disabled={togglingShopOpen}
                className={`px-3 py-1 rounded-full text-[11px] font-black border transition inline-flex items-center gap-1.5 ${
                  shopIsOpen
                    ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
                    : "bg-red-50 text-red-700 border-red-300 hover:bg-red-100"
                }`}
                title="Toggle whether customers can submit new print orders"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    shopIsOpen ? "bg-emerald-500 animate-pulse" : "bg-red-500"
                  }`}
                />
                <span>{shopIsOpen ? "Shop Open" : "Shop Closed"}</span>
              </button>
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
                Live Print Queue ({jobs.length})
              </button>
              <button
                onClick={() => setActiveTab("reports")}
                className={`px-3 py-1.5 rounded-lg transition ${
                  activeTab === "reports"
                    ? "bg-white shadow text-[#ff2e63] font-black"
                    : "text-slate-600 hover:text-black"
                }`}
              >
                Reports &amp; Daybook
              </button>
              <button
                onClick={() => setActiveTab("settings")}
                className={`px-3 py-1.5 rounded-lg transition ${
                  activeTab === "settings"
                    ? "bg-white shadow text-[#ff2e63] font-black"
                    : "text-slate-600 hover:text-black"
                }`}
              >
                Rates &amp; Settings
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
              onClick={openStandeeModal}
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
            <div className="p-4 sm:p-5 border-b border-[#ece3d2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-[#111114]">
                  Live Counter Print Queue
                </h2>
                <p className="text-xs text-[#64748b] mt-0.5">
                  New customer uploads appear here in real-time
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={queueSearch}
                    onChange={(e) => setQueueSearch(e.target.value)}
                    placeholder="Search token or file..."
                    className="pl-8 pr-3 py-1.5 rounded-xl bg-[#fffdf8] border border-[#ece3d2] text-xs font-bold text-[#111114] focus:outline-none focus:border-[#ff2e63] w-44 sm:w-48"
                  />
                </div>
                <select
                  value={queueStatusFilter}
                  onChange={(e) => setQueueStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-[#fffdf8] border border-[#ece3d2] text-xs font-bold text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                  aria-label="Filter queue by status"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="AWAITING_PAYMENT">Awaiting Payment</option>
                  <option value="QUEUED">Queued</option>
                  <option value="PRINTING">Printing</option>
                  <option value="PRINTED">Printed</option>
                  <option value="FAILED">Failed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#ff2e63]/10 text-[#ff2e63]">
                  {filteredQueueJobs.length === jobs.length
                    ? `${jobs.length} Total`
                    : `${filteredQueueJobs.length} / ${jobs.length}`}
                </span>
              </div>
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
            ) : filteredQueueJobs.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-xs font-bold">
                No jobs match your current search or status filter.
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
                    {filteredQueueJobs.map((job) => (
                      <tr key={job.id} className="hover:bg-[#fffdf8] transition">
                        <td className="py-3.5 px-4 font-mono font-black text-[#ff2e63] text-sm whitespace-nowrap">
                          {job.id}
                        </td>
                        <td
                          className="py-3.5 px-4 font-bold text-[#111114] max-w-[200px] truncate"
                          title={job.originalFileName}
                        >
                          {job.originalFileName}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 font-semibold">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="whitespace-nowrap">{job.totalPages} pgs × {job.copies}</span>
                            <span className="text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded text-[10px] font-bold">
                              {job.paperSize || "A4"}
                            </span>
                            {job.pageRange && job.pageRange !== "all" && (
                              <span className="text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded text-[10px] font-bold">
                                p.{job.pageRange}
                              </span>
                            )}
                            {job.isDuplex && (
                              <span className="text-[#ff2e63] bg-[#fff2f5] px-1.5 py-0.5 rounded text-[10px] font-bold">
                                Duplex
                              </span>
                            )}
                            {job.isColor ? (
                              <span className="text-[#ea580c] bg-[#fff7ed] px-1.5 py-0.5 rounded text-[10px] font-bold">
                                Colour
                              </span>
                            ) : (
                              <span className="text-slate-600 text-[10px] font-medium">B&amp;W</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-black text-sm text-[#111114] whitespace-nowrap">
                          ₹{job.totalAmount.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black inline-block whitespace-nowrap ${
                              job.paymentStatus === "PAID"
                                ? "bg-[#dcfce7] text-[#15803d]"
                                : "bg-[#fef3c7] text-[#b45309]"
                            }`}
                          >
                            {job.paymentStatus} ({job.paymentMethod === "PAY_AT_COUNTER" ? "Counter" : job.paymentMethod})
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black inline-block whitespace-nowrap ${
                              job.printStatus === "PRINTED"
                                ? "bg-[#dcfce7] text-[#15803d]"
                                : job.printStatus === "PRINTING"
                                ? "bg-[#fef3c7] text-[#b45309] animate-pulse"
                                : job.printStatus === "QUEUED"
                                ? "bg-[#eff6ff] text-[#1d4ed8]"
                                : job.printStatus === "CANCELLED"
                                ? "bg-slate-200 text-slate-600"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {job.printStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {job.printStatus === "AWAITING_PAYMENT" ? (
                              <>
                                <button
                                  onClick={() => handleApprove(job.id)}
                                  disabled={approvingId === job.id || cancellingId === job.id}
                                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] hover:opacity-95 disabled:opacity-50 text-white font-black text-xs shadow-md transition inline-flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>
                                    {approvingId === job.id ? "Approving..." : "Approve & Print"}
                                  </span>
                                </button>
                                <button
                                  onClick={() => handleCancelJob(job.id)}
                                  disabled={cancellingId === job.id || approvingId === job.id}
                                  className="px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-700 border border-red-200 font-bold text-xs transition inline-flex items-center gap-1 whitespace-nowrap"
                                  title="Reject and delete this job"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>{cancellingId === job.id ? "..." : "Cancel"}</span>
                                </button>
                              </>
                            ) : job.printStatus === "FAILED" ? (
                              <>
                                <button
                                  onClick={() => handleApprove(job.id)}
                                  disabled={approvingId === job.id || cancellingId === job.id}
                                  className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-black text-xs shadow transition inline-flex items-center gap-1"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  <span>Retry</span>
                                </button>
                                <button
                                  onClick={() => handleCancelJob(job.id)}
                                  disabled={cancellingId === job.id || approvingId === job.id}
                                  className="px-2.5 py-1 rounded-xl bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-700 border border-red-200 font-bold text-xs transition inline-flex items-center gap-1"
                                  title="Cancel failed job"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Cancel</span>
                                </button>
                              </>
                            ) : job.printStatus === "QUEUED" ? (
                              <>
                                <span className="text-[#1d4ed8] font-bold text-xs italic">
                                  Queued for Agent
                                </span>
                                <button
                                  onClick={() => handleCancelJob(job.id)}
                                  disabled={cancellingId === job.id}
                                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-700 font-bold text-[11px] transition inline-flex items-center gap-1"
                                  title="Cancel queued job"
                                >
                                  <XCircle className="w-3 h-3" />
                                  <span>Cancel</span>
                                </button>
                              </>
                            ) : job.printStatus === "PRINTED" ? (
                              <span className="text-[#15803d] font-bold text-xs">
                                ✓ Printed
                              </span>
                            ) : job.printStatus === "CANCELLED" ? (
                              <span className="text-slate-500 font-bold text-xs">
                                Cancelled
                              </span>
                            ) : (
                              <span className="text-slate-400 text-xs">-</span>
                            )}
                          </div>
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

            {/* Storefront Availability, Notice Banner & Shop Logo */}
            <div className="p-4 rounded-2xl bg-[#fffdf8] border border-[#ece3d2] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-[#ff2e63]" />
                  <h3 className="text-sm font-black text-[#111114]">
                    Live Storefront Controls &amp; Branding
                  </h3>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-black">
                  <input
                    type="checkbox"
                    checked={shopIsOpen}
                    onChange={(e) => setShopIsOpen(e.target.checked)}
                    className="w-4 h-4 accent-[#ff2e63] rounded"
                  />
                  <span className={shopIsOpen ? "text-emerald-700" : "text-red-600"}>
                    {shopIsOpen ? "Shop Open (Accepting Orders)" : "Shop Closed (Orders Paused)"}
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Printer Ink / Paper Status
                  </label>
                  <select
                    value={inkStatus}
                    onChange={(e) => setInkStatus(e.target.value)}
                    className="w-full bg-white border border-[#d1d5db] rounded-xl px-3 py-2 text-xs font-bold text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                  >
                    <option value="READY">Sab Theek (Ready for All Prints)</option>
                    <option value="LOW_INK">Ink Kam Hai (Low Ink Alert)</option>
                    <option value="PAPER_OUT">Paper Khatam (Refilling Tray)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[#ff2e63]" />
                    <span>Apni Shop Ka Logo (Customer Portal &amp; QR)</span>
                  </label>
                  <div className="flex items-center gap-3">
                    {logoUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={logoUrl}
                        alt="Shop Logo Preview"
                        className="w-10 h-10 rounded-xl object-cover border border-[#ece3d2] shrink-0"
                      />
                    )}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleLogoUpload}
                      className="block w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#fff2f5] file:text-[#ff2e63] hover:file:bg-[#ffe4eb]"
                    />
                    {logoUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoUrl("")}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold shrink-0"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Megaphone className="w-3.5 h-3.5 text-[#ff5722]" />
                  <span>Customer Notice Banner (Portal par dikhega)</span>
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={noticeMessage}
                  onChange={(e) => setNoticeMessage(e.target.value)}
                  placeholder="e.g. Aaj sirf Black & White chalu hai ya 10% offer on 50+ pages"
                  className="w-full bg-white border border-[#d1d5db] rounded-xl px-3.5 py-2 text-xs font-bold text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                />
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
                  <div className="text-xs font-bold text-slate-700">A3 B&amp;W Print</div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-black text-slate-400">₹</span>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={rates.a3Bw}
                      onChange={(e) => setRates({ ...rates, a3Bw: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-[#d1d5db] rounded-lg px-2.5 py-1.5 text-xs font-black text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#fffdf8] border border-[#ece3d2] space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">A3 Colour Print</div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-black text-slate-400">₹</span>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={rates.a3Color}
                      onChange={(e) => setRates({ ...rates, a3Color: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-[#d1d5db] rounded-lg px-2.5 py-1.5 text-xs font-black text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#fffdf8] border border-[#ece3d2] space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">4×6 Photo Print</div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-black text-slate-400">₹</span>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={rates.photo4x6}
                      onChange={(e) => setRates({ ...rates, photo4x6: parseFloat(e.target.value) || 0 })}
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

            {/* Per-Shop Razorpay Gateway Settings */}
            <div className="p-5 rounded-2xl bg-[#17171b] text-white space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#ffd22e]" />
                  <span className="text-sm font-black">Your Razorpay Payment Gateway (0% Commission)</span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black self-start sm:self-auto ${
                    hasRazorpayKeys
                      ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                      : "bg-amber-500/20 text-amber-300 border-amber-500/30"
                  }`}
                >
                  {hasRazorpayKeys
                    ? "Your Merchant Keys Active ✓"
                    : "Optional • Connect to Receive Online Payouts Directly"}
                </span>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                Paste your own Razorpay Key ID &amp; Secret (works with Individual / Unregistered Business PAN + savings bank). When connected, customer UPI/card payments go directly into your Razorpay account.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-300">
                    Razorpay Key ID
                  </label>
                  <input
                    type="text"
                    value={razorpayKeyId}
                    onChange={(e) => setRazorpayKeyId(e.target.value)}
                    placeholder="rzp_live_... or rzp_test_..."
                    className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#ffd22e]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-300">
                    Razorpay Key Secret
                  </label>
                  <input
                    type="password"
                    value={razorpayKeySecret}
                    onChange={(e) => setRazorpayKeySecret(e.target.value)}
                    placeholder="Enter Key Secret"
                    className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#ffd22e]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-300">
                    Webhook Secret (Optional)
                  </label>
                  <input
                    type="password"
                    value={razorpayWebhookSecret}
                    onChange={(e) => setRazorpayWebhookSecret(e.target.value)}
                    placeholder={
                      hasWebhookSecret
                        ? "•••••••• (saved — leave blank to keep)"
                        : "Webhook signing secret"
                    }
                    className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#ffd22e]"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-400">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono">Webhook Endpoint: /api/webhooks/razorpay</span>
                  <Link href="/setup-guide" className="text-[#ffd22e] hover:underline font-bold">
                    Razorpay Setup Guide ↗
                  </Link>
                </div>
                {hasRazorpayKeys && (
                  confirmClearRazorpay ? (
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={handleClearRazorpayKeys}
                        disabled={savingSettings}
                        className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold"
                      >
                        Confirm Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearRazorpay(false)}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 font-bold"
                      >
                        Keep
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearRazorpay(true)}
                      className="px-3 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 font-bold self-start sm:self-auto"
                    >
                      Clear Saved Razorpay Keys
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Subscription Renewal & Change Password Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-2xl bg-[#fff9ec] border border-[#ece3d2] flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#ff2e63]" />
                    <h3 className="text-sm font-black text-[#111114]">
                      Subscription Plan &amp; Billing
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    Current Plan: <b className="text-[#111114]">{shopPlan}</b>
                    {subscriptionExpiresAt
                      ? ` • Expires ${new Date(subscriptionExpiresAt).toLocaleDateString("en-IN")}`
                      : ""}
                  </p>
                </div>
                <Link
                  href={`/setup-payment/${encodeURIComponent(shopId)}?plan=${shopPlan === "FREE_TRIAL" ? "BASIC" : shopPlan}`}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-black transition"
                >
                  <ShieldCheck className="w-4 h-4 text-[#ffd22e]" />
                  <span>Renew or Upgrade Plan →</span>
                </Link>
              </div>

              <div className="p-4 rounded-2xl bg-[#fffdf8] border border-[#ece3d2] space-y-3">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#ff2e63]" />
                  <h3 className="text-sm font-black text-[#111114]">Change Shop Password</h3>
                </div>
                {passMessage && (
                  <div
                    className={`p-2 rounded-lg text-xs font-bold ${
                      passMessage.type === "ok"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-red-50 text-red-700 border border-red-200"
                    }`}
                  >
                    {passMessage.text}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="password"
                    placeholder="Current password"
                    value={currentPass}
                    onChange={(e) => setCurrentPass(e.target.value)}
                    className="bg-white border border-[#d1d5db] rounded-xl px-2.5 py-2 text-xs font-bold focus:outline-none focus:border-[#ff2e63]"
                  />
                  <input
                    type="password"
                    placeholder="New password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="bg-white border border-[#d1d5db] rounded-xl px-2.5 py-2 text-xs font-bold focus:outline-none focus:border-[#ff2e63]"
                  />
                  <input
                    type="password"
                    placeholder="Confirm new password"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    className="bg-white border border-[#d1d5db] rounded-xl px-2.5 py-2 text-xs font-bold focus:outline-none focus:border-[#ff2e63]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handlePasswordChange}
                  disabled={changingPass}
                  className="px-4 py-2 rounded-xl bg-[#ff2e63] hover:opacity-95 disabled:opacity-50 text-white text-xs font-black transition"
                >
                  {changingPass ? "Updating Password..." : "Update Password"}
                </button>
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
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ece3d2]">
                    {filteredReportJobs.map((job) => {
                      const printedPages =
                        countPagesInRange(job.pageRange, job.totalPages) * job.copies;
                      return (
                        <tr key={`rep_${job.id}`} className="hover:bg-[#fffdf8]">
                          <td className="py-2.5 px-4 font-mono font-bold text-[#ff2e63] whitespace-nowrap">
                            {job.id}
                          </td>
                          <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                            {new Date(job.createdAt).toLocaleString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td
                            className="py-2.5 px-4 font-bold max-w-[180px] truncate"
                            title={job.originalFileName}
                          >
                            {job.originalFileName}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                            {printedPages} pgs ({job.isColor ? "Colour" : "B&W"})
                            {job.pageRange && job.pageRange !== "all" ? ` · p.${job.pageRange}` : ""}
                          </td>
                          <td className="py-2.5 px-4 font-bold whitespace-nowrap">
                            {job.paymentMethod === "PAY_AT_COUNTER" ? "Counter" : job.paymentMethod}
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                job.printStatus === "CANCELLED"
                                  ? "bg-slate-200 text-slate-600"
                                  : job.paymentStatus === "PAID" || job.printStatus === "PRINTED"
                                  ? "bg-[#dcfce7] text-[#15803d]"
                                  : "bg-[#fef3c7] text-[#b45309]"
                              }`}
                            >
                              {job.printStatus === "CANCELLED"
                                ? "CANCELLED"
                                : job.paymentStatus === "PAID" || job.printStatus === "PRINTED"
                                ? "PAID"
                                : "UNPAID"}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-black whitespace-nowrap">
                            ₹{job.totalAmount.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {/* 3. PRINTABLE COUNTER STANDEE MODAL */}
      {showStandee && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 print:static print:bg-white print:p-0 print:backdrop-blur-none">
          <div className="bg-white text-[#111114] rounded-3xl max-w-sm w-full max-h-[90vh] overflow-y-auto p-6 text-center shadow-2xl relative border-4 border-[#ff2e63] print:max-h-none print:overflow-visible print:shadow-none print:mx-auto">
            <button
              onClick={() => setShowStandee(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-800 text-sm font-black print:hidden"
              aria-label="Close standee modal"
            >
              ✕
            </button>

            <div className="inline-block px-3 py-1 rounded-full bg-[#fff2f5] text-[#ff2e63] text-xs font-black mb-2">
              SELF-SERVICE XEROX COUNTER
            </div>

            {logoUrl && (
              <div className="mb-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logoUrl}
                  alt={shopName}
                  className="w-12 h-12 rounded-2xl object-cover border border-[#ece3d2] mx-auto shadow-sm"
                />
              </div>
            )}

            <h3 className="text-xl font-black text-[#111114]">
              {shopName}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Scan with your Phone Camera or Google Lens
            </p>

            <div className="my-4 p-4 bg-[#fffdf8] rounded-2xl border-2 border-dashed border-[#ff2e63] inline-block shadow-inner min-w-[232px] min-h-[232px] flex items-center justify-center">
              {qrError ? (
                <div className="w-52 h-52 flex flex-col items-center justify-center gap-2 text-xs text-red-600 font-bold">
                  <AlertCircle className="w-6 h-6" />
                  <span>Failed to load QR code</span>
                  <button
                    type="button"
                    onClick={() => {
                      setQrError(false);
                      setQrLoading(true);
                      setQrRetryKey((k) => k + 1);
                    }}
                    className="px-3 py-1 rounded-lg bg-[#ff2e63] text-white font-bold"
                  >
                    Retry QR
                  </button>
                </div>
              ) : (
                <div className="relative w-52 h-52 flex items-center justify-center">
                  {qrLoading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#fffdf8]">
                      <RefreshCw className="w-6 h-6 text-[#ff2e63] animate-spin" />
                    </div>
                  )}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    key={`${shopSlug}_${qrRetryKey}`}
                    src={`/api/qr/${encodeURIComponent(shopSlug)}?v=${qrRetryKey}`}
                    alt="Counter Print QR"
                    onLoad={() => setQrLoading(false)}
                    onError={() => {
                      setQrLoading(false);
                      setQrError(true);
                    }}
                    className="w-52 h-52 mx-auto object-contain"
                  />
                </div>
              )}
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

            <div className="mt-4 space-y-2 print:hidden">
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={`/api/qr/${shopSlug}?format=png&download=1`}
                  download={`PrintFlow-QR-${shopSlug}.png`}
                  className="py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white font-black text-xs shadow transition flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>QR PNG</span>
                </a>
                <a
                  href={`/api/qr/${shopSlug}?format=svg&download=1`}
                  download={`PrintFlow-QR-${shopSlug}.svg`}
                  className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#111114] font-black text-xs border border-slate-300 transition flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>QR SVG</span>
                </a>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-xs shadow-lg transition flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4" />
                <span>Print Counter Poster Standee</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* 4. AGENT SETUP & PAIRING MODAL */}
      {showAgentModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 print:hidden">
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
