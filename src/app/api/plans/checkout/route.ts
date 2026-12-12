import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { JobStore } from "@/lib/store";
import { calculatePlanCheckoutAmount } from "@/lib/plans";
import { createRazorpayOrder, bindPendingGatewayOrder } from "@/lib/razorpay";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { shopId, plan, couponCode } = body;

    const session = getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }
    const targetShopId = (shopId || session.shopId || "").trim();
    if (targetShopId !== session.shopId) {
      return NextResponse.json({ error: "Forbidden for this shop" }, { status: 403 });
    }

    const shop = await JobStore.getShopById(targetShopId);
    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    const calc = calculatePlanCheckoutAmount(plan || shop.plan || "BASIC", couponCode);
    if (calc.planId === "FREE_TRIAL" && shop.status === "ACTIVE") {
      return NextResponse.json(
        { error: "Shop is already active. Choose Monthly, 6 Months, 1 Year, or Lifetime to renew or upgrade." },
        { status: 400 }
      );
    }

    if (calc.finalAmount <= 0) {
      const updatedShop = await JobStore.activateShopSubscription({
        shopId: shop.id,
        plan: calc.planId,
        amount: 0,
        couponCode: calc.couponApplied,
        razorpayPaymentId: "free_activation",
      });
      return NextResponse.json({
        success: true,
        activatedImmediately: true,
        checkoutCalc: calc,
        shop: updatedShop,
      });
    }

    // SaaS subscription payment goes to platform owner's Razorpay account (.env)
    const order = await createRazorpayOrder({
      amountInRupees: calc.finalAmount,
      jobId: shop.id,
      receipt: `sub_${shop.id.slice(-12)}_${Date.now().toString().slice(-6)}`,
      notes: {
        type: "SAAS_SUBSCRIPTION",
        shopId: shop.id,
        plan: calc.planId,
        couponCode: calc.couponApplied || "",
      },
    });

    bindPendingGatewayOrder(order.orderId, {
      kind: "PLAN",
      shopId: shop.id,
      plan: calc.planId,
      couponCode: calc.couponApplied,
      amountInPaise: order.amount,
    });

    return NextResponse.json({
      success: true,
      activatedImmediately: false,
      orderId: order.orderId,
      amount: order.amount,
      currency: order.currency,
      keyId: order.keyId,
      isMock: order.isMock,
      checkoutCalc: calc,
    });
  } catch (error) {
    console.error("Plan checkout initialization error:", error);
    return NextResponse.json({ error: "Failed to create plan checkout order" }, { status: 500 });
  }
}
