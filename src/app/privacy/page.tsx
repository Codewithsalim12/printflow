import { LegalShell } from "@/components/LegalShell";

export const dynamic = "force-dynamic";

export default function PrivacyPolicyPage() {
  const isWaitlistMode = process.env.WAITLIST_MODE?.trim().toLowerCase() === "true";

  return (
    <LegalShell
      title="Privacy Policy (DPDP Act 2023 Compliant)"
      subtitle="Last updated: 2026 • PrintFlow Automated Print Shop Platform"
    >
      <section className="space-y-2">
        <h2 className="font-black text-base text-[#111114]">1. Document Auto-Deletion Guarantee</h2>
        <p>
          Documents uploaded by end-users through a shop&apos;s QR portal are stored strictly in encrypted or temporary staging storage solely to transmit them to the shopkeeper&apos;s connected Windows Print Agent.
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>As soon as the print spooler confirms printing (<code>PRINTED</code>), the uploaded file and any temporary PDF password are permanently deleted from both cloud storage and the shop PC&apos;s temporary spool folder.</li>
          <li>Unpaid or abandoned uploads in <code>AWAITING_PAYMENT</code> status are automatically purged after <strong>10 minutes</strong> by PrintFlow&apos;s automated cleanup job.</li>
          <li>Users may also tap <strong>Cancel Order &amp; Delete File Immediately</strong> before printing begins to erase their file at once.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-black text-base text-[#111114]">2. Information We Collect</h2>
        <p>
          For waitlist signups, we collect only your email address to notify you when public onboarding opens. For shopkeepers registering on PrintFlow, we store shop name, owner name, email, phone/WhatsApp number, optional UPI VPA, encrypted Razorpay gateway credentials (AES-256-GCM at rest), explicit consent timestamps, and subscription billing metadata. We never store customer card numbers, CVVs, or UPI PINs.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-black text-base text-[#111114]">3. Grievance &amp; Data Requests</h2>
        <p>
          Under India&apos;s Digital Personal Data Protection (DPDP) Act 2023, shop owners or end-users may request account closure or data deletion by emailing{" "}
          <a href="mailto:support@printflow.in" className="text-[#ff2e63] font-bold underline">
            support@printflow.in
          </a>
          {!isWaitlistMode && (
            <>
              {" "}or via our{" "}
              <a href="/contact" className="text-[#ff2e63] font-bold underline">
                Contact Us
              </a>{" "}
              page
            </>
          )}
          .
        </p>
      </section>
    </LegalShell>
  );
}
