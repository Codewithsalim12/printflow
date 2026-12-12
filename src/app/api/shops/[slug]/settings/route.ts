import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import { getSessionFromRequest } from "@/lib/auth";
import { PAPER_SIZES } from "@/lib/pricing";

const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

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

    const session = getSessionFromRequest(request);
    const isOwner = Boolean(session && session.shopSlug === slug);

    return NextResponse.json({
      success: true,
      shop: {
        id: shop.id,
        name: shop.name,
        slug: shop.slug,
        upiId: shop.upiId || (slug === "sharma-cyber-cafe" ? "sharma.cyber@upi" : ""),
        isOpen: shop.isOpen ?? true,
        inkStatus: shop.inkStatus || "READY",
        noticeMessage: shop.noticeMessage || "",
        logoUrl: shop.logoUrl || "",
        defaultBwPrinter: shop.defaultBwPrinter || "",
        defaultColorPrinter: shop.defaultColorPrinter || "",
        pricingRules: shop.pricingRules,
        printers: shop.printers,
        ...(isOwner
          ? {
              razorpayKeyId: shop.razorpayKeyId || "",
              razorpayKeySecretMasked: shop.razorpayKeySecretMasked || "",
              hasRazorpayKeys: Boolean(shop.hasRazorpayKeys),
              hasWebhookSecret: Boolean(shop.hasWebhookSecret),
            }
          : {}),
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
    const {
      name,
      upiId,
      isOpen,
      inkStatus,
      noticeMessage,
      logoUrl,
      razorpayKeyId,
      razorpayKeySecret,
      razorpayWebhookSecret,
      clearRazorpayKeys,
      defaultBwPrinter,
      defaultColorPrinter,
      pricingRules,
    } = body;

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length === 0) {
        return NextResponse.json(
          { error: "Shop display name cannot be empty." },
          { status: 400 }
        );
      }
      if (name.trim().length > 120) {
        return NextResponse.json(
          { error: "Shop display name must be 120 characters or fewer." },
          { status: 400 }
        );
      }
    }

    if (upiId !== undefined) {
      if (typeof upiId !== "string") {
        return NextResponse.json({ error: "Invalid UPI ID." }, { status: 400 });
      }
      const trimmedUpi = upiId.trim();
      if (trimmedUpi.length > 0 && !UPI_ID_REGEX.test(trimmedUpi)) {
        return NextResponse.json(
          { error: "Please enter a valid UPI ID (e.g. name@upi or 9876543210@paytm)." },
          { status: 400 }
        );
      }
    }

    if (pricingRules !== undefined) {
      if (!Array.isArray(pricingRules) || pricingRules.length === 0) {
        return NextResponse.json(
          { error: "Pricing rules must be a non-empty list." },
          { status: 400 }
        );
      }
      for (const rule of pricingRules) {
        if (
          !rule ||
          typeof rule !== "object" ||
          !PAPER_SIZES.includes(rule.paperSize) ||
          typeof rule.isColor !== "boolean" ||
          typeof rule.isDuplex !== "boolean" ||
          typeof rule.perPagePrice !== "number" ||
          !Number.isFinite(rule.perPagePrice) ||
          rule.perPagePrice <= 0 ||
          rule.perPagePrice > 10_000 ||
          typeof rule.minimumOrder !== "number" ||
          !Number.isFinite(rule.minimumOrder) ||
          rule.minimumOrder < 0 ||
          rule.minimumOrder > 10_000
        ) {
          return NextResponse.json(
            {
              error:
                "All print rates must be greater than ₹0 and minimum order must be ₹0 or more.",
            },
            { status: 400 }
          );
        }
      }
    }

    if (typeof logoUrl === "string" && logoUrl.length > 400_000) {
      return NextResponse.json(
        { error: "Shop logo is too large (max ~300KB image)." },
        { status: 400 }
      );
    }

    const allowedInkStatuses = ["READY", "LOW_INK", "PAPER_OUT"];
    const sanitizedInkStatus =
      typeof inkStatus === "string" && allowedInkStatuses.includes(inkStatus)
        ? inkStatus
        : undefined;

    const sanitizedWebhookSecret =
      typeof razorpayWebhookSecret === "string" &&
      razorpayWebhookSecret.trim().length > 0 &&
      !razorpayWebhookSecret.includes("••")
        ? razorpayWebhookSecret.trim()
        : undefined;

    const updated = await JobStore.updateShopSettings(slug, {
      name,
      upiId,
      isOpen: typeof isOpen === "boolean" ? isOpen : undefined,
      inkStatus: sanitizedInkStatus,
      noticeMessage: typeof noticeMessage === "string" ? noticeMessage.slice(0, 240) : undefined,
      logoUrl: typeof logoUrl === "string" ? logoUrl : undefined,
      razorpayKeyId: typeof razorpayKeyId === "string" ? razorpayKeyId : undefined,
      razorpayKeySecret: typeof razorpayKeySecret === "string" ? razorpayKeySecret : undefined,
      razorpayWebhookSecret: sanitizedWebhookSecret,
      clearRazorpayKeys: clearRazorpayKeys === true,
      defaultBwPrinter,
      defaultColorPrinter,
      pricingRules,
    });

    if (!updated) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "Shop settings, storefront controls, and rates updated successfully!",
      shop: updated,
    });
  } catch (error) {
    console.error("Error updating shop settings:", error);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
