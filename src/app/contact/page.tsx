"use client";

import React, { useState } from "react";
import { LegalShell } from "@/components/LegalShell";
import { CheckCircle2, Mail, Phone, Send, Clock } from "lucide-react";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError("Please enter a valid 10-digit Indian mobile/WhatsApp number.");
      return;
    }
    if (!name.trim() || !message.trim()) {
      setError("Please fill in your name and message.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "CONTACT_MESSAGE",
          name: name.trim(),
          phone: cleanPhone,
          email: email.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send message.");
        return;
      }
      setSubmitted(true);
      setName("");
      setPhone("");
      setEmail("");
      setMessage("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LegalShell
      title="Contact & Support"
      subtitle="PrintFlow Helpdesk • Shop Onboarding, Billing & Technical Support"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Have questions about setting up your printer, connecting Razorpay keys, white-label pricing, or billing? Send us a message directly below.
          </p>

          <div className="space-y-3 bg-[#fff9ec] border border-[#ece3d2] rounded-2xl p-4 text-xs">
            <div className="flex items-center gap-2.5 font-bold text-[#111114]">
              <Mail className="w-4 h-4 text-[#ff2e63]" />
              <span>support@printflow.in</span>
            </div>
            <div className="flex items-center gap-2.5 font-bold text-[#111114]">
              <Phone className="w-4 h-4 text-emerald-600" />
              <span>+91 98765 43210 (WhatsApp / Call)</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-600 font-medium">
              <Clock className="w-4 h-4 text-slate-500" />
              <span>Mon–Sat • 9:00 AM – 7:00 PM IST</span>
            </div>
          </div>
        </div>

        <div>
          {submitted ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <div className="font-black text-sm text-emerald-900">Message Received!</div>
              <p className="text-xs text-emerald-800">
                Thank you for reaching out. Our team will respond shortly.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              {error && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                  {error}
                </div>
              )}
              <input
                type="text"
                required
                placeholder="Full Name *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
              />
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                pattern="[6-9][0-9]{9}"
                required
                placeholder="10-digit Mobile / WhatsApp Number *"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
              />
              <input
                type="email"
                placeholder="Email Address (Optional)"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
              />
              <textarea
                rows={4}
                required
                placeholder="How can we help you? *"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-bold bg-[#fffdf8] border border-[#d1d5db] rounded-xl focus:outline-none focus:border-[#ff2e63]"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#ff2e63] to-[#ff5722] text-white text-xs font-black flex items-center justify-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? "Sending..." : "Send Message Now"}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </LegalShell>
  );
}
