import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";
import { getSessionFromRequest } from "@/lib/auth";
import { JobStore } from "@/lib/store";

const RAZORPAY_KEY_ID_REGEX = /^rzp_(live|test)_[A-Za-z0-9]+$/;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const session = getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }
    if (session.shopSlug !== slug) {
      return NextResponse.json({ error: "Forbidden for this shop" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    let keyId = typeof body.razorpayKeyId === "string" ? body.razorpayKeyId.trim() : "";
    let keySecret =
      typeof body.razorpayKeySecret === "string" && !body.razorpayKeySecret.includes("••")
        ? body.razorpayKeySecret.trim()
        : "";

    if (!keyId || !keySecret) {
      const saved = await JobStore.getShopGatewayCredentials(session.shopId);
      if (saved) {
        if (!keyId) keyId = saved.keyId;
        if (!keySecret) keySecret = saved.keySecret;
      }
    }

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: "Enter both Razorpay Key ID and Key Secret to verify." },
        { status: 400 }
      );
    }

    if (!RAZORPAY_KEY_ID_REGEX.test(keyId)) {
      return NextResponse.json(
        { error: "Key ID must start with rzp_live_ or rzp_test_." },
        { status: 400 }
      );
    }

    const client = new Razorpay({ key_id: keyId, key_secret: keySecret });
    await client.orders.all({ count: 1 });

    const isTest = keyId.startsWith("rzp_test_");
    return NextResponse.json({
      success: true,
      mode: isTest ? "TEST" : "LIVE",
      message: isTest
        ? "Verified! Note: You are using a TEST key (no real money will be collected)."
        : "Verified! Live Razorpay merchant credentials are valid.",
    });
  } catch (error) {
    console.error("Razorpay credential verification error:", error);
    return NextResponse.json(
      { error: "Razorpay rejected these keys. Double-check your Key ID and Key Secret." },
      { status: 400 }
    );
  }
}
