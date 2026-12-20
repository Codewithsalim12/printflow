import { NextRequest, NextResponse } from "next/server";
import { checkLoginRateLimit, recordLoginFailure } from "@/lib/auth";
import { sendEmailNotification } from "@/lib/notifications";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rateKey = `waitlist:${clientIp}`;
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

    const body = await request.json().catch(() => ({}));
    const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!rawEmail || rawEmail.length > 150 || !EMAIL_REGEX.test(rawEmail)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    recordLoginFailure(rateKey);

    console.log(`[Waitlist Signup] ${rawEmail}`);

    const webhookUrl = process.env.WAITLIST_WEBHOOK_URL?.trim();
    if (webhookUrl) {
      const webhookRes = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: rawEmail }),
        redirect: "follow",
      });
      if (!webhookRes.ok) {
        const errText = await webhookRes.text().catch(() => "");
        console.error("[Waitlist Webhook Error]", webhookRes.status, errText);
        return NextResponse.json(
          { error: "Unable to save waitlist signup right now. Please try again." },
          { status: 502 }
        );
      }
    }

    await sendEmailNotification({
      to: rawEmail,
      subject: "You're on the PrintFlow Waitlist!",
      html: `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #ece3d2;border-radius:16px;background:#fffdf8;">
          <h2 style="color:#ff2e63;margin:0 0 8px;">You're on the PrintFlow Early Access List!</h2>
          <p style="color:#334155;font-size:14px;line-height:1.6;">
            Thanks for joining the PrintFlow waitlist. We'll notify you as soon as public onboarding opens.
          </p>
        </div>
      `,
      text: "Thanks for joining the PrintFlow waitlist! We'll notify you as soon as public onboarding opens.",
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      email: rawEmail,
      message: "You're on the waitlist! We'll notify you as soon as we launch.",
    });
  } catch (error) {
    console.error("Waitlist submission error:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
