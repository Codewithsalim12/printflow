import { NextRequest, NextResponse } from "next/server";
import { JobStore, isShopSubscriptionActive } from "@/lib/store";

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const token =
      authHeader?.replace("Bearer ", "").trim() ||
      searchParams.get("token") ||
      request.headers.get("x-agent-token") ||
      "";

    const shop = await JobStore.getShopByToken(token);
    if (!shop) {
      return NextResponse.json(
        { error: "Unauthorized. Invalid agent pairing token or Shop ID." },
        { status: 401 }
      );
    }

    // Record real-time agent heartbeat
    const machineName = request.headers.get("x-agent-machine") || searchParams.get("machine") || undefined;
    const agentVersion = request.headers.get("x-agent-version") || undefined;
    await JobStore.recordAgentHeartbeat(shop.id, machineName, agentVersion);

    // Stop printing as soon as demo or subscription expires
    const sub = isShopSubscriptionActive(shop);
    if (!sub.active) {
      return NextResponse.json({
        success: true,
        shopId: shop.id,
        shopName: shop.name,
        subscriptionExpired: true,
        message: sub.reason || "Shop subscription expired; printing paused.",
        pendingCount: 0,
        jobs: [],
      });
    }

    // Get jobs that are in QUEUED state for this specific shop
    const pendingJobs = await JobStore.getPendingAgentJobs(shop.id);

    return NextResponse.json({
      success: true,
      shopId: shop.id,
      shopName: shop.name,
      defaultBwPrinter: shop.defaultBwPrinter || "",
      defaultColorPrinter: shop.defaultColorPrinter || "",
      pendingCount: pendingJobs.length,
      jobs: pendingJobs,
    });
  } catch (error) {
    console.error("Agent polling error:", error);
    return NextResponse.json({ error: "Failed to poll agent jobs" }, { status: 500 });
  }
}
