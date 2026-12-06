import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";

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
