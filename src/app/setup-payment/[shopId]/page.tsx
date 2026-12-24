"use client";

import React, { useState, useEffect, use } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Printer,
  CheckCircle2,
  CreditCard,
  RefreshCw,
  ArrowRight,
  Download,
  Tag,
  ShieldCheck,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { PLAN_CATALOG, calculatePlanCheckoutAmount } from "@/lib/plans";

interface ShopContext {
  id: string;
  name: string;
  slug: string;
  ownerName: string;
  email?: string;
  phone: string;
  status: string;
  plan?: string;
  subscriptionExpiresAt?: string;
  counterCode: string;
}

function SetupPaymentContent({
  params,
}: {
  params: Promise<{ shopId: string }>;
}) {
  const { shopId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialPlan = searchParams.get("plan") || "PRO";
  const initialCoupon = searchParams.get("coupon") || "";

  const [shop, setShop] = useState<ShopContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState(initialPlan);
  const [couponInput, setCouponInput] = useState(initialCoupon);
  const [appliedCoupon, setAppliedCoupon] = useState(initialCoupon);
  const [paying, setPaying] = useState(false);
  const [activatedShop, setActivatedShop] = useState<ShopContext | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => {
        if (!res.ok) {
          router.replace("/login");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data?.authenticated && data.shop) {
          setShop(data.shop);
          if (!searchParams.get("plan") && data.shop.plan) {
            setSelectedPlan(data.shop.plan === "FREE_TRIAL" ? "BASIC" : data.shop.plan);
          }
        } else {
          router.replace("/login");
        }
      })
      .catch(() => router.replace("/login"))
      .finally(() => setLoading(false));
  }, [router, searchParams]);

  const calc = calculatePlanCheckoutAmount(selectedPlan, appliedCoupon);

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

  const handlePayAndActivate = async () => {
    if (!shop) return;
    const effectiveCoupon = (couponInput.trim() || appliedCoupon.trim()).toUpperCase();
    if (effectiveCoupon !== appliedCoupon.trim().toUpperCase()) {
      setAppliedCoupon(effectiveCoupon);
    }
    setPaying(true);
    setError("");
    try {
      const checkoutRes = await fetch("/api/plans/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId: shop.id || shopId,
          plan: selectedPlan,
          couponCode: effectiveCoupon,
        }),
      });
      const data = await checkoutRes.json();
      if (!checkoutRes.ok || !data.success) {
        setError(data.error || "Could not initialize plan checkout.");
        return;
      }

      if (data.activatedImmediately) {
        setActivatedShop(data.shop);
        setPaying(false);
        return;
      }

      if (data.isMock) {
        const verifyRes = await fetch("/api/plans/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            shopId: shop.id || shopId,
            plan: selectedPlan,
            couponCode: effectiveCoupon,
            razorpay_order_id: data.orderId,
            razorpay_payment_id: "pay_plan_test_" + Date.now(),
            razorpay_signature: "mock_sig",
          }),
        });
        const verifyData = await verifyRes.json();
        if (verifyRes.ok && verifyData.success) {
          setActivatedShop(verifyData.shop);
        } else {
          setError(verifyData.error || "Verification failed");
        }
        setPaying(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setError("Failed to load Razorpay payment gateway.");
        setPaying(false);
        return;
      }

      const options = {
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: "PrintFlow SaaS",
        description: `${calc.planName} Plan Activation (${shop.name})`,
        order_id: data.orderId,
        handler: async function (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) {
          try {
            const verifyRes = await fetch("/api/plans/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                shopId: shop.id || shopId,
                plan: selectedPlan,
                couponCode: effectiveCoupon,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.success) {
              setActivatedShop(verifyData.shop);
            } else {
              setError(verifyData.error || "Verification failed");
            }
          } catch {
            setError("Network error while verifying plan payment.");
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: function () {
            setPaying(false);
          },
        },
        prefill: {
          name: shop.ownerName || "",
          email: shop.email || "",
          contact: shop.phone || "",
        },
        theme: { color: "#ff2e63" },
      };

      const rzp = new (window as unknown as {
        Razorpay: new (opts: typeof options) => { open: () => void };
      }).Razorpay(options);
      rzp.open();
    } catch {
      setError("Network error while activating plan.");
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#fffdf8] flex flex-col items-center justify-center p-4 text-slate-600">
        <RefreshCw className="w-8 h-8 text-[#ff2e63] animate-spin mb-3" />
        <p className="text-xs font-bold">Loading plan checkout...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#111114] flex flex-col justify-between p-4">
      <header className="max-w-4xl w-full mx-auto py-3 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#ff2e63] to-[#ff6b35] flex items-center justify-center text-white shadow">
            <Printer className="w-5 h-5" />
          </div>
          <span className="font-black text-lg text-[#111114]">PrintFlow</span>
        </Link>
        <span className="text-xs font-mono font-bold text-slate-500">
          Shop ID: {shop?.id || shopId}
        </span>
      </header>

      <main className="max-w-xl w-full mx-auto my-6">
        {activatedShop ? (
          <div className="bg-white border-2 border-emerald-500 rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-emerald-50 border-2 border-emerald-500 flex items-center justify-center mx-auto text-emerald-600">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div>
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black uppercase">
                Payment Confirmed • Active ✓
              </span>
              <h1 className="text-2xl font-black text-[#111114] mt-2">
                {activatedShop.name} is Now Live!
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Download your counter QR below or head to your Shop Dashboard to connect your Windows printer.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-[#fff9ec] border border-[#ece3d2] rounded-2xl p-4 text-left text-xs">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Shop ID</div>
                <div className="font-mono font-black text-sm text-[#ff2e63] mt-0.5">
                  {activatedShop.id}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Counter Code</div>
                <div className="font-mono font-black text-sm text-[#111114] mt-0.5">
                  {activatedShop.counterCode}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <a
                href={`/api/qr/${activatedShop.slug}?format=png&download=1`}
                download={`PrintFlow-QR-${activatedShop.slug}.png`}
                className="px-5 py-3.5 rounded-2xl bg-[#17171b] hover:bg-black text-white font-black text-xs flex items-center justify-center gap-2 transition"
              >
                <Download className="w-4 h-4 text-[#ffd22e]" />
                <span>Download Counter QR</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  router.push("/dashboard");
                  router.refresh();
                }}
                className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-sm shadow-lg flex items-center justify-center gap-2 hover:opacity-95 transition"
              >
                <span>Open Shop Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white border-2 border-[#ece3d2] rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
            {(() => {
              const isAlreadyActivePaid = Boolean(
                shop?.status === "ACTIVE" &&
                  shop?.plan &&
                  shop.plan !== "FREE_TRIAL" &&
                  (!shop.subscriptionExpiresAt ||
                    new Date(shop.subscriptionExpiresAt).getTime() > Date.now())
              );
              const activePlanMeta = PLAN_CATALOG.find((p) => p.id === shop?.plan);
              const expiryLabel =
                shop?.plan === "LIFETIME"
                  ? "Lifetime (Never Expires)"
                  : shop?.subscriptionExpiresAt
                  ? new Date(shop.subscriptionExpiresAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })
                  : null;

              return (
                <>
                  <div className="text-center space-y-1">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fff2f5] text-[#ff2e63] text-[11px] font-black">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {isAlreadyActivePaid ? "EXTEND OR UPGRADE PLAN" : "COMPLETE PLAN ACTIVATION"}
                      </span>
                    </div>
                    <h1 className="text-2xl font-black text-[#111114]">
                      {isAlreadyActivePaid ? `Manage Plan — ${shop?.name}` : `Activate ${shop?.name}`}
                    </h1>
                    <p className="text-xs text-slate-500">
                      Select or change your plan, apply coupon code (e.g. PRINT50), and pay securely via Razorpay.
                    </p>
                  </div>

                  {isAlreadyActivePaid && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-black">
                            Your {activePlanMeta?.name || shop?.plan} plan is already active
                            {expiryLabel ? ` (${shop?.plan === "LIFETIME" ? expiryLabel : `until ${expiryLabel}`})` : ""}.
                          </div>
                          <div className="text-[11px] text-emerald-800/90 mt-0.5">
                            No payment is required right now. Paying below will extend or upgrade your plan.
                          </div>
                        </div>
                      </div>
                      <Link
                        href="/dashboard"
                        className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-[11px] shrink-0 text-center"
                      >
                        Go to Dashboard →
                      </Link>
                    </div>
                  )}
                </>
              );
            })()}

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PLAN_CATALOG.filter((p) => p.amount > 0).map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => setSelectedPlan(p.id)}
                  className={`p-3 rounded-xl border-2 text-left transition ${
                    selectedPlan === p.id
                      ? "border-[#ff2e63] bg-[#fff2f5]"
                      : "border-[#ece3d2] bg-[#fffdf8]"
                  }`}
                >
                  <div className="text-[10px] font-black text-[#ff2e63] uppercase">{p.badge}</div>
                  <div className="text-xs font-black text-[#111114] mt-0.5">{p.name}</div>
                  <div className="text-xs font-bold text-slate-600">{p.priceLabel}</div>
                </button>
              ))}
            </div>

            {/* Coupon Input */}
            <div className="space-y-1.5">
              <label className="block text-xs font-black text-[#111114]">
                Coupon Code (Optional)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="e.g. PRINT50 or SAVE50"
                    value={couponInput}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setCouponInput(val);
                      if (!val.trim()) setAppliedCoupon("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        setAppliedCoupon(couponInput.trim());
                      }
                    }}
                    className="w-full pl-9 pr-3 py-2 text-xs font-mono font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setAppliedCoupon(couponInput.trim())}
                  className="px-4 py-2 rounded-xl bg-[#17171b] text-white text-xs font-black"
                >
                  Apply
                </button>
              </div>
              {calc.couponMessage && (
                <p
                  className={`text-[11px] font-bold ${
                    calc.couponValid ? "text-emerald-600" : "text-red-500"
                  }`}
                >
                  {calc.couponMessage}
                </p>
              )}
            </div>

            {/* Order Summary */}
            <div className="bg-[#fff9ec] border border-[#f0e2ba] rounded-2xl p-4 text-xs space-y-1.5">
              <div className="flex justify-between text-slate-600 font-medium">
                <span>Selected Plan:</span>
                <span className="font-bold text-[#111114]">
                  {calc.planName} ({calc.days >= 36500 ? "Lifetime" : `${calc.days} days`})
                </span>
              </div>
              <div className="flex justify-between text-slate-600 font-medium">
                <span>Plan Price:</span>
                <span>₹{calc.baseAmount.toFixed(2)}</span>
              </div>
              {calc.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>Coupon Discount ({calc.couponApplied}):</span>
                  <span>- ₹{calc.discountAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-black text-[#111114] pt-2 border-t border-[#f0e2ba]">
                <span>Total Payable:</span>
                <span className="text-[#ff2e63] text-base">₹{calc.finalAmount.toFixed(2)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handlePayAndActivate}
              disabled={paying}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] hover:opacity-95 disabled:opacity-50 text-white font-black text-sm shadow-lg flex items-center justify-center gap-2 transition"
            >
              {paying ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Activating Shop...</span>
                </>
              ) : (
                <>
                  <CreditCard className="w-4 h-4" />
                  <span>Pay ₹{calc.finalAmount.toFixed(2)} &amp; Activate Shop</span>
                </>
              )}
            </button>

            <div className="text-center text-[11px] text-slate-400 flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Instant activation • Cancel or switch anytime</span>
            </div>
          </div>
        )}
      </main>

      <footer className="text-center text-[11px] text-slate-400 py-3">
        PrintFlow SaaS • Automated Print Shop Platform
      </footer>
    </div>
  );
}

export default function SetupPaymentPage({
  params,
}: {
  params: Promise<{ shopId: string }>;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#fffdf8] flex items-center justify-center text-xs font-bold text-slate-500">
          Loading checkout...
        </div>
      }
    >
      <SetupPaymentContent params={params} />
    </React.Suspense>
  );
}
