"use client";

import React from "react";
import Link from "next/link";
import { buildWhatsAppLink } from "@/lib/format";

export default function Footer() {
  return (
    <footer
      id="contact"
      className="bg-[#501422] text-[#fff8e9] text-center py-16 px-[6%] space-y-5"
    >
      <h2 className="font-serif-display text-[clamp(40px,4vw,68px)] leading-none font-medium text-[#fff8e9]">
        Get in touch
      </h2>
      <p className="text-[16px] text-[#fff8e9]/90 max-w-xl mx-auto">
        For styling, sizing, returns or order updates, contact Varshitha.
      </p>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8 text-[15px]">
        <a
          href="mailto:varshitha@houseofmidhuna.com"
          className="underline underline-offset-4 hover:text-[#efd296] transition-colors"
        >
          varshitha@houseofmidhuna.com
        </a>
        <a
          href={buildWhatsAppLink("Hi House of Midhuna!")}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4 hover:text-[#efd296] transition-colors"
        >
          WhatsApp ↗
        </a>
      </div>
      <p className="text-[14px] text-[#fff8e9]/80 max-w-2xl mx-auto">
        Delivery across India in 10–15 days for ready stock. Confirm pre-order dates before payment.
      </p>
      <div className="flex flex-wrap justify-center gap-5 pt-2 text-[11px] uppercase tracking-[1.8px] text-[#fff8e9]/70">
        <Link href="/shop" className="hover:text-[#efd296]">Shop All</Link>
        <Link href="/pre-orders" className="hover:text-[#efd296]">Pre-Orders</Link>
        <Link href="/track-order" className="hover:text-[#efd296]">Track Order</Link>
        <Link href="/support" className="hover:text-[#efd296]">FAQ &amp; Support</Link>
        <Link href="/policies/privacy-policy" className="hover:text-[#efd296]">Privacy</Link>
        <Link href="/policies/return-exchange-refund-policy" className="hover:text-[#efd296]">Exchanges</Link>
      </div>
      <small className="block pt-6 text-[11px] uppercase tracking-[2.4px] text-[#efd296]/80">
        © {new Date().getFullYear()} House of Midhuna
      </small>
    </footer>
  );
}
