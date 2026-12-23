// Store abstraction: uses In-Memory Mock Store for development or Prisma when database is active
import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  hashPassword,
  verifyPassword,
  encryptSecret,
  decryptSecret,
  maskSecret,
  hashOtpCode,
  signFileDownloadToken,
} from "@/lib/auth";
import { StorageService } from "@/lib/storage";
import { calculatePlanCheckoutAmount, PLAN_META } from "@/lib/plans";

export interface DemoShopData {
  id: string;
  slug: string;
  name: string;
  ownerName: string;
  email?: string;
  phone: string;
  address: string;
  city?: string;
  status: string;
  plan?: string;
  subscriptionExpiresAt?: string;
  counterCode: string;
  apiToken: string;
  upiId?: string;
  isOpen?: boolean;
  inkStatus?: string;
  noticeMessage?: string;
  logoUrl?: string;
  razorpayKeyId?: string;
  razorpayKeySecretMasked?: string;
  hasRazorpayKeys?: boolean;
  hasWebhookSecret?: boolean;
  paymentMode?: "BOTH" | "ONLINE_ONLY" | "COUNTER_ONLY";
  agentLastSeenAt?: string;
  agentMachineName?: string;
  agentVersion?: string;
  agentConnected?: boolean;
  couponUsed?: string;
  referredByCode?: string;
  defaultBwPrinter?: string;
  defaultColorPrinter?: string;
  pricingRules: {
    paperSize: string;
    isColor: boolean;
    isDuplex: boolean;
    perPagePrice: number;
    minimumOrder: number;
  }[];
  printers: {
    id: string;
    name: string;
    isColor: boolean;
    supportsDuplex: boolean;
    status: string;
  }[];
}

export interface InMemoryUser {
  id: string;
  shopId: string;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: string;
}

export interface InMemoryJob {
  id: string;
  shopId: string;
  originalFileName: string;
  fileKey: string;
  fileUrl: string;
  fileType: string;
  fileSizeBytes: number;
  totalPages: number;
  pageRange: string;
  copies: number;
  paperSize: string;
  isColor: boolean;
  isDuplex: boolean;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  printStatus: string;
  customerPhone?: string;
  customerName?: string;
  pdfPassword?: string;
  failureReason?: string;
  fileDeletedAt?: string;
  createdAt: string;
}

const UNPAID_EXPIRY_MS = 10 * 60 * 1000;

const DEFAULT_PRICING_RULES = [
  { paperSize: "A4", isColor: false, isDuplex: false, perPagePrice: 2.0, minimumOrder: 2.0 },
  { paperSize: "A4", isColor: false, isDuplex: true, perPagePrice: 3.0, minimumOrder: 3.0 },
  { paperSize: "A4", isColor: true, isDuplex: false, perPagePrice: 10.0, minimumOrder: 10.0 },
  { paperSize: "A4", isColor: true, isDuplex: true, perPagePrice: 18.0, minimumOrder: 18.0 },
  { paperSize: "Legal", isColor: false, isDuplex: false, perPagePrice: 3.0, minimumOrder: 3.0 },
  { paperSize: "Legal", isColor: false, isDuplex: true, perPagePrice: 5.0, minimumOrder: 5.0 },
  { paperSize: "A3", isColor: false, isDuplex: false, perPagePrice: 5.0, minimumOrder: 5.0 },
  { paperSize: "A3", isColor: true, isDuplex: false, perPagePrice: 20.0, minimumOrder: 20.0 },
  { paperSize: "4x6", isColor: false, isDuplex: false, perPagePrice: 15.0, minimumOrder: 2.0 },
  { paperSize: "4x6", isColor: true, isDuplex: false, perPagePrice: 15.0, minimumOrder: 2.0 },
];

// Default Demo Shop (Sharma Cyber Cafe)
export const FALLBACK_SHARMA_SHOP: DemoShopData = {
  id: "shop_sharma_001",
  slug: "sharma-cyber-cafe",
  name: "Sharma Cyber Cafe & Xerox Center",
  ownerName: "Rakesh Sharma",
  email: "sharma@printflow.in",
  phone: "+91 98765 43210",
  address: "Shop No. 4, College Road, Opp. University Gate",
  city: "Delhi",
  status: "ACTIVE",
  plan: "PRO",
  counterCode: "7890",
  apiToken: "agent_sharma_cyber_live_token_99x",
  upiId: "sharma.cyber@upi",
  isOpen: true,
  inkStatus: "READY",
  noticeMessage: "",
  logoUrl: "",
  defaultBwPrinter: "",
  defaultColorPrinter: "",
  printers: [
    {
      id: "p1",
      name: "Microsoft Print to PDF",
      isColor: false,
      supportsDuplex: false,
      status: "ONLINE",
    },
    {
      id: "p2",
      name: "OneNote (Desktop)",
      isColor: true,
      supportsDuplex: false,
      status: "ONLINE",
    },
  ],
  pricingRules: [...DEFAULT_PRICING_RULES],
};

// Share in-memory stores on globalThis so Next.js dev server workers stay synchronized
interface ShopGatewaySecrets {
  razorpayKeyId?: string;
  razorpayKeySecretEnc?: string;
  razorpayWebhookSecretEnc?: string;
}

interface MemoryResetToken {
  userId: string;
  email: string;
  otpCode: string;
  expiresAt: number;
  usedAt?: number;
}

interface MemoryLead {
  id: string;
  type: string;
  name: string;
  phone: string;
  email?: string;
  shopName?: string;
  printerBrand?: string;
  message?: string;
  createdAt: string;
}

const globalForStore = globalThis as unknown as {
  __printflowJobs?: Map<string, InMemoryJob>;
  __printflowShops?: Map<string, DemoShopData>;
  __printflowUsers?: Map<string, InMemoryUser>;
  __printflowShopSecrets?: Map<string, ShopGatewaySecrets>;
  __printflowResetTokens?: Map<string, MemoryResetToken>;
  __printflowLeads?: MemoryLead[];
  __printflowLastCleanupAt?: number;
};

const memoryShopSecrets = (globalForStore.__printflowShopSecrets ??= new Map<string, ShopGatewaySecrets>());
const memoryResetTokens = (globalForStore.__printflowResetTokens ??= new Map<string, MemoryResetToken>());
const memoryLeads = (globalForStore.__printflowLeads ??= []);

const memoryJobs = (globalForStore.__printflowJobs ??= new Map<string, InMemoryJob>());
const memoryShops = (globalForStore.__printflowShops ??= new Map<string, DemoShopData>([
  [FALLBACK_SHARMA_SHOP.slug, FALLBACK_SHARMA_SHOP],
]));

const memoryUsers = (globalForStore.__printflowUsers ??= new Map<string, InMemoryUser>([
  [
    "sharma@printflow.in",
    {
      id: "user_sharma_001",
      shopId: FALLBACK_SHARMA_SHOP.id,
      name: "Rakesh Sharma",
      email: "sharma@printflow.in",
      phone: "+91 98765 43210",
      passwordHash: hashPassword("demo1234"),
      role: "OWNER",
    },
  ],
]));

// Use mock mode only when ENABLE_MOCK_DB is "true" or DATABASE_URL is missing
export function shouldUseMockDb(): boolean {
  if (process.env.ENABLE_MOCK_DB === "false") return false;
  if (process.env.ENABLE_MOCK_DB === "true") return true;
  if (!process.env.DATABASE_URL) return true;
  return false;
}

function slugifyShopName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
  return base || `shop-${Date.now().toString().slice(-4)}`;
}

