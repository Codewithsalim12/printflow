import { LegalShell } from "@/components/LegalShell";

export default function TermsPage() {
  return (
    <LegalShell
      title="Terms of Service"
      subtitle="Last updated: 2026 • PrintFlow Automated Print Shop Platform"
    >
      <section className="space-y-2">
        <h2 className="font-black text-base text-[#111114]">1. Platform Role</h2>
        <p>
          PrintFlow provides software infrastructure (cloud print queue, QR portal, and Windows Print Agent) enabling Cyber Cafés, Xerox centers, and stationery shops to automate self-service printing. PrintFlow is a technology platform and is not the seller of physical printouts.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-black text-base text-[#111114]">2. Shopkeeper Responsibilities</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Shopkeepers are solely responsible for configuring accurate per-page rates, physical printer readiness, paper/toner availability, and compliant payment credentials (UPI VPA / Razorpay keys).</li>
          <li>When a shop connects its own Razorpay merchant keys, all end-user print payments settle directly to that shopkeeper&apos;s Razorpay/bank account.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-black text-base text-[#111114]">3. Subscriptions &amp; Acceptable Use</h2>
        <p>
          Active subscriptions (`FREE_TRIAL`, `BASIC`, `STANDARD`, `PRO`, `LIFETIME`) grant access to automated queuing for the active shop. Uploading illegal, infringing, or malware-containing files is strictly prohibited.
        </p>
      </section>
    </LegalShell>
  );
}
