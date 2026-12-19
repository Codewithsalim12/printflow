import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { JobStore } from "@/lib/store";

export async function GET(request: NextRequest) {
  try {
    const session = getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }

    const payload = await JobStore.exportShopData(session.shopId);
    if (!payload) {
      return NextResponse.json({ error: "Shop data not found" }, { status: 404 });
    }

    const dateStr = new Date().toISOString().slice(0, 10);
    const safeSlug = session.shopSlug.replace(/[^a-z0-9-]/gi, "-");

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="PrintFlow-${safeSlug}-${dateStr}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Account data export error:", error);
    return NextResponse.json({ error: "Failed to export data" }, { status: 500 });
  }
}
