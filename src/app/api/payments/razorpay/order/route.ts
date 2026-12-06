import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import { createRazorpayOrder } from "@/lib/razorpay";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { jobId } = body;

    if (!jobId) {
      return NextResponse.json({ error: "Missing jobId parameter" }, { status: 400 });
    }

    const job = await JobStore.getJob(jobId);
    if (!job) {
      return NextResponse.json({ error: "Print job not found" }, { status: 404 });
    }

    const order = await createRazorpayOrder({
      amountInRupees: job.totalAmount,
      jobId: job.id,
      notes: {
        fileName: job.originalFileName,
        shopId: job.shopId,
      },
    });

    return NextResponse.json({
      success: true,
      orderId: order.orderId,
      amount: order.amount,
      currency: order.currency,
      keyId: order.keyId,
      isMock: order.isMock,
      job: {
        id: job.id,
        fileName: job.originalFileName,
        totalAmount: job.totalAmount,
      },
    });
  } catch (error) {
    console.error("Error creating Razorpay order:", error);
    return NextResponse.json({ error: "Failed to initialize payment order" }, { status: 500 });
  }
}

