import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { JobStore } from "@/lib/store";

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

    const updated = await JobStore.disconnectShopAgent(slug);
    if (!updated) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "Shop PC agent disconnected and pairing token rotated.",
      shop: updated,
    });
  } catch (error) {
    console.error("Disconnect agent error:", error);
    return NextResponse.json({ error: "Failed to disconnect agent" }, { status: 500 });
  }
}
