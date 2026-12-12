import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import {
  verifyWebhookSignature,
  isWebhookSecretConfigured,
  isRazorpayConfigured,
} from "@/lib/razorpay";

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") || "";
    const payload = JSON.parse(rawBody);
    const paymentEntity = payload.payload?.payment?.entity;
    const orderEntity = payload.payload?.order?.entity;
    const notesShopId = paymentEntity?.notes?.shopId || orderEntity?.notes?.shopId || "";
    const shopCreds = notesShopId ? await JobStore.getShopGatewayCredentials(notesShopId) : null;

    // Enforce webhook signature verification whenever live keys or webhook secrets are configured
    const shouldVerifySignature =
      isWebhookSecretConfigured(shopCreds?.webhookSecret) ||
      isRazorpayConfigured(shopCreds || undefined);

    if (shouldVerifySignature) {
      const isValid = verifyWebhookSignature(rawBody, signature, shopCreds?.webhookSecret);
      if (!isValid) {
        return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
      }
    }

    const event = payload.event;

    console.log(`[Razorpay Webhook] Received event: ${event}`);

    if (event === "payment.captured" || event === "order.paid") {
      const paymentType = paymentEntity?.notes?.type || orderEntity?.notes?.type || "";
      if (paymentType === "SAAS_SUBSCRIPTION") {
        const subShopId = paymentEntity?.notes?.shopId || orderEntity?.notes?.shopId || "";
        const subPlan = paymentEntity?.notes?.plan || orderEntity?.notes?.plan || "BASIC";
        const subCoupon = paymentEntity?.notes?.couponCode || orderEntity?.notes?.couponCode || null;
        const paidPaise = Number(paymentEntity?.amount || orderEntity?.amount || 0);
        if (subShopId) {
          console.log(`[Razorpay Webhook] Activating subscription for Shop #${subShopId} (${subPlan})`);
          await JobStore.activateShopSubscription({
            shopId: subShopId,
            plan: subPlan,
            amount: paidPaise > 0 ? paidPaise / 100 : 0,
            couponCode: subCoupon || null,
            razorpayPaymentId: paymentEntity?.id || "wh_sub_paid",
          });
        }
        return NextResponse.json({ received: true });
      }

      const jobId =
        paymentEntity?.notes?.jobId ||
        orderEntity?.notes?.jobId ||
        (paymentEntity?.receipt?.startsWith("rcpt_") ? paymentEntity.receipt.replace("rcpt_", "") : null);

      const batchIdsRaw =
        paymentEntity?.notes?.batchJobIds || orderEntity?.notes?.batchJobIds || "";
      const batchIds = typeof batchIdsRaw === "string"
        ? batchIdsRaw.split(",").map((s: string) => s.trim()).filter(Boolean)
        : [];

      const idsToConfirm = batchIds.length > 0 ? batchIds : jobId ? [jobId] : [];
      for (const targetId of idsToConfirm) {
        console.log(`[Razorpay Webhook] Auto-confirming payment for Job #${targetId}`);
        await JobStore.updateJobStatus(targetId, "QUEUED", "PAID");
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Razorpay webhook processing error:", error);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}

