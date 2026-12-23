import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import { StorageService } from "@/lib/storage";
import { notifyPrintCompleted } from "@/lib/notifications";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authHeader = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const token =
      authHeader?.replace("Bearer ", "").trim() ||
      searchParams.get("token") ||
      request.headers.get("x-agent-token") ||
      "";

    const shop = await JobStore.getShopByToken(token);
    if (!shop) {
      return NextResponse.json({ error: "Unauthorized agent token." }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { status, failureReason } = body;

    const validStatuses = ["QUEUED", "PRINTING", "PRINTED", "FAILED"];
    if (!status || !validStatuses.includes(status)) {
      return NextResponse.json({ error: "Invalid print status" }, { status: 400 });
    }

    const job = await JobStore.getJob(id);
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (job.shopId !== shop.id) {
      return NextResponse.json({ error: "Forbidden: job does not belong to this shop agent." }, { status: 403 });
    }

    if (job.printStatus === "CANCELLED") {
      return NextResponse.json(
        { error: "Job was cancelled by customer; temporary file already deleted." },
        { status: 409 }
      );
    }

    const cleanFailureReason =
      status === "FAILED" && typeof failureReason === "string"
        ? failureReason.trim().slice(0, 300)
        : null;
    const updatedJob = await JobStore.updateJobStatus(id, status, undefined, cleanFailureReason);

    // If successfully printed, automatically purge temporary file for customer privacy & data security
    if (status === "PRINTED" && job.fileKey) {
      await StorageService.deleteFile(job.fileKey);
      console.log(`[Privacy Security] Successfully deleted temporary customer file: ${job.fileKey}`);
    }

    if (status === "PRINTED" && job.printStatus !== "PRINTED" && job.customerPhone) {
      void notifyPrintCompleted({
        customerPhone: job.customerPhone,
        shopName: shop.name,
        jobId: job.id,
        fileName: job.originalFileName,
        totalAmount: job.totalAmount,
      });
    }

    return NextResponse.json({
      success: true,
      job: updatedJob,
      message: `Job ${id} updated to ${status}`,
    });
  } catch (error) {
    console.error("Agent status update error:", error);
    return NextResponse.json({ error: "Failed to update job status" }, { status: 500 });
  }
}
