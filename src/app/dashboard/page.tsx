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
  Menu,
  X,
  Search,
  Ban,
  AlertCircle,
  ExternalLink,
  Trash2,
  HelpCircle,
  ChevronDown,
  Home,
  Wifi,
  WifiOff,
  Crown,
  Tag,
} from "lucide-react";
import { countPagesInRange } from "@/lib/pricing";

type DashboardTab =
  | "overview"
  | "queue"
  | "reports"
  | "payments"
  | "pricing"
  | "settings"
  | "qr"
  | "billing"
  | "account"
  | "support";

const TAB_LABELS: Record<DashboardTab, string> = {
  overview: "Overview",
  queue: "Live Print Queue",
  reports: "Reports & Daybook",
  payments: "Payment Setup",
  pricing: "Set Price",
  settings: "Shop Settings",
  qr: "QR & Downloads",
  billing: "Plan & Billing",
  account: "Account & Security",
  support: "Help & Support",
};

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
  email?: string;
  phone?: string;
  address?: string;
  name?: string;
  status?: string;
  plan?: string;
  subscriptionExpiresAt?: string;
  upiId?: string;
  isOpen?: boolean;
  inkStatus?: string;
  noticeMessage?: string;
  logoUrl?: string;
  paymentMode?: "BOTH" | "ONLINE_ONLY" | "COUNTER_ONLY";
  razorpayKeyId?: string;
  razorpayKeySecretMasked?: string;
  hasRazorpayKeys?: boolean;
  hasWebhookSecret?: boolean;
  agentConnected?: boolean;
  agentLastSeenAt?: string | null;
  agentMachineName?: string | null;
  defaultBwPrinter?: string;
  defaultColorPrinter?: string;
  printers?: PrinterItem[];
  pricingRules?: PricingRuleItem[];
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return "00:00:00";
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (days > 0) return `${days}d ${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

export default function ShopkeeperDashboard() {
  const router = useRouter();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [reportRange, setReportRange] = useState<"today" | "7d" | "all">("today");
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [queueSearch, setQueueSearch] = useState("");
  const [queueStatusFilter, setQueueStatusFilter] = useState<string>("ALL");
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedShopId, setCopiedShopId] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [copiedSiteUrl, setCopiedSiteUrl] = useState(false);

  const [qrLoading, setQrLoading] = useState(true);
  const [qrError, setQrError] = useState(false);
  const [qrRetryKey, setQrRetryKey] = useState(0);

  // Authenticated Shop Context
  const [shopId, setShopId] = useState("");
  const [shopSlug, setShopSlug] = useState("");
  const [agentToken, setAgentToken] = useState("");
  const [counterCode, setCounterCode] = useState("1234");
  const [ownerName, setOwnerName] = useState("Shop Owner");
  const [shopEmail, setShopEmail] = useState("");
  const [shopPlan, setShopPlan] = useState("FREE_TRIAL");
  const [subscriptionExpiresAt, setSubscriptionExpiresAt] = useState<string | undefined>(undefined);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  // Agent Heartbeat State
  const [printers, setPrinters] = useState<PrinterItem[]>([]);
  const [agentConnected, setAgentConnected] = useState(false);
  const [agentLastSeenAt, setAgentLastSeenAt] = useState<string | null>(null);
  const [agentMachineName, setAgentMachineName] = useState<string | null>(null);
  const [disconnectingAgent, setDisconnectingAgent] = useState(false);

  // Shop Settings State
  const [shopName, setShopName] = useState("");
  const [shopPhone, setShopPhone] = useState("");
  const [shopAddress, setShopAddress] = useState("");
  const [shopUpiId, setShopUpiId] = useState("");
  const [shopIsOpen, setShopIsOpen] = useState(true);
  const [togglingShopOpen, setTogglingShopOpen] = useState(false);
  const [inkStatus, setInkStatus] = useState("READY");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [defaultBwPrinter, setDefaultBwPrinter] = useState("");
  const [defaultColorPrinter, setDefaultColorPrinter] = useState("");

  // Payment Setup State
  const [paymentMode, setPaymentMode] = useState<"BOTH" | "ONLINE_ONLY" | "COUNTER_ONLY">("BOTH");
  const [razorpayKeyId, setRazorpayKeyId] = useState("");
  const [razorpayKeySecret, setRazorpayKeySecret] = useState("");
  const [razorpayWebhookSecret, setRazorpayWebhookSecret] = useState("");
  const [hasRazorpayKeys, setHasRazorpayKeys] = useState(false);
  const [hasWebhookSecret, setHasWebhookSecret] = useState(false);
  const [confirmClearKeys, setConfirmClearKeys] = useState(false);
  const [showRazorpayGuide, setShowRazorpayGuide] = useState(true);
  const [showAdvancedWebhook, setShowAdvancedWebhook] = useState(false);
  const [verifyingKeys, setVerifyingKeys] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Pricing State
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

  // Password Change & Account Deletion State
  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [changingPass, setChangingPass] = useState(false);
  const [passMessage, setPassMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [delConfirmText, setDelConfirmText] = useState("");
  const [delPassword, setDelPassword] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [accountDeleted, setAccountDeleted] = useState(false);

  const showToast = useCallback((type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  const redirectToExpiredLogin = useCallback(() => {
    router.replace("/login?reason=session_expired");
  }, [router]);

  const applyShopPayload = useCallback((shop: ShopPayload, syncFormFields = true) => {
    if (!shop) return;
    if (shop.id) setShopId(shop.id);
    if (shop.slug) setShopSlug(shop.slug);
    if (shop.apiToken) setAgentToken(shop.apiToken);
    if (shop.counterCode) setCounterCode(shop.counterCode);
    if (shop.ownerName) setOwnerName(shop.ownerName);
    if (shop.email !== undefined) setShopEmail(shop.email || "");
    if (shop.plan) setShopPlan(shop.plan);
    if (shop.subscriptionExpiresAt !== undefined) setSubscriptionExpiresAt(shop.subscriptionExpiresAt);
    if (shop.printers) setPrinters(shop.printers);
    if (typeof shop.agentConnected === "boolean") setAgentConnected(shop.agentConnected);
    if (shop.agentLastSeenAt !== undefined) setAgentLastSeenAt(shop.agentLastSeenAt);
    if (shop.agentMachineName !== undefined) setAgentMachineName(shop.agentMachineName);

    if (!syncFormFields) return;

    if (typeof shop.isOpen === "boolean") setShopIsOpen(shop.isOpen);
    if (shop.name) setShopName(shop.name);
    if (shop.phone !== undefined) setShopPhone(shop.phone || "");
    if (shop.address !== undefined) setShopAddress(shop.address || "");
    if (shop.upiId !== undefined) setShopUpiId(shop.upiId);
    if (shop.inkStatus !== undefined) setInkStatus(shop.inkStatus);
    if (shop.noticeMessage !== undefined) setNoticeMessage(shop.noticeMessage);
    if (shop.logoUrl !== undefined) setLogoUrl(shop.logoUrl);
    if (shop.paymentMode) setPaymentMode(shop.paymentMode);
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

  const fetchShopData = useCallback(
    async (slugToLoad: string, syncFormFields = false) => {
      try {
        const res = await fetch(`/api/shops/${slugToLoad}/settings`);
        if (res.ok) {
          const data = await res.json();
          if (data.shop) applyShopPayload(data.shop, syncFormFields);
        }
      } catch {}
    },
    [applyShopPayload]
  );

  const fetchJobs = useCallback(async () => {
    try {
      const res = await fetch("/api/jobs");
      if (res.status === 401) {
        redirectToExpiredLogin();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setJobs(data.jobs || []);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, [redirectToExpiredLogin]);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let mounted = true;
    let interval: ReturnType<typeof setInterval> | null = null;

    async function initDashboard() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.status === 401) {
          redirectToExpiredLogin();
          return;
        }
        if (!res.ok) {
          router.replace("/login");
          return;
        }
        const data = await res.json();
        if (!data.authenticated || !data.shop) {
          redirectToExpiredLogin();
          return;
        }
        if (data.shop.status === "PENDING_PAYMENT") {
          router.replace(
            `/setup-payment/${encodeURIComponent(data.shop.id)}?plan=${data.shop.plan || "BASIC"}`
          );
          return;
        }

        if (!mounted) return;
        applyShopPayload(data.shop, true);
        setCheckingAuth(false);
        await fetchJobs();

        const activeSlug = data.shop.slug;
        interval = setInterval(() => {
          fetchJobs();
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
  }, [router, applyShopPayload, fetchJobs, fetchShopData, redirectToExpiredLogin]);

  const patchSettings = async (payload: Record<string, unknown>, successMessage: string) => {
    setSavingSettings(true);
    try {
      const res = await fetch(`/api/shops/${shopSlug}/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        redirectToExpiredLogin();
        return false;
      }
      const saved = await res.json().catch(() => ({}));
      if (res.ok && saved.shop) {
        applyShopPayload(saved.shop, true);
        showToast("ok", successMessage);
        return true;
      }
      showToast("err", saved.error || "Failed to save settings.");
      return false;
    } catch {
      showToast("err", "Network error saving settings.");
      return false;
    } finally {
      setSavingSettings(false);
    }
  };

  const handleToggleShopOpen = async () => {
    const nextState = !shopIsOpen;
    setTogglingShopOpen(true);
    try {
      const ok = await patchSettings(
        { isOpen: nextState },
        nextState ? "Shop is now OPEN for customers." : "Shop is now CLOSED (orders paused)."
      );
      if (ok) setShopIsOpen(nextState);
    } finally {
      setTogglingShopOpen(false);
    }
  };

  const handleQuickInkChange = async (nextInk: string) => {
    setInkStatus(nextInk);
    await patchSettings({ inkStatus: nextInk }, `Ink/Paper status updated.`);
  };

  const handleSaveNotice = async () => {
    await patchSettings({ noticeMessage }, "Customer notice updated!");
  };

  const handleSaveShopSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await patchSettings(
      {
        name: shopName,
        phone: shopPhone,
        address: shopAddress,
        logoUrl,
        defaultBwPrinter,
        defaultColorPrinter,
      },
      "Shop profile & printer routes saved!"
    );
  };

  const handleSavePaymentSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    await patchSettings(
      {
        paymentMode,
        upiId: shopUpiId,
        razorpayKeyId,
        razorpayKeySecret,
        razorpayWebhookSecret,
      },
      "Payment setup saved!"
    );
  };

  const handleSavePrices = async (e: React.FormEvent) => {
    e.preventDefault();
    const minVal = Math.max(0, Number(rates.minOrder) || 0);
    const pricingRules = [
      { paperSize: "A4", isColor: false, isDuplex: false, perPagePrice: rates.bwSingle, minimumOrder: minVal },
      { paperSize: "A4", isColor: false, isDuplex: true, perPagePrice: rates.bwDuplex, minimumOrder: minVal },
      { paperSize: "A4", isColor: true, isDuplex: false, perPagePrice: rates.colorSingle, minimumOrder: minVal },
      { paperSize: "A4", isColor: true, isDuplex: true, perPagePrice: rates.colorDuplex, minimumOrder: minVal },
      { paperSize: "Legal", isColor: false, isDuplex: false, perPagePrice: rates.legalBw, minimumOrder: minVal },
      { paperSize: "Legal", isColor: false, isDuplex: true, perPagePrice: Math.round(rates.legalBw * 1.5), minimumOrder: minVal },
      { paperSize: "Legal", isColor: true, isDuplex: false, perPagePrice: Math.max(rates.colorSingle, rates.legalBw * 4), minimumOrder: minVal },
      { paperSize: "A3", isColor: false, isDuplex: false, perPagePrice: rates.a3Bw, minimumOrder: minVal },
      { paperSize: "A3", isColor: true, isDuplex: false, perPagePrice: rates.a3Color, minimumOrder: minVal },
      { paperSize: "4x6", isColor: true, isDuplex: false, perPagePrice: rates.photo4x6, minimumOrder: rates.photo4x6 },
    ];
    await patchSettings({ pricingRules }, "Print prices updated!");
  };

  const handleVerifyRazorpayKeys = async () => {
    setVerifyingKeys(true);
    setVerifyMsg(null);
    try {
      const res = await fetch(`/api/shops/${shopSlug}/verify-razorpay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ razorpayKeyId, razorpayKeySecret }),
      });
      if (res.status === 401) {
        redirectToExpiredLogin();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setVerifyMsg({ type: "ok", text: data.message });
      } else {
        setVerifyMsg({ type: "err", text: data.error || "Key verification failed." });
      }
    } catch {
      setVerifyMsg({ type: "err", text: "Network error verifying keys." });
    } finally {
      setVerifyingKeys(false);
    }
  };

  const handleClearRazorpayKeys = async () => {
    const ok = await patchSettings(
      { clearRazorpayKeys: true },
      "Saved Razorpay keys removed."
    );
    if (ok) {
      setRazorpayKeyId("");
      setRazorpayKeySecret("");
      setRazorpayWebhookSecret("");
      setHasRazorpayKeys(false);
      setHasWebhookSecret(false);
      setConfirmClearKeys(false);
      setVerifyMsg(null);
    }
  };

  const handleDisconnectAgent = async () => {
    setDisconnectingAgent(true);
    try {
      const res = await fetch(`/api/shops/${shopSlug}/disconnect-agent`, { method: "POST" });
      if (res.status === 401) {
        redirectToExpiredLogin();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.shop) {
        applyShopPayload(data.shop, false);
        showToast("ok", "PC agent disconnected and pairing token rotated.");
      } else {
        showToast("err", data.error || "Could not disconnect agent.");
      }
    } catch {
      showToast("err", "Network error disconnecting agent.");
    } finally {
      setDisconnectingAgent(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 250 * 1024) {
      showToast("err", "Logo image must be under 250 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setLogoUrl(reader.result);
    };
    reader.readAsDataURL(file);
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
      if (res.status === 401) {
        redirectToExpiredLogin();
        return;
      }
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

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (delConfirmText.trim() !== "DELETE") {
      showToast("err", 'Type "DELETE" in capital letters to confirm.');
      return;
    }
    if (!delPassword) {
      showToast("err", "Enter your current password to confirm deletion.");
      return;
    }
    setDeletingAccount(true);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmText: delConfirmText.trim(), password: delPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        showToast("err", data.error || "Unable to delete account.");
        return;
      }
      setAccountDeleted(true);
    } catch {
      showToast("err", "Network error deleting account.");
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleApprove = async (jobId: string) => {
    setApprovingId(jobId);
    try {
      const res = await fetch(`/api/jobs/${jobId}/counter-approve`, { method: "POST" });
      if (res.status === 401) {
        redirectToExpiredLogin();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast("ok", data.message || "Print job queued!");
      } else {
        showToast("err", data.error || "Unable to approve print job.");
      }
      await fetchJobs();
    } catch {
      showToast("err", "Network error while approving print job.");
    } finally {
      setApprovingId(null);
    }
  };

  const handleCancelJob = async (jobId: string) => {
    setCancellingId(jobId);
    try {
      const res = await fetch(`/api/jobs/${jobId}/cancel`, { method: "POST" });
      if (res.status === 401) {
        redirectToExpiredLogin();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast("ok", `Job ${jobId} cancelled and file deleted.`);
      } else {
        showToast("err", data.error || "Unable to cancel job.");
      }
      await fetchJobs();
    } catch {
      showToast("err", "Network error cancelling job.");
    } finally {
      setCancellingId(null);
    }
  };

  const copyText = async (val: string, onDone: () => void) => {
    try {
      await navigator.clipboard.writeText(val);
      onDone();
    } catch {
      showToast("err", "Clipboard blocked — please copy manually.");
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  if (accountDeleted) {
    return (
      <div className="min-h-screen bg-[#fffdf8] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border-2 border-[#ece3d2] rounded-3xl p-8 text-center shadow-xl space-y-4">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <h1 className="text-2xl font-black text-[#111114]">Account Deleted</h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your shop, QR portal, agent pairing token, and customer print files have been permanently erased.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-6 py-3 rounded-2xl bg-[#111114] text-white text-xs font-black"
          >
            Return to Home →
          </Link>
        </div>
      </div>
    );
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#fff9ec] flex flex-col items-center justify-center p-4 text-slate-600">
        <RefreshCw className="w-8 h-8 text-[#ff2e63] animate-spin mb-3" />
        <p className="text-sm font-bold text-[#111114]">Verifying shop session...</p>
      </div>
    );
  }

  // Subscription / Demo Validity Metrics
  const expiryMs = subscriptionExpiresAt ? new Date(subscriptionExpiresAt).getTime() : null;
  const remainingMs = expiryMs ? expiryMs - nowTick : null;
  const isExpired = remainingMs !== null && remainingMs <= 0 && shopPlan !== "LIFETIME";
  const isExpiringSoon =
    remainingMs !== null && remainingMs > 0 && remainingMs <= 7 * 86400 * 1000 && shopPlan !== "LIFETIME";
  const daysLeft = remainingMs && remainingMs > 0 ? Math.ceil(remainingMs / 86400000) : 0;

  // Queue & Reports Metrics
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

  const filteredQueueJobs = jobs.filter((j) => {
    if (queueStatusFilter !== "ALL" && j.printStatus !== queueStatusFilter) return false;
    if (queueSearch.trim()) {
      const q = queueSearch.trim().toLowerCase();
      return j.id.toLowerCase().includes(q) || j.originalFileName.toLowerCase().includes(q);
    }
    return true;
  });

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
      j.id,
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

  const portalUrl =
    typeof window !== "undefined" ? `${window.location.origin}/print/${shopSlug}` : `/print/${shopSlug}`;
  const siteBaseUrl =
    typeof window !== "undefined" ? window.location.origin : "https://printflow.in";
  const webhookFullUrl = `${siteBaseUrl}/api/webhooks/razorpay`;
  const isTestRazorpayKey = razorpayKeyId.trim().startsWith("rzp_test_");

  const navItems: { id: DashboardTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "overview", label: "Overview", icon: <Home className="w-4 h-4" /> },
    {
      id: "queue",
      label: "Live Print Queue",
      icon: <LayoutDashboard className="w-4 h-4" />,
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    { id: "reports", label: "Reports & Daybook", icon: <BarChart3 className="w-4 h-4 text-emerald-400" /> },
    { id: "payments", label: "Payment Setup", icon: <CreditCard className="w-4 h-4 text-[#ffd22e]" /> },
    { id: "pricing", label: "Set Price", icon: <IndianRupee className="w-4 h-4 text-sky-400" /> },
    { id: "settings", label: "Shop Settings", icon: <Sliders className="w-4 h-4 text-purple-400" /> },
    { id: "qr", label: "QR & Downloads", icon: <QrCode className="w-4 h-4 text-pink-400" /> },
    { id: "billing", label: "Plan & Billing", icon: <Crown className="w-4 h-4 text-amber-400" /> },
    { id: "account", label: "Account & Security", icon: <Trash2 className="w-4 h-4 text-red-400" /> },
    { id: "support", label: "Help & Support", icon: <HelpCircle className="w-4 h-4 text-emerald-300" /> },
  ];

  const selectTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    if (tab === "qr") {
      setQrLoading(true);
      setQrError(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fff9ec] text-[#111114] flex flex-col md:flex-row selection:bg-[#ffd22e]">
      {/* Mobile Header Bar */}
      <div className="md:hidden bg-[#17171b] text-white px-4 py-3 flex items-center justify-between border-b border-[#26262e] print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#ff2e63] to-[#ff6b35] flex items-center justify-center text-white shrink-0">
            <Printer className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-black text-sm truncate">{shopName || "PrintFlow"}</div>
            <div className="text-[10px] text-slate-400 font-bold">{TAB_LABELS[activeTab]}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="p-2 rounded-xl bg-white/10 hover:bg-white/15"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* LEFT SIDEBAR */}
      <aside
        className={`${
          mobileMenuOpen ? "flex" : "hidden"
        } md:flex w-full md:w-64 bg-[#17171b] text-slate-300 p-4 flex-col justify-between shrink-0 border-r border-[#26262e] print:hidden`}
      >
        <div className="space-y-4">
          <div className="hidden md:flex items-center gap-3 pb-4 border-b border-[#26262e]">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#ff2e63] to-[#ff6b35] flex items-center justify-center text-white shadow-md shrink-0">
              <Printer className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-black text-white text-base">PrintFlow</div>
              <div className="text-[10px] text-slate-400 font-bold truncate">{shopName}</div>
            </div>
          </div>

          <nav className="space-y-1 text-xs font-bold">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition text-left ${
                  activeTab === item.id
                    ? "bg-[#ff2e63]/20 text-[#ff2e63] border-l-4 border-[#ff2e63]"
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#ff2e63] text-white text-[10px] font-black">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}

            <Link
              href={`/print/${shopSlug}`}
              target="_blank"
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition text-left"
            >
              <span className="flex items-center gap-2.5">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                <span>Customer Scan Portal</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 opacity-60" />
            </Link>
          </nav>
        </div>

        <div className="pt-4 border-t border-[#26262e] space-y-2 text-xs">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2.5 px-3 rounded-xl bg-white/5 hover:bg-red-500/20 text-slate-300 hover:text-red-300 font-bold flex items-center justify-center gap-2 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout ({ownerName.split(" ")[0]})</span>
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}
      <main className="flex-1 p-4 sm:p-7 max-w-7xl mx-auto w-full space-y-6">
        {/* Clean Single-Row Top Bar (Breadcrumb + Agent Status + Shop Open + Help) */}
        <header className="bg-white border border-[#ece3d2] rounded-2xl px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <button
              type="button"
              onClick={() => selectTab("overview")}
              className="hover:text-[#ff2e63] transition"
            >
              Home
            </button>
            <span>›</span>
            <span className="font-black text-[#111114]">{TAB_LABELS[activeTab]}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Real-Time Agent Heartbeat Pill */}
            <button
              type="button"
              onClick={() => selectTab("qr")}
              className={`px-3 py-1.5 rounded-full border text-[11px] font-black inline-flex items-center gap-1.5 transition ${
                agentConnected
                  ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                  : agentLastSeenAt
                  ? "bg-amber-50 text-amber-800 border-amber-300"
                  : "bg-red-50 text-red-700 border-red-200"
              }`}
              title={
                agentConnected
                  ? `Connected: ${agentMachineName || "Shop PC"}`
                  : agentLastSeenAt
                  ? `Last seen: ${new Date(agentLastSeenAt).toLocaleTimeString("en-IN")}`
                  : "Agent has not connected yet"
              }
            >
              {agentConnected ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Agent Online{agentMachineName ? ` • ${agentMachineName}` : ""}</span>
                </>
              ) : agentLastSeenAt ? (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                  <span>Agent Offline</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-red-600" />
                  <span>Agent Not Installed</span>
                </>
              )}
            </button>

            {/* Quick Open/Closed Toggle */}
            <button
              type="button"
              onClick={handleToggleShopOpen}
              disabled={togglingShopOpen}
              className={`px-3 py-1.5 rounded-full border text-[11px] font-black inline-flex items-center gap-1.5 transition ${
                shopIsOpen
                  ? "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
                  : "bg-red-50 text-red-700 border-red-300 hover:bg-red-100"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${shopIsOpen ? "bg-emerald-500" : "bg-red-500"}`}
              />
              <span>{shopIsOpen ? "Shop Open" : "Shop Closed"}</span>
            </button>

            <button
              type="button"
              onClick={() => selectTab("support")}
              className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
              title="Help & Support"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Inline Toast Banner */}
        {toast && (
          <div
            className={`p-3.5 rounded-2xl border text-xs font-black flex items-center justify-between gap-2 shadow-sm print:hidden ${
              toast.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
            <button type="button" onClick={() => setToast(null)} className="opacity-60 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ==================== TAB 1: OVERVIEW ==================== */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* Greeting + Shop Identity Card */}
            <div className="bg-white border border-[#ece3d2] rounded-3xl p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-black text-[#111114]">
                  {getTimeGreeting()}, {ownerName.split(" ")[0]}! 👋
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  Manage your shop, monitor your printer agent, and serve QR print customers effortlessly.
                </p>
              </div>

              <div className="flex items-center gap-3 bg-[#fff9ec] border border-[#ece3d2] rounded-2xl p-3 self-start lg:self-auto">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-[#ff2e63] to-[#ff6b35] text-white font-black text-lg flex items-center justify-center overflow-hidden shrink-0">
                  {logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logoUrl} alt={shopName} className="w-full h-full object-cover" />
                  ) : (
                    <span>{(shopName || "P").charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div className="text-xs">
                  <div className="font-black text-[#111114]">{shopName}</div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-600 mt-0.5">
                    <span className="font-mono font-bold text-[#ff2e63]">{shopId}</span>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(shopId, () => {
                          setCopiedShopId(true);
                          setTimeout(() => setCopiedShopId(false), 1800);
                        })
                      }
                      className="text-slate-500 hover:text-black"
                      title="Copy Shop ID"
                    >
                      {copiedShopId ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    </button>
                    <span>• Counter: <strong className="font-mono">{counterCode}</strong></span>
                  </div>
                </div>
              </div>
            </div>

            {/* Plan Validity / Demo Countdown / Expiry Banner */}
            {(shopPlan === "FREE_TRIAL" || isExpired || isExpiringSoon) && (
              <div
                className={`rounded-3xl p-5 border-2 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  isExpired
                    ? "bg-red-50 border-red-300 text-red-900"
                    : "bg-gradient-to-r from-[#fff2f5] to-[#fff9ec] border-[#ffd6e0] text-[#111114]"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#ff2e63] text-white text-[10px] font-black uppercase">
                      {isExpired ? "Plan Expired" : shopPlan === "FREE_TRIAL" ? "Demo Running" : "Expiring Soon"}
                    </span>
                    {remainingMs !== null && remainingMs > 0 && (
                      <span className="font-mono font-black text-sm text-[#ff2e63] tabular-nums">
                        ⏳ {formatCountdown(remainingMs)} left
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-black">
                    {isExpired
                      ? "Your subscription has expired — customer QR uploads are paused."
                      : shopPlan === "FREE_TRIAL"
                      ? "Upgrade before your Free Demo ends so your counter never stops."
                      : `Only ${daysLeft} day(s) left on your ${shopPlan} plan.`}
                  </h2>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "BASIC", label: "Monthly ₹49" },
                    { id: "STANDARD", label: "6M ₹249" },
                    { id: "PRO", label: "1Y ₹499" },
                    { id: "LIFETIME", label: "Lifetime ₹1499" },
                  ].map((p) => (
                    <Link
                      key={p.id}
                      href={`/setup-payment/${encodeURIComponent(shopId)}?plan=${p.id}`}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#ff2e63] hover:text-white border border-[#ece3d2] text-xs font-black transition shadow-sm"
                    >
                      {p.label}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Agent Status + Quick Storefront Controls */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Agent Status Card */}
              <div className="bg-white border border-[#ece3d2] rounded-3xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase text-slate-500">Print Agent Status</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                      agentConnected
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {agentConnected ? "Connected ✓" : agentLastSeenAt ? "Offline" : "Not Installed"}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {agentConnected
                    ? `Running on ${agentMachineName || "Shop PC"} (${printers.length} printers synced).`
                    : "Download the Windows Agent zip and run install-autostart.bat once on your counter PC."}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => selectTab("qr")}
                    className="flex-1 py-2 rounded-xl bg-[#17171b] text-white text-xs font-black"
                  >
                    {agentConnected ? "Manage Agent & QR" : "Download Agent (.zip)"}
                  </button>
                </div>
              </div>

              {/* Ink / Paper Status Quick Pills */}
              <div className="bg-white border border-[#ece3d2] rounded-3xl p-5 shadow-sm space-y-3">
                <div className="text-xs font-black uppercase text-slate-500">
                  Ink &amp; Paper Status (Live on Customer Portal)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "READY", label: "✅ All Good" },
                    { id: "LOW_INK", label: "🟡 Low Ink" },
                    { id: "PAPER_OUT", label: "🔴 Paper Out" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleQuickInkChange(opt.id)}
                      className={`py-2.5 px-2 rounded-xl border-2 text-[11px] font-black transition ${
                        inkStatus === opt.id
                          ? "border-[#ff2e63] bg-[#fff2f5] text-[#111114]"
                          : "border-[#ece3d2] bg-[#fffdf8] text-slate-600"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">
                  Shop Open/Closed toggle in top bar pauses or resumes customer orders immediately.
                </p>
              </div>

              {/* Customer Notice Banner Quick Control */}
              <div className="bg-white border border-[#ece3d2] rounded-3xl p-5 shadow-sm space-y-3">
                <div className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
                  <Megaphone className="w-3.5 h-3.5 text-[#ff5722]" />
                  <span>Message to Customers</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={240}
                    placeholder="e.g. Only B&W prints available today"
                    value={noticeMessage}
                    onChange={(e) => setNoticeMessage(e.target.value)}
                    className="flex-1 bg-[#fffdf8] border border-[#d1d5db] rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#ff2e63]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveNotice}
                    disabled={savingSettings}
                    className="px-3.5 py-2 rounded-xl bg-[#ff2e63] text-white text-xs font-black shrink-0"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#ece3d2] rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between text-xs font-bold text-[#6b7280] mb-2">
                  <span>Today&apos;s Income</span>
                  <IndianRupee className="w-4 h-4 text-[#10b981]" />
                </div>
                <div className="text-2xl font-black text-[#111114]">₹{todayRevenue.toFixed(2)}</div>
                <div className="text-[11px] text-[#10b981] font-bold mt-1">0% Commission</div>
              </div>

              <button
                type="button"
                onClick={() => selectTab("queue")}
                className="bg-white border border-[#ece3d2] rounded-2xl p-5 shadow-sm text-left hover:border-[#ff2e63] transition"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[#6b7280] mb-2">
                  <span>Counter Approval Pending</span>
                  <Clock className="w-4 h-4 text-amber-500" />
                </div>
                <div className="text-2xl font-black text-[#ff2e63]">{pendingCount}</div>
                <div className="text-[11px] text-[#6b7280] font-bold mt-1">Click to open Queue →</div>
              </button>

              <div className="bg-white border border-[#ece3d2] rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between text-xs font-bold text-[#6b7280] mb-2">
                  <span>Pages Printed Today</span>
                  <Layers className="w-4 h-4 text-[#ff6b35]" />
                </div>
                <div className="text-2xl font-black text-[#111114]">{totalPagesPrinted}</div>
                <div className="text-[11px] text-[#6b7280] font-bold mt-1">Across B&amp;W &amp; Colour</div>
              </div>

              <button
                type="button"
                onClick={() => selectTab("billing")}
                className="bg-white border border-[#ece3d2] rounded-2xl p-5 shadow-sm text-left hover:border-[#ff2e63] transition"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[#6b7280] mb-2">
                  <span>Current Plan</span>
                  <Crown className="w-4 h-4 text-amber-500" />
                </div>
                <div className="text-2xl font-black text-[#111114]">{shopPlan}</div>
                <div className="text-[11px] text-[#6b7280] font-bold mt-1">
                  {shopPlan === "LIFETIME"
                    ? "Never expires"
                    : subscriptionExpiresAt
                    ? `Valid till ${new Date(subscriptionExpiresAt).toLocaleDateString("en-IN")}`
                    : "Manage subscription →"}
                </div>
              </button>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: LIVE PRINT QUEUE ==================== */}
        {activeTab === "queue" && (
          <div className="bg-white border border-[#ece3d2] rounded-3xl overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-[#ece3d2] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-[#111114]">
                  Live Counter Print Queue ({filteredQueueJobs.length})
                </h2>
                <p className="text-xs text-[#64748b]">
                  Approve counter cash jobs, inspect UTRs, retry failed jobs, or cancel pending orders
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search token or filename..."
                    value={queueSearch}
                    onChange={(e) => setQueueSearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                  />
                </div>
                <select
                  value={queueStatusFilter}
                  onChange={(e) => setQueueStatusFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="AWAITING_PAYMENT">Awaiting Payment</option>
                  <option value="QUEUED">Queued</option>
                  <option value="PRINTING">Printing</option>
                  <option value="PRINTED">Printed</option>
                  <option value="FAILED">Failed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
                <button
                  type="button"
                  onClick={() => fetchJobs()}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                  title="Refresh Queue"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {loading ? (
              <div className="p-12 text-center text-slate-500 text-sm font-bold">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#ff2e63] mb-2" />
                Loading print queue...
              </div>
            ) : filteredQueueJobs.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-sm font-medium">
                <Printer className="w-10 h-10 mx-auto text-slate-400 mb-2" />
                <p className="font-bold text-[#111114]">No matching print jobs.</p>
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
                      <th className="py-3 px-4 text-right">Actions</th>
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
                        <td className="py-3.5 px-4 text-slate-700 font-semibold whitespace-nowrap">
                          <span>{job.totalPages} pgs</span> × {job.copies}{" "}
                          <span className="text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded text-[10px] ml-1 font-bold">
                            {job.paperSize || "A4"}
                          </span>
                          {job.pageRange && job.pageRange !== "all" && (
                            <span className="text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded text-[10px] ml-1 font-bold">
                              p.{job.pageRange}
                            </span>
                          )}
                          {job.isDuplex && (
                            <span className="text-[#ff2e63] bg-[#fff2f5] px-1.5 py-0.5 rounded text-[10px] ml-1 font-bold">
                              Duplex
                            </span>
                          )}
                          <span className="text-[10px] ml-1 font-bold">
                            {job.isColor ? "Colour" : "B&W"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-black text-sm text-[#111114] whitespace-nowrap">
                          ₹{job.totalAmount.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black inline-block ${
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
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black inline-block ${
                              job.printStatus === "PRINTED"
                                ? "bg-[#dcfce7] text-[#15803d]"
                                : job.printStatus === "PRINTING"
                                ? "bg-[#fef3c7] text-[#b45309]"
                                : job.printStatus === "QUEUED"
                                ? "bg-[#eff6ff] text-[#1d4ed8]"
                                : job.printStatus === "FAILED"
                                ? "bg-red-100 text-red-700"
                                : job.printStatus === "CANCELLED"
                                ? "bg-slate-200 text-slate-600"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {job.printStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                          {(job.printStatus === "AWAITING_PAYMENT" || job.printStatus === "FAILED") && (
                            <button
                              type="button"
                              onClick={() => handleApprove(job.id)}
                              disabled={approvingId === job.id}
                              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] text-white font-black text-xs shadow inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{job.printStatus === "FAILED" ? "Retry" : "Approve & Print"}</span>
                            </button>
                          )}
                          {(job.printStatus === "AWAITING_PAYMENT" ||
                            job.printStatus === "QUEUED" ||
                            job.printStatus === "FAILED") && (
                            <button
                              type="button"
                              onClick={() => handleCancelJob(job.id)}
                              disabled={cancellingId === job.id}
                              className="px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold text-xs inline-flex items-center gap-1"
                              title="Cancel order & delete file"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Cancel</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: REPORTS & DAYBOOK ==================== */}
        {activeTab === "reports" && (
          <div className="bg-white border border-[#ece3d2] rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#ece3d2]">
              <div>
                <h2 className="text-xl font-black text-[#111114] flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-[#ff2e63]" />
                  <span>Daily Accounting &amp; Daybook</span>
                </h2>
                <p className="text-xs text-[#64748b] mt-1">
                  Track Cash vs. Online UPI/Razorpay earnings, printed volume, and export CSV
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
                        reportRange === r ? "bg-white shadow text-[#111114] font-black" : "text-slate-500"
                      }`}
                    >
                      {r === "today" ? "Today" : r === "7d" ? "Last 7 Days" : "All Time"}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={exportDaybookCsv}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#10b981] to-[#059669] text-white font-black text-xs shadow flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Export CSV Daybook</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-[#fff9ec] border border-[#ece3d2]">
                <div className="text-[11px] font-bold text-slate-600">Total Collected</div>
                <div className="text-2xl font-black text-[#ff2e63] mt-1">₹{reportTotalRevenue.toFixed(2)}</div>
                <div className="text-[10px] text-slate-500 mt-1 font-bold">{reportPaidJobs.length} paid orders</div>
              </div>
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                <div className="text-[11px] font-bold text-emerald-800">Online UPI / Razorpay</div>
                <div className="text-2xl font-black text-emerald-700 mt-1">₹{reportUpiRevenue.toFixed(2)}</div>
                <div className="text-[10px] text-emerald-600 mt-1 font-bold">0% commission</div>
              </div>
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                <div className="text-[11px] font-bold text-amber-800">Cash / Counter QR</div>
                <div className="text-2xl font-black text-amber-700 mt-1">₹{reportCashRevenue.toFixed(2)}</div>
                <div className="text-[10px] text-amber-700 mt-1 font-bold">Approved at counter</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-600">Paper Usage</div>
                <div className="text-2xl font-black text-slate-800 mt-1">{reportBwPages + reportColorPages} pgs</div>
                <div className="text-[10px] text-slate-500 mt-1 font-bold">
                  {reportBwPages} B&amp;W • {reportColorPages} Colour
                </div>
              </div>
            </div>

            <div className="border border-[#ece3d2] rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-[#ece3d2] text-slate-500 font-black">
                  <tr>
                    <th className="py-3 px-4">Token</th>
                    <th className="py-3 px-4">Time</th>
                    <th className="py-3 px-4">File</th>
                    <th className="py-3 px-4">Printed Pgs</th>
                    <th className="py-3 px-4">Mode</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ece3d2]">
                  {filteredReportJobs.slice(0, 25).map((j) => (
                    <tr key={j.id} className="hover:bg-[#fffdf8]">
                      <td className="py-3 px-4 font-mono font-bold text-[#ff2e63]">{j.id}</td>
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {new Date(j.createdAt).toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4 font-bold text-[#111114] max-w-[180px] truncate" title={j.originalFileName}>
                        {j.originalFileName}
                      </td>
                      <td className="py-3 px-4">
                        {countPagesInRange(j.pageRange, j.totalPages) * j.copies}
                      </td>
                      <td className="py-3 px-4">{j.paymentMethod}</td>
                      <td className="py-3 px-4 font-bold">{j.printStatus}</td>
                      <td className="py-3 px-4 text-right font-black">₹{j.totalAmount.toFixed(2)}</td>
                    </tr>
                  ))}
                  {filteredReportJobs.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No transactions in this range.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: PAYMENT SETUP ==================== */}
        {activeTab === "payments" && (
          <form onSubmit={handleSavePaymentSetup} className="space-y-6">
            {/* Visual Setup Guide Hero Banner */}
            <div className="bg-gradient-to-r from-[#17171b] to-[#272730] text-white rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase text-[#ffd22e]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>0% Commission Direct Settlement</span>
                </div>
                <h2 className="text-xl font-black">Payment Setup &amp; Razorpay Guide</h2>
                <p className="text-xs text-slate-300 max-w-xl">
                  Accept Counter Cash, Direct UPI, or automated online payments settled directly into your own Razorpay account.
                </p>
              </div>
              <Link
                href="/setup-guide"
                target="_blank"
                className="px-4 py-2.5 rounded-xl bg-[#ffd22e] hover:bg-[#fbbf24] text-[#111114] font-black text-xs inline-flex items-center gap-1.5 shrink-0"
              >
                <span>Open Full Visual Guide ↗</span>
              </Link>
            </div>

            {/* 3 Payment Mode Cards */}
            <div className="bg-white border border-[#ece3d2] rounded-3xl p-6 shadow-sm space-y-4">
              <h3 className="text-sm font-black text-[#111114]">
                1. Choose How Customers Can Pay You
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  {
                    id: "BOTH" as const,
                    title: "Online + Counter",
                    desc: "Customers can pay online via UPI/Cards OR pay cash at your counter.",
                  },
                  {
                    id: "ONLINE_ONLY" as const,
                    title: "Online Only",
                    desc: "Customers must pay online first before jobs enter your print queue.",
                  },
                  {
                    id: "COUNTER_ONLY" as const,
                    title: "Counter Cash Only",
                    desc: "Best while waiting 1–3 days for Razorpay KYC approval.",
                  },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMode(m.id)}
                    className={`p-4 rounded-2xl border-2 text-left transition ${
                      paymentMode === m.id
                        ? "border-[#ff2e63] bg-[#fff2f5]"
                        : "border-[#ece3d2] bg-[#fffdf8] hover:border-slate-300"
                    }`}
                  >
                    <div className="font-black text-xs text-[#111114]">{m.title}</div>
                    <div className="text-[11px] text-slate-500 mt-1">{m.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {paymentMode !== "COUNTER_ONLY" && (
              <>
                {/* Direct Shop UPI */}
                <div className="bg-white border border-[#ece3d2] rounded-3xl p-6 shadow-sm space-y-3">
                  <h3 className="text-sm font-black text-[#111114]">2. Direct Shop UPI VPA (Optional)</h3>
                  <p className="text-xs text-slate-500">
                    Used to generate a 1-tap UPI QR for customers if Razorpay is not yet connected.
                  </p>
                  <input
                    type="text"
                    placeholder="e.g. 9876543210@paytm or shopname@okicici"
                    value={shopUpiId}
                    onChange={(e) => setShopUpiId(e.target.value)}
                    className="w-full max-w-md bg-[#fffdf8] border border-[#d1d5db] rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none focus:border-[#ff2e63]"
                  />
                </div>

                {/* Inline Step-by-Step Razorpay Guide Accordion */}
                <div className="bg-white border border-[#ece3d2] rounded-3xl p-6 shadow-sm space-y-4">
                  <button
                    type="button"
                    onClick={() => setShowRazorpayGuide((v) => !v)}
                    className="w-full flex items-center justify-between text-left"
                  >
                    <div>
                      <h3 className="text-sm font-black text-[#111114]">
                        3. How to Get Your Razorpay Keys (Step-by-Step)
                      </h3>
                      <p className="text-xs text-slate-500">
                        Works with Individual / Unregistered Business (just PAN Card + Savings Account)
                      </p>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-[#ff2e63] transition-transform ${
                        showRazorpayGuide ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {showRazorpayGuide && (
                    <div className="pt-3 border-t border-[#ece3d2] space-y-3 text-xs text-slate-700">
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <span className="font-black text-amber-900">Website URL to enter on Razorpay: </span>
                          <code className="font-mono font-bold text-[#ff2e63]">{siteBaseUrl}</code>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              copyText(siteBaseUrl, () => {
                                setCopiedSiteUrl(true);
                                setTimeout(() => setCopiedSiteUrl(false), 1800);
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 font-bold text-[11px]"
                          >
                            {copiedSiteUrl ? "Copied ✓" : "Copy URL"}
                          </button>
                          <a
                            href="https://dashboard.razorpay.com/signup"
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-[#111114] text-white font-bold text-[11px]"
                          >
                            Open Razorpay ↗
                          </a>
                        </div>
                      </div>

                      <ol className="list-decimal pl-5 space-y-1.5 leading-relaxed">
                        <li>Sign up at <strong>dashboard.razorpay.com</strong> and select <strong>Individual / Unregistered Business</strong> (no GST needed).</li>
                        <li>Enter PAN, Savings Bank Account + IFSC, choose <strong>Website</strong> (paste URL above), and select category <strong>Printing / Photocopy Services</strong>.</li>
                        <li>Complete DigiLocker Aadhaar KYC. <em>(Review takes 1–3 days; keep Payment Mode on <strong>Counter Cash Only</strong> meanwhile.)</em></li>
                        <li>Once approved, switch the top toggle from Test Mode to <strong>Live Mode</strong>.</li>
                        <li>Open <strong>Account &amp; Settings → API Keys → Generate Live Key</strong>.</li>
                        <li>Copy <strong>Key ID</strong> (must start with <code>rzp_live_</code>) and <strong>Key Secret</strong> immediately (Secret is shown only once).</li>
                      </ol>
                    </div>
                  )}

                  {/* Key ID & Secret Inputs */}
                  <div className="pt-3 border-t border-[#ece3d2] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-black text-[#111114]">
                        Razorpay Merchant Credentials
                      </span>
                      {hasRazorpayKeys && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                            isTestRazorpayKey
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {isTestRazorpayKey ? "⚠️ Test Key Active (No Real Money)" : "Live Merchant Keys Active ✓"}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Razorpay Key ID
                        </label>
                        <input
                          type="text"
                          value={razorpayKeyId}
                          onChange={(e) => setRazorpayKeyId(e.target.value)}
                          placeholder="rzp_live_..."
                          className="w-full bg-[#fffdf8] border border-[#d1d5db] rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#ff2e63]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Razorpay Key Secret
                        </label>
                        <input
                          type="password"
                          value={razorpayKeySecret}
                          onChange={(e) => setRazorpayKeySecret(e.target.value)}
                          placeholder={hasRazorpayKeys ? "•••••••• (leave blank to keep)" : "Enter Key Secret"}
                          className="w-full bg-[#fffdf8] border border-[#d1d5db] rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#ff2e63]"
                        />
                      </div>
                    </div>

                    {verifyMsg && (
                      <div
                        className={`p-2.5 rounded-xl text-xs font-bold ${
                          verifyMsg.type === "ok"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-red-50 text-red-700 border border-red-200"
                        }`}
                      >
                        {verifyMsg.text}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleVerifyRazorpayKeys}
                          disabled={verifyingKeys}
                          className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-black"
                        >
                          {verifyingKeys ? "Testing Keys..." : "Verify Credentials"}
                        </button>
                        {hasRazorpayKeys && !confirmClearKeys && (
                          <button
                            type="button"
                            onClick={() => setConfirmClearKeys(true)}
                            className="px-3.5 py-2 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-bold"
                          >
                            Clear Saved Keys
                          </button>
                        )}
                        {confirmClearKeys && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleClearRazorpayKeys}
                              className="px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-black"
                            >
                              Confirm Clear
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmClearKeys(false)}
                              className="px-2.5 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowAdvancedWebhook((v) => !v)}
                        className="text-[11px] font-bold text-slate-500 hover:text-[#ff2e63]"
                      >
                        {showAdvancedWebhook ? "Hide Advanced Webhook ▲" : "Advanced: Backup Webhook ▼"}
                      </button>
                    </div>

                    {showAdvancedWebhook && (
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-slate-700 break-all">
                            Webhook URL: <strong>{webhookFullUrl}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(webhookFullUrl, () => {
                                setCopiedWebhook(true);
                                setTimeout(() => setCopiedWebhook(false), 1800);
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-bold"
                          >
                            {copiedWebhook ? "Copied ✓" : "Copy URL"}
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Enable events <code>payment.captured</code> and <code>order.paid</code> in Razorpay Webhooks, then paste the signing secret below:
                        </p>
                        <input
                          type="password"
                          value={razorpayWebhookSecret}
                          onChange={(e) => setRazorpayWebhookSecret(e.target.value)}
                          placeholder={
                            hasWebhookSecret
                              ? "•••••••• (saved — leave blank to keep)"
                              : "Optional Webhook Signing Secret"
                          }
                          className="w-full max-w-md bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-xs shadow-lg flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>{savingSettings ? "Saving..." : "Save Payment Settings"}</span>
              </button>
            </div>
          </form>
        )}

        {/* ==================== TAB 5: SET PRICE ==================== */}
        {activeTab === "pricing" && (
          <form onSubmit={handleSavePrices} className="bg-white border border-[#ece3d2] rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#ece3d2]">
              <div>
                <h2 className="text-xl font-black text-[#111114] flex items-center gap-2">
                  <IndianRupee className="w-5 h-5 text-[#ff2e63]" />
                  <span>Set Per-Page Print Prices</span>
                </h2>
                <p className="text-xs text-[#64748b] mt-1">
                  Changes sync immediately to your customer QR scan portal
                </p>
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-xs shadow flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>{savingSettings ? "Saving..." : "Save Print Prices"}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { key: "bwSingle" as const, label: "A4 B&W (Single Side)", min: 0.5 },
                { key: "bwDuplex" as const, label: "A4 B&W (Duplex / 2-Side)", min: 0.5 },
                { key: "colorSingle" as const, label: "A4 Colour (Single Side)", min: 1 },
                { key: "colorDuplex" as const, label: "A4 Colour (Duplex / 2-Side)", min: 1 },
                { key: "legalBw" as const, label: "Legal B&W (Per Page)", min: 0.5 },
                { key: "a3Bw" as const, label: "A3 B&W (Per Page)", min: 1 },
                { key: "a3Color" as const, label: "A3 Colour (Per Page)", min: 1 },
                { key: "photo4x6" as const, label: "4×6 Glossy Photo Sheet", min: 1 },
                { key: "minOrder" as const, label: "Minimum Order Floor (₹)", min: 0 },
              ].map((item) => (
                <div key={item.key} className="p-4 rounded-2xl bg-[#fffdf8] border border-[#ece3d2]">
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">{item.label}</label>
                  <div className="flex items-center gap-1.5">
                    <span className="font-black text-slate-400">₹</span>
                    <input
                      type="number"
                      step="0.5"
                      min={item.min}
                      value={rates[item.key]}
                      onChange={(e) =>
                        setRates({ ...rates, [item.key]: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full bg-white border border-[#d1d5db] rounded-xl px-3 py-2 font-black text-sm focus:outline-none focus:border-[#ff2e63]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </form>
        )}

        {/* ==================== TAB 6: SHOP SETTINGS ==================== */}
        {activeTab === "settings" && (
          <form onSubmit={handleSaveShopSettings} className="bg-white border border-[#ece3d2] rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#ece3d2]">
              <div>
                <h2 className="text-xl font-black text-[#111114] flex items-center gap-2">
                  <Store className="w-5 h-5 text-[#ff2e63]" />
                  <span>Shop Profile &amp; Printer Routing</span>
                </h2>
                <p className="text-xs text-[#64748b] mt-1">
                  Update customer-facing shop details, logo, and default B&amp;W/Colour printers
                </p>
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-xs shadow flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>{savingSettings ? "Saving..." : "Save Shop Settings"}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-black text-[#111114] mb-1.5">Shop Display Name</label>
                <input
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="w-full bg-[#fffdf8] border border-[#d1d5db] rounded-xl px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:border-[#ff2e63]"
                />
              </div>
              <div>
                <label className="block text-xs font-black text-[#111114] mb-1.5">Support Mobile / WhatsApp</label>
                <input
                  type="tel"
                  maxLength={10}
                  value={shopPhone}
                  onChange={(e) => setShopPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  className="w-full bg-[#fffdf8] border border-[#d1d5db] rounded-xl px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:border-[#ff2e63]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-black text-[#111114] mb-1.5">Shop Address / Landmark</label>
                <input
                  type="text"
                  value={shopAddress}
                  onChange={(e) => setShopAddress(e.target.value)}
                  placeholder="Shown on customer QR portal header"
                  className="w-full bg-[#fffdf8] border border-[#d1d5db] rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:border-[#ff2e63]"
                />
              </div>
            </div>

            {/* Shop Logo */}
            <div className="p-4 rounded-2xl bg-[#fffdf8] border border-[#ece3d2] flex flex-wrap items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoUrl} alt="Logo" className="w-full h-full object-cover" />
                ) : (
                  <ImageIcon className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <label className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-black cursor-pointer">
                <span>Upload Shop Logo</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoUpload} className="hidden" />
              </label>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl("")}
                  className="px-3 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-bold"
                >
                  Remove Logo
                </button>
              )}
            </div>

            {/* Printer Routing */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-black text-[#111114] mb-1.5">Default B&amp;W Printer</label>
                <select
                  value={defaultBwPrinter}
                  onChange={(e) => setDefaultBwPrinter(e.target.value)}
                  className="w-full bg-[#fffdf8] border border-[#d1d5db] rounded-xl px-3.5 py-2.5 text-xs font-bold"
                >
                  <option value="">-- System Default --</option>
                  {printers.map((p) => (
                    <option key={p.id} value={p.name}>{p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-black text-[#111114] mb-1.5">Default Colour Printer</label>
                <select
                  value={defaultColorPrinter}
                  onChange={(e) => setDefaultColorPrinter(e.target.value)}
                  className="w-full bg-[#fffdf8] border border-[#d1d5db] rounded-xl px-3.5 py-2.5 text-xs font-bold"
                >
                  <option value="">-- System Default --</option>
                  {printers.map((p) => (
                    <option key={p.id} value={p.name}>{p.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Connected Computer */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs space-y-0.5">
                <div className="font-black text-[#111114]">Connected Shop Computer</div>
                <div className="text-slate-600">
                  {agentConnected
                    ? `Online now on ${agentMachineName || "Shop PC"}`
                    : agentLastSeenAt
                    ? `Last active on ${agentMachineName || "Shop PC"} at ${new Date(agentLastSeenAt).toLocaleString("en-IN")}`
                    : "No Windows PC connected yet."}
                </div>
              </div>
              <button
                type="button"
                onClick={handleDisconnectAgent}
                disabled={disconnectingAgent}
                className="px-4 py-2 rounded-xl bg-white hover:bg-red-50 border border-red-200 text-red-700 text-xs font-black"
              >
                {disconnectingAgent ? "Disconnecting..." : "Disconnect Computer & Rotate Token"}
              </button>
            </div>
          </form>
        )}

        {/* ==================== TAB 7: QR & DOWNLOADS ==================== */}
        {activeTab === "qr" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Printable QR Standee Card */}
            <div className="bg-white border-4 border-[#111114] rounded-3xl p-6 text-center shadow-xl space-y-4 print:shadow-none">
              <div className="font-black text-xl text-[#111114]">{shopName}</div>
              <div className="text-xs font-bold text-[#ff2e63] uppercase tracking-widest">
                Scan QR to Print Instantly
              </div>

              <div className="bg-white p-3 rounded-2xl border-2 border-[#ece3d2] inline-block">
                {qrError ? (
                  <div className="w-52 h-52 flex flex-col items-center justify-center gap-2 text-xs text-red-600 font-bold">
                    <AlertCircle className="w-6 h-6" />
                    <span>Failed to load QR</span>
                    <button
                      type="button"
                      onClick={() => {
                        setQrError(false);
                        setQrLoading(true);
                        setQrRetryKey((k) => k + 1);
                      }}
                      className="px-3 py-1 rounded-lg bg-slate-900 text-white text-[11px]"
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  <div className="relative w-52 h-52 mx-auto flex items-center justify-center">
                    {qrLoading && <RefreshCw className="w-6 h-6 text-[#ff2e63] animate-spin absolute" />}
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
                      className="w-52 h-52 object-contain"
                    />
                  </div>
                )}
              </div>

              <div className="text-[11px] font-mono text-slate-600 break-all bg-[#fff9ec] px-3 py-2 rounded-xl border border-[#ece3d2]">
                {portalUrl}
              </div>

              <div className="grid grid-cols-2 gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() =>
                    copyText(portalUrl, () => {
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 1800);
                    })
                  }
                  className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-black flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedLink ? "Link Copied ✓" : "Copy Print Link"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white text-xs font-black flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Counter Poster</span>
                </button>
                <a
                  href={`/api/qr/${shopSlug}?format=png&download=1`}
                  download={`PrintFlow-QR-${shopSlug}.png`}
                  className="py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG</span>
                </a>
                <a
                  href={`/api/qr/${shopSlug}?format=svg&download=1`}
                  download={`PrintFlow-QR-${shopSlug}.svg`}
                  className="py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download SVG</span>
                </a>
              </div>
            </div>

            {/* Windows Agent Download Card */}
            <div className="bg-[#17171b] text-white rounded-3xl p-6 space-y-5 shadow-xl print:hidden">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#ff2e63] to-[#ff5722] flex items-center justify-center">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black">PrintFlow Windows Agent</h3>
                  <p className="text-xs text-slate-400">
                    Standalone .exe bundled • Zero Node.js needed
                  </p>
                </div>
              </div>

              <ol className="list-decimal pl-5 space-y-2 text-xs text-slate-300">
                <li>Download your pre-configured <strong>.zip</strong> below (contains <code>PrintFlow-Agent.exe</code> and your shop&apos;s <code>config.json</code>).</li>
                <li>Extract the zip into a permanent folder (e.g. <code>C:\PrintFlow-Agent</code>).</li>
                <li>Double-click <strong>install-autostart.bat</strong> once — it starts silently in the background and auto-runs on every PC restart.</li>
              </ol>

              <a
                href={`/api/agent/download?shopId=${encodeURIComponent(shopId)}`}
                download={`PrintFlow-Agent-${shopSlug}.zip`}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-xs shadow-lg flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Download PrintFlow-Agent-{shopSlug}.zip</span>
              </a>

              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2 text-xs">
                <div className="text-slate-400 font-bold">Agent Pairing Token:</div>
                <div className="flex items-center justify-between gap-2">
                  <code className="font-mono text-[#ffd22e] truncate">{agentToken}</code>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(agentToken, () => {
                        setCopiedToken(true);
                        setTimeout(() => setCopiedToken(false), 1800);
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold shrink-0"
                  >
                    {copiedToken ? "Copied ✓" : "Copy"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 8: PLAN & BILLING ==================== */}
        {activeTab === "billing" && (
          <div className="bg-white border border-[#ece3d2] rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#ece3d2]">
              <div>
                <h2 className="text-xl font-black text-[#111114] flex items-center gap-2">
                  <Crown className="w-5 h-5 text-amber-500" />
                  <span>Subscription Plan &amp; Billing</span>
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Active Plan: <strong className="text-[#ff2e63]">{shopPlan}</strong>
                  {shopPlan === "LIFETIME"
                    ? " • Never Expires"
                    : subscriptionExpiresAt
                    ? ` • Valid till ${new Date(subscriptionExpiresAt).toLocaleDateString("en-IN")}`
                    : ""}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-black">
                <Tag className="w-3.5 h-3.5" />
                <span>Use PRINT50 for 50% OFF</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { id: "BASIC", name: "Monthly", price: "₹49", desc: "30 days unlimited prints" },
                { id: "STANDARD", name: "6 Months", price: "₹249", desc: "180 days best saver" },
                { id: "PRO", name: "1 Year", price: "₹499", desc: "365 days full access" },
                { id: "LIFETIME", name: "Lifetime", price: "₹1499", desc: "Pay once, never expires" },
              ].map((p) => (
                <div
                  key={p.id}
                  className={`p-5 rounded-2xl border-2 flex flex-col justify-between space-y-4 ${
                    shopPlan === p.id ? "border-[#ff2e63] bg-[#fff2f5]" : "border-[#ece3d2] bg-[#fffdf8]"
                  }`}
                >
                  <div>
                    <div className="text-xs font-black text-[#ff2e63] uppercase">
                      {shopPlan === p.id ? "Current Plan" : "Upgrade / Renew"}
                    </div>
                    <div className="text-lg font-black text-[#111114] mt-1">{p.name}</div>
                    <div className="text-2xl font-black text-[#111114] mt-1">{p.price}</div>
                    <div className="text-xs text-slate-500 mt-1">{p.desc}</div>
                  </div>
                  <Link
                    href={`/setup-payment/${encodeURIComponent(shopId)}?plan=${p.id}`}
                    className="w-full py-2.5 rounded-xl bg-[#17171b] hover:bg-black text-white text-center text-xs font-black"
                  >
                    {shopPlan === p.id ? "Extend Plan →" : "Select Plan →"}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== TAB 9: ACCOUNT & SECURITY ==================== */}
        {activeTab === "account" && (
          <div className="space-y-6">
            {/* Change Password */}
            <div className="bg-white border border-[#ece3d2] rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#ff2e63]" />
                <h2 className="text-base font-black text-[#111114]">Change Shop Password</h2>
              </div>
              {passMessage && (
                <div
                  className={`p-3 rounded-xl text-xs font-bold ${
                    passMessage.type === "ok"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-red-50 text-red-700 border border-red-200"
                  }`}
                >
                  {passMessage.text}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="password"
                  placeholder="Current password"
                  value={currentPass}
                  onChange={(e) => setCurrentPass(e.target.value)}
                  className="bg-[#fffdf8] border border-[#d1d5db] rounded-xl px-3 py-2 text-xs font-bold"
                />
                <input
                  type="password"
                  placeholder="New password (min 6 chars)"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="bg-[#fffdf8] border border-[#d1d5db] rounded-xl px-3 py-2 text-xs font-bold"
                />
                <input
                  type="password"
                  placeholder="Confirm new password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  className="bg-[#fffdf8] border border-[#d1d5db] rounded-xl px-3 py-2 text-xs font-bold"
                />
              </div>
              <button
                type="button"
                onClick={handlePasswordChange}
                disabled={changingPass}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black"
              >
                {changingPass ? "Updating..." : "Update Password"}
              </button>
            </div>

            {/* DPDP Data Export */}
            <div className="bg-white border border-[#ece3d2] rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-black text-base text-[#111114]">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Download Your Data (DPDP Act 2023)</span>
                </div>
                <p className="text-xs text-slate-600">
                  Export a JSON copy of your shop profile, pricing rules, print job logs, and subscription history.
                </p>
              </div>
              <a
                href="/api/account/export"
                className="px-5 py-2.5 rounded-xl bg-[#17171b] hover:bg-black text-white text-xs font-black inline-flex items-center gap-2 shrink-0"
              >
                <Download className="w-4 h-4 text-[#ffd22e]" />
                <span>Download My Data (.json)</span>
              </a>
            </div>

            {/* Permanent Account Deletion */}
            <form
              onSubmit={handleDeleteAccount}
              className="bg-red-50 border-2 border-red-200 rounded-3xl p-6 space-y-4"
            >
              <div className="space-y-1">
                <h2 className="text-base font-black text-red-900 flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-red-600" />
                  <span>Delete Account Permanently</span>
                </h2>
                <p className="text-xs text-red-800 leading-relaxed">
                  This permanently deletes your shop ({shopName}), Shop ID ({shopId}), customer QR portal, agent token, and all stored history. Just want to pause orders?{" "}
                  <button
                    type="button"
                    onClick={() => selectTab("settings")}
                    className="underline font-black"
                  >
                    Go to Shop Settings
                  </button>
                  .
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder='Type "DELETE" in capital letters'
                  value={delConfirmText}
                  onChange={(e) => setDelConfirmText(e.target.value)}
                  className="bg-white border border-red-300 rounded-xl px-3 py-2 text-xs font-mono font-bold"
                />
                <input
                  type="password"
                  placeholder="Enter your password to confirm"
                  value={delPassword}
                  onChange={(e) => setDelPassword(e.target.value)}
                  className="bg-white border border-red-300 rounded-xl px-3 py-2 text-xs font-bold"
                />
              </div>

              <button
                type="submit"
                disabled={deletingAccount || delConfirmText.trim() !== "DELETE" || !delPassword}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white text-xs font-black"
              >
                {deletingAccount ? "Deleting Account..." : "Delete Account Permanently"}
              </button>
            </form>
          </div>
        )}

        {/* ==================== TAB 10: HELP & SUPPORT ==================== */}
        {activeTab === "support" && (
          <div className="bg-white border border-[#ece3d2] rounded-3xl p-6 sm:p-8 shadow-xl space-y-5">
            <h2 className="text-xl font-black text-[#111114]">Help &amp; Support</h2>
            <p className="text-xs text-slate-600">
              Registered Email: <strong>{shopEmail || "—"}</strong> • Shop ID: <code className="font-mono font-bold text-[#ff2e63]">{shopId}</code>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <a
                href={`https://wa.me/919876543210?text=${encodeURIComponent(
                  `Hi PrintFlow Support, I need help with my shop ${shopName} (Shop ID: ${shopId}).`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition space-y-1"
              >
                <div className="font-black text-sm text-emerald-900">💬 Chat on WhatsApp</div>
                <div className="text-xs text-emerald-700">Pre-fills your Shop ID for fast help</div>
              </a>
              <Link
                href="/setup-guide"
                target="_blank"
                className="p-5 rounded-2xl bg-[#fff9ec] border border-[#ece3d2] hover:border-[#ff2e63] transition space-y-1"
              >
                <div className="font-black text-sm text-[#111114]">📖 Setup &amp; Razorpay Guide</div>
                <div className="text-xs text-slate-600">Windows Agent + Razorpay KYC walkthrough</div>
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
