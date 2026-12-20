/**
 * Centralized Email (Brevo / Resend) & WhatsApp (Meta Cloud API) notification service.
 * Gracefully degrades to structured server logs in local/dev environments when
 * BREVO_API_KEY / RESEND_API_KEY or WHATSAPP_TOKEN / WHATSAPP_PHONE_NUMBER_ID are not set.
 */

export interface NotificationResult {
  delivered: boolean;
  channel: "email" | "whatsapp";
  provider: "brevo" | "resend" | "whatsapp_cloud" | "dev_log";
  error?: string;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function normalizeIndianPhone(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits;
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export function getNotificationCapabilities() {
  return {
    emailConfigured: Boolean(
      process.env.BREVO_API_KEY?.trim() || process.env.RESEND_API_KEY?.trim()
    ),
    whatsappConfigured: Boolean(
      process.env.WHATSAPP_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
    ),
  };
}

function parseEmailSender(rawFrom: string): { name?: string; email: string } {
  const match = rawFrom.match(/^(.+?)\s*<([^<>]+)>$/);
  if (match) {
    return {
      name: match[1].replace(/^["']|["']$/g, "").trim() || undefined,
      email: match[2].trim(),
    };
  }
  return { email: rawFrom.trim() };
}

export async function sendEmailNotification(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<NotificationResult> {
  const to = params.to?.trim();
  if (!to || !to.includes("@")) {
    return { delivered: false, channel: "email", provider: "dev_log", error: "Invalid email" };
  }

  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "PrintFlow <onboarding@resend.dev>";

  if (brevoKey) {
    const sender = parseEmailSender(from);
    try {
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": brevoKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          sender: sender.name ? { name: sender.name, email: sender.email } : { email: sender.email },
          to: [{ email: to }],
          subject: params.subject,
          htmlContent: params.html,
          ...(params.text ? { textContent: params.text } : {}),
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        console.error("[Email Notification Error (Brevo)]", res.status, errBody);
        return {
          delivered: false,
          channel: "email",
          provider: "brevo",
          error: `HTTP ${res.status}`,
        };
      }

      return { delivered: true, channel: "email", provider: "brevo" };
    } catch (err) {
      console.error("[Email Notification Exception (Brevo)]", err);
      return {
        delivered: false,
        channel: "email",
        provider: "brevo",
        error: err instanceof Error ? err.message : "Network error",
      };
    }
  }

  if (!resendKey) {
    console.log(`[Email Notification (Dev Log)] To: ${to} | Subject: ${params.subject}`);
    return { delivered: true, channel: "email", provider: "dev_log" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error("[Email Notification Error (Resend)]", res.status, errBody);
      return {
        delivered: false,
        channel: "email",
        provider: "resend",
        error: `HTTP ${res.status}`,
      };
    }

    return { delivered: true, channel: "email", provider: "resend" };
  } catch (err) {
    console.error("[Email Notification Exception (Resend)]", err);
    return {
      delivered: false,
      channel: "email",
      provider: "resend",
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

export async function sendWhatsAppNotification(params: {
  phone: string;
  message: string;
}): Promise<NotificationResult> {
  const normalized = normalizeIndianPhone(params.phone);
  if (!normalized) {
    return {
      delivered: false,
      channel: "whatsapp",
      provider: "dev_log",
      error: "Invalid phone number",
    };
  }

  const token = process.env.WHATSAPP_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

  if (!token || !phoneNumberId) {
    console.log(`[WhatsApp Notification (Dev Log)] To: +${normalized} | ${params.message}`);
    return { delivered: true, channel: "whatsapp", provider: "dev_log" };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: normalized,
          type: "text",
          text: {
            preview_url: false,
            body: params.message,
          },
        }),
      }
    );

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error("[WhatsApp Notification Error]", res.status, errBody);
      return {
        delivered: false,
        channel: "whatsapp",
        provider: "whatsapp_cloud",
        error: `HTTP ${res.status}`,
      };
    }

    return { delivered: true, channel: "whatsapp", provider: "whatsapp_cloud" };
  } catch (err) {
    console.error("[WhatsApp Notification Exception]", err);
    return {
      delivered: false,
      channel: "whatsapp",
      provider: "whatsapp_cloud",
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

export async function notifyShopWelcome(params: {
  email: string;
  ownerName: string;
  shopName: string;
  shopId: string;
  slug: string;
  counterCode: string;
  plan: string;
  requiresPayment: boolean;
}) {
  const safeOwner = escapeHtml(params.ownerName);
  const safeShop = escapeHtml(params.shopName);
  const safeShopId = escapeHtml(params.shopId);
  const safeSlug = escapeHtml(params.slug);
  const safeCounter = escapeHtml(params.counterCode);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://printflow.in";
  const portalUrl = `${baseUrl}/print/${safeSlug}`;

  const subject = `Welcome to PrintFlow — Your Shop ID: ${params.shopId}`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #ece3d2;border-radius:16px;background:#fffdf8;">
      <h2 style="color:#ff2e63;margin:0 0 8px;">Welcome to PrintFlow, ${safeOwner}!</h2>
      <p style="color:#334155;font-size:14px;line-height:1.6;">
        Your shop <strong>${safeShop}</strong> has been registered on PrintFlow (${escapeHtml(params.plan)}).
      </p>
      <div style="background:#fff9ec;border:1px solid #f0e2ba;border-radius:12px;padding:16px;margin:16px 0;font-size:13px;">
        <div><strong>Shop ID:</strong> <code>${safeShopId}</code></div>
        <div><strong>Counter Code:</strong> <code>${safeCounter}</code></div>
        <div><strong>Customer Print Link:</strong> <a href="${portalUrl}">${portalUrl}</a></div>
      </div>
      <p style="color:#475569;font-size:13px;line-height:1.5;">
        ${
          params.requiresPayment
            ? "Complete your plan payment in the checkout step to activate your customer QR portal and dashboard."
            : "Your shop is ACTIVE! Open your dashboard to download your counter QR standee and connect the Windows Print Agent."
        }
      </p>
    </div>
  `;

  return sendEmailNotification({
    to: params.email,
    subject,
    html,
    text: `Welcome to PrintFlow, ${params.ownerName}! Shop: ${params.shopName} | Shop ID: ${params.shopId} | Counter Code: ${params.counterCode} | Portal: ${portalUrl}`,
  });
}

export async function notifyPlanInvoice(params: {
  email: string;
  ownerName: string;
  shopName: string;
  shopId: string;
  planName: string;
  amount: number;
  paymentId: string;
  couponCode?: string;
}) {
  const safeOwner = escapeHtml(params.ownerName);
  const safeShop = escapeHtml(params.shopName);
  const safePlan = escapeHtml(params.planName);
  const safePaymentId = escapeHtml(params.paymentId);
  const safeCoupon = params.couponCode ? escapeHtml(params.couponCode) : "";

  const subject = `PrintFlow Invoice & Plan Activated — ${params.planName} (₹${params.amount})`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #ece3d2;border-radius:16px;background:#fffdf8;">
      <h2 style="color:#10b981;margin:0 0 8px;">Plan Activated ✓</h2>
      <p style="color:#334155;font-size:14px;">
        Hi ${safeOwner}, your PrintFlow subscription for <strong>${safeShop}</strong> is now active.
      </p>
      <div style="background:#fff9ec;border:1px solid #f0e2ba;border-radius:12px;padding:16px;margin:16px 0;font-size:13px;line-height:1.8;">
        <div><strong>Shop ID:</strong> <code>${escapeHtml(params.shopId)}</code></div>
        <div><strong>Plan:</strong> ${safePlan}</div>
        <div><strong>Amount Paid:</strong> ₹${params.amount.toFixed(2)}</div>
        ${safeCoupon ? `<div><strong>Coupon Applied:</strong> ${safeCoupon}</div>` : ""}
        <div><strong>Payment ID:</strong> <code>${safePaymentId}</code></div>
      </div>
      <p style="color:#64748b;font-size:12px;">
        Thank you for choosing PrintFlow. Customer printouts paid via your own Razorpay keys settle directly into your merchant account with 0% commission.
      </p>
    </div>
  `;

  return sendEmailNotification({
    to: params.email,
    subject,
    html,
    text: `PrintFlow Plan Activated for ${params.shopName} (${params.shopId}). Plan: ${params.planName}, Paid: INR ${params.amount.toFixed(2)}, Payment ID: ${params.paymentId}`,
  });
}

export async function notifyPasswordResetOtp(params: {
  email: string;
  otpCode: string;
}) {
  const safeOtp = escapeHtml(params.otpCode);
  const subject = `PrintFlow Password Reset Code: ${params.otpCode}`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #ece3d2;border-radius:16px;background:#fffdf8;">
      <h2 style="color:#ff2e63;margin:0 0 8px;">Password Reset OTP</h2>
      <p style="color:#334155;font-size:14px;line-height:1.6;">
        Use the 6-digit code below to reset your PrintFlow shopkeeper password. This code expires in <strong>15 minutes</strong>.
      </p>
      <div style="background:#fff9ec;border:1px solid #f0e2ba;border-radius:12px;padding:18px;margin:16px 0;text-align:center;font-size:28px;font-weight:bold;letter-spacing:6px;color:#0f172a;">
        <code>${safeOtp}</code>
      </div>
      <p style="color:#64748b;font-size:12px;">
        If you did not request a password reset, you can safely ignore this email.
      </p>
    </div>
  `;

  return sendEmailNotification({
    to: params.email,
    subject,
    html,
    text: `Your PrintFlow password reset OTP is ${params.otpCode} (valid for 15 minutes).`,
  });
}

export async function notifyPrintCompleted(params: {
  customerPhone?: string;
  shopName: string;
  jobId: string;
  fileName: string;
  totalAmount: number;
}) {
  if (!params.customerPhone?.trim()) return null;
  const message = `PrintFlow Alert (${params.shopName}): Your print job #${params.jobId} ("${params.fileName}", ₹${params.totalAmount.toFixed(
    2
  )}) is PRINTED and ready for pickup at the counter. Your temporary file has been auto-deleted for privacy.`;

  return sendWhatsAppNotification({
    phone: params.customerPhone,
    message,
  });
}
