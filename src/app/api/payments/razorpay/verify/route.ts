import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import { verifyPaymentSignature } from "@/lib/razorpay";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { jobId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;

    if (!jobId || !razorpay_order_id || !razorpay_payment_id) {
      return NextResponse.json({ error: "Missing required payment verification details" }, { status: 400 });
    }

    const job = await JobStore.getJob(jobId);
    if (!job) {
      return NextResponse.json({ error: "Print job not found" }, { status: 404 });
    }

    const isValid = verifyPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature || "",
    });

    if (!isValid) {
      return NextResponse.json(
        { error: "Payment verification failed. Invalid signature." },
        { status: 400 }
      );
    }

    // Mark as PAID and QUEUED so Windows agent immediately spools to printer
    const updatedJob = await JobStore.updateJobStatus(jobId, "QUEUED", "PAID");

    return NextResponse.json({
      success: true,
      job: updatedJob,
      message: "Payment successfully verified! Document dispatched to physical printer.",
    });
  } catch (error) {
    console.error("Razorpay verification error:", error);
    return NextResponse.json({ error: "Failed to verify payment" }, { status: 500 });
  }
}