export function isShopSubscriptionActive(shop: DemoShopData): { active: boolean; reason?: string } {
  if (shop.status === "PENDING_PAYMENT") {
    return { active: false, reason: "Shop plan activation payment is pending. Please complete setup payment." };
  }
  if (shop.status && shop.status !== "ACTIVE") {
    return { active: false, reason: `Shop account is currently ${shop.status.toLowerCase()}.` };
  }
  if (shop.subscriptionExpiresAt) {
    const expiry = new Date(shop.subscriptionExpiresAt).getTime();
    if (!Number.isNaN(expiry) && expiry < Date.now()) {
      return { active: false, reason: "Shop subscription plan has expired. Please renew on the dashboard." };
    }
  }
  return { active: true };
}

function mapDbShop(dbShop: {
  id: string;
  slug: string;
  name: string;
  ownerName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  status: string;
  plan: string;
  counterCode: string | null;
  apiToken: string;
  upiId?: string | null;
  isOpen?: boolean;
  inkStatus?: string;
  noticeMessage?: string | null;
  logoUrl?: string | null;
  razorpayKeyId?: string | null;
  razorpayKeySecretEnc?: string | null;
  razorpayWebhookSecretEnc?: string | null;
  paymentMode?: string | null;
  agentLastSeenAt?: Date | null;
  agentMachineName?: string | null;
  agentVersion?: string | null;
  referredByCode?: string | null;
  couponUsed?: string | null;
  subscriptions?: {
    plan: string;
    expiresAt: Date;
    status: string;
  }[];
  printers: {
    id: string;
    name: string;
    isColor: boolean;
    supportsDuplex: boolean;
    isDefaultBw: boolean;
    isDefaultColor: boolean;
    status: string;
  }[];
  pricingRules: {
    paperSize: string;
    isColor: boolean;
    isDuplex: boolean;
    perPagePrice: number | Prisma.Decimal;
    minimumOrder: number | Prisma.Decimal;
  }[];
}): DemoShopData {
  const bwPrinter = dbShop.printers.find((p) => p.isDefaultBw)?.name || "";
  const colorPrinter = dbShop.printers.find((p) => p.isDefaultColor)?.name || "";
  const latestSub = dbShop.subscriptions?.[0];
  const hasRazorpayKeys = Boolean(dbShop.razorpayKeyId && dbShop.razorpayKeySecretEnc);
  const agentLastSeenIso = dbShop.agentLastSeenAt ? dbShop.agentLastSeenAt.toISOString() : undefined;
  const agentConnected = Boolean(
    agentLastSeenIso && Date.now() - new Date(agentLastSeenIso).getTime() < 30_000
  );
  const modeRaw = dbShop.paymentMode || "BOTH";
  const paymentMode =
    modeRaw === "ONLINE_ONLY" || modeRaw === "COUNTER_ONLY" ? modeRaw : "BOTH";
  return {
    id: dbShop.id,
    slug: dbShop.slug,
    name: dbShop.name,
    ownerName: dbShop.ownerName || "",
    email: dbShop.email || undefined,
    phone: dbShop.phone || "",
    address: dbShop.address || "",
    status: dbShop.status,
    plan: latestSub?.plan || dbShop.plan,
    subscriptionExpiresAt: latestSub ? latestSub.expiresAt.toISOString() : undefined,
    counterCode: dbShop.counterCode || "1234",
    apiToken: dbShop.apiToken,
    upiId: dbShop.upiId || (dbShop.slug === "sharma-cyber-cafe" ? "sharma.cyber@upi" : undefined),
    isOpen: dbShop.isOpen ?? true,
    inkStatus: dbShop.inkStatus || "READY",
    noticeMessage: dbShop.noticeMessage || "",
    logoUrl: dbShop.logoUrl || "",
    razorpayKeyId: dbShop.razorpayKeyId || undefined,
    razorpayKeySecretMasked: dbShop.razorpayKeySecretEnc
      ? maskSecret(decryptSecret(dbShop.razorpayKeySecretEnc))
      : undefined,
    hasRazorpayKeys,
    hasWebhookSecret: Boolean(dbShop.razorpayWebhookSecretEnc),
    paymentMode,
    agentLastSeenAt: agentLastSeenIso,
    agentMachineName: dbShop.agentMachineName || undefined,
    agentVersion: dbShop.agentVersion || undefined,
    agentConnected,
    couponUsed: dbShop.couponUsed || undefined,
    referredByCode: dbShop.referredByCode || undefined,
    defaultBwPrinter: bwPrinter,
    defaultColorPrinter: colorPrinter,
    printers: dbShop.printers.map((p) => ({
      id: p.id,
      name: p.name,
      isColor: p.isColor,
      supportsDuplex: p.supportsDuplex,
      status: p.status,
    })),
    pricingRules: dbShop.pricingRules.map((r) => ({
      paperSize: r.paperSize,
      isColor: r.isColor,
      isDuplex: r.isDuplex,
      perPagePrice: Number(r.perPagePrice),
      minimumOrder: Number(r.minimumOrder),
    })),
  };
}

export class JobStore {
  static async getShop(slug: string): Promise<DemoShopData | null> {
    if (!shouldUseMockDb()) {
      try {
        const dbShop = await prisma.shop.findUnique({
          where: { slug },
          include: {
            pricingRules: true,
            printers: true,
            subscriptions: { orderBy: { createdAt: "desc" }, take: 1 },
          },
        });
        if (dbShop) {
          return mapDbShop(dbShop);
        }
      } catch {
        // Fall back gracefully to in-memory stores
      }
    }

    if (slug === "sharma") {
      return memoryShops.get("sharma-cyber-cafe") || FALLBACK_SHARMA_SHOP;
    }

    return memoryShops.get(slug) || null;
  }

  static async getShopById(shopId: string): Promise<DemoShopData | null> {
    if (!shouldUseMockDb()) {
      try {
        const dbShop = await prisma.shop.findUnique({
          where: { id: shopId },
          include: {
            pricingRules: true,
            printers: true,
            subscriptions: { orderBy: { createdAt: "desc" }, take: 1 },
          },
        });
        if (dbShop) return mapDbShop(dbShop);
      } catch {}
    }

    for (const shop of memoryShops.values()) {
      if (shop.id === shopId || shop.slug === shopId) {
        return shop;
      }
    }
    return null;
  }

  static async getShopByToken(token: string): Promise<DemoShopData | null> {
    if (!token) return null;

    // Backwards-compatible dev alias token
    if (token === "demo_token_123") {
      return memoryShops.get("sharma-cyber-cafe") || FALLBACK_SHARMA_SHOP;
    }

    if (!shouldUseMockDb()) {
      try {
        const dbShop = await prisma.shop.findFirst({
          where: { apiToken: token },
          include: {
            pricingRules: true,
            printers: true,
            subscriptions: { orderBy: { createdAt: "desc" }, take: 1 },
          },
        });
        if (dbShop) return mapDbShop(dbShop);
      } catch {}
    }

    for (const shop of memoryShops.values()) {
      if (shop.apiToken === token) {
        return shop;
      }
    }
    return null;
  }

