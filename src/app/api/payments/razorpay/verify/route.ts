import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import {
  verifyPaymentSignature,
  getBoundGatewayOrder,
  consumeBoundGatewayOrder,
} from "@/lib/razorpay";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { jobId, jobIds, razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;

    if (!jobId || !razorpay_order_id || !razorpay_payment_id) {
      return NextResponse.json({ error: "Missing required payment verification details" }, { status: 400 });
    }

    const job = await JobStore.getJob(jobId);
    if (!job) {
      return NextResponse.json({ error: "Print job not found" }, { status: 404 });
    }
    if (job.printStatus === "CANCELLED" || job.fileDeletedAt) {
      return NextResponse.json(
        { error: "Print job expired or was cancelled before payment verification." },
        { status: 409 }
      );
    }

    const shopCredentials = await JobStore.getShopGatewayCredentials(job.shopId);

    const isValid = verifyPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature || "",
      credentials: shopCredentials || undefined,
    });

    if (!isValid) {
      return NextResponse.json(
        { error: "Payment verification failed. Invalid signature." },
        { status: 400 }
      );
    }

    const targetIds: string[] =
      Array.isArray(jobIds) && jobIds.length > 0
        ? jobIds.filter((x: unknown): x is string => typeof x === "string" && x.length > 0)
        : [jobId];

    const jobsToVerify = [];
    for (const id of targetIds) {
      const current = await JobStore.getJob(id);
      if (current && current.shopId === job.shopId && current.printStatus !== "CANCELLED" && !current.fileDeletedAt) {
        jobsToVerify.push(current);
      }
    }
    const totalExpectedRupees = jobsToVerify.reduce((sum, j) => sum + j.totalAmount, 0);
    const expectedAmountPaise = Math.max(100, Math.round(totalExpectedRupees * 100));

    const boundOrder = getBoundGatewayOrder(razorpay_order_id);
    if (boundOrder) {
      if (boundOrder.consumed) {
        return NextResponse.json({ error: "This payment order has already been verified." }, { status: 409 });
      }
      if (
        boundOrder.kind !== "PRINT" ||
        boundOrder.shopId !== job.shopId ||
        (boundOrder.jobIds?.length ?? 0) !== targetIds.length ||
        !targetIds.every((id) => boundOrder.jobIds?.includes(id)) ||
        boundOrder.amountInPaise !== expectedAmountPaise
      ) {
        return NextResponse.json(
          { error: "Payment order does not match these print jobs or amount." },
          { status: 400 }
        );
      }
    }

    consumeBoundGatewayOrder(razorpay_order_id);

    // Mark all batch jobs as PAID and QUEUED so Windows agent immediately spools to printer
    const updatedJobs = [];
    for (const current of jobsToVerify) {
      const updated = await JobStore.updateJobStatus(current.id, "QUEUED", "PAID");
      if (updated) updatedJobs.push(updated);
    }

    return NextResponse.json({
      success: true,
      job: updatedJobs[0] || job,
      jobs: updatedJobs,
      message: "Payment successfully verified! Document dispatched to physical printer.",
    });
  } catch (error) {
    console.error("Razorpay verification error:", error);
    return NextResponse.json({ error: "Failed to verify payment" }, { status: 500 });
  }
}
