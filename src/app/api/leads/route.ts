import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import { checkLoginRateLimit, recordLoginFailure } from "@/lib/auth";

const ALLOWED_TYPES = ["DEMO_REQUEST", "BUSINESS_INQUIRY", "CONTACT_MESSAGE"] as const;
type LeadType = (typeof ALLOWED_TYPES)[number];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;

export async function POST(request: NextRequest) {
  try {
    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rateKey = `leads:${clientIp}`;
    const rateCheck = checkLoginRateLimit(rateKey);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Too many requests. Please try again in ${Math.ceil(
            rateCheck.retryAfterSeconds / 60
          )} minute(s).`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateCheck.retryAfterSeconds) },
        }
      );
    }

    const body = await request.json();
    const { type, name, phone, email, shopName, printerBrand, message } = body;

    let normalizedType: LeadType = "BUSINESS_INQUIRY";
    if (type !== undefined && type !== null && String(type).trim() !== "") {
      if (!ALLOWED_TYPES.includes(type as LeadType)) {
        return NextResponse.json(
          { error: "Invalid inquiry type." },
          { status: 400 }
        );
      }
      normalizedType = type as LeadType;
    }

    const cleanPhone = String(phone || "").replace(/\D/g, "");
    const cleanName = String(name || shopName || "").trim().slice(0, 100);
    const cleanEmail = email ? String(email).trim().slice(0, 150) : undefined;
    const cleanShopName = shopName ? String(shopName).trim().slice(0, 120) : undefined;
    const cleanPrinterBrand = printerBrand ? String(printerBrand).trim().slice(0, 80) : undefined;
    const cleanMessage = message ? String(message).trim().slice(0, 1000) : undefined;

    if (!cleanName || !cleanPhone) {
      return NextResponse.json(
        { error: "Please provide both name and mobile/WhatsApp number." },
        { status: 400 }
      );
    }

    if (!INDIAN_PHONE_REGEX.test(cleanPhone)) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit Indian mobile/WhatsApp number." },
        { status: 400 }
      );
    }

    if (cleanEmail && !EMAIL_REGEX.test(cleanEmail)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if ((normalizedType === "CONTACT_MESSAGE" || normalizedType === "BUSINESS_INQUIRY") && !cleanMessage) {
      return NextResponse.json(
        { error: "Please enter a message." },
        { status: 400 }
      );
    }

    recordLoginFailure(rateKey);

    const lead = await JobStore.createLead({
      type: normalizedType,
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      shopName: cleanShopName,
      printerBrand: cleanPrinterBrand,
      message: cleanMessage,
    });

    return NextResponse.json({
      success: true,
      leadId: lead.id,
      message: "Request saved! Our team will reach out shortly.",
    });
  } catch (error) {
    console.error("Lead submission error:", error);
    return NextResponse.json({ error: "Failed to save inquiry." }, { status: 500 });
  }
}
