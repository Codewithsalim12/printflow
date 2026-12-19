"use client";

import React, { useState, useEffect, useRef, use } from "react";
import Link from "next/link";
import {
  UploadCloud,
  Printer,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Lock,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Copy,
  Check,
  Sparkles,
  Smartphone,
  CreditCard,
  FileText,
  X,
  Plus,
  Trash2,
  Ban,
  Megaphone,
  AlertTriangle,
  Eye,
  Camera,
  SlidersHorizontal,
} from "lucide-react";
import { inspectPrintFile } from "@/lib/file-inspect";
import ImageEditorModal from "@/components/ImageEditorModal";
import PassportPhotoModal from "@/components/PassportPhotoModal";
import ResumeMakerModal from "@/components/ResumeMakerModal";
import {
  calculatePrintPrice,
  countPagesInRange,
  parsePageRange,
  resolveRateForOptions,
  PAPER_SIZES,
  PaperSizeOption,
} from "@/lib/pricing";

interface SubmittedPrintJob {
  id: string;
  originalFileName: string;
  totalAmount: number;
  paymentMethod: string;
  printStatus: string;
  totalPages: number;
  paperSize: string;
  pageRange?: string;
}

interface ShopInfo {
  id: string;
  name: string;
  slug: string;
  address: string;
  phone: string;
  counterCode: string;
  upiId?: string;
  isOpen?: boolean;
  inkStatus?: string;
  noticeMessage?: string;
  logoUrl?: string;
  hasRazorpayKeys?: boolean;
  paymentMode?: "BOTH" | "ONLINE_ONLY" | "COUNTER_ONLY";
  subscriptionActive?: boolean;
  subscriptionReason?: string;
  pricingRules: {
    paperSize: string;
    isColor: boolean;
    isDuplex: boolean;
    perPagePrice: number;
    minimumOrder?: number;
  }[];
}

interface SelectedFileEntry {
  id: string;
  file: File;
  previewUrl?: string;
  totalPages: number;
  isEncrypted: boolean;
  autoDetected: boolean;
  pageRange: string;
  isImage: boolean;
}

const MAX_FILES = 10;

function aggregateBatchStatus(jobs: SubmittedPrintJob[]): string {
  if (jobs.length === 0) return "AWAITING_PAYMENT";
  const statuses = jobs.map((j) => j.printStatus);
  if (statuses.every((s) => s === "CANCELLED")) return "CANCELLED";
  if (statuses.every((s) => s === "PRINTED")) return "PRINTED";
  if (statuses.some((s) => s === "PRINTING")) return "PRINTING";
  if (statuses.some((s) => s === "QUEUED")) return "QUEUED";
  if (statuses.some((s) => s === "FAILED")) return "FAILED";
  return statuses[0] || "AWAITING_PAYMENT";
}

function CustomerPrintPortalContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const resolvedParams = use(params);
  const slug = resolvedParams.slug;

  const [shop, setShop] = useState<ShopInfo | null>(null);
  const [loadingShop, setLoadingShop] = useState(true);

  // Selected files (single or multi-file batch)
  const [selectedFiles, setSelectedFiles] = useState<SelectedFileEntry[]>([]);
  const [previewEntry, setPreviewEntry] = useState<SelectedFileEntry | null>(null);
  const [editingEntry, setEditingEntry] = useState<SelectedFileEntry | null>(null);
  const [showPassportModal, setShowPassportModal] = useState(false);
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [inspectingFiles, setInspectingFiles] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  // Form states
  const [copies, setCopies] = useState<number>(1);
  const [isColor, setIsColor] = useState<boolean>(false);
  const [isDuplex, setIsDuplex] = useState<boolean>(false);
  const [paperSize, setPaperSize] = useState<PaperSizeOption>("A4");
  const [isPasswordProtected, setIsPasswordProtected] = useState<boolean>(false);
  const [pdfPassword, setPdfPassword] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<"PAY_AT_COUNTER" | "UPI">("PAY_AT_COUNTER");
  const [customerPhone, setCustomerPhone] = useState<string>("");

  // Stepper & Status
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedJobs, setSubmittedJobs] = useState<SubmittedPrintJob[]>([]);
  const [liveStatus, setLiveStatus] = useState<string>("");
  const [copiedToken, setCopiedToken] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const [verifyingUpi, setVerifyingUpi] = useState(false);
  const [payingRazorpay, setPayingRazorpay] = useState(false);
  const [upiUtr, setUpiUtr] = useState("");
  const [paymentError, setPaymentError] = useState("");

  const primaryJob = submittedJobs[0] || null;
  const totalSubmittedAmount = submittedJobs.reduce((sum, j) => sum + j.totalAmount, 0);
  const batchIds = submittedJobs.map((j) => j.id);

  // Clean up object URLs on unmount
  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const loadShop = async () => {
    try {
      const res = await fetch(`/api/shops/${slug}`);
      if (res.ok) {
        const data = await res.json();
        setShop(data.shop);
        if (data.shop?.paymentMode === "ONLINE_ONLY") setPaymentMethod("UPI");
        if (data.shop?.paymentMode === "COUNTER_ONLY") setPaymentMethod("PAY_AT_COUNTER");
      }
    } catch (err) {
      console.error("Failed to load shop:", err);
    } finally {
      setLoadingShop(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch(`/api/shops/${slug}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.shop) {
          setShop(data.shop);
          if (data.shop.paymentMode === "ONLINE_ONLY") setPaymentMethod("UPI");
          if (data.shop.paymentMode === "COUNTER_ONLY") setPaymentMethod("PAY_AT_COUNTER");
        }
      })
      .catch((err) => {
        console.error("Failed to load shop:", err);
      })
      .finally(() => {
        if (active) setLoadingShop(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  // Restore active order from sessionStorage on mobile browser reload (e.g. during UPI app switch)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const storageKey = `printflow_active_jobs_${slug}`;
    const savedRaw = sessionStorage.getItem(storageKey);
    if (!savedRaw) return;
    try {
      const savedIds = JSON.parse(savedRaw) as string[];
      if (!Array.isArray(savedIds) || savedIds.length === 0) return;
      const queryIds = savedIds.length > 1 ? `?ids=${encodeURIComponent(savedIds.join(","))}` : "";
      fetch(`/api/jobs/${savedIds[0]}${queryIds}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const restored: SubmittedPrintJob[] =
            Array.isArray(data?.jobs) && data.jobs.length > 0
              ? data.jobs
              : data?.job
              ? [data.job]
              : [];
          if (restored.length > 0) {
            setSubmittedJobs(restored);
            setLiveStatus(aggregateBatchStatus(restored));
            setCurrentStep(3);
          } else {
            sessionStorage.removeItem(storageKey);
          }
        })
        .catch(() => {});
    } catch {
      sessionStorage.removeItem(storageKey);
    }
  }, [slug]);

  // Price Calculation matching server calculatePrintPrice()
  const computeBatchPricing = () => {
    const rules = shop?.pricingRules;
    const isSingle = selectedFiles.length <= 1;
    let totalSelectedPages = 0;
    let totalChargeableUnits = 0;
    let subtotal = 0;
    let minOrder = resolveRateForOptions(rules, paperSize, isColor, isDuplex).minimumOrder;

    if (selectedFiles.length === 0) {
      const res = calculatePrintPrice({
        pricingRules: rules,
        paperSize,
        isColor,
        isDuplex,
        totalPages: 1,
        pageRange: "all",
        copies,
        applyMinOrder: true,
      });
      return {
        totalSelectedPages: 0,
        totalChargeableUnits: 0,
        perPagePrice: res.perPagePrice,
        minimumOrder: res.minimumOrder,
        totalAmount: 0,
      };
    }

    for (const entry of selectedFiles) {
      const calc = calculatePrintPrice({
        pricingRules: rules,
        paperSize,
        isColor,
        isDuplex,
        totalPages: entry.totalPages,
        pageRange: entry.pageRange || "all",
        copies,
        applyMinOrder: isSingle,
      });
      minOrder = calc.minimumOrder;
      totalSelectedPages += calc.selectedPages;
      totalChargeableUnits += calc.chargeableUnits;
      subtotal += isSingle ? calc.totalAmount : calc.subtotal;
    }

    const totalAmount = isSingle ? subtotal : Math.max(minOrder, subtotal);
    const activeRate = resolveRateForOptions(
      rules,
      paperSize,
      isColor,
      paperSize === "4x6" ? false : isDuplex
    );

    const rawSubtotal = selectedFiles.reduce((acc, entry) => {
      const calc = calculatePrintPrice({
        pricingRules: rules,
        paperSize,
        isColor,
        isDuplex,
        totalPages: entry.totalPages,
        pageRange: entry.pageRange || "all",
        copies,
        applyMinOrder: false,
      });
      return acc + calc.subtotal;
    }, 0);

    return {
      totalSelectedPages,
      totalChargeableUnits,
      perPagePrice: activeRate.perPagePrice,
      minimumOrder: minOrder,
      minOrderApplied: selectedFiles.length > 0 && rawSubtotal < totalAmount,
      totalAmount,
    };
  };

  const batchPricing = computeBatchPricing();

  // Dynamic rate labels for option buttons
  const effectiveDuplex = paperSize === "4x6" ? false : isDuplex;
  const bwRateLabel = resolveRateForOptions(shop?.pricingRules, paperSize, false, effectiveDuplex).perPagePrice;
  const colorRateLabel = resolveRateForOptions(shop?.pricingRules, paperSize, true, effectiveDuplex).perPagePrice;
  const duplexRateLabel = resolveRateForOptions(shop?.pricingRules, paperSize, isColor, true).perPagePrice;

  const handlePaperSizeChange = (size: PaperSizeOption) => {
    setPaperSize(size);
    if (size === "4x6") {
      setIsDuplex(false);
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const incoming = Array.from(fileList).slice(0, MAX_FILES - selectedFiles.length);
    if (incoming.length === 0) {
      alert(`Maximum ${MAX_FILES} files allowed in one batch.`);
      return;
    }

    setInspectingFiles(true);
    try {
      const newEntries: SelectedFileEntry[] = [];
      let detectedLockedPdf = false;

      for (const f of incoming) {
        const inspected = await inspectPrintFile(f);
        const previewUrl = URL.createObjectURL(f);
        previewUrlsRef.current.add(previewUrl);
        if (inspected.isEncrypted) {
          detectedLockedPdf = true;
        }
        newEntries.push({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file: f,
          previewUrl,
          totalPages: inspected.pageCount,
          isEncrypted: inspected.isEncrypted,
          autoDetected: inspected.autoDetected,
          pageRange: "all",
          isImage: inspected.isImage,
        });
      }

      if (detectedLockedPdf) {
        setIsPasswordProtected(true);
      }

      setSelectedFiles((prev) => [...prev, ...newEntries]);
      setCurrentStep(2);
    } finally {
      setInspectingFiles(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const removeFile = (entryId: string) => {
    setSelectedFiles((prev) => {
      const target = prev.find((item) => item.id === entryId);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      const next = prev.filter((item) => item.id !== entryId);
      if (next.length === 0) setCurrentStep(1);
      return next;
    });
  };

  const updateFileField = (
    entryId: string,
    patch: Partial<Pick<SelectedFileEntry, "totalPages" | "pageRange">>
  ) => {
    setSelectedFiles((prev) =>
      prev.map((item) => (item.id === entryId ? { ...item, ...patch } : item))
    );
  };

  const handleSaveEditedImage = (entryId: string, editedFile: File) => {
    const newPreviewUrl = URL.createObjectURL(editedFile);
    previewUrlsRef.current.add(newPreviewUrl);
    setSelectedFiles((prev) =>
      prev.map((item) => {
        if (item.id !== entryId) return item;
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
          previewUrlsRef.current.delete(item.previewUrl);
        }
        return { ...item, file: editedFile, previewUrl: newPreviewUrl };
      })
    );
    setEditingEntry(null);
  };

  const handleAttachGeneratedPdf = async (
    pdfFile: File,
    opts?: { paperSize?: PaperSizeOption; isColor?: boolean }
  ) => {
    if (selectedFiles.length >= MAX_FILES) {
      alert(`Maximum ${MAX_FILES} files allowed in one batch.`);
      return;
    }
    const inspected = await inspectPrintFile(pdfFile);
    const previewUrl = URL.createObjectURL(pdfFile);
    previewUrlsRef.current.add(previewUrl);
    setSelectedFiles((prev) => [
      ...prev,
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file: pdfFile,
        previewUrl,
        totalPages: inspected.pageCount,
        isEncrypted: inspected.isEncrypted,
        autoDetected: inspected.autoDetected,
        pageRange: "all",
        isImage: false,
      },
    ]);
    if (opts?.paperSize) {
      handlePaperSizeChange(opts.paperSize);
    }
    if (typeof opts?.isColor === "boolean") {
      setIsColor(opts.isColor);
    }
    setCurrentStep(2);
    setShowPassportModal(false);
    setShowResumeModal(false);
  };

  const resetForm = () => {
    selectedFiles.forEach((f) => {
      if (f.previewUrl) {
        URL.revokeObjectURL(f.previewUrl);
        previewUrlsRef.current.delete(f.previewUrl);
      }
    });
    if (typeof window !== "undefined") {
      sessionStorage.removeItem(`printflow_active_jobs_${slug}`);
    }
    setSelectedFiles([]);
    setSubmittedJobs([]);
    setLiveStatus("");
    setPdfPassword("");
    setIsPasswordProtected(false);
    setUpiUtr("");
    setPaymentError("");
    setCopies(1);
    setCurrentStep(1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) return;

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      selectedFiles.forEach((entry) => {
        formData.append("files", entry.file);
      });
      formData.append(
        "fileMeta",
        JSON.stringify(
          selectedFiles.map((entry) => ({
            totalPages: entry.totalPages,
            pageRange: entry.pageRange || "all",
            pdfPassword: pdfPassword || "",
          }))
        )
      );
      formData.append("shopSlug", slug);
      formData.append("shopId", shop?.id || "shop_sharma_001");
      formData.append("copies", copies.toString());
      formData.append("totalPages", (selectedFiles[0]?.totalPages || 1).toString());
      formData.append("pageRange", selectedFiles[0]?.pageRange || "all");
      formData.append("paperSize", paperSize);
      formData.append("isColor", isColor.toString());
      formData.append("isDuplex", (paperSize === "4x6" ? false : isDuplex).toString());
      formData.append("paymentMethod", paymentMethod);
      formData.append("customerPhone", customerPhone);
      if (pdfPassword) {
        formData.append("pdfPassword", pdfPassword);
      }

      const res = await fetch("/api/jobs", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (res.ok && (data.jobs || data.job)) {
        const createdList: SubmittedPrintJob[] =
          Array.isArray(data.jobs) && data.jobs.length > 0 ? data.jobs : [data.job];
        setSubmittedJobs(createdList);
        setLiveStatus(aggregateBatchStatus(createdList));
        setPaymentError("");
        setUpiUtr("");
        if (typeof window !== "undefined") {
          sessionStorage.setItem(
            `printflow_active_jobs_${slug}`,
            JSON.stringify(createdList.map((j) => j.id))
          );
        }
        setCurrentStep(3);
      } else {
        alert(data.error || "Failed to submit print job");
        if (res.status === 403 || res.status === 402) {
          loadShop();
        }
      }
    } catch (err) {
      console.error("Submission failed:", err);
      alert("Error submitting print job. Please retry.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Poll status for live tracker
  useEffect(() => {
    if (!primaryJob?.id || liveStatus === "CANCELLED" || liveStatus === "PRINTED") return;

    const queryIds = batchIds.length > 1 ? `?ids=${encodeURIComponent(batchIds.join(","))}` : "";
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/jobs/${primaryJob.id}${queryIds}`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.jobs) && data.jobs.length > 0) {
            setSubmittedJobs(data.jobs);
            setLiveStatus(aggregateBatchStatus(data.jobs));
          } else if (data.job) {
            setSubmittedJobs([data.job]);
            setLiveStatus(data.job.printStatus);
          }
        }
      } catch (err) {
        console.error("Status polling error:", err);
      }
    }, 2500);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primaryJob?.id, batchIds.join(","), liveStatus]);

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof window !== "undefined" && (window as unknown as { Razorpay?: unknown }).Razorpay) {
        return resolve(true);
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handlePayWithRazorpay = async () => {
    if (!primaryJob?.id) return;
    setPayingRazorpay(true);
    setPaymentError("");
    try {
      const orderRes = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: primaryJob.id, jobIds: batchIds }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.success) {
        setPaymentError(orderData.error || "Failed to initialize payment gateway");
        setPayingRazorpay(false);
        return;
      }

      if (orderData.isMock) {
        const verifyRes = await fetch("/api/payments/razorpay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jobId: primaryJob.id,
            jobIds: batchIds,
            razorpay_order_id: orderData.orderId,
            razorpay_payment_id: "pay_test_" + Date.now(),
            razorpay_signature: "mock_sig",
          }),
        });
        const verifyData = await verifyRes.json().catch(() => ({}));
        if (verifyRes.ok && verifyData.success) {
          setLiveStatus("QUEUED");
        } else {
          setPaymentError(verifyData.error || "Payment verification failed.");
        }
        setPayingRazorpay(false);
      } else {
        const loaded = await loadRazorpayScript();
        if (!loaded) {
          setPaymentError("Failed to load Razorpay SDK. Please use direct UPI QR below.");
          setPayingRazorpay(false);
          return;
        }

        const options = {
          key: orderData.keyId,
          amount: orderData.amount,
          currency: orderData.currency,
          name: shop?.name || "Sharma Cyber Cafe",
          description:
            submittedJobs.length > 1
              ? `Print Batch (${submittedJobs.length} files)`
              : `Print #${primaryJob.id} - ${primaryJob.originalFileName}`,
          order_id: orderData.orderId,
          handler: async function (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) {
            try {
              const verifyRes = await fetch("/api/payments/razorpay/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  jobId: primaryJob.id,
                  jobIds: batchIds,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              });
              const verifyData = await verifyRes.json().catch(() => ({}));
              if (verifyRes.ok && verifyData.success) {
                setLiveStatus("QUEUED");
              } else {
                setPaymentError(verifyData.error || "Payment verification failed. Please contact counter.");
              }
            } catch {
              setPaymentError("Network error while verifying payment.");
            } finally {
              setPayingRazorpay(false);
            }
          },
          modal: {
            ondismiss: function () {
              setPayingRazorpay(false);
            },
          },
          prefill: {
            contact: customerPhone || "",
          },
          theme: {
            color: "#ff2e63",
          },
        };

        const rzp = new (window as unknown as {
          Razorpay: new (opts: typeof options) => { open: () => void };
        }).Razorpay(options);
        rzp.open();
      }
    } catch (err) {
      console.error("Razorpay payment error:", err);
      setPaymentError("Payment failed to initialize");
      setPayingRazorpay(false);
    }
  };

  const handleConfirmUpiPayment = async () => {
    if (!primaryJob?.id) return;
    const cleanUtr = upiUtr.trim().toUpperCase();
    if (!/^[A-Z0-9]{8,30}$/.test(cleanUtr)) {
      setPaymentError("Please enter a valid 12-digit UTR / UPI Reference ID (min 8 alphanumeric chars).");
      return;
    }
    setVerifyingUpi(true);
    setPaymentError("");
    try {
      const res = await fetch(`/api/jobs/${primaryJob.id}/pay-upi`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          utr: cleanUtr,
          jobIds: batchIds,
        }),
      });
      if (res.ok) {
        setLiveStatus("QUEUED");
      } else {
        const errData = await res.json().catch(() => ({}));
        setPaymentError(errData.error || "Failed to confirm payment");
      }
    } catch (err) {
      console.error("UPI verification error:", err);
      setPaymentError("Network error while verifying UPI payment.");
    } finally {
      setVerifyingUpi(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!primaryJob?.id || cancelling) return;
    if (!confirm("Cancel print order and permanently delete your uploaded file(s)?")) {
      return;
    }
    setCancelling(true);
    try {
      const res = await fetch(`/api/jobs/${primaryJob.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobIds: batchIds }),
      });
      const data = await res.json();
      if (res.ok) {
        setLiveStatus("CANCELLED");
      } else {
        alert(data.error || "Unable to cancel job");
      }
    } catch {
      alert("Error cancelling print job");
    } finally {
      setCancelling(false);
    }
  };

  const copyToken = () => {
    if (!primaryJob?.id) return;
    navigator.clipboard.writeText(primaryJob.id);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  if (loadingShop) {
    return (
      <div className="min-h-screen bg-[#fffdf8] flex flex-col items-center justify-center p-4 text-slate-600">
        <RefreshCw className="w-8 h-8 text-[#ff2e63] animate-spin mb-3" />
        <p className="text-sm font-bold">Connecting to print counter...</p>
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="min-h-screen bg-[#fffdf8] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-sm bg-white border-2 border-[#ece3d2] rounded-3xl p-6 shadow-xl space-y-3">
          <AlertCircle className="w-10 h-10 text-[#ff2e63] mx-auto" />
          <h1 className="text-xl font-black text-[#111114]">Print Shop Not Found</h1>
          <p className="text-xs text-slate-500">
            Ye QR link valid nahi hai ya shop abhi active nahi hui hai. Apni dukaan register karne ke liye neeche click karein.
          </p>
          <div className="pt-2 flex flex-col gap-2">
            <Link
              href="/signup"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-xs shadow"
            >
              Register Your Print Shop →
            </Link>
            <Link
              href="/print/sharma-cyber-cafe"
              className="w-full py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
            >
              Try Demo Shop (Sharma Cyber Cafe)
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isShopClosed = shop.isOpen === false;
  const isSubscriptionPaused = shop.subscriptionActive === false;
  const inkStatus = shop.inkStatus || "READY";

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#111114] flex flex-col items-center justify-start p-2 sm:p-6 selection:bg-[#ffd22e]">
      <div className="w-full max-w-[430px] bg-white border border-[#ece3d2] rounded-[28px] overflow-hidden shadow-2xl shadow-slate-900/10">
        {/* Top Header Card */}
        <div className="bg-gradient-to-r from-[#ff2e63] via-[#ff5722] to-[#ff6b35] text-white p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center text-white font-black text-xl shadow-inner shrink-0 overflow-hidden">
                {shop.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={shop.logoUrl}
                    alt={shop.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>🖨️</span>
                )}
              </div>
              <div className="min-w-0">
                <h1 className="font-black text-base leading-tight truncate">
                  {shop.name}
                </h1>
                <p className="text-[11px] text-white/90 mt-0.5 font-medium truncate">
                  {shop.address || "Counter #1 • Self-Service Portal"}
                </p>
              </div>
            </div>
            <span
              className={`text-[10px] font-black px-2.5 py-1 rounded-full border shrink-0 flex items-center gap-1 ${
                isShopClosed || isSubscriptionPaused
                  ? "bg-red-950/60 border-red-200/40 text-red-100"
                  : "bg-white/25 border-white/30 text-white"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isShopClosed || isSubscriptionPaused ? "bg-red-400" : "bg-[#10b981] animate-pulse"
                }`}
              />
              {isShopClosed ? "Closed" : isSubscriptionPaused ? "Paused" : "Open"}
            </span>
          </div>

          {/* Stepper Navigation */}
          {!primaryJob && !isShopClosed && !isSubscriptionPaused && (
            <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-white/25 text-center text-[11px] font-bold">
              <div
                className={`py-1.5 rounded-lg transition ${
                  currentStep === 1
                    ? "bg-white text-[#ff2e63] font-black shadow-sm"
                    : "bg-black/15 text-white border border-white/20"
                }`}
              >
                1. Upload
              </div>
              <div
                className={`py-1.5 rounded-lg transition ${
                  currentStep === 2
                    ? "bg-white text-[#ff2e63] font-black shadow-sm"
                    : "bg-black/15 text-white border border-white/20"
                }`}
              >
                2. Settings
              </div>
              <div
                className={`py-1.5 rounded-lg transition ${
                  currentStep === 3
                    ? "bg-white text-[#ff2e63] font-black shadow-sm"
                    : "bg-black/15 text-white border border-white/20"
                }`}
              >
                3. Print
              </div>
            </div>
          )}
        </div>

        {/* Live Storefront Notice / Ink-Paper Alert Banners */}
        {(shop.noticeMessage || inkStatus !== "READY") && (
          <div className="px-4 pt-3 space-y-2">
            {shop.noticeMessage && (
              <div className="bg-[#fff9ec] border border-[#fde68a] text-amber-900 rounded-2xl px-3.5 py-2.5 text-xs font-bold flex items-start gap-2">
                <Megaphone className="w-4 h-4 text-[#ff5722] shrink-0 mt-0.5" />
                <span>{shop.noticeMessage}</span>
              </div>
            )}
            {inkStatus !== "READY" && (
              <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-2xl px-3.5 py-2 text-[11px] font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {inkStatus === "LOW_INK"
                    ? "Printer Ink Low Notice: Confirm colour availability at counter."
                    : "Paper Refill Notice: Shopkeeper is refilling paper tray."}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Body Content */}
        <div className="p-4 sm:p-5">
          {isSubscriptionPaused ? (
            <div className="py-10 px-4 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-amber-50 border-2 border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-lg font-black text-[#111114]">
                  Printing Temporarily Paused
                </h2>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {shop.subscriptionReason || "This shop's plan/demo has expired. Please contact the shopkeeper at the counter."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLoadingShop(true);
                  loadShop();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Check Again</span>
              </button>
            </div>
          ) : isShopClosed ? (
            <div className="py-10 px-4 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-red-50 border-2 border-red-200 text-red-600 flex items-center justify-center mx-auto">
                <Clock className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-lg font-black text-[#111114]">
                  Dukaan Abhi Band Hai (Shop Closed)
                </h2>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Shopkeeper has temporarily paused new print orders. Please check again shortly or contact {shop.phone || "counter staff"}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLoadingShop(true);
                  loadShop();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Check Again</span>
              </button>
            </div>
          ) : primaryJob ? (
            /* Live Print Status, Payment & Cancel Screen */
            <div className="text-center py-3 space-y-4">
              {liveStatus === "CANCELLED" ? (
                <div className="bg-slate-50 border-2 border-slate-200 rounded-3xl p-5 space-y-3">
                  <div className="w-14 h-14 rounded-full bg-red-50 border border-red-200 text-red-500 flex items-center justify-center mx-auto">
                    <Ban className="w-7 h-7" />
                  </div>
                  <h2 className="text-base font-black text-[#111114]">
                    Order Cancelled / Expired
                  </h2>
                  <p className="text-xs text-slate-500">
                    Your uploaded file{submittedJobs.length > 1 ? "s have" : " has"} been permanently deleted for privacy.
                  </p>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-xs shadow-md"
                  >
                    Upload New Document
                  </button>
                </div>
              ) : (
                <>
                  {primaryJob.paymentMethod === "UPI" && liveStatus === "AWAITING_PAYMENT" ? (
                    <div className="bg-[#fff5f7] border-2 border-[#ff2e63] rounded-3xl p-5 text-center shadow-lg space-y-3.5">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ff2e63]/10 text-[#ff2e63] text-xs font-black">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>INSTANT UPI PAYMENT</span>
                      </div>

                      <div>
                        <div className="text-3xl font-black text-[#111114]">
                          ₹{totalSubmittedAmount.toFixed(2)}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {submittedJobs.length > 1
                            ? `Combined total for ${submittedJobs.length} files`
                            : "GPay, PhonePe, Paytm, ya kisi bhi UPI app se scan karein"}
                        </p>
                      </div>

                      {shop.upiId ? (
                        <>
                          <div className="p-3 bg-white rounded-2xl border border-[#ff2e63]/20 inline-block shadow-sm">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={`/api/qr/upi?pa=${encodeURIComponent(
                                shop.upiId
                              )}&pn=${encodeURIComponent(
                                shop.name || "PrintFlow Shop"
                              )}&am=${totalSubmittedAmount.toFixed(2)}&tn=${primaryJob.id}`}
                              alt="UPI QR"
                              className="w-44 h-44 mx-auto object-contain"
                            />
                          </div>
                        </>
                      ) : (
                        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                          Shop direct UPI ID not set — use Razorpay Gateway below.
                        </div>
                      )}

                      <div className="space-y-2">
                        {shop.hasRazorpayKeys && (
                          <button
                            type="button"
                            onClick={handlePayWithRazorpay}
                            disabled={payingRazorpay}
                            className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] hover:opacity-95 disabled:opacity-50 text-white font-black text-xs shadow-md transition flex items-center justify-center gap-2"
                          >
                            {payingRazorpay ? (
                              <>
                                <RefreshCw className="w-4 h-4 animate-spin text-white" />
                                <span>Opening Secure Payment Gateway...</span>
                              </>
                            ) : (
                              <>
                                <CreditCard className="w-4 h-4" />
                                <span>Pay with Razorpay Gateway (UPI / Cards)</span>
                              </>
                            )}
                          </button>
                        )}

                        {!shop.hasRazorpayKeys && !shop.upiId && (
                          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                            Online gateway is not configured by this shop yet. Please pay at the counter.
                          </div>
                        )}

                        {shop.upiId && (
                          <a
                            href={`upi://pay?pa=${encodeURIComponent(shop.upiId)}&pn=${encodeURIComponent(
                              shop.name || "PrintFlow Shop"
                            )}&am=${totalSubmittedAmount.toFixed(2)}&tn=${primaryJob.id}&cu=INR`}
                            className="w-full py-2.5 rounded-xl bg-[#10b981] hover:bg-[#059669] text-white font-bold text-xs shadow-sm transition flex items-center justify-center gap-1.5"
                          >
                            <Smartphone className="w-4 h-4" />
                            <span>Direct 1-Tap UPI (GPay / PhonePe App)</span>
                          </a>
                        )}

                        {paymentError && (
                          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold text-left">
                            {paymentError}
                          </div>
                        )}

                        <div className="pt-1 space-y-1.5 text-left">
                          <label className="block text-[10px] font-black uppercase text-slate-600">
                            Already Paid via Direct UPI? Enter 12-Digit UTR
                          </label>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              inputMode="text"
                              maxLength={30}
                              placeholder="Enter 12-digit UTR / Ref No."
                              value={upiUtr}
                              onChange={(e) => {
                                setUpiUtr(e.target.value.toUpperCase());
                                if (paymentError) setPaymentError("");
                              }}
                              className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-mono font-bold text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                            />
                            <button
                              type="button"
                              onClick={handleConfirmUpiPayment}
                              disabled={verifyingUpi || upiUtr.trim().length < 8}
                              className="px-3.5 py-2 rounded-xl bg-[#111114] hover:bg-slate-800 disabled:opacity-45 text-white font-bold text-xs transition flex items-center justify-center gap-1 shrink-0"
                            >
                              {verifyingUpi ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  <span>Verify UTR</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-400">
                        Payment hote hi printer bina kisi click ke apne aap print karega.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="w-16 h-16 rounded-full bg-[#ecfdf5] border-2 border-[#10b981] flex items-center justify-center mx-auto text-[#10b981]">
                        <CheckCircle2 className="w-9 h-9" />
                      </div>

                      <div>
                        <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                          Aapka Print Token Code
                        </div>
                        <div className="inline-flex items-center gap-2 mt-1 bg-slate-50 border border-slate-200 px-4 py-1.5 rounded-2xl">
                          <span className="text-2xl font-black text-[#111114] tracking-tight">
                            {primaryJob.id}
                          </span>
                          <button
                            onClick={copyToken}
                            className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 transition"
                            title="Copy Token"
                          >
                            {copiedToken ? (
                              <Check className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        {submittedJobs.length > 1 && (
                          <div className="mt-1.5 text-[11px] font-bold text-[#ff2e63]">
                            Batch of {submittedJobs.length} documents • Total ₹{totalSubmittedAmount.toFixed(2)}
                          </div>
                        )}
                        <p className="text-xs text-slate-500 mt-1.5 px-2">
                          {primaryJob.paymentMethod === "PAY_AT_COUNTER" && liveStatus === "AWAITING_PAYMENT"
                            ? "Ye Token Code counter par dikhayein aur printout le lein."
                            : "Payment mil gaya hai! Aapka printout printer se nikal raha hai."}
                        </p>
                      </div>
                    </>
                  )}

                  {/* Live Animated Printer Spooler Box */}
                  <div className="bg-[#fff9ec] border border-[#f0e2ba] rounded-2xl p-4 text-left space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-600">Live Status:</span>
                      <span
                        className={`px-3 py-0.5 rounded-full text-xs font-black ${
                          liveStatus === "PRINTED"
                            ? "bg-[#dcfce7] text-[#15803d]"
                            : liveStatus === "FAILED"
                            ? "bg-red-100 text-red-700"
                            : liveStatus === "PRINTING"
                            ? "bg-[#fef3c7] text-[#b45309] animate-pulse"
                            : liveStatus === "QUEUED"
                            ? "bg-[#eff6ff] text-[#1d4ed8]"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {liveStatus === "AWAITING_PAYMENT"
                          ? primaryJob.paymentMethod === "UPI"
                            ? "⏳ Awaiting UPI Payment"
                            : "⏳ Awaiting Counter Cash"
                          : liveStatus === "QUEUED"
                          ? "✓ Queued for Printer"
                          : liveStatus === "PRINTING"
                          ? "🖨️ Printing Now..."
                          : liveStatus === "FAILED"
                          ? "✕ Print Failed — Check Counter"
                          : "✓ Print Complete"}
                      </span>
                    </div>

                    <div className="text-center py-1">
                      <div className="text-4xl anim-bob">🖨️</div>
                      <div className="mt-2 space-y-1.5 max-w-[180px] mx-auto">
                        <div className="h-1.5 rounded-full anim-slide" />
                        <div className="h-1.5 rounded-full anim-slide w-3/4 mx-auto" />
                        <div className="h-1.5 rounded-full anim-slide w-1/2 mx-auto" />
                      </div>
                    </div>

                    <div className="border-t border-[#f0e2ba] pt-2 space-y-1.5 text-xs text-slate-700 font-medium">
                      <div className="flex items-center gap-2 text-emerald-600 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {submittedJobs.length > 1
                            ? `${submittedJobs.length} Documents Uploaded ✓`
                            : "Document Uploaded ✓"}
                        </span>
                      </div>
                      <div
                        className={`flex items-center gap-2 ${
                          liveStatus === "QUEUED" ||
                          liveStatus === "PRINTING" ||
                          liveStatus === "PRINTED"
                            ? "text-emerald-600 font-bold"
                            : "text-amber-600 font-bold"
                        }`}
                      >
                        {liveStatus === "AWAITING_PAYMENT" ? (
                          <Clock className="w-3.5 h-3.5 text-amber-500 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {liveStatus === "AWAITING_PAYMENT"
                            ? "Payment Pending (Auto-expires in 10 min)"
                            : "Payment Approved ✓"}
                        </span>
                      </div>
                      <div
                        className={`flex items-center gap-2 ${
                          liveStatus === "PRINTED"
                            ? "text-emerald-600 font-bold"
                            : liveStatus === "FAILED"
                            ? "text-red-600 font-bold"
                            : liveStatus === "PRINTING"
                            ? "text-[#ff2e63] font-bold"
                            : "text-slate-400"
                        }`}
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>
                          {liveStatus === "PRINTED"
                            ? "Printed & Auto-Deleted ✓"
                            : liveStatus === "FAILED"
                            ? "Printer Error — Please Contact Counter"
                            : "Printing via Shop Agent"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Cancel Order Button while still cancellable */}
                  {(liveStatus === "AWAITING_PAYMENT" || liveStatus === "QUEUED") && (
                    <button
                      type="button"
                      onClick={handleCancelOrder}
                      disabled={cancelling}
                      className="w-full py-2.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-bold text-xs transition flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {cancelling
                          ? "Cancelling & deleting file..."
                          : "Cancel Order & Delete File Immediately"}
                      </span>
                    </button>
                  )}

                  <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Privacy: Unpaid files auto-wipe in 10 min; printed files delete immediately.</span>
                  </div>

                  <button
                    type="button"
                    onClick={resetForm}
                    className="w-full py-3 rounded-2xl bg-[#111114] text-white font-bold text-xs hover:bg-slate-800 transition"
                  >
                    Print Another Document
                  </button>
                </>
              )}
            </div>
          ) : (
            /* Upload & Settings Form */
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Step 1: Multi-File Upload Dropzone */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-black uppercase text-[#111114]">
                    1. Select PDF or Photos ({selectedFiles.length}/{MAX_FILES})
                  </label>
                  {selectedFiles.length > 0 && selectedFiles.length < MAX_FILES && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[11px] font-black text-[#ff2e63] hover:underline flex items-center gap-0.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add More</span>
                    </button>
                  )}
                </div>

                <div className="relative border-2 border-dashed border-[#d1d5db] hover:border-[#ff2e63] rounded-2xl p-4 text-center transition cursor-pointer bg-[#fffdf8] hover:bg-[#fff2f5] group">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,image/png,image/jpeg,image/webp"
                    onChange={(e) => handleFilesSelected(e.target.files)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <div className="flex flex-col items-center">
                    <div className="w-11 h-11 rounded-full bg-[#fff2f5] text-[#ff2e63] flex items-center justify-center mb-1.5 group-hover:scale-110 transition-transform">
                      {inspectingFiles ? (
                        <RefreshCw className="w-5 h-5 animate-spin" />
                      ) : (
                        <UploadCloud className="w-5 h-5" />
                      )}
                    </div>
                    <p className="text-xs font-bold text-[#111114]">
                      {inspectingFiles
                        ? "Counting pages & generating preview..."
                        : selectedFiles.length > 0
                        ? "Click to add more PDFs or photos"
                        : "Yahan click karke PDF ya photo chunein"}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Up to 10 files • Auto page count • Aadhaar, marksheet, ticket
                    </p>
                  </div>
                </div>

                {/* Quick Value-Add Print Tools */}
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setShowPassportModal(true)}
                    className="p-2.5 rounded-2xl bg-[#fff9ec] hover:bg-[#fff3d6] border border-[#f0e2ba] text-left flex items-center gap-2 transition"
                  >
                    <div className="w-8 h-8 rounded-xl bg-white border border-[#f0e2ba] flex items-center justify-center text-[#ff2e63] shrink-0">
                      <Camera className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-black text-[#111114] truncate">
                        Passport Photos
                      </div>
                      <div className="text-[9px] text-slate-500 font-bold truncate">
                        4×6 Sheet (4 / 6 up)
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowResumeModal(true)}
                    className="p-2.5 rounded-2xl bg-[#fff9ec] hover:bg-[#fff3d6] border border-[#f0e2ba] text-left flex items-center gap-2 transition"
                  >
                    <div className="w-8 h-8 rounded-xl bg-white border border-[#f0e2ba] flex items-center justify-center text-[#ff5722] shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-black text-[#111114] truncate">
                        Resume Maker
                      </div>
                      <div className="text-[9px] text-slate-500 font-bold truncate">
                        6 Clean Templates
                      </div>
                    </div>
                  </button>
                </div>

                {/* Selected Files Preview List */}
                {selectedFiles.length > 0 && (
                  <div className="mt-2.5 space-y-2">
                    {selectedFiles.map((entry) => (
                      <div
                        key={entry.id}
                        className="p-2.5 rounded-2xl bg-[#fffdf8] border border-[#ece3d2] flex items-center gap-2.5"
                      >
                        {/* Thumbnail Preview (Tap to Inspect) */}
                        <button
                          type="button"
                          onClick={() => setPreviewEntry(entry)}
                          className="w-12 h-12 rounded-xl bg-white border border-slate-200 hover:border-[#ff2e63] overflow-hidden flex items-center justify-center shrink-0 relative group"
                          title="Tap to preview file"
                        >
                          {entry.isImage && entry.previewUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={entry.previewUrl}
                              alt={entry.file.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <FileText className="w-6 h-6 text-[#ff2e63]" />
                          )}
                          <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                            <Eye className="w-4 h-4" />
                          </span>
                        </button>

                        {/* Metadata & Inline Page/Range Controls */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-xs font-black text-[#111114] truncate">
                              {entry.file.name}
                            </p>
                            <div className="flex items-center gap-1 shrink-0">
                              {entry.isImage && (
                                <button
                                  type="button"
                                  onClick={() => setEditingEntry(entry)}
                                  className="px-1.5 py-0.5 rounded bg-[#fff2f5] hover:bg-[#ffe4ec] text-[#ff2e63] text-[10px] font-bold flex items-center gap-0.5"
                                  title="Crop, rotate, or brighten photo"
                                >
                                  <SlidersHorizontal className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setPreviewEntry(entry)}
                                className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center gap-0.5"
                                title="Preview document"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Preview</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => removeFile(entry.id)}
                                className="p-1 text-slate-400 hover:text-red-500 transition shrink-0"
                                title="Remove file"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px]">
                            <span className="px-1.5 py-0.5 rounded bg-[#ff2e63]/10 text-[#ff2e63] font-black">
                              {entry.isImage
                                ? "Photo • 1 pg"
                                : countPagesInRange(entry.pageRange, entry.totalPages) < entry.totalPages
                                ? `${countPagesInRange(entry.pageRange, entry.totalPages)} of ${entry.totalPages} pgs`
                                : entry.autoDetected
                                ? `Auto: ${entry.totalPages} pgs ✓`
                                : `${entry.totalPages} pgs`}
                            </span>
                            {entry.isEncrypted && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-black">
                                🔒 Locked PDF
                              </span>
                            )}
                            <span className="text-slate-400 font-medium">
                              {entry.file.size < 1024 * 1024
                                ? `${Math.max(1, Math.round(entry.file.size / 1024))} KB`
                                : `${(entry.file.size / (1024 * 1024)).toFixed(2)} MB`}
                            </span>
                          </div>

                          {/* Per-file editable Pages & Page Range for PDFs */}
                          {!entry.isImage && (
                            <>
                              <div className="grid grid-cols-2 gap-1.5 mt-2">
                                <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1">
                                  <span className="text-[10px] font-bold text-slate-500">Pgs:</span>
                                  <input
                                    type="number"
                                    min="1"
                                    max="1000"
                                    value={entry.totalPages}
                                    onChange={(e) =>
                                      updateFileField(entry.id, {
                                        totalPages: Math.max(1, parseInt(e.target.value, 10) || 1),
                                      })
                                    }
                                    className="w-full text-[11px] font-black text-[#111114] focus:outline-none"
                                  />
                                </div>
                                <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1">
                                  <span className="text-[10px] font-bold text-slate-500">Range:</span>
                                  <input
                                    type="text"
                                    placeholder="all or 1-3"
                                    value={entry.pageRange}
                                    onChange={(e) =>
                                      updateFileField(entry.id, { pageRange: e.target.value })
                                    }
                                    className="w-full text-[11px] font-bold text-[#111114] focus:outline-none"
                                  />
                                </div>
                              </div>
                              {!parsePageRange(entry.pageRange, entry.totalPages).isValid && (
                                <p className="text-[10px] text-amber-700 font-bold mt-1">
                                  Invalid range for {entry.totalPages} pg(s) — defaulting to all pages.
                                </p>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Step 2: Interactive Print Settings */}
              <div className="space-y-3 pt-1">
                {/* Paper Size Selector */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Paper Size (पेपर साइज)
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {PAPER_SIZES.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => handlePaperSizeChange(size)}
                        className={`py-2 rounded-xl text-center border-2 text-xs transition ${
                          paperSize === size
                            ? "border-[#ff2e63] bg-[#fff2f5] text-[#ff2e63] font-black"
                            : "border-[#ece3d2] bg-white text-slate-600 font-bold"
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color Mode Radio Cards (Live Dynamic Prices) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Color Mode (रंग)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setIsColor(false)}
                      className={`p-2.5 rounded-xl text-center border-2 transition ${
                        !isColor
                          ? "border-[#ff2e63] bg-[#fff2f5] text-[#ff2e63] font-black"
                          : "border-[#ece3d2] bg-white text-slate-600 font-bold"
                      }`}
                    >
                      <div className="text-xs">Black &amp; White</div>
                      <div className="text-[10px] opacity-80 mt-0.5">
                        ₹{bwRateLabel} per page
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsColor(true)}
                      className={`p-2.5 rounded-xl text-center border-2 transition ${
                        isColor
                          ? "border-[#ff2e63] bg-[#fff2f5] text-[#ff2e63] font-black"
                          : "border-[#ece3d2] bg-white text-slate-600 font-bold"
                      }`}
                    >
                      <div className="text-xs">Full Colour</div>
                      <div className="text-[10px] opacity-80 mt-0.5">
                        ₹{colorRateLabel} per page
                      </div>
                    </button>
                  </div>
                </div>

                {/* Duplex (Single vs Both Sides) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Sides (एक तरफ / दोनों तरफ)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setIsDuplex(false)}
                      className={`p-2.5 rounded-xl text-center border-2 transition ${
                        !isDuplex
                          ? "border-[#ff2e63] bg-[#fff2f5] text-[#ff2e63] font-black"
                          : "border-[#ece3d2] bg-white text-slate-600 font-bold"
                      }`}
                    >
                      <div className="text-xs">Single Side</div>
                      <div className="text-[10px] opacity-80 mt-0.5">Ek taraf print</div>
                    </button>
                    <button
                      type="button"
                      disabled={paperSize === "4x6"}
                      onClick={() => setIsDuplex(true)}
                      className={`p-2.5 rounded-xl text-center border-2 transition disabled:opacity-45 ${
                        isDuplex
                          ? "border-[#ff2e63] bg-[#fff2f5] text-[#ff2e63] font-black"
                          : "border-[#ece3d2] bg-white text-slate-600 font-bold"
                      }`}
                    >
                      <div className="text-xs">Both Sides (Duplex)</div>
                      <div className="text-[10px] opacity-80 mt-0.5">
                        {paperSize === "4x6"
                          ? "N/A on 4×6 photo"
                          : `₹${duplexRateLabel} back-to-back`}
                      </div>
                    </button>
                  </div>
                </div>

                {/* Copies Stepper */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Copies per File (प्रतियां)
                  </label>
                  <div className="flex items-center">
                    <button
                      type="button"
                      onClick={() => setCopies(Math.max(1, copies - 1))}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-[#111114] rounded-l-xl text-xs font-bold border border-slate-300"
                    >
                      -
                    </button>
                    <div className="flex-1 text-center bg-white border-y border-slate-300 py-2 text-xs font-black">
                      {copies} {copies > 1 ? "copies" : "copy"}
                    </div>
                    <button
                      type="button"
                      onClick={() => setCopies(copies + 1)}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-[#111114] rounded-r-xl text-xs font-bold border border-slate-300"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Aadhaar / Password Prompt Toggle */}
                <div>
                  <button
                    type="button"
                    onClick={() => setIsPasswordProtected(!isPasswordProtected)}
                    className="text-xs font-bold text-[#7c3aed] hover:text-[#ff2e63] flex items-center gap-1 mt-1"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>e-Aadhaar ya password protected PDF hai?</span>
                  </button>
                  {isPasswordProtected && (
                    <div className="mt-2 bg-[#fffbeb] border border-[#fde68a] p-2.5 rounded-xl">
                      <input
                        type="text"
                        placeholder="PDF password daalein (e.g. RAKE1992)"
                        value={pdfPassword}
                        onChange={(e) => setPdfPassword(e.target.value)}
                        className="w-full bg-white border border-amber-300 rounded-lg px-2.5 py-1.5 text-xs text-[#111114] focus:outline-none focus:border-[#ff2e63]"
                      />
                      <p className="text-[10px] text-amber-800 mt-1">
                        Zaroori: Iske bina silent printing dialog me ruk jayegi.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Bill Box / Price Summary */}
              <div className="bg-[#fff9ec] border border-[#f0e2ba] rounded-2xl p-3.5 text-xs space-y-1">
                <div className="flex justify-between text-slate-600 font-medium">
                  <span>Selection Summary:</span>
                  <span>
                    {selectedFiles.length} {selectedFiles.length === 1 ? "file" : "files"} •{" "}
                    {effectiveDuplex
                      ? `${batchPricing.totalSelectedPages} pgs (${batchPricing.totalChargeableUnits} sheets)`
                      : `${batchPricing.totalSelectedPages} pgs`}{" "}
                    × {copies} ({paperSize}, {isColor ? "Colour" : "B&W"})
                  </span>
                </div>
                <div className="flex justify-between text-slate-600 font-medium">
                  <span>Applied Rate:</span>
                  <span>
                    ₹{batchPricing.perPagePrice} {effectiveDuplex ? "per sheet (duplex)" : "per page"}
                  </span>
                </div>
                {"minOrderApplied" in batchPricing && batchPricing.minOrderApplied && (
                  <div className="flex justify-between text-amber-700 font-bold text-[11px]">
                    <span>Minimum Order Charge:</span>
                    <span>₹{batchPricing.minimumOrder.toFixed(2)} minimum</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-black text-[#111114] pt-2 border-t border-[#f0e2ba]">
                  <span>Total Amount (कुल):</span>
                  <span className="text-[#ff2e63] text-base">
                    ₹{batchPricing.totalAmount.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Optional WhatsApp Pickup Notification */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  WhatsApp Alert Number <span className="text-slate-400 font-normal">(Optional • pickup notification)</span>
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={13}
                  placeholder="10-digit mobile for print-ready alert"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold bg-[#fffdf8] border border-[#ece3d2] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                />
              </div>

              {/* Step 3: Payment Method Selector */}
              <div>
                <label className="block text-xs font-black uppercase text-[#111114] mb-1.5">
                  Payment Mode
                </label>
                <div className={`grid gap-2 ${shop.paymentMode === "COUNTER_ONLY" || shop.paymentMode === "ONLINE_ONLY" ? "grid-cols-1" : "grid-cols-2"}`}>
                  {shop.paymentMode !== "ONLINE_ONLY" && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("PAY_AT_COUNTER")}
                      className={`p-2.5 rounded-xl text-left border-2 transition ${
                        paymentMethod === "PAY_AT_COUNTER"
                          ? "border-[#ff2e63] bg-[#fff2f5] text-[#111114]"
                          : "border-[#ece3d2] bg-white text-slate-600"
                      }`}
                    >
                      <div className="text-xs font-bold">Pay at Counter</div>
                      <div className="text-[10px] text-slate-500">Cash ya Dukaan QR</div>
                    </button>
                  )}
                  {shop.paymentMode !== "COUNTER_ONLY" && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("UPI")}
                      className={`p-2.5 rounded-xl text-left border-2 transition ${
                        paymentMethod === "UPI"
                          ? "border-[#ff2e63] bg-[#fff2f5] text-[#111114]"
                          : "border-[#ece3d2] bg-white text-slate-600"
                      }`}
                    >
                      <div className="text-xs font-bold text-[#ff2e63]">Instant UPI / Online</div>
                      <div className="text-[10px] text-slate-500">Auto-Print Directly</div>
                    </button>
                  )}
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={selectedFiles.length === 0 || isSubmitting || inspectingFiles}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] hover:opacity-95 disabled:opacity-50 text-white font-black text-sm shadow-xl shadow-[#ff2e63]/30 transition flex items-center justify-center gap-2 mt-2"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Dukaan ko bhej rahe hain...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {paymentMethod === "PAY_AT_COUNTER"
                        ? "Token Le Aur Printout Payein"
                        : "Pay ₹" + batchPricing.totalAmount.toFixed(2) + " & Auto-Print"}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Pre-Upload File Preview Modal */}
      {previewEntry && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewEntry(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-[#ece3d2]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#ece3d2] bg-[#fffdf8]">
              <div className="min-w-0">
                <div className="text-xs font-black text-[#111114] truncate">
                  {previewEntry.file.name}
                </div>
                <div className="text-[10px] text-slate-500 font-bold">
                  {previewEntry.isImage
                    ? "Image Preview"
                    : `PDF Document • ${previewEntry.totalPages} page${previewEntry.totalPages > 1 ? "s" : ""}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEntry(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-slate-100 flex flex-col items-center justify-center max-h-[70vh] overflow-auto">
              {previewEntry.isImage && previewEntry.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewEntry.previewUrl}
                  alt={previewEntry.file.name}
                  className="max-h-[60vh] w-auto rounded-xl shadow object-contain"
                />
              ) : previewEntry.previewUrl ? (
                <div className="w-full space-y-2">
                  <iframe
                    src={previewEntry.previewUrl}
                    title={previewEntry.file.name}
                    className="w-full h-[55vh] rounded-xl bg-white border border-slate-200"
                  />
                  <a
                    href={previewEntry.previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-center py-2 rounded-xl bg-slate-900 text-white text-xs font-black"
                  >
                    Open PDF in Full Viewer ↗
                  </a>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Image Crop, Rotate & Brightness Editor Modal */}
      {editingEntry && editingEntry.previewUrl && (
        <ImageEditorModal
          file={editingEntry.file}
          imageUrl={editingEntry.previewUrl}
          onCancel={() => setEditingEntry(null)}
          onSave={(editedFile) => handleSaveEditedImage(editingEntry.id, editedFile)}
        />
      )}

      {/* 4x6 Passport Photo Sheet Modal */}
      {showPassportModal && (
        <PassportPhotoModal
          onClose={() => setShowPassportModal(false)}
          onAttachFile={(pdfFile, recommendedPaperSize) =>
            handleAttachGeneratedPdf(pdfFile, {
              paperSize: recommendedPaperSize,
              isColor: true,
            })
          }
        />
      )}

      {/* Resume Maker Modal (6 Templates) */}
      {showResumeModal && (
        <ResumeMakerModal
          onClose={() => setShowResumeModal(false)}
          onAttachFile={(pdfFile) =>
            handleAttachGeneratedPdf(pdfFile, {
              paperSize: "A4",
            })
          }
        />
      )}
    </div>
  );
}

export default function CustomerPrintPortal({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#fffdf8] flex flex-col items-center justify-center p-4 text-slate-600">
          <div className="w-8 h-8 rounded-full border-4 border-[#ff2e63] border-t-transparent animate-spin mb-3" />
          <p className="text-xs font-bold">Loading print portal...</p>
        </div>
      }
    >
      <CustomerPrintPortalContent params={params} />
    </React.Suspense>
  );
}
