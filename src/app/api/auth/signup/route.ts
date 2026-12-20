import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import { attachSessionCookie } from "@/lib/auth";
import { notifyShopWelcome } from "@/lib/notifications";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      shopName,
      ownerName,
      email,
      phone,
      city,
      address,
      password,
      plan,
      upiId,
      initialBwRate,
      initialColorRate,
      couponCode,
      referralCode,
      acceptedTerms,
      windowsPcConfirmed,
    } = body;

    const cleanShopName = String(shopName || "").trim();
    const cleanOwnerName = String(ownerName || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPhone = String(phone || "").replace(/\D/g, "");
    const cleanCity = city ? String(city).trim() : undefined;
    const cleanAddress = address ? String(address).trim() : undefined;
    const cleanUpiId = upiId ? String(upiId).trim() : undefined;
    const cleanCouponCode = couponCode ? String(couponCode).trim().toUpperCase() : undefined;
    const cleanReferralCode = referralCode ? String(referralCode).trim().toUpperCase() : undefined;
    const passwordStr = typeof password === "string" ? password : "";

    if (!cleanShopName || !cleanOwnerName || !cleanEmail || !cleanPhone || !passwordStr) {
      return NextResponse.json(
        { error: "Please fill in Shop Name, Owner Name, Email, Mobile, and Password." },
        { status: 400 }
      );
    }

    if (!EMAIL_REGEX.test(cleanEmail)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (!INDIAN_PHONE_REGEX.test(cleanPhone)) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit Indian mobile number." },
        { status: 400 }
      );
    }

    if (passwordStr.trim().length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    if (acceptedTerms !== true) {
      return NextResponse.json(
        { error: "You must accept the Terms of Service & Privacy Policy (DPDP Act 2023) to continue." },
        { status: 400 }
      );
    }

    if (windowsPcConfirmed !== true) {
      return NextResponse.json(
        { error: "Please confirm that you have a Windows PC/laptop for the PrintFlow Printer Agent." },
        { status: 400 }
      );
    }

    const consentIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip")?.trim() ||
      "unknown";

    let bwNum: number | undefined;
    if (initialBwRate !== undefined && initialBwRate !== null && String(initialBwRate).trim() !== "") {
      bwNum = Number(initialBwRate);
      if (!Number.isFinite(bwNum) || bwNum <= 0) {
        return NextResponse.json(
          { error: "B&W print rate must be a positive number greater than 0." },
          { status: 400 }
        );
      }
    }

    let colorNum: number | undefined;
    if (initialColorRate !== undefined && initialColorRate !== null && String(initialColorRate).trim() !== "") {
      colorNum = Number(initialColorRate);
      if (!Number.isFinite(colorNum) || colorNum <= 0) {
        return NextResponse.json(
          { error: "Colour print rate must be a positive number greater than 0." },
          { status: 400 }
        );
      }
    }

    const { shop, user, requiresPayment, checkoutAmount } = await JobStore.registerShopAndOwner({
      shopName: cleanShopName,
      ownerName: cleanOwnerName,
      email: cleanEmail,
      phone: cleanPhone,
      city: cleanCity,
      address: cleanAddress,
      password: passwordStr,
      plan,
      upiId: cleanUpiId,
      initialBwRate: bwNum,
      initialColorRate: colorNum,
      couponCode: cleanCouponCode,
      referralCode: cleanReferralCode,
      acceptedTerms: true,
      windowsPcConfirmed: true,
      consentIp,
      consentVersion: "2026-v1",
    });

    await notifyShopWelcome({
      email: user.email,
      ownerName: user.name,
      shopName: shop.name,
      shopId: shop.id,
      slug: shop.slug,
      counterCode: shop.counterCode,
      plan: shop.plan || plan || "FREE_TRIAL",
      requiresPayment,
    }).catch(() => {});

    const response = NextResponse.json({
      success: true,
      message: requiresPayment
        ? "Shop account created! Complete plan payment to activate."
        : "Shop registered and activated successfully!",
      requiresPayment,
      checkoutAmount,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      shop,
    });

    attachSessionCookie(response, {
      userId: user.id,
      shopId: shop.id,
      shopSlug: shop.slug,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to register shop";
    const status =
      message.includes("already exists") || message.includes("already been taken") ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
