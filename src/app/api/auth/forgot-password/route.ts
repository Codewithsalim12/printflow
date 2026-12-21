import { NextRequest, NextResponse } from "next/server";
import { JobStore } from "@/lib/store";
import {
  getNotificationCapabilities,
  notifyPasswordResetOtp,
} from "@/lib/notifications";
import {
  attachSessionCookie,
  checkLoginRateLimit,
  recordLoginFailure,
  clearLoginFailures,
} from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action = "request", identifier, otpCode, newPassword } = body;

    if (!identifier || !String(identifier).trim()) {
      return NextResponse.json(
        { error: "Please enter your registered Email or Shop ID." },
        { status: 400 }
      );
    }

    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rateKey = `otp:${clientIp}:${String(identifier).trim().toLowerCase()}`;

    if (action === "reset") {
      const rateCheck = checkLoginRateLimit(rateKey);
      if (!rateCheck.allowed) {
        return NextResponse.json(
          {
            error: `Too many OTP attempts. Try again in ${Math.ceil(
              rateCheck.retryAfterSeconds / 60
            )} minute(s).`,
          },
          { status: 429 }
        );
      }

      if (!otpCode || !newPassword) {
        return NextResponse.json(
          { error: "Please enter the OTP code and a new password." },
          { status: 400 }
        );
      }
      if (String(newPassword).length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters long." },
          { status: 400 }
        );
      }

      const resetRes = await JobStore.resetPasswordWithOtp(identifier, otpCode, newPassword);
      if (!resetRes.ok) {
        recordLoginFailure(rateKey);
        return NextResponse.json({ error: resetRes.error || "Reset failed." }, { status: 400 });
      }
      clearLoginFailures(rateKey);
      const auth = await JobStore.authenticateShopkeeper(identifier, String(newPassword));
      if (auth) {
        const response = NextResponse.json({
          success: true,
          autoLoggedIn: true,
          shop: {
            id: auth.shop.id,
            slug: auth.shop.slug,
            status: auth.shop.status,
            plan: auth.shop.plan,
          },
          message: "Password reset successfully! Signing you in...",
        });
        attachSessionCookie(response, {
          userId: auth.user.id,
          shopId: auth.shop.id,
          shopSlug: auth.shop.slug,
          email: auth.user.email,
          name: auth.user.name,
          role: auth.user.role,
        });
        return response;
      }

      return NextResponse.json({
        success: true,
        autoLoggedIn: false,
        message: "Password reset successfully! You can now log in.",
      });
    }

    // Request OTP (also rate-limited to prevent spam)
    const reqRateKey = `otp_req:${clientIp}:${String(identifier).trim().toLowerCase()}`;
    const reqCheck = checkLoginRateLimit(reqRateKey);
    if (!reqCheck.allowed) {
      return NextResponse.json(
        { error: "Too many OTP requests. Please wait a few minutes." },
        { status: 429 }
      );
    }
    recordLoginFailure(reqRateKey);

    const otpRes = await JobStore.createPasswordResetOtp(identifier);
    if (!otpRes.ok || !otpRes.otpCode) {
      return NextResponse.json({
        success: true,
        message: "If an account matches that Email/Shop ID, an OTP code has been issued.",
      });
    }

    console.log(`[PrintFlow Password Reset] Account: ${otpRes.email} | OTP: ${otpRes.otpCode}`);

    if (otpRes.email) {
      await notifyPasswordResetOtp({
        email: otpRes.email,
        otpCode: otpRes.otpCode,
      });
    }

    const { emailConfigured } = getNotificationCapabilities();

    return NextResponse.json({
      success: true,
      message: "6-digit password reset OTP generated (valid for 15 minutes).",
      ...(process.env.NODE_ENV !== "production" && !emailConfigured
        ? { devOtp: otpRes.otpCode }
        : {}),
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json({ error: "Failed to process password reset request." }, { status: 500 });
  }
}
