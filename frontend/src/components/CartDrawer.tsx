"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useApp } from "@/lib/context";
import { buildWhatsAppLink, formatINR } from "@/lib/format";

export default function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateQty,
    removeFromCart,
    cartSubtotal,
  } = useApp();

  useEffect(() => {
    if (!cartOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [cartOpen]);

  if (!cartOpen) return null;

  return (
    <div className="fixed inset-0 z-[90] flex justify-end">
      <div
        className="absolute inset-0 bg-[#2c2724]/40 backdrop-blur-[2px]"
        onClick={() => setCartOpen(false)}
      />
      <aside className="relative w-full max-w-md bg-[#fbfaf7] h-full shadow-2xl flex flex-col border-l border-[#e8e2d8]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#e8e2d8] flex items-center justify-between">
          <div>
            <p className="text-[9px] uppercase tracking-[2.4px] text-[#756e67]">Your Bag</p>
            <h2 className="font-serif-display text-2xl text-[#2c2724]">
              Shopping Edit ({cart.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            onClick={() => setCartOpen(false)}
            aria-label="Close bag"
            className="p-2 rounded-full hover:bg-[#f6f3ec] text-[#2c2724]"
          >
            <X size={20} />
          </button>
        </div>

        {/* Free shipping indicator */}
        <div className="px-6 py-2.5 bg-[#f6f3ec] text-[11px] text-[#45151d] border-b border-[#e8e2d8]">
          {cartSubtotal >= 3999 ? (
            <span>✨ Complimentary shipping unlocked! Est. delivery 7–10 days.</span>
          ) : (
            <span>
              Add <strong>{formatINR(3999 - cartSubtotal)}</strong> more for complimentary shipping across India.
            </span>
          )}
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag size={40} className="text-[#c79a52]/60 mb-4" />
              <p className="font-serif-display text-2xl text-[#2c2724]">Your bag is empty</p>
              <p className="text-xs text-[#756e67] mt-1 mb-6">
                Discover our handpicked sarees, dresses &amp; festive frocks.
              </p>
              <Link
                href="/shop"
                onClick={() => setCartOpen(false)}
                className="px-6 py-2.5 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.5px]"
              >
                Explore Collection
              </Link>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.key}
                className="flex gap-3.5 pb-4 border-b border-[#e8e2d8]"
              >
                <Link
                  href={`/product/${item.slug}`}
                  onClick={() => setCartOpen(false)}
                  className="w-20 h-28 rounded-lg overflow-hidden bg-[#eee7dc] shrink-0"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </Link>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/product/${item.slug}`}
                      onClick={() => setCartOpen(false)}
                      className="font-serif-display text-[17px] leading-tight text-[#2c2724] hover:text-[#79152a]"
                    >
                      {item.name}
                    </Link>
                    <button
                      onClick={() => removeFromCart(item.key)}
                      aria-label="Remove item"
                      className="text-[#756e67] hover:text-rose-700 p-0.5"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <p className="text-[11px] text-[#756e67] mt-0.5">
                    {item.size} {item.color ? `· ${item.color}` : ""}
                  </p>
                  {item.is_preorder && (
                    <div className="mt-1.5">
                      <span className="inline-block text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                        Pre-Order · Full Pay · Dispatch ~{item.preorder_dispatch_date || "TBA"}
                      </span>
                    </div>
                  )}
                  <div className="mt-2.5 flex items-center justify-between">
                    <div className="flex items-center border border-[#ddd5ca] rounded-full">
                      <button
                        onClick={() => updateQty(item.key, item.quantity - 1)}
                        className="p-1.5 text-[#514943] hover:text-[#79152a]"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="text-xs w-6 text-center">{item.quantity}</span>
                      <button
                        onClick={() => updateQty(item.key, item.quantity + 1)}
                        className="p-1.5 text-[#514943] hover:text-[#79152a]"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                    <strong className="text-sm text-[#2c2724]">
                      {formatINR(item.unit_price * item.quantity)}
                    </strong>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className="p-6 border-t border-[#e8e2d8] bg-white space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-[#756e67]">Order Total</span>
              <strong className="text-[#2c2724]">{formatINR(cartSubtotal)}</strong>
            </div>
            <p className="text-[11px] text-[#756e67]">
              Shipping calculated at checkout. Est. delivery 7–10 days.
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Link
                href="/cart"
                onClick={() => setCartOpen(false)}
                className="h-11 rounded-full border border-[#cfc5b9] text-[#45151d] text-[10px] uppercase tracking-[1.4px] flex items-center justify-center hover:border-[#45151d] transition-colors"
              >
                View Bag
              </Link>
              <Link
                href="/checkout"
                onClick={() => setCartOpen(false)}
                className="h-11 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.4px] flex items-center justify-center hover:bg-[#79152a] transition-colors"
              >
                Checkout
              </Link>
            </div>
            <a
              href={buildWhatsAppLink(
                [
                  "Hi House of Midhuna, I would like to place an order:",
                  ...cart.map(
                    (i, idx) =>
                      `${idx + 1}. ${i.name} (${i.sku}) | Size: ${i.size}${i.color ? ` | Colour: ${i.color}` : ""} | Qty: ${i.quantity} — ${formatINR(i.unit_price * i.quantity)}`
                  ),
                  `Total: ${formatINR(cartSubtotal)} (plus shipping if applicable)`,
                ].join("\n")
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-10 rounded-full bg-[#247a5a] text-white text-[10px] uppercase tracking-[1.4px] flex items-center justify-center gap-1.5 hover:bg-[#1d664a] transition-colors"
            >
              <MessageCircle size={14} /> Order &amp; Pay via WhatsApp
            </a>
          </div>
        )}
      </aside>
    </div>
  );
}
