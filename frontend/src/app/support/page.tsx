"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, Mail, MessageCircle, Phone } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/lib/context";
import { SUPPORT_EMAIL, buildWhatsAppLink } from "@/lib/format";
import type { FaqItem } from "@/lib/types";

export default function SupportPage() {
  const { toast } = useApp();
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", contact: "", message: "" });
  const [waAfterSubmit, setWaAfterSubmit] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [igHandle, setIgHandle] = useState("wardrobewins_3107");

  useEffect(() => {
    apiFetch<{ faqs: FaqItem[] }>("/faqs")
      .then((d) => {
        setFaqs(d.faqs || []);
        if (d.faqs?.[0]) setOpenFaq(d.faqs[0].id);
      })
      .catch(() => {});
    apiFetch<{ content: Record<string, any> }>("/content")
      .then((d) => {
        const raw = String(d.content?.instagram_handle || "")
          .replace(/^https?:\/\/(?:www\.|m\.)?instagram\.com\//i, "")
          .split("?")[0]
          .replace(/^\/+|\/+$/g, "")
          .replace(/^@+/, "");
        if (raw) setIgHandle(raw);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ whatsapp_url: string }>("/contact", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setWaAfterSubmit(res.whatsapp_url);
      setForm({ name: "", contact: "", message: "" });
      toast("Message received! Our team will respond shortly.");
    } catch (err: any) {
      toast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1320px] mx-auto px-6 lg:px-10 py-14 space-y-16">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto">
        <p className="text-[10px] uppercase tracking-[2.6px] text-[#756e67] mb-2">Help &amp; Concierge</p>
        <h1 className="font-serif-display text-5xl text-[#2c2724]">We&apos;re Here for You</h1>
        <p className="mt-3 font-serif-display text-xl text-[#6b645c]">
          Sizing advice, WhatsApp ordering, pre-order updates, returns or styling consultations.
        </p>
      </div>

      {/* Contact grid */}
      <div className="grid lg:grid-cols-12 gap-10">
        <form onSubmit={handleSubmit} className="lg:col-span-7 bg-white border border-[#e8e2d8] rounded-2xl p-8 space-y-4">
          <h2 className="font-serif-display text-3xl">Send Us a Message</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="text-[10px] uppercase tracking-wider text-[#756e67]">
              Name *
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full h-11 px-3.5 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]" />
            </label>
            <label className="text-[10px] uppercase tracking-wider text-[#756e67]">
              Email or WhatsApp *
              <input required value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} className="mt-1 w-full h-11 px-3.5 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]" />
            </label>
          </div>
          <label className="block text-[10px] uppercase tracking-wider text-[#756e67]">
            How can we help? *
            <textarea required rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="mt-1 w-full p-3.5 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]" />
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={submitting} className="h-11 px-7 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.6px] hover:bg-[#79152a]">
              {submitting ? "Sending..." : "Submit Enquiry"}
            </button>
            {waAfterSubmit && (
              <a href={waAfterSubmit} target="_blank" rel="noopener noreferrer" className="h-11 px-6 rounded-full bg-[#247a5a] text-white text-[10px] uppercase tracking-[1.4px] flex items-center gap-2">
                <MessageCircle size={14} /> Continue on WhatsApp
              </a>
            )}
          </div>
        </form>

        <aside className="lg:col-span-5 space-y-5">
          <div className="bg-[#f6f3ec] border border-[#e8e2d8] rounded-2xl p-6 space-y-4">
            <h3 className="font-serif-display text-2xl">Direct Channels</h3>
            <div className="space-y-3 text-sm">
              <a href={buildWhatsAppLink("Hi House of Midhuna, I need support.")} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-3 rounded-xl bg-white border border-[#e8e2d8] hover:border-[#247a5a]">
                <MessageCircle size={18} className="text-[#247a5a]" />
                <div><strong>WhatsApp Support</strong><p className="text-xs text-[#756e67]">+91 9398062893 (Quickest reply)</p></div>
              </a>
              <a href={`mailto:${SUPPORT_EMAIL}`} className="flex items-center gap-3 p-3 rounded-xl bg-white border border-[#e8e2d8] hover:border-[#79152a]">
                <Mail size={18} className="text-[#79152a]" />
                <div><strong>Email</strong><p className="text-xs text-[#756e67]">{SUPPORT_EMAIL}</p></div>
              </a>
              <a href={`https://www.instagram.com/${igHandle}/`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-3 rounded-xl bg-white border border-[#e8e2d8] hover:border-[#79152a]">
                <Phone size={18} className="text-[#c79a52]" />
                <div><strong>Instagram</strong><p className="text-xs text-[#756e67]">@{igHandle}</p></div>
              </a>
            </div>
          </div>

          <div className="bg-white border border-[#e8e2d8] rounded-2xl p-6">
            <h3 className="text-[10px] uppercase tracking-[2px] text-[#756e67] mb-3">Quick Policy Links</h3>
            <div className="flex flex-col gap-2 text-xs text-[#45151d]">
              <Link href="/track-order" className="hover:text-[#79152a] underline">Track Your Order →</Link>
              <Link href="/policies/shipping-policy" className="hover:text-[#79152a] underline">Shipping Policy (7–10 Days) →</Link>
              <Link href="/policies/return-exchange-refund-policy" className="hover:text-[#79152a] underline">Return, Exchange &amp; Refund Policy →</Link>
              <Link href="/policies/cancellation-policy" className="hover:text-[#79152a] underline">Cancellation Policy →</Link>
            </div>
          </div>
        </aside>
      </div>

      {/* FAQs */}
      <section className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <p className="text-[10px] uppercase tracking-[2.4px] text-[#756e67]">Answers</p>
          <h2 className="font-serif-display text-4xl">Frequently Asked Questions</h2>
        </div>
        <div className="divide-y divide-[#e8e2d8] border-y border-[#e8e2d8]">
          {faqs.map((f) => {
            const isOpen = openFaq === f.id;
            return (
              <div key={f.id} className="py-4">
                <button
                  onClick={() => setOpenFaq(isOpen ? null : f.id)}
                  className="w-full flex items-center justify-between gap-4 text-left"
                >
                  <span className="font-serif-display text-xl text-[#2c2724]">{f.question}</span>
                  <ChevronDown size={18} className={`text-[#756e67] transition-transform shrink-0 ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && <p className="mt-2.5 text-sm text-[#5e574f] leading-relaxed">{f.answer}</p>}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
