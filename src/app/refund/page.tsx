import { LegalShell } from "@/components/LegalShell";

export default function RefundPolicyPage() {
  return (
    <LegalShell
      title="Cancellation & Refund Policy"
      subtitle="Last updated: 2026 • PrintFlow SaaS & Counter Print Orders"
    >
      <section className="space-y-2">
        <h2 className="font-black text-base text-[#111114]">1. SaaS Software Subscriptions (Shopkeepers)</h2>
        <p>
          PrintFlow offers a free trial (`FREE_TRIAL`) so shop owners can test the printer agent and QR flow on their own hardware before purchasing a paid plan (`₹49 / ₹249 / ₹499 / ₹1,499`).
        </p>
        <p>
          If a paid plan experiences an unresolved technical failure preventing service activation within 7 days of purchase, contact our support desk for a full review and refund to your original payment method within 5–7 business days.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-black text-base text-[#111114]">2. End-User Print Orders</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Customers may cancel any pending order and purge their file directly from the status screen **before printing starts**.</li>
          <li>Once physical printing starts or completes at the shop counter, orders are non-cancellable. If a hardware malfunction (e.g. paper jam or empty toner) causes a failed print after payment, the shopkeeper provides an immediate reprint or cash/UPI refund directly at the counter.</li>
        </ul>
      </section>
    </LegalShell>
  );
}
