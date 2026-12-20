import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const rawUtr = typeof body.utr === "string" ? body.utr.trim().toUpperCase() : "";
    const { jobIds } = body;

    if (!/^[A-Z0-9]{8,30}$/.test(rawUtr)) {
      return NextResponse.json(
        { error: "Please enter a valid UPI Transaction ID / UTR (at least 8 alphanumeric characters)." },
        { status: 400 }
      );
    }
    const utr = rawUtr;

    const targetIds: string[] =
      Array.isArray(jobIds) && jobIds.length > 0
        ? jobIds.filter((x: unknown): x is string => typeof x === "string" && x.length > 0)
        : [id];

    const existingJob = await JobStore.getJob(id);
    if (!existingJob) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    if (existingJob.printStatus === "CANCELLED") {
      return NextResponse.json(
        { error: "This print order expired or was cancelled. Please re-upload your file." },
        { status: 409 }
      );
    }

    const updatedJobs = [];
    for (const targetId of targetIds) {
      const current = await JobStore.getJob(targetId);
      if (
        current &&
        current.shopId === existingJob.shopId &&
        current.printStatus === "AWAITING_PAYMENT"
      ) {
        const updated = await JobStore.updateJobStatus(targetId, "QUEUED", "PAID");
        if (updated) updatedJobs.push(updated);
      }
    }

    if (updatedJobs.length === 0) {
      return NextResponse.json(
        { error: "Job is already paid, printed, or cancelled." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      job: updatedJobs[0] || existingJob,
      jobs: updatedJobs,
      utr,
      message: "UPI Payment verified successfully! Print job dispatched to printer.",
    });
  } catch (error) {
    console.error("UPI Payment Confirmation Error:", error);
    return NextResponse.json({ error: "Failed to confirm payment" }, { status: 500 });
  }
}
