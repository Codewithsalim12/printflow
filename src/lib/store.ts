// Store abstraction: uses In-Memory Mock Store for development or Prisma when database is active
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth";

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
  createdAt: string;
}

const DEFAULT_PRICING_RULES = [
  { paperSize: "A4", isColor: false, isDuplex: false, perPagePrice: 2.0, minimumOrder: 2.0 },
  { paperSize: "A4", isColor: false, isDuplex: true, perPagePrice: 3.0, minimumOrder: 3.0 },
  { paperSize: "A4", isColor: true, isDuplex: false, perPagePrice: 10.0, minimumOrder: 10.0 },
  { paperSize: "A4", isColor: true, isDuplex: true, perPagePrice: 18.0, minimumOrder: 18.0 },
  { paperSize: "Legal", isColor: false, isDuplex: false, perPagePrice: 3.0, minimumOrder: 3.0 },
  { paperSize: "Legal", isColor: false, isDuplex: true, perPagePrice: 5.0, minimumOrder: 5.0 },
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
const globalForStore = globalThis as unknown as {
  __printflowJobs?: Map<string, InMemoryJob>;
  __printflowShops?: Map<string, DemoShopData>;
  __printflowUsers?: Map<string, InMemoryUser>;
};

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

const PLAN_META: Record<string, { days: number; amount: number }> = {
  FREE_TRIAL: { days: 2, amount: 0 },
  BASIC: { days: 30, amount: 49 },
  STANDARD: { days: 180, amount: 249 },
  PRO: { days: 365, amount: 499 },
  LIFETIME: { days: 36500, amount: 1499 },
};

export function isShopSubscriptionActive(shop: DemoShopData): { active: boolean; reason?: string } {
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
    perPagePrice: number;
    minimumOrder: number;
  }[];
}): DemoShopData {
  const bwPrinter = dbShop.printers.find((p) => p.isDefaultBw)?.name || "";
  const colorPrinter = dbShop.printers.find((p) => p.isDefaultColor)?.name || "";
  const latestSub = dbShop.subscriptions?.[0];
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
      perPagePrice: r.perPagePrice,
      minimumOrder: r.minimumOrder,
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
  }): Promise<{ shop: DemoShopData; user: InMemoryUser }> {
    const emailNormalized = input.email.trim().toLowerCase();

    if (!shouldUseMockDb()) {
      const existingUser = await prisma.user.findUnique({
        where: { email: emailNormalized },
      });
      if (existingUser) {
        throw new Error("An account with this email already exists. Please log in.");
      }
    }

    if (memoryUsers.has(emailNormalized)) {
      throw new Error("An account with this email already exists. Please log in.");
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

    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const shopId = `PF-${slug.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)}-${randomNum}`;
    const apiToken = `agent_${slug.replace(/-/g, "_")}_${Math.random().toString(36).substring(2, 10)}`;
    const counterCode = String(randomNum);
    const userId = `user_${Math.random().toString(36).substring(2, 10)}`;
    const passwordHash = hashPassword(input.password);

    const planCode = input.plan || "FREE_TRIAL";
    const planMeta = PLAN_META[planCode] || PLAN_META.FREE_TRIAL;
    const expiresAt = new Date(Date.now() + planMeta.days * 24 * 60 * 60 * 1000);

    const newShop: DemoShopData = {
      id: shopId,
      slug,
      name: input.shopName.trim(),
      ownerName: input.ownerName.trim(),
      email: emailNormalized,
      phone: input.phone.trim(),
      address: input.address?.trim() || `${input.city?.trim() || "Main Market"}`,
      city: input.city?.trim() || "",
      status: "ACTIVE",
      plan: planCode,
      subscriptionExpiresAt: expiresAt.toISOString(),
      counterCode,
      apiToken,
      upiId: input.upiId?.trim() || "",
      defaultBwPrinter: "",
      defaultColorPrinter: "",
      printers: [],
      pricingRules: DEFAULT_PRICING_RULES.map((r) => ({ ...r })),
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
      await prisma.shop.create({
        data: {
          id: shopId,
          slug,
          name: newShop.name,
          ownerName: newShop.ownerName,
          email: emailNormalized,
          phone: newShop.phone,
          address: newShop.address,
          status: "ACTIVE",
          plan: planCode,
          apiToken,
          counterCode,
          pricingRules: {
            create: newShop.pricingRules,
          },
          subscriptions: {
            create: {
              plan: planCode,
              expiresAt,
              status: "ACTIVE",
              amount: planMeta.amount,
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
            },
          },
        },
      });
    }

    memoryShops.set(slug, newShop);
    memoryUsers.set(emailNormalized, newUser);

    return { shop: newShop, user: newUser };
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
    const id = `job_${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
    const newJob: InMemoryJob = {
      ...jobData,
      id,
      createdAt: new Date().toISOString(),
    };

    memoryJobs.set(id, newJob);

    if (!shouldUseMockDb()) {
      try {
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
            pdfPassword: jobData.pdfPassword || null,
          },
        });
      } catch {
        // In-memory fallback
      }
    }

    return newJob;
  }

  static async getJob(id: string): Promise<InMemoryJob | null> {
    if (memoryJobs.has(id)) {
      return memoryJobs.get(id)!;
    }

    if (!shouldUseMockDb()) {
      try {
        const dbJob = await prisma.printJob.findUnique({ where: { id } });
        if (dbJob) {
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
            totalAmount: dbJob.totalAmount,
            paymentMethod: dbJob.paymentMethod,
            paymentStatus: dbJob.paymentStatus,
            printStatus: dbJob.printStatus,
            customerPhone: dbJob.customerPhone || undefined,
            customerName: dbJob.customerName || undefined,
            pdfPassword: dbJob.pdfPassword || undefined,
            createdAt: dbJob.createdAt.toISOString(),
          };
        }
      } catch {}
    }

    return null;
  }

  static async updateJobStatus(
    id: string,
    printStatus: string,
    paymentStatus?: string
  ): Promise<InMemoryJob | null> {
    const job = memoryJobs.get(id);
    if (job) {
      job.printStatus = printStatus;
      if (paymentStatus) job.paymentStatus = paymentStatus;
      if (printStatus === "PRINTED") {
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
            ...(printStatus === "PRINTED"
              ? { pdfPassword: null, printedAt: new Date(), fileDeletedAt: new Date() }
              : {}),
          },
        });
        if (!job) {
          return {
            id: dbUpdated.id,
            shopId: dbUpdated.shopId,
            originalFileName: dbUpdated.originalFileName,
            fileKey: dbUpdated.fileKey,
            fileUrl: dbUpdated.fileUrl || "",
            fileType: dbUpdated.fileType,
            fileSizeBytes: dbUpdated.fileSizeBytes,
            totalPages: dbUpdated.totalPages,
            pageRange: dbUpdated.pageRange || "all",
            copies: dbUpdated.copies,
            paperSize: dbUpdated.paperSize,
            isColor: dbUpdated.isColor,
            isDuplex: dbUpdated.isDuplex,
            totalAmount: dbUpdated.totalAmount,
            paymentMethod: dbUpdated.paymentMethod,
            paymentStatus: dbUpdated.paymentStatus,
            printStatus: dbUpdated.printStatus,
            customerPhone: dbUpdated.customerPhone || undefined,
            customerName: dbUpdated.customerName || undefined,
            pdfPassword: dbUpdated.pdfPassword || undefined,
            createdAt: dbUpdated.createdAt.toISOString(),
          };
        }
      } catch {}
    }

    return job || null;
  }

  static async getAllJobsForShop(shopId: string): Promise<InMemoryJob[]> {
    if (!shouldUseMockDb()) {
      try {
        const dbJobs = await prisma.printJob.findMany({
          where: { shopId },
          orderBy: { createdAt: "desc" },
        });
        return dbJobs.map((j) => ({
          id: j.id,
          shopId: j.shopId,
          originalFileName: j.originalFileName,
          fileKey: j.fileKey,
          fileUrl: j.fileUrl || "",
          fileType: j.fileType,
          fileSizeBytes: j.fileSizeBytes,
          totalPages: j.totalPages,
          pageRange: j.pageRange || "all",
          copies: j.copies,
          paperSize: j.paperSize,
          isColor: j.isColor,
          isDuplex: j.isDuplex,
          totalAmount: j.totalAmount,
          paymentMethod: j.paymentMethod,
          paymentStatus: j.paymentStatus,
          printStatus: j.printStatus,
          customerPhone: j.customerPhone || undefined,
          customerName: j.customerName || undefined,
          pdfPassword: j.pdfPassword || undefined,
          createdAt: j.createdAt.toISOString(),
        }));
      } catch {}
    }

    return Array.from(memoryJobs.values())
      .filter((j) => j.shopId === shopId)
      .reverse();
  }

  static async getPendingAgentJobs(shopId: string): Promise<InMemoryJob[]> {
    const all = await this.getAllJobsForShop(shopId);
    return all.filter((j) => j.printStatus === "QUEUED");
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
  }

  static async updateShopSettings(
    slug: string,
    settings: {
      name?: string;
      upiId?: string;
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

    if (settings.name) targetShop.name = settings.name;
    if (settings.upiId !== undefined) targetShop.upiId = settings.upiId;
    if (settings.defaultBwPrinter !== undefined) targetShop.defaultBwPrinter = settings.defaultBwPrinter;
    if (settings.defaultColorPrinter !== undefined) targetShop.defaultColorPrinter = settings.defaultColorPrinter;
    if (settings.pricingRules && Array.isArray(settings.pricingRules)) {
      targetShop.pricingRules = settings.pricingRules;
    }

    memoryShops.set(targetShop.slug, targetShop);

    if (!shouldUseMockDb()) {
      try {
        const dbShop = await prisma.shop.findUnique({ where: { slug: targetShop.slug } });
        if (dbShop) {
          if (settings.name) {
            await prisma.shop.update({
              where: { id: dbShop.id },
              data: { name: settings.name },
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
}
