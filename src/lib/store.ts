// Store abstraction: uses In-Memory Mock Store for development or Prisma when database is active
import { prisma } from "@/lib/db";

export interface DemoShopData {
  id: string;
  slug: string;
  name: string;
  ownerName: string;
  phone: string;
  address: string;
  status: string;
  counterCode: string;
  apiToken: string;
  upiId?: string;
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

// In-Memory Shop State (Can be updated dynamically by the Windows Agent)
export const FALLBACK_SHARMA_SHOP: DemoShopData = {
  id: "shop_sharma_001",
  slug: "sharma-cyber-cafe",
  name: "Sharma Cyber Cafe & Xerox Center",
  ownerName: "Rakesh Sharma",
  phone: "+91 98765 43210",
  address: "Shop No. 4, College Road, Opp. University Gate",
  status: "ACTIVE",
  counterCode: "7890",
  apiToken: "agent_sharma_cyber_live_token_99x",
  upiId: "sharma.cyber@upi",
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
  pricingRules: [
    { paperSize: "A4", isColor: false, isDuplex: false, perPagePrice: 2.0, minimumOrder: 2.0 },
    { paperSize: "A4", isColor: false, isDuplex: true, perPagePrice: 3.0, minimumOrder: 3.0 },
    { paperSize: "A4", isColor: true, isDuplex: false, perPagePrice: 10.0, minimumOrder: 10.0 },
    { paperSize: "A4", isColor: true, isDuplex: true, perPagePrice: 18.0, minimumOrder: 18.0 },
    { paperSize: "Legal", isColor: false, isDuplex: false, perPagePrice: 3.0, minimumOrder: 3.0 },
    { paperSize: "Legal", isColor: false, isDuplex: true, perPagePrice: 5.0, minimumOrder: 5.0 },
  ],
};

// Global in-memory job queue for instant dev testing without mandatory local postgres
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

const memoryJobs = new Map<string, InMemoryJob>();

// Auto-detect if we should run in pure mock mode (default for dev unless real remote DB is configured)
export function shouldUseMockDb(): boolean {
  if (process.env.ENABLE_MOCK_DB === "true") return true;
  if (!process.env.DATABASE_URL) return true;
  if (process.env.DATABASE_URL.includes("localhost:5432")) return true;
  return false;
}

export class JobStore {
  static async getShop(slug: string): Promise<DemoShopData | null> {
    if (!shouldUseMockDb()) {
      try {
        const dbShop = await prisma.shop.findUnique({
          where: { slug },
          include: { pricingRules: true, printers: true },
        });
        if (dbShop) {
          return {
            id: dbShop.id,
            slug: dbShop.slug,
            name: dbShop.name,
            ownerName: dbShop.ownerName || "",
            phone: dbShop.phone || "",
            address: dbShop.address || "",
            status: dbShop.status,
            counterCode: dbShop.counterCode || "1234",
            apiToken: dbShop.apiToken,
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
      } catch {
        // Fall back gracefully to in-memory demo shop
      }
    }

    if (slug === "sharma-cyber-cafe" || slug === "sharma") {
      return FALLBACK_SHARMA_SHOP;
    }
    return FALLBACK_SHARMA_SHOP;
  }

  static async createJob(jobData: Omit<InMemoryJob, "id" | "createdAt">): Promise<InMemoryJob> {
    const id = `job_${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
    const newJob: InMemoryJob = {
      ...jobData,
      id,
      createdAt: new Date().toISOString(),
    };

    // Store in memory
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
            createdAt: dbJob.createdAt.toISOString(),
          };
        }
      } catch {}
    }

    return null;
  }

  static async updateJobStatus(id: string, printStatus: string, paymentStatus?: string): Promise<InMemoryJob | null> {
    const job = memoryJobs.get(id);
    if (job) {
      job.printStatus = printStatus;
      if (paymentStatus) job.paymentStatus = paymentStatus;
      memoryJobs.set(id, job);
    }

    if (!shouldUseMockDb()) {
      try {
        await prisma.printJob.update({
          where: { id },
          data: {
            printStatus,
            ...(paymentStatus ? { paymentStatus } : {}),
          },
        });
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
        if (dbJobs.length > 0) {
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
            createdAt: j.createdAt.toISOString(),
          }));
        }
      } catch {}
    }

    return Array.from(memoryJobs.values())
      .filter((j) => j.shopId === shopId || shopId === "shop_sharma_001")
      .reverse();
  }

  static async getPendingAgentJobs(shopId: string): Promise<InMemoryJob[]> {
    const all = await this.getAllJobsForShop(shopId);
    // Return jobs in QUEUED status ready for the Windows agent
    return all.filter((j) => j.printStatus === "QUEUED");
  }

  static updateSyncedPrinters(
    shopId: string,
    printers: { name: string; isColor?: boolean; supportsDuplex?: boolean; paperSizes?: string[] }[]
  ) {
    FALLBACK_SHARMA_SHOP.printers = printers.map((p, idx) => ({
      id: `p_${idx + 1}`,
      name: p.name,
      isColor: p.isColor ?? /color|epson|deskjet|ink|l3150|l3210/i.test(p.name),
      supportsDuplex: p.supportsDuplex ?? /duplex|brother|hp laserjet.*d/i.test(p.name),
      status: "ONLINE",
    }));
  }

  static async updateShopSettings(
    slug: string,
    settings: {
      name?: string;
      upiId?: string;
      pricingRules?: {
        paperSize: string;
        isColor: boolean;
        isDuplex: boolean;
        perPagePrice: number;
        minimumOrder: number;
      }[];
    }
  ): Promise<DemoShopData> {
    if (settings.name) FALLBACK_SHARMA_SHOP.name = settings.name;
    if (settings.upiId) FALLBACK_SHARMA_SHOP.upiId = settings.upiId;
    if (settings.pricingRules && Array.isArray(settings.pricingRules)) {
      FALLBACK_SHARMA_SHOP.pricingRules = settings.pricingRules;
    }

    if (!shouldUseMockDb()) {
      try {
        const shop = await prisma.shop.findUnique({ where: { slug } });
        if (shop && settings.pricingRules) {
          await prisma.pricingRule.deleteMany({ where: { shopId: shop.id } });
          for (const rule of settings.pricingRules) {
            await prisma.pricingRule.create({
              data: {
                shopId: shop.id,
                paperSize: rule.paperSize,
                isColor: rule.isColor,
                isDuplex: rule.isDuplex,
                perPagePrice: rule.perPagePrice,
                minimumOrder: rule.minimumOrder,
              },
            });
          }
        }
      } catch (err) {
        console.warn("Failed to persist shop settings to DB:", err);
      }
    }

    return FALLBACK_SHARMA_SHOP;
  }
}
