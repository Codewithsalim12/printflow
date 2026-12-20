import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { JobStore } from "@/lib/store";
import { calculatePlanCheckoutAmount } from "@/lib/plans";
import {
  verifyPaymentSignature,
  getBoundGatewayOrder,
  consumeBoundGatewayOrder,
} from "@/lib/razorpay";
import { notifyPlanInvoice } from "@/lib/notifications";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      shopId,
      plan,
      couponCode,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = body;

    const session = getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }
    const targetShopId = (shopId || session.shopId || "").trim();
    if (targetShopId !== session.shopId) {
      return NextResponse.json({ error: "Forbidden for this shop" }, { status: 403 });
    }

    if (!razorpay_order_id || !razorpay_payment_id) {
      return NextResponse.json({ error: "Missing payment verification parameters" }, { status: 400 });
    }

    // Always verify SaaS subscription signatures against platform owner credentials
    const isValid = verifyPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature || "",
    });

    if (!isValid) {
      return NextResponse.json({ error: "Invalid payment signature" }, { status: 400 });
    }

    const calc = calculatePlanCheckoutAmount(plan || "BASIC", couponCode);
    const expectedAmountPaise = Math.max(100, Math.round(calc.finalAmount * 100));
    const boundOrder = getBoundGatewayOrder(razorpay_order_id);
    if (boundOrder) {
      if (boundOrder.consumed) {
        return NextResponse.json({ error: "This payment order has already been applied." }, { status: 409 });
      }
      if (
        boundOrder.kind !== "PLAN" ||
        boundOrder.shopId !== targetShopId ||
        boundOrder.plan !== calc.planId ||
        boundOrder.amountInPaise !== expectedAmountPaise ||
        (boundOrder.couponCode || null) !== (calc.couponApplied || null)
      ) {
        return NextResponse.json(
          { error: "Payment order does not match the selected plan, coupon, amount, or shop." },
          { status: 400 }
        );
      }
    }

    consumeBoundGatewayOrder(razorpay_order_id);

    const updatedShop = await JobStore.activateShopSubscription({
      shopId: targetShopId,
      plan: calc.planId,
      amount: calc.finalAmount,
      couponCode: calc.couponApplied,
      razorpayPaymentId: razorpay_payment_id,
    });

    if (!updatedShop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    await notifyPlanInvoice({
      email: updatedShop.email || session.email,
      ownerName: updatedShop.ownerName || session.name,
      shopName: updatedShop.name,
      shopId: updatedShop.id,
      planName: calc.planName,
      amount: calc.finalAmount,
      paymentId: razorpay_payment_id,
      couponCode: calc.couponApplied || undefined,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: `${calc.planName} plan activated successfully!`,
      shop: updatedShop,
    });
  } catch (error) {
    console.error("Plan verification error:", error);
    return NextResponse.json({ error: "Failed to verify plan payment" }, { status: 500 });
  }
}