  static async registerShopAndOwner(input: {
    shopName: string;
    ownerName: string;
    email: string;
    phone: string;
    city?: string;
    address?: string;
    password: string;
    plan?: string;
    upiId?: string;
    initialBwRate?: number;
    initialColorRate?: number;
    couponCode?: string;
    referralCode?: string;
    acceptedTerms?: boolean;
    windowsPcConfirmed?: boolean;
    consentIp?: string;
    consentVersion?: string;
  }): Promise<{ shop: DemoShopData; user: InMemoryUser; requiresPayment: boolean; checkoutAmount: number }> {
    const emailNormalized = input.email.trim().toLowerCase();
    const phoneNormalized = input.phone.replace(/\D/g, "").slice(-10);

    if (!shouldUseMockDb()) {
      const existingUser = await prisma.user.findUnique({
        where: { email: emailNormalized },
      });
      if (existingUser) {
        throw new Error("An account with this email already exists. Please log in.");
      }

      if (phoneNormalized.length === 10) {
        const existingPhoneShop = await prisma.shop.findFirst({
          where: { phone: phoneNormalized },
          select: { id: true, plan: true },
        });
        const existingPhoneUser = existingPhoneShop
          ? null
          : await prisma.user.findFirst({
              where: { phone: phoneNormalized },
              select: { id: true },
            });
        if (existingPhoneShop || existingPhoneUser) {
          if ((input.plan || "FREE_TRIAL") === "FREE_TRIAL") {
            throw new Error(
              "A demo has already been taken on this number. Please register a paid plan or log in to continue."
            );
          }
          throw new Error(
            "An account with this mobile number already exists. Please log in to continue."
          );
        }
      }
    }

    if (memoryUsers.has(emailNormalized)) {
      throw new Error("An account with this email already exists. Please log in.");
    }
    if (phoneNormalized.length === 10) {
      for (const s of memoryShops.values()) {
        if (s.phone.replace(/\D/g, "").slice(-10) === phoneNormalized && s.id !== "shop_sharma_001") {
          if ((input.plan || "FREE_TRIAL") === "FREE_TRIAL") {
            throw new Error(
              "A demo has already been taken on this number. Please register a paid plan or log in to continue."
            );
          }
          throw new Error(
            "An account with this mobile number already exists. Please log in to continue."
          );
        }
      }
    }

    // Build unique slug
    let slug = slugifyShopName(input.shopName);
    let suffix = 1;
    while (memoryShops.has(slug)) {
      suffix += 1;
      slug = `${slugifyShopName(input.shopName)}-${suffix}`;
    }

    if (!shouldUseMockDb()) {
      while (await prisma.shop.findUnique({ where: { slug } })) {
        suffix += 1;
        slug = `${slugifyShopName(input.shopName)}-${suffix}`;
      }
    }

    const randomNum = crypto.randomInt(1000, 10000);
    const shopId = `PF-${slug.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)}-${randomNum}`;
    const apiToken = `agent_${slug.replace(/-/g, "_")}_${crypto.randomBytes(12).toString("hex")}`;
    const counterCode = String(randomNum);
    const userId = `user_${crypto.randomBytes(8).toString("hex")}`;
    const passwordHash = hashPassword(input.password);

    const calc = calculatePlanCheckoutAmount(input.plan || "FREE_TRIAL", input.couponCode);
    const requiresPayment = calc.finalAmount > 0;
    const initialStatus = requiresPayment ? "PENDING_PAYMENT" : "ACTIVE";
    const expiresAt = new Date(Date.now() + calc.days * 24 * 60 * 60 * 1000);

    const initialRules = DEFAULT_PRICING_RULES.map((r) => {
      if (
        r.paperSize === "A4" &&
        !r.isColor &&
        !r.isDuplex &&
        typeof input.initialBwRate === "number" &&
        input.initialBwRate > 0
      ) {
        return {
          ...r,
          perPagePrice: input.initialBwRate,
          minimumOrder: Math.min(r.minimumOrder, input.initialBwRate),
        };
      }
      if (
        r.paperSize === "A4" &&
        r.isColor &&
        !r.isDuplex &&
        typeof input.initialColorRate === "number" &&
        input.initialColorRate > 0
      ) {
        return {
          ...r,
          perPagePrice: input.initialColorRate,
          minimumOrder: Math.min(r.minimumOrder, input.initialColorRate),
        };
      }
      return { ...r };
    });

    const newShop: DemoShopData = {
      id: shopId,
      slug,
      name: input.shopName.trim(),
      ownerName: input.ownerName.trim(),
      email: emailNormalized,
      phone: input.phone.trim(),
      address: input.address?.trim() || `${input.city?.trim() || "Main Market"}`,
      city: input.city?.trim() || "",
      status: initialStatus,
      plan: calc.planId,
      subscriptionExpiresAt: expiresAt.toISOString(),
      counterCode,
      apiToken,
      upiId: input.upiId?.trim() || "",
      isOpen: true,
      inkStatus: "READY",
      noticeMessage: "",
      logoUrl: "",
      paymentMode: "BOTH",
      agentConnected: false,
      couponUsed: calc.couponApplied || undefined,
      referredByCode: input.referralCode?.trim().toUpperCase() || undefined,
      defaultBwPrinter: "",
      defaultColorPrinter: "",
      printers: [],
      pricingRules: initialRules,
    };

    const newUser: InMemoryUser = {
      id: userId,
      shopId,
      name: input.ownerName.trim(),
      email: emailNormalized,
      phone: input.phone.trim(),
      passwordHash,
      role: "OWNER",
    };

    if (!shouldUseMockDb()) {
      const consentTimestamp = input.acceptedTerms ? new Date() : null;
      await prisma.shop.create({
        data: {
          id: shopId,
          slug,
          name: newShop.name,
          ownerName: newShop.ownerName,
          email: emailNormalized,
          phone: newShop.phone,
          address: newShop.address,
          status: initialStatus,
          plan: calc.planId,
          apiToken,
          counterCode,
          upiId: newShop.upiId || null,
          isOpen: true,
          inkStatus: "READY",
          couponUsed: calc.couponApplied || null,
          referredByCode: newShop.referredByCode || null,
          windowsPcConfirmed: Boolean(input.windowsPcConfirmed),
          termsAcceptedAt: consentTimestamp,
          pricingRules: {
            create: initialRules,
          },
          subscriptions: {
            create: {
              plan: calc.planId,
              expiresAt,
              status: initialStatus,
              amount: calc.finalAmount,
              couponCode: calc.couponApplied || null,
            },
          },
          users: {
            create: {
              id: userId,
              name: newUser.name,
              email: emailNormalized,
              phone: newUser.phone,
              passwordHash,
              role: "OWNER",
              termsAccepted: Boolean(input.acceptedTerms),
              termsAcceptedAt: consentTimestamp,
              privacyAccepted: Boolean(input.acceptedTerms),
              privacyAcceptedAt: consentTimestamp,
              consentVersion: input.consentVersion || "2026-v1",
              consentIp: input.consentIp || null,
            },
          },
        },
      });
    }

    memoryShops.set(slug, newShop);
    memoryUsers.set(emailNormalized, newUser);

    return {
      shop: newShop,
      user: newUser,
      requiresPayment,
      checkoutAmount: calc.finalAmount,
    };
  }

  static async activateShopSubscription(input: {
    shopId: string;
    plan: string;
    amount: number;
    couponCode?: string | null;
    razorpayPaymentId: string;
  }): Promise<DemoShopData | null> {
    const planMeta = PLAN_META[input.plan] || PLAN_META.BASIC;
    const currentShop = await this.getShopById(input.shopId);
    const existingExpiryMs =
      currentShop?.status === "ACTIVE" && currentShop?.subscriptionExpiresAt
        ? new Date(currentShop.subscriptionExpiresAt).getTime()
        : 0;
    const baseTimeMs =
      !Number.isNaN(existingExpiryMs) && existingExpiryMs > Date.now() && currentShop?.plan !== "FREE_TRIAL"
        ? existingExpiryMs
        : Date.now();
    const expiresAt = new Date(baseTimeMs + planMeta.days * 24 * 60 * 60 * 1000);

    for (const s of memoryShops.values()) {
      if (s.id === input.shopId) {
        s.status = "ACTIVE";
        s.plan = input.plan;
        s.subscriptionExpiresAt = expiresAt.toISOString();
        if (input.couponCode) s.couponUsed = input.couponCode;
        memoryShops.set(s.slug, s);
      }
    }

    if (!shouldUseMockDb()) {
      try {
        await prisma.shop.update({
          where: { id: input.shopId },
          data: {
            status: "ACTIVE",
            plan: input.plan,
            ...(input.couponCode ? { couponUsed: input.couponCode } : {}),
          },
        });
        await prisma.subscription.create({
          data: {
            shopId: input.shopId,
            plan: input.plan,
            expiresAt,
            status: "ACTIVE",
            amount: input.amount,
            couponCode: input.couponCode || null,
            razorpayPaymentId: input.razorpayPaymentId,
          },
        });
      } catch (err) {
        console.warn("DB subscription activation error:", err);
      }
    }

    return this.getShopById(input.shopId);
  }

