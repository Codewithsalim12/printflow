import Link from "next/link";
import { LegalShell } from "@/components/LegalShell";

export default function AboutPage() {
  return (
    <LegalShell
      title="About PrintFlow"
      subtitle="Zero-Commission QR Self-Service Print Automation Built for Indian Cyber Cafes & Copy Shops"
    >
      <section className="space-y-2">
        <h2 className="text-lg font-black text-[#111114]">Why We Built PrintFlow</h2>
        <p>
          Every day, lakhs of students and customers wait at cyber cafes just to send a PDF or Aadhaar photo over WhatsApp or a virus-prone USB pendrive. Shopkeepers waste hours downloading files, counting pages manually, and asking for ₹2–₹10 change.
        </p>
        <p>
          <strong>PrintFlow</strong> replaces that chaos with a clean 4-step self-service flow: <strong>Scan QR → Upload &amp; Preview → Pay → Auto-Print</strong>.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-black text-[#111114]">Our Core Commitments</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>0% Print Commission:</strong> Every rupee a customer pays goes directly to the shopkeeper via Counter Cash, Direct UPI, or their own Razorpay merchant account.
          </li>
          <li>
            <strong>Privacy by Design (DPDP Act 2023):</strong> Temporary customer PDFs and photos are automatically deleted immediately after printing—or within 10 minutes if left unpaid.
          </li>
          <li>
            <strong>Works With Any USB Printer:</strong> No expensive Wi-Fi printer required. Any printer connected to a Windows PC works via the lightweight PrintFlow Agent.
          </li>
          <li>
            <strong>Built-in Value Tools:</strong> Customers can crop/rotate/enhance photos, generate 4×6 passport photo sheets, and build print-ready resumes right from their phone browser without installing an app.
          </li>
        </ul>
      </section>

      <div className="pt-4 flex flex-wrap gap-3">
        <Link
          href="/signup"
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-xs shadow"
        >
          Start 2-Day Free Trial →
        </Link>
        <Link
          href="/contact"
          className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-800 font-bold text-xs"
        >
          Contact Support
        </Link>
      </div>
    </LegalShell>
  );
}
