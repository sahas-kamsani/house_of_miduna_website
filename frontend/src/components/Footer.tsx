"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { INSTAGRAM_URL, SUPPORT_EMAIL, YOUTUBE_URL, buildWhatsAppLink } from "@/lib/format";

export default function Footer() {
  const [email, setEmail] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [motionOn, setMotionOn] = useState(true);

  useEffect(() => {
    try {
      setMotionOn(localStorage.getItem("hom-animations") !== "off");
    } catch {}
  }, []);

  const toggleMotion = () => {
    const next = !motionOn;
    setMotionOn(next);
    try {
      localStorage.setItem("hom-animations", next ? "on" : "off");
    } catch {}
    document.documentElement.classList.toggle("motion", next);
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>("/newsletter", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setStatusMsg(res.message);
      setEmail("");
    } catch (err: any) {
      setStatusMsg(err.message || "Subscription failed.");
    }
  };

  return (
    <footer className="bg-[#4a151c] text-white">
      <div className="max-w-[1440px] mx-auto px-6 lg:px-12 pt-16 pb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10">
        {/* Brand */}
        <div className="lg:col-span-2 max-w-sm">
          <img
            src="/images/logo.png"
            alt="House of Midhuna"
            className="h-24 w-auto object-contain rounded-xl bg-[#fbfaf7]/95 p-1.5 mb-3"
          />
          <p className="font-serif-display text-2xl text-white">House of Midhuna</p>
          <p className="mt-1 font-serif-display text-lg text-white/75 leading-snug">
            Dress Your Confidence.
            <br />
            Wear who you are — beautifully.
          </p>
          <form onSubmit={handleSubscribe} className="mt-5 flex items-center border-b border-white/40 max-w-xs">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Private previews — your email"
              className="flex-1 bg-transparent py-2 text-xs text-white placeholder:text-white/50 focus:outline-none"
            />
            <button type="submit" aria-label="Subscribe" className="p-2 text-white hover:text-[#c79a52]">
              <ArrowRight size={15} />
            </button>
          </form>
          {statusMsg && <p className="mt-1.5 text-xs text-[#e7cda0]">{statusMsg}</p>}
        </div>

        {/* Shop */}
        <div>
          <h3 className="text-[10px] uppercase tracking-[1.8px] text-[#c79a52] mb-4">Shop</h3>
          <ul className="space-y-2.5 font-serif-display text-[15px] text-white/75">
            <li><Link href="/#categories" className="hover:text-white">What we offer</Link></li>
            <li><Link href="/shop" className="hover:text-white">Featured collections</Link></li>
            <li><Link href="/pre-orders" className="hover:text-white">Pre-orders</Link></li>
            <li><Link href="/#lookbook" className="hover:text-white">Lookbook</Link></li>
          </ul>
        </div>

        {/* House */}
        <div>
          <h3 className="text-[10px] uppercase tracking-[1.8px] text-[#c79a52] mb-4">House</h3>
          <ul className="space-y-2.5 font-serif-display text-[15px] text-white/75">
            <li><Link href="/#about" className="hover:text-white">Our story</Link></li>
            <li><Link href="/#youtube" className="hover:text-white">On camera</Link></li>
            <li><Link href="/track-order" className="hover:text-white">Track order</Link></li>
            <li><Link href="/support" className="hover:text-white">Shipping &amp; FAQ</Link></li>
            <li><Link href="/policies/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
            <li><Link href="/policies/return-exchange-refund-policy" className="hover:text-white">Returns &amp; Refunds</Link></li>
          </ul>
        </div>

        {/* Say hello */}
        <div>
          <h3 className="text-[10px] uppercase tracking-[1.8px] text-[#c79a52] mb-4">Say hello</h3>
          <ul className="space-y-2.5 font-serif-display text-[15px] text-white/75">
            <li>
              <a href={buildWhatsAppLink("Hi House of Midhuna!")} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                WhatsApp +91 93980 62893
              </a>
            </li>
            <li>
              <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-white">
                {SUPPORT_EMAIL}
              </a>
            </li>
            <li>
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                Instagram
              </a>
            </li>
            <li>
              <a href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                YouTube
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/12">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-[10px] uppercase tracking-[1.3px] text-white/55">
          <span>© <span suppressHydrationWarning>{new Date().getFullYear()}</span> House of Midhuna. All rights reserved.</span>
          <button
            type="button"
            onClick={toggleMotion}
            className="px-3.5 py-1 rounded-full border border-white/25 text-white/75 hover:text-white hover:border-white/60 transition-colors"
          >
            {motionOn ? "Pause animations" : "Play animations"}
          </button>
        </div>
      </div>
    </footer>
  );
}
