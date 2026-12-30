"use client";

import React from "react";
import { MessageCircle } from "lucide-react";
import { apiFetch, trackEvent } from "@/lib/api";
import { buildWhatsAppLink } from "@/lib/format";

export default function FloatingWhatsApp() {
  const url = buildWhatsAppLink(
    "Hi House of Midhuna, I have a question about your collection and ordering."
  );

  const handleClick = () => {
    trackEvent("whatsapp_click", { path: "floating_button" });
    apiFetch("/whatsapp/lead", {
      method: "POST",
      body: JSON.stringify({
        message: "Clicked floating WhatsApp help button",
      }),
    }).catch(() => {});
  };

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      aria-label="Chat on WhatsApp"
      className="fixed bottom-5 right-5 z-40 h-12 px-5 rounded-full bg-[#247a5a] text-white shadow-[0_10px_28px_rgba(36,122,90,0.34)] flex items-center gap-2 text-[10px] uppercase tracking-[1.3px] font-medium hover:bg-[#1d664a] transition-colors animate-soft-pulse"
    >
      <MessageCircle size={17} />
      <span>WhatsApp</span>
    </a>
  );
}
