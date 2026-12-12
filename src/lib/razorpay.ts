import Razorpay from "razorpay";
import crypto from "crypto";

const envKeyId = process.env.RAZORPAY_KEY_ID || "";
const envKeySecret = process.env.RAZORPAY_KEY_SECRET || "";
const envWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || "printflow_wh_secret";

export interface RazorpayCredentials {
  keyId?: string;
  keySecret?: string;
  webhookSecret?: string;
}

function resolveKeyPair(creds?: RazorpayCredentials): {
  keyId: string;
  keySecret: string;
  source: "SHOP" | "PLATFORM";
} {
  if (creds?.keyId?.trim() && creds?.keySecret?.trim()) {
    return {
      keyId: creds.keyId.trim(),
      keySecret: creds.keySecret.trim(),
      source: "SHOP",
    };
  }
  return {
    keyId: envKeyId,
    keySecret: envKeySecret,
    source: "PLATFORM",
  };
}

export const isRazorpayConfigured = (creds?: RazorpayCredentials): boolean => {
  const { keyId, keySecret } = resolveKeyPair(creds);
  return (
    Boolean(keyId) &&
    Boolean(keySecret) &&
    !keyId.includes("placeholder") &&
    !keySecret.includes("placeholder")
  );
};

export const getRazorpayInstance = (creds?: RazorpayCredentials): Razorpay | null => {
  if (!isRazorpayConfigured(creds)) return null;
  const { keyId, keySecret } = resolveKeyPair(creds);
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
};

export interface RazorpayOrderResult {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  isMock: boolean;
  keySource: "SHOP" | "PLATFORM";
}

export async function createRazorpayOrder({
  amountInRupees,
  jobId,
  receipt,
  notes = {},
  credentials,
}: {
  amountInRupees: number;
  jobId: string;
  receipt?: string;
  notes?: Record<string, string>;
  credentials?: RazorpayCredentials;
}): Promise<RazorpayOrderResult> {
  const amountInPaise = Math.max(100, Math.round(amountInRupees * 100));
  const { keyId, source } = resolveKeyPair(credentials);
  const razorpay = getRazorpayInstance(credentials);

  if (razorpay) {
    try {
      const order = await razorpay.orders.create({
        amount: amountInPaise,
        currency: "INR",
        receipt: receipt || `rcpt_${jobId}`,
        notes: {
          jobId,
          ...notes,
        },
      });

      return {
        orderId: order.id,
        amount: Number(order.amount),
        currency: order.currency,
        keyId,
        isMock: false,
        keySource: source,
      };
    } catch (error) {
      console.warn("Razorpay order creation failed, falling back to mock order:", error);
    }
  }

  // Fallback dev/mock order for testing without live credentials
  return {
    orderId: `order_mock_${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
    amount: amountInPaise,
    currency: "INR",
    keyId: keyId || "rzp_test_mock_mode",
    isMock: true,
    keySource: source,
  };
}

function safeCompareHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyPaymentSignature({
  orderId,
  paymentId,
  signature,
  credentials,
}: {
  orderId: string;
  paymentId: string;
  signature: string;
  credentials?: RazorpayCredentials;
}): boolean {
  if (!isRazorpayConfigured(credentials)) {
    // Only allow mock order verification when Razorpay keys are not configured
    return orderId.startsWith("order_mock_");
  }

  if (!signature) return false;
  const { keySecret } = resolveKeyPair(credentials);
  try {
    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    return safeCompareHex(expectedSignature, signature);
  } catch (err) {
    console.error("Signature verification error:", err);
    return false;
  }
}

export function isWebhookSecretConfigured(customSecret?: string): boolean {
  if (customSecret?.trim()) return true;
  const raw = process.env.RAZORPAY_WEBHOOK_SECRET || "";
  return Boolean(raw.trim()) && !raw.includes("placeholder");
}

export function verifyWebhookSignature(
  rawBody: string,
  signature: string,
  customSecret?: string
): boolean {
  if (!signature) return false;
  const secretToUse = customSecret?.trim() || envWebhookSecret;
  try {
    const expected = crypto
      .createHmac("sha256", secretToUse)
      .update(rawBody)
      .digest("hex");

    return safeCompareHex(expected, signature);
  } catch (err) {
    console.error("Webhook signature verification error:", err);
    return false;
  }
}

export interface BoundGatewayOrder {
  kind: "PLAN" | "PRINT";
  shopId: string;
  plan?: string;
  couponCode?: string | null;
  jobIds?: string[];
  amountInPaise: number;
  consumed?: boolean;
  createdAt: number;
}

const globalForGatewayOrders = globalThis as unknown as {
  __printflowGatewayOrders?: Map<string, BoundGatewayOrder>;
};
const pendingGatewayOrders = (globalForGatewayOrders.__printflowGatewayOrders ??= new Map<
  string,
  BoundGatewayOrder
>());

export function bindPendingGatewayOrder(
  orderId: string,
  meta: Omit<BoundGatewayOrder, "consumed" | "createdAt">
): void {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  for (const [k, v] of pendingGatewayOrders.entries()) {
    if (v.createdAt < cutoff) pendingGatewayOrders.delete(k);
  }
  pendingGatewayOrders.set(orderId, {
    ...meta,
    consumed: false,
    createdAt: Date.now(),
  });
}

export function getBoundGatewayOrder(orderId: string): BoundGatewayOrder | undefined {
  return pendingGatewayOrders.get(orderId);
}

export function consumeBoundGatewayOrder(orderId: string): void {
  const existing = pendingGatewayOrders.get(orderId);
  if (existing) {
    existing.consumed = true;
    pendingGatewayOrders.set(orderId, existing);
  }
}
