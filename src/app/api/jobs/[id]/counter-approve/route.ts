import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import { getSessionFromRequest } from "@/lib/auth";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized. Shopkeeper login required." }, { status: 401 });
    }

    const { id } = await params;
    const existingJob = await JobStore.getJob(id);

    if (!existingJob) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (existingJob.shopId !== session.shopId) {
      return NextResponse.json({ error: "Forbidden: job belongs to another shop." }, { status: 403 });
    }

    if (existingJob.printStatus === "CANCELLED" || existingJob.fileDeletedAt) {
      return NextResponse.json(
        { error: "Cannot approve: this job was cancelled or expired and its file was deleted." },
        { status: 409 }
      );
    }
    if (existingJob.printStatus === "PRINTED" || existingJob.printStatus === "PRINTING") {
      return NextResponse.json(
        { error: `Job is already ${existingJob.printStatus.toLowerCase()}.` },
        { status: 409 }
      );
    }

    const isRetry = existingJob.printStatus === "FAILED";

    // Mark as PAID and QUEUED for the Windows Print Agent to pick up
    const updatedJob = await JobStore.updateJobStatus(id, "QUEUED", "PAID");

    return NextResponse.json({
      success: true,
      job: updatedJob,
      message: isRetry
        ? "Failed job re-queued for printer!"
        : "Payment confirmed at counter! Job queued for printer.",
    });
  } catch (error) {
    console.error("Error approving counter job:", error);
    return NextResponse.json({ error: "Failed to approve job" }, { status: 500 });
  }
}
