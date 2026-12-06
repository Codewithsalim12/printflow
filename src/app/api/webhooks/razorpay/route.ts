import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import { verifyWebhookSignature } from "@/lib/razorpay";

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") || "";

    // In dev / placeholder mode, allow webhook if secret is not set
    const isWebhookSecretPlaceholder =
      !process.env.RAZORPAY_WEBHOOK_SECRET ||
      process.env.RAZORPAY_WEBHOOK_SECRET.includes("placeholder");

    if (!isWebhookSecretPlaceholder) {
      const isValid = verifyWebhookSignature(rawBody, signature);
      if (!isValid) {
        return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
      }
    }

    const payload = JSON.parse(rawBody);
    const event = payload.event;

    console.log(`[Razorpay Webhook] Received event: ${event}`);

    if (event === "payment.captured" || event === "order.paid") {
      const paymentEntity = payload.payload?.payment?.entity;
      const orderEntity = payload.payload?.order?.entity;

      const jobId =
        paymentEntity?.notes?.jobId ||
        orderEntity?.notes?.jobId ||
        (paymentEntity?.receipt?.startsWith("rcpt_") ? paymentEntity.receipt.replace("rcpt_", "") : null);

      if (jobId) {
        console.log(`[Razorpay Webhook] Auto-confirming payment for Job #${jobId}`);
        await JobStore.updateJobStatus(jobId, "QUEUED", "PAID");
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Razorpay webhook processing error:", error);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}

