import { NextRequest, NextResponse } from "next/server";
import { JobStore, isShopSubscriptionActive } from "@/lib/store";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const shop = await JobStore.getShop(slug);

    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    const publicShop: Partial<typeof shop> & { subscriptionActive?: boolean; subscriptionReason?: string } = { ...shop };
    const sub = isShopSubscriptionActive(shop);
    publicShop.subscriptionActive = sub.active;
    if (!sub.active) publicShop.subscriptionReason = sub.reason;
    delete publicShop.apiToken;
    delete publicShop.razorpayKeyId;
    delete publicShop.razorpayKeySecretMasked;
    delete publicShop.hasWebhookSecret;
    return NextResponse.json({ shop: publicShop });
  } catch (error) {
    console.error("Error fetching shop:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