  static async getShopGatewayCredentials(
    shopId: string
  ): Promise<{ keyId: string; keySecret: string; webhookSecret: string } | null> {
    if (!shouldUseMockDb()) {
      try {
        const dbShop = await prisma.shop.findUnique({
          where: { id: shopId },
          select: {
            razorpayKeyId: true,
            razorpayKeySecretEnc: true,
            razorpayWebhookSecretEnc: true,
          },
        });
        if (dbShop?.razorpayKeyId && dbShop.razorpayKeySecretEnc) {
          const keySecret = decryptSecret(dbShop.razorpayKeySecretEnc);
          if (keySecret) {
            return {
              keyId: dbShop.razorpayKeyId,
              keySecret,
              webhookSecret: decryptSecret(dbShop.razorpayWebhookSecretEnc),
            };
          }
        }
      } catch {}
    }

    const mem = memoryShopSecrets.get(shopId);
    if (mem?.razorpayKeyId && mem.razorpayKeySecretEnc) {
      const keySecret = decryptSecret(mem.razorpayKeySecretEnc);
      if (keySecret) {
        return {
          keyId: mem.razorpayKeyId,
          keySecret,
          webhookSecret: decryptSecret(mem.razorpayWebhookSecretEnc),
        };
      }
    }

    return null;
  }

  static async authenticateShopkeeper(
    identifier: string,
    password: string
  ): Promise<{ user: InMemoryUser; shop: DemoShopData } | null> {
    const cleanId = identifier.trim();
    const emailCandidate = cleanId.toLowerCase();

    if (!shouldUseMockDb()) {
      try {
        let userRecord = await prisma.user.findUnique({
          where: { email: emailCandidate },
          include: {
            shop: {
              include: {
                pricingRules: true,
                printers: true,
                subscriptions: { orderBy: { createdAt: "desc" }, take: 1 },
              },
            },
          },
        });

        // Allow logging in with Shop ID or slug as well
        if (!userRecord) {
          const shopMatch = await prisma.shop.findFirst({
            where: { OR: [{ id: cleanId }, { slug: cleanId.toLowerCase() }] },
            include: {
              users: { take: 1 },
              pricingRules: true,
              printers: true,
              subscriptions: { orderBy: { createdAt: "desc" }, take: 1 },
            },
          });
          if (shopMatch && shopMatch.users[0]) {
            userRecord = { ...shopMatch.users[0], shop: shopMatch };
          }
        }

        if (userRecord && verifyPassword(password, userRecord.passwordHash)) {
          return {
            user: {
              id: userRecord.id,
              shopId: userRecord.shopId,
              name: userRecord.name,
              email: userRecord.email,
              phone: userRecord.phone || undefined,
              passwordHash: userRecord.passwordHash,
              role: userRecord.role,
            },
            shop: mapDbShop(userRecord.shop),
          };
        }
      } catch (err) {
        console.warn("DB auth fallback to memory:", err);
      }
    }

    // Memory lookup by email first
    let memUser = memoryUsers.get(emailCandidate);

    // Or lookup by Shop ID / Shop slug
    if (!memUser) {
      let targetShop: DemoShopData | undefined;
      for (const s of memoryShops.values()) {
        if (s.id.toLowerCase() === cleanId.toLowerCase() || s.slug === cleanId.toLowerCase()) {
          targetShop = s;
          break;
        }
      }
      if (targetShop) {
        for (const u of memoryUsers.values()) {
          if (u.shopId === targetShop.id) {
            memUser = u;
            break;
          }
        }
      }
    }

    if (!memUser) return null;
    if (!verifyPassword(password, memUser.passwordHash)) return null;

    const shop = await this.getShopById(memUser.shopId);
    if (!shop) return null;

    return { user: memUser, shop };
  }

