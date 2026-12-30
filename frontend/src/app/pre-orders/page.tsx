"use client";

import React, { useEffect, useState } from "react";
import { Calendar, CheckCircle2, CreditCard, Sparkles } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import { apiFetch } from "@/lib/api";
import type { Product } from "@/lib/types";

const RAZORPAY_ENABLED = process.env.NEXT_PUBLIC_RAZORPAY_ENABLED === "true";

export default function PreOrdersPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ products: Product[] }>("/products?preorder=true")
      .then((d) => setProducts(d.products || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      {/* Hero Banner */}
      <section className="bg-[#45151d] text-white py-16 px-6 lg:px-12">
        <div className="max-w-[1440px] mx-auto">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#c79a52]/20 border border-[#c79a52]/40 text-[#e7cda0] text-[10px] uppercase tracking-[1.8px] mb-4">
            <Sparkles size={12} /> Made-to-Order &amp; Limited Looms
          </span>
          <h1 className="font-serif-display text-5xl sm:text-6xl font-medium">
            Pre-Order <em className="text-[#e7cda0]">Collection</em>
          </h1>
          <p className="mt-4 max-w-2xl font-serif-display text-xl text-white/75 leading-relaxed">
            {RAZORPAY_ENABLED
              ? "Reserve exclusive weaves before they sell out. Full online payment secures your made-to-order piece with clear dispatch dates and milestone status updates."
              : "Explore exclusive made-to-order weaves. Pre-order reservations are temporarily paused while online payments are unavailable."}
          </p>

          {!RAZORPAY_ENABLED && (
            <p className="mt-5 max-w-2xl rounded-xl border border-amber-200 bg-amber-50/10 p-4 text-sm text-amber-100">
              Pre-order checkout is paused for now. Contact us on WhatsApp for product enquiries.
            </p>
          )}

          <div className="mt-10 grid sm:grid-cols-3 gap-5 max-w-4xl">
            {[
              { icon: CreditCard, title: "Full Online Payment", desc: "Pay securely via Razorpay UPI, cards, or net banking to reserve your piece." },
              { icon: Calendar, title: "Clear Dispatch Dates", desc: "Estimated dispatch date is shown on each product & order confirmation." },
              { icon: CheckCircle2, title: "Status Updates", desc: "Receive email updates as your piece moves from loom to doorstep." },
            ].filter(({ title }) => RAZORPAY_ENABLED || title !== "Full Online Payment").map(({ icon: Icon, title, desc }) => (
              <div key={title} className="bg-white/6 border border-white/15 rounded-2xl p-5">
                <Icon size={20} className="text-[#e7cda0] mb-3" />
                <h3 className="font-serif-display text-xl text-white">{title}</h3>
                <p className="text-xs text-white/70 mt-1">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pre-order grid */}
      <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-16">
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="aspect-[3/4] rounded-xl bg-[#eee7dc] animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <p className="text-center text-sm text-[#756e67] py-16">
            New pre-order drops are opening soon. Check back shortly!
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {products.map((product) => (
              <div key={product.id} className="bg-white p-4 rounded-2xl border border-[#e8e2d8]">
                <ProductCard product={product} />
                <div className="mt-4 pt-3 border-t border-[#f0ece5] flex items-center justify-between text-xs">
                  <span className="text-[#756e67]">
                    Est. Dispatch: <strong className="text-[#45151d]">{product.preorder_dispatch_date || "TBA"}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-medium">
                    {RAZORPAY_ENABLED ? "Pre-Order · Full Payment" : "Pre-Order · Checkout Paused"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
