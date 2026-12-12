import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import {
  attachSessionCookie,
  checkLoginRateLimit,
  recordLoginFailure,
  clearLoginFailures,
} from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { identifier, email, password } = body;
    const loginId = (identifier || email || "").trim();

    if (!loginId || !password) {
      return NextResponse.json(
        { error: "Please enter your Email / Shop ID and password." },
        { status: 400 }
      );
    }

    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rateKey = `${clientIp}:${loginId.toLowerCase()}`;
    const rateCheck = checkLoginRateLimit(rateKey);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Too many failed login attempts. Try again in ${Math.ceil(
            rateCheck.retryAfterSeconds / 60
          )} minute(s).`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateCheck.retryAfterSeconds) },
        }
      );
    }

    const result = await JobStore.authenticateShopkeeper(loginId, password);
    if (!result) {
      recordLoginFailure(rateKey);
      return NextResponse.json(
        { error: "Invalid Email / Shop ID or password." },
        { status: 401 }
      );
    }

    clearLoginFailures(rateKey);

    const { user, shop } = result;
    const response = NextResponse.json({
      success: true,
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
    console.error("Login error:", error);
    return NextResponse.json({ error: "Login failed. Please try again." }, { status: 500 });
  }
}