  static async createJob(jobData: Omit<InMemoryJob, "id" | "createdAt">): Promise<InMemoryJob> {
    const id = `job_${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
    const newJob: InMemoryJob = {
      ...jobData,
      id,
      createdAt: new Date().toISOString(),
    };

    memoryJobs.set(id, newJob);

    if (!shouldUseMockDb()) {
      try {
        const encryptedPdfPassword = jobData.pdfPassword ? encryptSecret(jobData.pdfPassword) : null;
        await prisma.printJob.create({
          data: {
            id,
            shopId: jobData.shopId,
            originalFileName: jobData.originalFileName,
            fileKey: jobData.fileKey,
            fileUrl: jobData.fileUrl,
            fileType: jobData.fileType,
            fileSizeBytes: jobData.fileSizeBytes,
            totalPages: jobData.totalPages,
            pageRange: jobData.pageRange,
            copies: jobData.copies,
            paperSize: jobData.paperSize,
            isColor: jobData.isColor,
            isDuplex: jobData.isDuplex,
            totalAmount: jobData.totalAmount,
            paymentMethod: jobData.paymentMethod,
            paymentStatus: jobData.paymentStatus,
            printStatus: jobData.printStatus,
            customerPhone: jobData.customerPhone,
            customerName: jobData.customerName,
            isEncrypted: Boolean(jobData.pdfPassword),
            pdfPassword: encryptedPdfPassword,
          },
        });
      } catch {
        // In-memory fallback
      }
    }

    return newJob;
  }

  private static mapDbJob(dbJob: {
    id: string;
    shopId: string;
    originalFileName: string;
    fileKey: string;
    fileUrl: string | null;
    fileType: string;
    fileSizeBytes: number;
    totalPages: number;
    pageRange: string | null;
    copies: number;
    paperSize: string;
    isColor: boolean;
    isDuplex: boolean;
    totalAmount: number | Prisma.Decimal;
    paymentMethod: string;
    paymentStatus: string;
    printStatus: string;
    customerPhone: string | null;
    customerName: string | null;
    pdfPassword: string | null;
    failureReason: string | null;
    fileDeletedAt: Date | null;
    createdAt: Date;
  }): InMemoryJob {
    return {
      id: dbJob.id,
      shopId: dbJob.shopId,
      originalFileName: dbJob.originalFileName,
      fileKey: dbJob.fileKey,
      fileUrl: dbJob.fileUrl || "",
      fileType: dbJob.fileType,
      fileSizeBytes: dbJob.fileSizeBytes,
      totalPages: dbJob.totalPages,
      pageRange: dbJob.pageRange || "all",
      copies: dbJob.copies,
      paperSize: dbJob.paperSize,
      isColor: dbJob.isColor,
      isDuplex: dbJob.isDuplex,
      totalAmount: Number(dbJob.totalAmount),
      paymentMethod: dbJob.paymentMethod,
      paymentStatus: dbJob.paymentStatus,
      printStatus: dbJob.printStatus,
      customerPhone: dbJob.customerPhone || undefined,
      customerName: dbJob.customerName || undefined,
      pdfPassword: dbJob.pdfPassword ? decryptSecret(dbJob.pdfPassword) || dbJob.pdfPassword : undefined,
      failureReason: dbJob.failureReason || undefined,
      fileDeletedAt: dbJob.fileDeletedAt ? dbJob.fileDeletedAt.toISOString() : undefined,
      createdAt: dbJob.createdAt.toISOString(),
    };
  }

  /**
   * Automatically purges unpaid jobs older than maxAgeMs (default 10 minutes)
   * from temporary storage and marks them CANCELLED for DPDP compliance.
   */
  static async cleanupExpiredJobs(force = false, maxAgeMs = UNPAID_EXPIRY_MS): Promise<number> {
    const now = Date.now();
    if (
      !force &&
      globalForStore.__printflowLastCleanupAt &&
      now - globalForStore.__printflowLastCleanupAt < 30_000
    ) {
      return 0;
    }
    globalForStore.__printflowLastCleanupAt = now;

    const cutoffMs = now - maxAgeMs;
    const cutoffDate = new Date(cutoffMs);
    let cleaned = 0;

    for (const [id, memJob] of memoryJobs.entries()) {
      if (
        memJob.printStatus === "AWAITING_PAYMENT" &&
        new Date(memJob.createdAt).getTime() < cutoffMs
      ) {
        if (memJob.fileKey) {
          await StorageService.deleteFile(memJob.fileKey).catch(() => {});
        }
        memJob.printStatus = "CANCELLED";
        memJob.failureReason = "Auto-deleted after 10 min unpaid timeout";
        memJob.fileDeletedAt = new Date().toISOString();
        delete memJob.pdfPassword;
        memoryJobs.set(id, memJob);
        cleaned += 1;
      }
    }

    if (!shouldUseMockDb()) {
      try {
        const expiredDbJobs = await prisma.printJob.findMany({
          where: {
            printStatus: "AWAITING_PAYMENT",
            createdAt: { lt: cutoffDate },
          },
          select: { id: true, fileKey: true },
        });
        for (const row of expiredDbJobs) {
          if (row.fileKey) {
            await StorageService.deleteFile(row.fileKey).catch(() => {});
          }
          await prisma.printJob.update({
            where: { id: row.id },
            data: {
              printStatus: "CANCELLED",
              failureReason: "Auto-deleted after 10 min unpaid timeout",
              fileDeletedAt: new Date(),
              pdfPassword: null,
            },
          });
          cleaned += 1;
        }
      } catch {}
    }

    return cleaned;
  }

  static async cancelJob(
    id: string,
    reason = "Cancelled by customer"
  ): Promise<{ ok: boolean; job?: InMemoryJob; error?: string }> {
    const existing = await this.getJob(id);
    if (!existing) {
      return { ok: false, error: "Print job not found" };
    }
    if (!["AWAITING_PAYMENT", "QUEUED", "UPLOADED"].includes(existing.printStatus)) {
      return {
        ok: false,
        error: `Cannot cancel job once it is ${existing.printStatus.toLowerCase()}.`,
      };
    }

    if (existing.fileKey) {
      await StorageService.deleteFile(existing.fileKey).catch(() => {});
    }

    const deletedAtIso = new Date().toISOString();
    const memJob = memoryJobs.get(id);
    if (memJob) {
      memJob.printStatus = "CANCELLED";
      memJob.failureReason = reason;
      memJob.fileDeletedAt = deletedAtIso;
      delete memJob.pdfPassword;
      memoryJobs.set(id, memJob);
    }

    let finalJob: InMemoryJob = {
      ...existing,
      printStatus: "CANCELLED",
      failureReason: reason,
      fileDeletedAt: deletedAtIso,
    };
    delete finalJob.pdfPassword;

    if (!shouldUseMockDb()) {
      try {
        const dbUpdated = await prisma.printJob.update({
          where: { id },
          data: {
            printStatus: "CANCELLED",
            failureReason: reason,
            fileDeletedAt: new Date(),
            pdfPassword: null,
          },
        });
        finalJob = this.mapDbJob(dbUpdated);
        delete finalJob.pdfPassword;
      } catch {}
    }

    return { ok: true, job: finalJob };
  }

  static async getJob(id: string): Promise<InMemoryJob | null> {
    let job: InMemoryJob | null = null;

    if (!shouldUseMockDb()) {
      try {
        const dbJob = await prisma.printJob.findUnique({ where: { id } });
        if (dbJob) {
          job = this.mapDbJob(dbJob);
        }
      } catch {}
    }

    if (!job) {
      job = memoryJobs.get(id) || null;
    }

    if (
      job &&
      job.printStatus === "AWAITING_PAYMENT" &&
      Date.now() - new Date(job.createdAt).getTime() > UNPAID_EXPIRY_MS
    ) {
      const expired = await this.cancelJob(id, "Auto-deleted after 10 min unpaid timeout");
      return expired.job || job;
    }

    return job;
  }

  static async updateJobStatus(
    id: string,
    printStatus: string,
    paymentStatus?: string,
    failureReason?: string | null
  ): Promise<InMemoryJob | null> {
    const cleanReason =
      typeof failureReason === "string" && failureReason.trim()
        ? failureReason.trim().slice(0, 300)
        : undefined;
    const job = memoryJobs.get(id);
    if (job) {
      job.printStatus = printStatus;
      if (paymentStatus) job.paymentStatus = paymentStatus;
      if (printStatus === "FAILED" && cleanReason) {
        job.failureReason = cleanReason;
      } else if (printStatus === "QUEUED" || printStatus === "PRINTED") {
        delete job.failureReason;
      }
      if (printStatus === "PRINTED" || printStatus === "CANCELLED") {
        job.fileDeletedAt = new Date().toISOString();
        delete job.pdfPassword;
      }
      memoryJobs.set(id, job);
    }

    if (!shouldUseMockDb()) {
      try {
        const dbUpdated = await prisma.printJob.update({
          where: { id },
          data: {
            printStatus,
            ...(paymentStatus ? { paymentStatus } : {}),
            ...(printStatus === "FAILED" && cleanReason
              ? { failureReason: cleanReason }
              : printStatus === "QUEUED" || printStatus === "PRINTED"
              ? { failureReason: null }
              : {}),
            ...(printStatus === "PRINTED"
              ? { pdfPassword: null, printedAt: new Date(), fileDeletedAt: new Date() }
              : printStatus === "CANCELLED"
              ? { pdfPassword: null, fileDeletedAt: new Date() }
              : {}),
          },
        });
        if (!job) {
          return this.mapDbJob(dbUpdated);
        }
      } catch {}
    }

    return job || null;
  }

  static async getShopIdByFileKey(fileKey: string): Promise<string | null> {
    if (!shouldUseMockDb()) {
      try {
        const row = await prisma.printJob.findFirst({
          where: { fileKey },
          select: { shopId: true },
        });
        if (row?.shopId) return row.shopId;
      } catch {}
    }
    for (const j of memoryJobs.values()) {
      if (j.fileKey === fileKey) return j.shopId;
    }
    return null;
  }

  static async getAllJobsForShop(shopId: string): Promise<InMemoryJob[]> {
    await this.cleanupExpiredJobs();

    if (!shouldUseMockDb()) {
      try {
        const dbJobs = await prisma.printJob.findMany({
          where: { shopId },
          orderBy: { createdAt: "desc" },
        });
        return dbJobs.map((j) => this.mapDbJob(j));
      } catch {}
    }

    return Array.from(memoryJobs.values())
      .filter((j) => j.shopId === shopId)
      .reverse();
  }

  static async getPendingAgentJobs(shopId: string): Promise<InMemoryJob[]> {
    const all = await this.getAllJobsForShop(shopId);
    return all
      .filter((j) => j.printStatus === "QUEUED")
      .map((j) => {
        if (!j.fileKey || !j.fileUrl.includes("/api/files/")) return j;
        const sep = j.fileUrl.includes("?") ? "&" : "?";
        return {
          ...j,
          fileUrl: `${j.fileUrl}${sep}dl=${encodeURIComponent(signFileDownloadToken(j.fileKey))}`,
        };
      });
  }

  static updateSyncedPrinters(
    shopId: string,
    printers: { name: string; isColor?: boolean; supportsDuplex?: boolean; paperSizes?: string[] }[]
  ) {
    let targetShop: DemoShopData | undefined;
    for (const s of memoryShops.values()) {
      if (s.id === shopId || s.slug === shopId) {
        targetShop = s;
        break;
      }
    }
    if (!targetShop) return;

    targetShop.printers = printers.map((p, idx) => ({
      id: `p_${idx + 1}`,
      name: p.name,
      isColor: p.isColor ?? /color|epson|deskjet|ink|l3150|l3210|dcp|brother/i.test(p.name),
      supportsDuplex: p.supportsDuplex ?? /duplex|brother|hp laserjet.*d/i.test(p.name),
      status: "ONLINE",
    }));

    // Auto-select defaults if unset
    if (!targetShop.defaultBwPrinter && targetShop.printers.length > 0) {
      targetShop.defaultBwPrinter =
        targetShop.printers.find((p) => /brother|dcp|hp|laser|canon/i.test(p.name))?.name ||
        targetShop.printers[0].name;
    }
    if (!targetShop.defaultColorPrinter && targetShop.printers.length > 0) {
      targetShop.defaultColorPrinter =
        targetShop.printers.find((p) => p.isColor)?.name ||
        targetShop.defaultBwPrinter ||
        targetShop.printers[0].name;
    }

    if (!shouldUseMockDb() && printers.length > 0) {
      const resolvedShopId = targetShop.id;
      const bwDefault = targetShop.defaultBwPrinter;
      const colorDefault = targetShop.defaultColorPrinter;
      void (async () => {
        try {
          for (const p of printers) {
            const isColorGuess =
              p.isColor ?? /color|epson|deskjet|ink|l3150|l3210|dcp|brother/i.test(p.name);
            const supportsDuplexGuess =
              p.supportsDuplex ?? /duplex|brother|hp laserjet.*d/i.test(p.name);
            const printerId = `printer_${resolvedShopId}_${p.name.replace(/\W+/g, "_")}`;

            await prisma.printer.upsert({
              where: { id: printerId },
              update: {
                status: "ONLINE",
                lastSeenAt: new Date(),
                paperSizes: p.paperSizes || ["A4", "Legal"],
              },
              create: {
                id: printerId,
                shopId: resolvedShopId,
                name: p.name,
                systemName: p.name,
                isColor: isColorGuess,
                supportsDuplex: supportsDuplexGuess,
                paperSizes: p.paperSizes || ["A4", "Legal"],
                isDefaultBw: p.name === bwDefault,
                isDefaultColor: p.name === colorDefault,
                status: "ONLINE",
                lastSeenAt: new Date(),
              },
            });
          }
        } catch (err) {
          console.warn("Failed to persist synced printers to DB:", err);
        }
      })();
    }
  }

  static async updateShopSettings(
    slug: string,
    settings: {
      name?: string;
      phone?: string;
      address?: string;
      upiId?: string;
      isOpen?: boolean;
      inkStatus?: string;
      noticeMessage?: string;
      logoUrl?: string;
      paymentMode?: "BOTH" | "ONLINE_ONLY" | "COUNTER_ONLY";
      razorpayKeyId?: string;
      razorpayKeySecret?: string;
      razorpayWebhookSecret?: string;
      clearRazorpayKeys?: boolean;
      defaultBwPrinter?: string;
      defaultColorPrinter?: string;
      pricingRules?: {
        paperSize: string;
        isColor: boolean;
        isDuplex: boolean;
        perPagePrice: number;
        minimumOrder: number;
      }[];
    }
  ): Promise<DemoShopData | null> {
    const targetShop = await this.getShop(slug);
    if (!targetShop) return null;

    if (settings.name !== undefined && settings.name.trim()) targetShop.name = settings.name.trim();
    if (settings.phone !== undefined && settings.phone.trim()) targetShop.phone = settings.phone.trim();
    if (settings.address !== undefined) targetShop.address = settings.address.trim();
    if (settings.upiId !== undefined) targetShop.upiId = settings.upiId.trim();
    if (settings.isOpen !== undefined) targetShop.isOpen = settings.isOpen;
    if (settings.inkStatus !== undefined) targetShop.inkStatus = settings.inkStatus;
    if (settings.noticeMessage !== undefined) targetShop.noticeMessage = settings.noticeMessage;
    if (settings.logoUrl !== undefined) targetShop.logoUrl = settings.logoUrl;
    if (settings.paymentMode !== undefined) targetShop.paymentMode = settings.paymentMode;
    if (settings.defaultBwPrinter !== undefined) targetShop.defaultBwPrinter = settings.defaultBwPrinter;
    if (settings.defaultColorPrinter !== undefined) targetShop.defaultColorPrinter = settings.defaultColorPrinter;
    if (settings.pricingRules && Array.isArray(settings.pricingRules)) {
      targetShop.pricingRules = settings.pricingRules;
    }

    const memSecrets = memoryShopSecrets.get(targetShop.id) || {};
    let newKeyIdPatch: string | null | undefined = undefined;
    let newSecretEncPatch: string | null | undefined = undefined;
    let newWebhookEncPatch: string | null | undefined = undefined;

    if (settings.clearRazorpayKeys) {
      newKeyIdPatch = null;
      newSecretEncPatch = null;
      newWebhookEncPatch = null;
      targetShop.razorpayKeyId = undefined;
      targetShop.razorpayKeySecretMasked = undefined;
      targetShop.hasRazorpayKeys = false;
      targetShop.hasWebhookSecret = false;
      memoryShopSecrets.delete(targetShop.id);
    } else {
      if (settings.razorpayKeyId !== undefined) {
        const cleanKeyId = settings.razorpayKeyId.trim();
        newKeyIdPatch = cleanKeyId || null;
        memSecrets.razorpayKeyId = cleanKeyId || undefined;
        targetShop.razorpayKeyId = cleanKeyId || undefined;
      }
      if (
        settings.razorpayKeySecret !== undefined &&
        settings.razorpayKeySecret.trim() &&
        !settings.razorpayKeySecret.includes("••")
      ) {
        const cleanSecret = settings.razorpayKeySecret.trim();
        const enc = encryptSecret(cleanSecret);
        newSecretEncPatch = enc;
        memSecrets.razorpayKeySecretEnc = enc;
        targetShop.razorpayKeySecretMasked = maskSecret(cleanSecret);
      }
      if (
        settings.razorpayWebhookSecret !== undefined &&
        settings.razorpayWebhookSecret.trim() &&
        !settings.razorpayWebhookSecret.includes("••")
      ) {
        const cleanWh = settings.razorpayWebhookSecret.trim();
        newWebhookEncPatch = encryptSecret(cleanWh);
        memSecrets.razorpayWebhookSecretEnc = newWebhookEncPatch;
        targetShop.hasWebhookSecret = true;
      }
      targetShop.hasRazorpayKeys = Boolean(
        targetShop.razorpayKeyId && (targetShop.razorpayKeySecretMasked || memSecrets.razorpayKeySecretEnc)
      );
      memoryShopSecrets.set(targetShop.id, memSecrets);
    }

    memoryShops.set(targetShop.slug, targetShop);

    if (!shouldUseMockDb()) {
      try {
        const dbShop = await prisma.shop.findUnique({ where: { slug: targetShop.slug } });
        if (dbShop) {
          const shopPatch: Record<string, unknown> = {};
          if (settings.name !== undefined && settings.name.trim()) shopPatch.name = settings.name.trim();
          if (settings.phone !== undefined && settings.phone.trim()) shopPatch.phone = settings.phone.trim();
          if (settings.address !== undefined) shopPatch.address = settings.address.trim() || null;
          if (settings.upiId !== undefined) shopPatch.upiId = settings.upiId.trim() || null;
          if (settings.isOpen !== undefined) shopPatch.isOpen = settings.isOpen;
          if (settings.inkStatus !== undefined) shopPatch.inkStatus = settings.inkStatus;
          if (settings.noticeMessage !== undefined) shopPatch.noticeMessage = settings.noticeMessage.trim() || null;
          if (settings.logoUrl !== undefined) shopPatch.logoUrl = settings.logoUrl || null;
          if (settings.paymentMode !== undefined) shopPatch.paymentMode = settings.paymentMode;
          if (newKeyIdPatch !== undefined) shopPatch.razorpayKeyId = newKeyIdPatch;
          if (newSecretEncPatch !== undefined) shopPatch.razorpayKeySecretEnc = newSecretEncPatch;
          if (newWebhookEncPatch !== undefined) shopPatch.razorpayWebhookSecretEnc = newWebhookEncPatch;

          if (Object.keys(shopPatch).length > 0) {
            await prisma.shop.update({
              where: { id: dbShop.id },
              data: shopPatch,
            });
          }
          if (settings.defaultBwPrinter !== undefined || settings.defaultColorPrinter !== undefined) {
            const dbPrinters = await prisma.printer.findMany({ where: { shopId: dbShop.id } });
            for (const p of dbPrinters) {
              await prisma.printer.update({
                where: { id: p.id },
                data: {
                  ...(settings.defaultBwPrinter !== undefined
                    ? { isDefaultBw: p.name === settings.defaultBwPrinter }
                    : {}),
                  ...(settings.defaultColorPrinter !== undefined
                    ? { isDefaultColor: p.name === settings.defaultColorPrinter }
                    : {}),
                },
              });
            }
          }
          if (settings.pricingRules) {
            await prisma.pricingRule.deleteMany({ where: { shopId: dbShop.id } });
            for (const rule of settings.pricingRules) {
              await prisma.pricingRule.create({
                data: {
                  shopId: dbShop.id,
                  paperSize: rule.paperSize,
                  isColor: rule.isColor,
                  isDuplex: rule.isDuplex,
                  perPagePrice: rule.perPagePrice,
                  minimumOrder: rule.minimumOrder,
                },
              });
            }
          }
        }
      } catch (err) {
        console.warn("Failed to persist shop settings to DB:", err);
      }
    }

    return targetShop;
  }

  static async changeOwnerPassword(
    userId: string,
    email: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> {
    const emailNorm = email.trim().toLowerCase();

    if (!shouldUseMockDb()) {
      try {
        const dbUser = await prisma.user.findUnique({ where: { id: userId } });
        if (dbUser) {
          if (!verifyPassword(currentPassword, dbUser.passwordHash)) {
            return { ok: false, error: "Current password is incorrect." };
          }
          const nextHash = hashPassword(newPassword);
          await prisma.user.update({
            where: { id: dbUser.id },
            data: { passwordHash: nextHash },
          });
          const memUser = memoryUsers.get(emailNorm);
          if (memUser) {
            memUser.passwordHash = nextHash;
            memoryUsers.set(emailNorm, memUser);
          }
          return { ok: true };
        }
      } catch {}
    }

    const memUser = memoryUsers.get(emailNorm);
    if (!memUser) {
      return { ok: false, error: "Account not found." };
    }
    if (!verifyPassword(currentPassword, memUser.passwordHash)) {
      return { ok: false, error: "Current password is incorrect." };
    }
    memUser.passwordHash = hashPassword(newPassword);
    memoryUsers.set(emailNorm, memUser);
    return { ok: true };
  }

  static async createPasswordResetOtp(
    identifier: string
  ): Promise<{ ok: boolean; email?: string; shopId?: string; otpCode?: string }> {
    const cleanId = identifier.trim();
    const emailCandidate = cleanId.toLowerCase();
    let targetUserId = "";
    let targetEmail = "";
    let targetShopId = "";

    if (!shouldUseMockDb()) {
      try {
        let userRecord = await prisma.user.findUnique({ where: { email: emailCandidate } });
        if (!userRecord) {
          const shopMatch = await prisma.shop.findFirst({
            where: { OR: [{ id: cleanId }, { slug: emailCandidate }] },
            include: { users: { take: 1 } },
          });
          userRecord = shopMatch?.users[0] || null;
        }
        if (userRecord) {
          targetUserId = userRecord.id;
          targetEmail = userRecord.email;
          targetShopId = userRecord.shopId;
        }
      } catch {}
    }

    if (!targetUserId) {
      let memUser = memoryUsers.get(emailCandidate);
      if (!memUser) {
        for (const s of memoryShops.values()) {
          if (s.id.toLowerCase() === cleanId.toLowerCase() || s.slug === emailCandidate) {
            for (const u of memoryUsers.values()) {
              if (u.shopId === s.id) {
                memUser = u;
                break;
              }
            }
            break;
          }
        }
      }
      if (memUser) {
        targetUserId = memUser.id;
        targetEmail = memUser.email;
        targetShopId = memUser.shopId;
      }
    }

    if (!targetUserId || !targetEmail) {
      return { ok: false };
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashOtpCode(targetEmail, otpCode);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    memoryResetTokens.set(targetEmail.toLowerCase(), {
      userId: targetUserId,
      email: targetEmail.toLowerCase(),
      otpCode: otpHash,
      expiresAt: expiresAt.getTime(),
    });

    if (!shouldUseMockDb()) {
      try {
        await prisma.passwordResetToken.updateMany({
          where: { userId: targetUserId, usedAt: null },
          data: { usedAt: new Date() },
        });
        await prisma.passwordResetToken.create({
          data: {
            userId: targetUserId,
            email: targetEmail.toLowerCase(),
            otpCode: otpHash,
            expiresAt,
          },
        });
      } catch {}
    }

    return { ok: true, email: targetEmail, shopId: targetShopId, otpCode };
  }

  static async resetPasswordWithOtp(
    identifier: string,
    otpCode: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> {
    const cleanId = identifier.trim();
    const emailCandidate = cleanId.toLowerCase();
    const cleanOtp = otpCode.trim();
    let resolvedEmail = emailCandidate;

    if (!shouldUseMockDb()) {
      try {
        const shopMatch = await prisma.shop.findFirst({
          where: { OR: [{ id: cleanId }, { slug: emailCandidate }] },
          include: { users: { take: 1 } },
        });
        if (shopMatch?.users[0]) {
          resolvedEmail = shopMatch.users[0].email.toLowerCase();
        }

        const expectedHash = hashOtpCode(resolvedEmail, cleanOtp);
        const tokenRow = await prisma.passwordResetToken.findFirst({
          where: {
            email: resolvedEmail,
            otpCode: expectedHash,
            usedAt: null,
            expiresAt: { gt: new Date() },
          },
          orderBy: { createdAt: "desc" },
        });

        if (tokenRow) {
          const nextHash = hashPassword(newPassword);
          const consumed = await prisma.$transaction(async (tx) => {
            const updated = await tx.passwordResetToken.updateMany({
              where: { id: tokenRow.id, usedAt: null, expiresAt: { gt: new Date() } },
              data: { usedAt: new Date() },
            });
            if (updated.count !== 1) return false;
            await tx.user.update({
              where: { id: tokenRow.userId },
              data: { passwordHash: nextHash },
            });
            return true;
          });
          if (!consumed) {
            return { ok: false, error: "Invalid or expired reset OTP code." };
          }
          const memUser = memoryUsers.get(resolvedEmail);
          if (memUser) {
            memUser.passwordHash = nextHash;
            memoryUsers.set(resolvedEmail, memUser);
          }
          return { ok: true };
        }
      } catch {}
    }

    for (const s of memoryShops.values()) {
      if (s.id.toLowerCase() === cleanId.toLowerCase() || s.slug === emailCandidate) {
        if (s.email) resolvedEmail = s.email.toLowerCase();
        break;
      }
    }

    const memToken = memoryResetTokens.get(resolvedEmail);
    const expectedMemHash = hashOtpCode(resolvedEmail, cleanOtp);
    if (
      !memToken ||
      memToken.usedAt ||
      memToken.otpCode !== expectedMemHash ||
      Date.now() > memToken.expiresAt
    ) {
      return { ok: false, error: "Invalid or expired reset OTP code." };
    }

    memToken.usedAt = Date.now();
    memoryResetTokens.set(resolvedEmail, memToken);

    const memUser = memoryUsers.get(resolvedEmail);
    if (memUser) {
      memUser.passwordHash = hashPassword(newPassword);
      memoryUsers.set(resolvedEmail, memUser);
    }
    return { ok: true };
  }

  static async createLead(input: {
    type: "DEMO_REQUEST" | "BUSINESS_INQUIRY" | "CONTACT_MESSAGE";
    name: string;
    phone: string;
    email?: string;
    shopName?: string;
    printerBrand?: string;
    message?: string;
  }): Promise<MemoryLead> {
    const lead: MemoryLead = {
      id: `lead_${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
      type: input.type,
      name: input.name.trim(),
      phone: input.phone.trim(),
      email: input.email?.trim() || undefined,
      shopName: input.shopName?.trim() || undefined,
      printerBrand: input.printerBrand?.trim() || undefined,
      message: input.message?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    memoryLeads.unshift(lead);

    if (!shouldUseMockDb()) {
      try {
        await prisma.lead.create({
          data: {
            id: lead.id,
            type: lead.type,
            name: lead.name,
            phone: lead.phone,
            email: lead.email || null,
            shopName: lead.shopName || null,
            printerBrand: lead.printerBrand || null,
            message: lead.message || null,
          },
        });
      } catch (err) {
        console.warn("Failed to persist lead to DB:", err);
      }
    }

    return lead;
  }

  static async isPhoneRegistered(rawPhone: string): Promise<{ registered: boolean; plan?: string }> {
    const cleanPhone = rawPhone.replace(/\D/g, "").slice(-10);
    if (cleanPhone.length !== 10) return { registered: false };

    if (!shouldUseMockDb()) {
      try {
        const shop = await prisma.shop.findFirst({
          where: { phone: cleanPhone },
          select: { plan: true },
        });
        if (shop) return { registered: true, plan: shop.plan };
        const user = await prisma.user.findFirst({
          where: { phone: cleanPhone },
          select: { id: true },
        });
        if (user) return { registered: true };
      } catch {}
    }

    for (const s of memoryShops.values()) {
      if (s.id !== "shop_sharma_001" && s.phone.replace(/\D/g, "").slice(-10) === cleanPhone) {
        return { registered: true, plan: s.plan };
      }
    }
    return { registered: false };
  }

  static async recordAgentHeartbeat(
    shopId: string,
    machineName?: string,
    agentVersion?: string
  ): Promise<void> {
    const now = new Date();
    const cleanMachine = machineName?.trim().slice(0, 120) || undefined;
    const cleanVersion = agentVersion?.trim().slice(0, 40) || undefined;

    for (const s of memoryShops.values()) {
      if (s.id === shopId) {
        s.agentLastSeenAt = now.toISOString();
        if (cleanMachine) s.agentMachineName = cleanMachine;
        if (cleanVersion) s.agentVersion = cleanVersion;
        s.agentConnected = true;
        memoryShops.set(s.slug, s);
      }
    }

    if (!shouldUseMockDb()) {
      try {
        await prisma.shop.update({
          where: { id: shopId },
          data: {
            agentLastSeenAt: now,
            ...(cleanMachine ? { agentMachineName: cleanMachine } : {}),
            ...(cleanVersion ? { agentVersion: cleanVersion } : {}),
          },
        });
      } catch {}
    }
  }

  static async disconnectShopAgent(slug: string): Promise<DemoShopData | null> {
    const shop = await this.getShop(slug);
    if (!shop) return null;

    const nextToken = `agent_${shop.slug.replace(/-/g, "_")}_${crypto.randomBytes(12).toString("hex")}`;
    shop.apiToken = nextToken;
    shop.agentLastSeenAt = undefined;
    shop.agentMachineName = undefined;
    shop.agentVersion = undefined;
    shop.agentConnected = false;
    memoryShops.set(shop.slug, shop);

    if (!shouldUseMockDb()) {
      try {
        await prisma.shop.update({
          where: { id: shop.id },
          data: {
            apiToken: nextToken,
            agentLastSeenAt: null,
            agentMachineName: null,
            agentVersion: null,
          },
        });
      } catch (err) {
        console.warn("Failed to disconnect agent in DB:", err);
      }
    }

    return shop;
  }

  static async exportShopData(shopId: string): Promise<Record<string, unknown> | null> {
    if (!shouldUseMockDb()) {
      try {
        const dbShop = await prisma.shop.findUnique({
          where: { id: shopId },
          include: {
            users: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                role: true,
                termsAccepted: true,
                termsAcceptedAt: true,
                privacyAccepted: true,
                privacyAcceptedAt: true,
                consentVersion: true,
                createdAt: true,
              },
            },
            printers: true,
            pricingRules: true,
            subscriptions: { orderBy: { createdAt: "desc" } },
            printJobs: {
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                originalFileName: true,
                totalPages: true,
                pageRange: true,
                copies: true,
                paperSize: true,
                isColor: true,
                isDuplex: true,
                totalAmount: true,
                paymentMethod: true,
                paymentStatus: true,
                printStatus: true,
                customerPhone: true,
                createdAt: true,
              },
            },
          },
        });
        if (dbShop) {
          const safeShop = mapDbShop(dbShop);
          return {
            exportedAt: new Date().toISOString(),
            shop: {
              ...safeShop,
              apiToken: undefined,
            },
            users: dbShop.users,
            subscriptions: dbShop.subscriptions.map((s) => ({
            ...s,
            amount: Number(s.amount),
          })),
            printJobs: dbShop.printJobs,
          };
        }
      } catch (err) {
        console.warn("DB export fallback:", err);
      }
    }

    const memShop = await this.getShopById(shopId);
    if (!memShop) return null;
    const jobs = await this.getAllJobsForShop(shopId);
    return {
      exportedAt: new Date().toISOString(),
      shop: { ...memShop, apiToken: undefined },
      printJobs: jobs,
    };
  }

  static async deleteShopAccount(shopId: string): Promise<boolean> {
    const shop = await this.getShopById(shopId);
    if (!shop) return false;

    const jobs = await this.getAllJobsForShop(shopId);
    for (const j of jobs) {
      if (j.fileKey) {
        await StorageService.deleteFile(j.fileKey).catch(() => {});
      }
      memoryJobs.delete(j.id);
    }

    if (!shouldUseMockDb()) {
      try {
        const users = await prisma.user.findMany({
          where: { shopId },
          select: { email: true },
        });
        const emails = users.map((u) => u.email.toLowerCase());
        if (emails.length > 0) {
          await prisma.passwordResetToken.deleteMany({
            where: { email: { in: emails } },
          });
        }
        await prisma.shop.delete({ where: { id: shopId } });
      } catch (err) {
        console.error("Failed to delete shop account in DB:", err);
        return false;
      }
    }

    memoryShops.delete(shop.slug);
    memoryShopSecrets.delete(shopId);
    for (const [emailKey, u] of memoryUsers.entries()) {
      if (u.shopId === shopId) {
        memoryUsers.delete(emailKey);
      }
    }
    return true;
  }
}
