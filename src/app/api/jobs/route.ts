import { NextRequest, NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import { StorageService } from "@/lib/storage";
import { JobStore, isShopSubscriptionActive } from "@/lib/store";
import { attachCustomerJobsCookie, getSessionFromRequest } from "@/lib/auth";
import { calculatePrintPrice, PAPER_SIZES } from "@/lib/pricing";
import { normalizeIndianPhone } from "@/lib/notifications";

const ALLOWED_EXTENSIONS = ["pdf", "jpg", "jpeg", "png", "webp"];
const MAX_BATCH_FILES = 10;

async function detectServerPageCount(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
  fallbackPages: number
): Promise<number> {
  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  const isImage =
    mimeType.startsWith("image/") || ["jpg", "jpeg", "png", "webp"].includes(ext);
  if (isImage) return 1;

  try {
    const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    const count = pdfDoc.getPageCount();
    if (count > 0) {
      return Math.max(1, Math.min(2000, count));
    }
  } catch {
    // Fallback regex scan for non-standard/encrypted PDFs
    const text = new TextDecoder("latin1").decode(buffer.subarray(0, 512 * 1024));
    const counts = [...text.matchAll(/\/Type\s*\/Pages\b[\s\S]{0,200}?\/Count\s+(\d+)/g)].map(
      (m) => parseInt(m[1], 10)
    );
    const maxCount = counts.length > 0 ? Math.max(...counts) : 0;
    if (maxCount > 0) {
      return Math.max(1, Math.min(2000, maxCount));
    }
  }

  return Math.max(1, Math.min(2000, fallbackPages));
}

interface FileMetaInput {
  totalPages?: number;
  pageRange?: string;
  pdfPassword?: string;
}

export async function POST(request: NextRequest) {
  try {
    void JobStore.cleanupExpiredJobs();

    const formData = await request.formData();
    const rawFiles = [
      ...formData.getAll("files"),
      ...formData.getAll("file"),
    ].filter((entry): entry is File => entry instanceof File && entry.size > 0);

    if (rawFiles.length === 0) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }
    if (rawFiles.length > MAX_BATCH_FILES) {
      return NextResponse.json(
        { error: `Maximum ${MAX_BATCH_FILES} files can be uploaded in one batch.` },
        { status: 400 }
      );
    }

    const shopSlug = (formData.get("shopSlug") as string) || "sharma-cyber-cafe";
    const shopId = (formData.get("shopId") as string) || "shop_sharma_001";
    const copies = Math.max(1, Math.min(500, parseInt((formData.get("copies") as string) || "1", 10) || 1));
    const fallbackTotalPages = Math.max(
      1,
      Math.min(2000, parseInt((formData.get("totalPages") as string) || "1", 10) || 1)
    );
    const requestedPaperSize = (formData.get("paperSize") as string) || "A4";
    const paperSize = PAPER_SIZES.includes(requestedPaperSize as (typeof PAPER_SIZES)[number])
      ? requestedPaperSize
      : "A4";
    const isColor = formData.get("isColor") === "true";
    const isDuplex = paperSize === "4x6" ? false : formData.get("isDuplex") === "true";
    const fallbackPageRange = ((formData.get("pageRange") as string) || "all").trim() || "all";
    const paymentMethod = (formData.get("paymentMethod") as string) || "PAY_AT_COUNTER";
    const rawCustomerPhone = ((formData.get("customerPhone") as string) || "").trim();
    const customerPhone = rawCustomerPhone
      ? normalizeIndianPhone(rawCustomerPhone) || rawCustomerPhone.replace(/[^\d+]/g, "").slice(0, 15)
      : "";
    const customerName = ((formData.get("customerName") as string) || "").trim().slice(0, 80);
    const fallbackPdfPassword = (formData.get("pdfPassword") as string) || "";

    let fileMetaList: FileMetaInput[] = [];
    const fileMetaRaw = formData.get("fileMeta") as string | null;
    if (fileMetaRaw) {
      try {
        const parsed = JSON.parse(fileMetaRaw);
        if (Array.isArray(parsed)) fileMetaList = parsed;
      } catch {}
    }

    const shop = await JobStore.getShop(shopSlug);
    if (!shop) {
      return NextResponse.json({ error: "Print shop not found" }, { status: 404 });
    }

    if (shop.paymentMode === "COUNTER_ONLY" && paymentMethod !== "PAY_AT_COUNTER") {
      return NextResponse.json(
        { error: "This shop currently accepts Counter Cash payments only." },
        { status: 400 }
      );
    }

    if (shop.paymentMode === "ONLINE_ONLY" && paymentMethod === "PAY_AT_COUNTER") {
      return NextResponse.json(
        { error: "This shop accepts Online Payments only." },
        { status: 400 }
      );
    }

    if (shop.isOpen === false) {
      return NextResponse.json(
        { error: "Shop is currently closed and not accepting new print orders right now." },
        { status: 403 }
      );
    }

    const subStatus = isShopSubscriptionActive(shop);
    if (!subStatus.active) {
      return NextResponse.json(
        { error: subStatus.reason || "Shop subscription inactive." },
        { status: 402 }
      );
    }

    // Validate every file before storing
    for (const file of rawFiles) {
      if (file.size > 50 * 1024 * 1024) {
        return NextResponse.json(
          { error: `File "${file.name}" exceeds the 50MB limit.` },
          { status: 400 }
        );
      }
      const fileExt = file.name.split(".").pop()?.toLowerCase() || "";
      const isDoc =
        file.type?.includes("pdf") ||
        file.type?.includes("image") ||
        ALLOWED_EXTENSIONS.includes(fileExt);
      if (!isDoc) {
        return NextResponse.json(
          { error: `Unsupported file "${file.name}". Please upload PDF, JPG, PNG, or WEBP files.` },
          { status: 400 }
        );
      }
    }

    const createdJobs = [];
    let batchSubtotal = 0;
    let minimumOrder = 2.0;

    for (let idx = 0; idx < rawFiles.length; idx++) {
      const file = rawFiles[idx];
      const meta = fileMetaList[idx] || {};
      const clientFallbackPages = Math.max(
        1,
        Math.min(2000, Math.floor(Number(meta.totalPages) || fallbackTotalPages))
      );
      const itemPageRange =
        (typeof meta.pageRange === "string" ? meta.pageRange.trim() : "") || fallbackPageRange;
      const itemPassword =
        (typeof meta.pdfPassword === "string" ? meta.pdfPassword : "") || fallbackPdfPassword;

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const itemPages = await detectServerPageCount(
        buffer,
        file.name,
        file.type || "",
        clientFallbackPages
      );

      const pricing = calculatePrintPrice({
        pricingRules: shop.pricingRules,
        paperSize,
        isColor,
        isDuplex,
        totalPages: itemPages,
        pageRange: itemPageRange,
        copies,
        applyMinOrder: rawFiles.length === 1,
      });
      minimumOrder = pricing.minimumOrder;
      batchSubtotal += pricing.subtotal;

      const stored = await StorageService.saveFile(buffer, file.name, file.type);

      // For multi-file batches, apply minimum order floor on the first job if the batch subtotal is below minOrder
      let itemTotal = pricing.totalAmount;
      if (rawFiles.length > 1 && idx === rawFiles.length - 1 && batchSubtotal < minimumOrder) {
        itemTotal = Number((pricing.totalAmount + (minimumOrder - batchSubtotal)).toFixed(2));
      }

      const job = await JobStore.createJob({
        shopId: shop.id || shopId,
        originalFileName: file.name,
        fileKey: stored.key,
        fileUrl: stored.url,
        fileType: file.type || "application/pdf",
        fileSizeBytes: file.size,
        totalPages: itemPages,
        pageRange: itemPageRange,
        copies,
        paperSize,
        isColor,
        isDuplex,
        totalAmount: itemTotal,
        paymentMethod,
        paymentStatus: "PENDING",
        printStatus: "AWAITING_PAYMENT",
        customerPhone,
        customerName,
        ...(itemPassword ? { pdfPassword: itemPassword } : {}),
      });

      const safeJob = { ...job };
      delete safeJob.pdfPassword;
      createdJobs.push(safeJob);
    }

    const totalBatchAmount = createdJobs.reduce((sum, j) => sum + j.totalAmount, 0);

    const response = NextResponse.json({
      success: true,
      job: createdJobs[0],
      jobs: createdJobs,
      totalBatchAmount,
      message:
        paymentMethod === "PAY_AT_COUNTER"
          ? "Job sent! Please show your Token Code at the counter to print."
          : "Order created! Complete UPI payment to dispatch to printer.",
    });
    attachCustomerJobsCookie(
      response,
      request,
      createdJobs.map((j) => j.id)
    );
    return response;
  } catch (error) {
    console.error("Error creating print job:", error);
    return NextResponse.json({ error: "Failed to create print job" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized. Shopkeeper login required." },
        { status: 401 }
      );
    }

    const jobs = await JobStore.getAllJobsForShop(session.shopId);
    const safeJobs = jobs.map((j) => {
      const rest = { ...j };
      delete rest.pdfPassword;
      return rest;
    });
    return NextResponse.json({ jobs: safeJobs });
  } catch (error) {
    console.error("Error fetching jobs:", error);
    return NextResponse.json({ error: "Failed to list jobs" }, { status: 500 });
  }
}
