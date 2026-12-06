import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import { getSessionFromRequest } from "@/lib/auth";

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

    return NextResponse.json({
      success: true,
      shop: {
        id: shop.id,
        name: shop.name,
        slug: shop.slug,
        upiId: shop.upiId || "sharma.cyber@upi",
        defaultBwPrinter: shop.defaultBwPrinter || "",
        defaultColorPrinter: shop.defaultColorPrinter || "",
        pricingRules: shop.pricingRules,
        printers: shop.printers,
      },
    });
  } catch (error) {
    console.error("Error fetching shop settings:", error);
    return NextResponse.json({ error: "Failed to load shop settings" }, { status: 500 });
  }
}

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

    const body = await request.json();
    const { name, upiId, defaultBwPrinter, defaultColorPrinter, pricingRules } = body;

    const updated = await JobStore.updateShopSettings(slug, {
      name,
      upiId,
      defaultBwPrinter,
      defaultColorPrinter,
      pricingRules,
    });

    if (!updated) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "Shop settings, printers, and rates updated successfully!",
      shop: updated,
    });
  } catch (error) {
    console.error("Error updating shop settings:", error);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
