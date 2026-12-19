import Link from "next/link";
import { LegalShell } from "@/components/LegalShell";

export default function SetupGuidePage() {
  return (
    <LegalShell
      title="Complete Shop & Razorpay Setup Guide"
      subtitle="Connect your Windows printer in 2 minutes and enable 0% commission direct Razorpay payouts"
    >
      {/* Part 1: Windows Agent */}
      <section className="space-y-3">
        <h2 className="text-lg font-black text-[#111114]">
          Part 1: Connect Your Shop Printer (Windows Agent Setup)
        </h2>
        <ol className="list-decimal pl-5 space-y-2">
          <li>
            <strong>Register Your Shop:</strong> Create your account at{" "}
            <Link href="/signup" className="text-[#ff2e63] font-bold hover:underline">
              /signup
            </Link>{" "}
            to get your Shop ID and Counter QR portal.
          </li>
          <li>
            <strong>Open QR &amp; Downloads in Dashboard:</strong> Log in at{" "}
            <Link href="/login" className="text-[#ff2e63] font-bold hover:underline">
              /login
            </Link>{" "}
            and open the <strong>QR &amp; Downloads</strong> sidebar tab.
          </li>
          <li>
            <strong>Download Agent (.zip):</strong> Click <strong>Download PrintFlow-Agent.zip</strong> (includes standalone <code>PrintFlow-Agent.exe</code> + your shop&apos;s pre-filled <code>config.json</code>; zero Node.js installation needed).
          </li>
          <li>
            <strong>Extract &amp; Double-Click Once:</strong> Extract into a permanent folder (e.g. <code>C:\PrintFlow-Agent</code>) and double-click <code>install-autostart.bat</code>. It starts silently and auto-runs on every PC restart.
          </li>
          <li>
            <strong>Assign Printers &amp; Print Poster:</strong> In <strong>Shop Settings</strong>, pick your Default B&amp;W &amp; Colour printers, then print your Counter QR Poster from <strong>QR &amp; Downloads</strong>.
          </li>
        </ol>
      </section>

      {/* Part 2: Razorpay Complete Walkthrough */}
      <section id="razorpay" className="space-y-4 pt-6 border-t border-[#ece3d2]">
        <h2 className="text-lg font-black text-[#111114]">
          Part 2: Razorpay Setup Guide (0% Commission Direct to Your Bank)
        </h2>

        <div className="p-4 rounded-2xl bg-[#fff9ec] border border-[#f0e2ba] text-xs space-y-1.5">
          <div className="font-black text-[#111114]">Prerequisites Checklist (Keep Ready):</div>
          <ul className="list-disc pl-5 space-y-1 text-slate-700">
            <li>PAN Card + Aadhaar-linked Mobile Number (for instant DigiLocker KYC)</li>
            <li>Savings or Current Bank Account Number + IFSC Code</li>
            <li>No GST certificate required — select <strong>Individual / Unregistered Business</strong></li>
          </ul>
        </div>

        <ol className="list-decimal pl-5 space-y-2">
          <li>
            <strong>Sign Up on Razorpay:</strong> Visit{" "}
            <a href="https://dashboard.razorpay.com/signup" target="_blank" rel="noreferrer" className="text-[#ff2e63] font-bold underline">
              dashboard.razorpay.com/signup
            </a>{" "}
            and select <strong>Individual</strong> (Unregistered Business).
          </li>
          <li>
            <strong>Enter Website &amp; Business Category:</strong> Choose <strong>Website</strong> and enter your PrintFlow site URL (e.g. <code>https://printflow.in</code>). Select category <strong>Printing / Photocopy Services</strong>.
          </li>
          <li>
            <strong>Complete DigiLocker KYC:</strong> Submit PAN + Bank Account + Aadhaar verification. <em>(Razorpay takes 1–3 business days to approve — keep your PrintFlow Payment Mode on <strong>Counter Cash Only</strong> meanwhile so your shop never stops.)</em>
          </li>
          <li>
            <strong>Switch to Live Mode:</strong> After KYC approval, toggle the top-left switch in Razorpay Dashboard from <em>Test Mode</em> to <strong>Live Mode</strong>.
          </li>
          <li>
            <strong>Generate Live API Keys:</strong> Go to <strong>Account &amp; Settings → API Keys → Generate Live Key</strong>. Copy both <strong>Key ID</strong> (must start with <code>rzp_live_</code>) and <strong>Key Secret</strong> immediately (Secret is shown only once).
          </li>
          <li>
            <strong>Paste &amp; Verify in PrintFlow:</strong> Open <strong>Dashboard → Payment Setup</strong>, select <strong>Online + Counter</strong> (or <strong>Online Only</strong>), paste your keys, click <strong>Verify Credentials</strong>, and save. Test with a ₹2 print from your phone!
          </li>
        </ol>
      </section>

      {/* Part 3: Troubleshooting FAQ */}
      <section className="space-y-3 pt-6 border-t border-[#ece3d2]">
        <h2 className="text-lg font-black text-[#111114]">Common Issues &amp; Fixes</h2>
        <div className="space-y-2 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <strong>1. API Keys / Live Mode missing in Razorpay?</strong> — Your KYC review (1–3 days) is still in progress. Use <em>Counter Cash Only</em> mode until approved.
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <strong>2. Customer payment fails or shows Test Mode?</strong> — Ensure your Key ID starts with <code>rzp_live_</code> (not <code>rzp_test_</code>).
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <strong>3. Lost your Key Secret?</strong> — In Razorpay Dashboard → API Keys, click <strong>Regenerate Live Key</strong> and paste the new pair into PrintFlow.
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <strong>4. Agent shows Offline?</strong> — Check that your shop PC is on, connected to internet, and <code>PrintFlow-Agent.exe</code> was started via <code>install-autostart.bat</code>.
          </div>
        </div>
      </section>

      <div className="pt-4 flex flex-wrap gap-3">
        <Link
          href="/dashboard"
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white font-black text-xs shadow"
        >
          Open Shop Dashboard →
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
