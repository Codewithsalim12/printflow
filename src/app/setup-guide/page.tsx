import Link from "next/link";
import { LegalShell } from "@/components/LegalShell";

export default function SetupGuidePage() {
  return (
    <LegalShell
      title="8-Step Shop & Razorpay Setup Guide"
      subtitle="Go live with QR self-service printing and 0% commission direct Razorpay payouts in 5 minutes"
    >
      <section className="space-y-3">
        <h2 className="text-lg font-black text-[#111114]">
          Part 1: Connect Your Shop Printer (Windows Agent Setup)
        </h2>
        <ol className="list-decimal pl-5 space-y-2">
          <li>
            <strong>Register Your Shop:</strong> Go to{" "}
            <Link href="/signup" className="text-[#ff2e63] font-bold hover:underline">
              /signup
            </Link>{" "}
            and fill in your shop name, mobile number, UPI ID, and initial B&amp;W / Colour rates.
          </li>
          <li>
            <strong>Open Shopkeeper Dashboard:</strong> Log in at{" "}
            <Link href="/login" className="text-[#ff2e63] font-bold hover:underline">
              /login
            </Link>{" "}
            to view your Shop ID, Counter Code, and live print queue.
          </li>
          <li>
            <strong>Download PrintFlow Windows Agent:</strong> Click <strong>Download Agent (.zip)</strong> in your dashboard header.
          </li>
          <li>
            <strong>Extract &amp; Launch:</strong> Unzip the folder on your counter Windows PC (works with any USB printer—no Wi-Fi printer needed) and start the agent.
          </li>
          <li>
            <strong>Paste Agent Pairing Token:</strong> Copy your pairing token from the dashboard and link it once. Your connected printers automatically sync to Settings.
          </li>
          <li>
            <strong>Set Default B&amp;W &amp; Colour Printers:</strong> In <strong>Dashboard → Rates &amp; Payment Settings</strong>, assign your laser printer to B&amp;W and your inkjet/colour printer to Colour.
          </li>
          <li>
            <strong>Download &amp; Print Counter QR Standee:</strong> Click <strong>QR PNG / SVG</strong> or <strong>Print Counter Poster Standee</strong> and stick it on your counter.
          </li>
          <li>
            <strong>Test with 1 Scan:</strong> Scan the QR code with your own phone, upload a PDF or image, and watch it print automatically!
          </li>
        </ol>
      </section>

      <section className="space-y-3 pt-4 border-t border-[#ece3d2]">
        <h2 className="text-lg font-black text-[#111114]">
          Part 2: Optional Online Payment Setup (0% Commission Direct to Your Bank)
        </h2>
        <p>
          You can accept <strong>Counter Cash / Shop UPI QR</strong> with zero setup. If you also want automated online UPI &amp; card payments that settle directly into your own bank account:
        </p>
        <ol className="list-decimal pl-5 space-y-2">
          <li>
            Create a free account on <strong>Razorpay</strong> (works for individuals &amp; small cyber cafes using <strong>Unregistered Business</strong> with just PAN + savings bank account).
          </li>
          <li>Complete Razorpay KYC verification inside your Razorpay Dashboard.</li>
          <li>
            In Razorpay Dashboard, open <strong>Account &amp; Settings → API Keys → Generate Live Key</strong>.
          </li>
          <li>
            Copy your <strong>Key ID</strong> (<code>rzp_live_...</code>) and <strong>Key Secret</strong>.
          </li>
          <li>
            Paste them into <strong>PrintFlow Dashboard → Rates &amp; Payment Settings → Your Razorpay Payment Gateway</strong> and click Save.
          </li>
          <li>
            (Optional) Configure webhook URL <code>/api/webhooks/razorpay</code> in Razorpay for instant backup payment confirmation.
          </li>
        </ol>
      </section>

      <div className="pt-4 flex flex-wrap gap-3">
        <Link
          href="/signup"
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-xs shadow"
        >
          Register Your Shop Now →
        </Link>
        <Link
          href="/print/sharma-cyber-cafe"
          className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-800 font-bold text-xs"
        >
          Try Live Customer Portal Demo
        </Link>
      </div>
    </LegalShell>
  );
}
