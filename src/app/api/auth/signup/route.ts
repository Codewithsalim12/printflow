import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import { attachSessionCookie } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { shopName, ownerName, email, phone, city, address, password, plan, upiId } = body;

    if (!shopName || !ownerName || !email || !phone || !password) {
      return NextResponse.json(
        { error: "Please fill in Shop Name, Owner Name, Email, Mobile, and Password." },
        { status: 400 }
      );
    }

    if (String(password).length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const { shop, user } = await JobStore.registerShopAndOwner({
      shopName,
      ownerName,
      email,
      phone,
      city,
      address,
      password,
      plan,
      upiId,
    });

    const response = NextResponse.json({
      success: true,
      message: "Shop registered successfully!",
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
    const status = message.includes("already exists") ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
