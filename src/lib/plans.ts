export interface PlanDefinition {
  id: "FREE_TRIAL" | "BASIC" | "STANDARD" | "PRO" | "LIFETIME";
  name: string;
  priceLabel: string;
  days: number;
  amount: number;
  badge: string;
}

export const PLAN_CATALOG: PlanDefinition[] = [
  { id: "FREE_TRIAL", name: "Free Demo", priceLabel: "₹0", days: 2, amount: 0, badge: "2 Days Trial" },
  { id: "BASIC", name: "Monthly", priceLabel: "₹49/mo", days: 30, amount: 49, badge: "Starter" },
  { id: "STANDARD", name: "6 Months", priceLabel: "₹249/6m", days: 180, amount: 249, badge: "Most Popular" },
  { id: "PRO", name: "1 Year", priceLabel: "₹499/yr", days: 365, amount: 499, badge: "Best Value" },
  { id: "LIFETIME", name: "Lifetime", priceLabel: "₹1499", days: 36500, amount: 1499, badge: "One-Time" },
];

export const PLAN_META: Record<string, { days: number; amount: number; name: string }> = Object.fromEntries(
  PLAN_CATALOG.map((p) => [p.id, { days: p.days, amount: p.amount, name: p.name }])
);

interface CouponRule {
  code: string;
  type: "PERCENT" | "FLAT";
  value: number;
  minAmount: number;
  description: string;
}

const COUPONS: Record<string, CouponRule> = {
  PRINT50: {
    code: "PRINT50",
    type: "PERCENT",
    value: 50,
    minAmount: 49,
    description: "50% Launch Discount Applied",
  },
  SAVE50: {
    code: "SAVE50",
    type: "FLAT",
    value: 50,
    minAmount: 199,
    description: "₹50 Instant Discount Applied",
  },
  WELCOME20: {
    code: "WELCOME20",
    type: "PERCENT",
    value: 20,
    minAmount: 49,
    description: "20% Welcome Discount Applied",
  },
};

export interface PlanCheckoutCalculation {
  planId: string;
  planName: string;
  days: number;
  baseAmount: number;
  discountAmount: number;
  finalAmount: number;
  couponApplied: string | null;
  couponMessage?: string;
  couponValid: boolean;
}

export function calculatePlanCheckoutAmount(
  planCode: string,
  rawCoupon?: string | null
): PlanCheckoutCalculation {
  const normalizedPlan = planCode in PLAN_META ? planCode : "FREE_TRIAL";
  const meta = PLAN_META[normalizedPlan];
  const baseAmount = meta.amount;
  const code = (rawCoupon || "").trim().toUpperCase();

  if (!code) {
    return {
      planId: normalizedPlan,
      planName: meta.name,
      days: meta.days,
      baseAmount,
      discountAmount: 0,
      finalAmount: baseAmount,
      couponApplied: null,
      couponValid: false,
    };
  }

  if (baseAmount <= 0) {
    return {
      planId: normalizedPlan,
      planName: meta.name,
      days: meta.days,
      baseAmount: 0,
      discountAmount: 0,
      finalAmount: 0,
      couponApplied: null,
      couponValid: false,
      couponMessage: "Coupons apply on paid plans only.",
    };
  }

  const rule = COUPONS[code];
  if (!rule) {
    return {
      planId: normalizedPlan,
      planName: meta.name,
      days: meta.days,
      baseAmount,
      discountAmount: 0,
      finalAmount: baseAmount,
      couponApplied: null,
      couponValid: false,
      couponMessage: "Invalid coupon code.",
    };
  }

  if (baseAmount < rule.minAmount) {
    return {
      planId: normalizedPlan,
      planName: meta.name,
      days: meta.days,
      baseAmount,
      discountAmount: 0,
      finalAmount: baseAmount,
      couponApplied: null,
      couponValid: false,
      couponMessage: `${code} requires plan value ≥ ₹${rule.minAmount}.`,
    };
  }

  const discountAmount =
    rule.type === "PERCENT"
      ? Math.round((baseAmount * rule.value) / 100)
      : Math.min(baseAmount - 1, rule.value);

  const finalAmount = Math.max(0, baseAmount - discountAmount);

  return {
    planId: normalizedPlan,
    planName: meta.name,
    days: meta.days,
    baseAmount,
    discountAmount,
    finalAmount,
    couponApplied: rule.code,
    couponMessage: `${rule.description} (-₹${discountAmount})`,
    couponValid: true,
  };
}
