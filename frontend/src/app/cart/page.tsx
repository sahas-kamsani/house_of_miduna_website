"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from "lucide-react";
import { useApp } from "@/lib/context";
import { apiFetch } from "@/lib/api";
import { formatINR } from "@/lib/format";

export default function CartPage() {
  const {
    cart,
    cartSubtotal,
    updateQty,
    updatePaymentMode,
    removeFromCart,
    couponCode,
    setCouponCode,
    toast,
  } = useApp();

  const [codeInput, setCodeInput] = useState(couponCode);
  const [discount, setDiscount] = useState(0);
  const [couponMsg, setCouponMsg] = useState("");

  const hasPreorder = cart.some((i) => i.is_preorder);
  const shipping = cartSubtotal >= 3999 ? 0 : cart.length > 0 ? 99 : 0;

  const applyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ valid: boolean; discount_amount: number; coupon: { code: string } }>(
        "/coupons/validate",
        {
          method: "POST",
          body: JSON.stringify({ code: codeInput, subtotal: cartSubtotal, has_preorder: hasPreorder }),
        }
      );
      setCouponCode(res.coupon.code);
      setDiscount(res.discount_amount);
      setCouponMsg(`Applied ${res.coupon.code} — saved ${formatINR(res.discount_amount)}!`);
      toast(`Coupon ${res.coupon.code} applied`);
    } catch (err: any) {
      setDiscount(0);
      setCouponMsg(err.message);
      toast(err.message, "error");
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center">
        <ShoppingBag size={48} className="mx-auto text-[#c79a52]/70 mb-4" />
        <h1 className="font-serif-display text-4xl mb-2">Your shopping bag is empty</h1>
        <p className="text-sm text-[#756e67] mb-8">Explore our handcrafted sarees, dresses &amp; festive frocks.</p>
        <Link href="/shop" className="inline-flex items-center gap-2 h-12 px-8 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.6px]">
          Browse Collection <ArrowRight size={14} />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1300px] mx-auto px-6 lg:px-10 py-12">
      <h1 className="font-serif-display text-4xl sm:text-5xl mb-8">Shopping Bag</h1>
      <div className="grid lg:grid-cols-12 gap-10">
        <div className="lg:col-span-8 space-y-4">
          {cart.map((item) => (
            <div key={item.key} className="bg-white border border-[#e8e2d8] rounded-2xl p-4 sm:p-5 flex gap-4 sm:gap-6">
              <Link href={`/product/${item.slug}`} className="w-24 sm:w-28 aspect-[3/4] rounded-xl overflow-hidden bg-[#eee7dc] shrink-0">
                <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
              </Link>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link href={`/product/${item.slug}`} className="font-serif-display text-xl text-[#2c2724] hover:text-[#79152a]">
                      {item.name}
                    </Link>
                    <p className="text-xs text-[#756e67] mt-0.5">
                      {item.sku} · {item.size} {item.color ? `· ${item.color}` : ""}
                    </p>
                  </div>
                  <button onClick={() => removeFromCart(item.key)} className="text-[#756e67] hover:text-rose-700 p-1">
                    <Trash2 size={16} />
                  </button>
                </div>

                {item.is_preorder && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">
                      Pre-Order · Est. Dispatch {item.preorder_dispatch_date || "TBA"}
                    </span>
                    <button
                      onClick={() => updatePaymentMode(item.key, "advance")}
                      className={`text-[11px] px-2.5 py-1 rounded-lg border ${item.payment_mode === "advance" ? "border-[#79152a] text-[#79152a] bg-[#79152a]/5 font-medium" : "border-[#ddd5ca] text-[#756e67]"}`}
                    >
                      {item.preorder_advance_percent}% Advance
                    </button>
                    <button
                      onClick={() => updatePaymentMode(item.key, "full")}
                      className={`text-[11px] px-2.5 py-1 rounded-lg border ${item.payment_mode === "full" ? "border-[#79152a] text-[#79152a] bg-[#79152a]/5 font-medium" : "border-[#ddd5ca] text-[#756e67]"}`}
                    >
                      Full Payment
                    </button>
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-center border border-[#ddd5ca] rounded-full">
                    <button onClick={() => updateQty(item.key, item.quantity - 1)} className="p-2"><Minus size={13} /></button>
                    <span className="w-8 text-center text-sm">{item.quantity}</span>
                    <button onClick={() => updateQty(item.key, item.quantity + 1)} className="p-2"><Plus size={13} /></button>
                  </div>
                  <strong className="text-base text-[#45151d]">{formatINR(item.unit_price * item.quantity)}</strong>
                </div>
              </div>
            </div>
          ))}
        </div>

        <aside className="lg:col-span-4 bg-[#f6f3ec] border border-[#e8e2d8] rounded-2xl p-6 h-fit space-y-5">
          <h2 className="font-serif-display text-2xl">Order Summary</h2>

          <form onSubmit={applyCoupon} className="flex gap-2">
            <div className="flex-1 flex items-center bg-white border border-[#ddd5ca] rounded-full px-3.5 h-10">
              <Tag size={14} className="text-[#756e67] mr-2" />
              <input
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="MIDHUNA10"
                className="flex-1 bg-transparent text-xs uppercase focus:outline-none"
              />
            </div>
            <button type="submit" className="px-4 h-10 rounded-full border border-[#45151d] text-[#45151d] text-[10px] uppercase tracking-wider hover:bg-[#45151d] hover:text-white">
              Apply
            </button>
          </form>
          {couponMsg && <p className="text-xs text-[#79152a]">{couponMsg}</p>}

          <div className="space-y-2.5 text-sm border-t border-[#e8e2d8] pt-4">
            <div className="flex justify-between"><span className="text-[#756e67]">Subtotal</span><span>{formatINR(cartSubtotal)}</span></div>
            {discount > 0 && <div className="flex justify-between text-emerald-700"><span>Coupon Discount</span><span>-{formatINR(discount)}</span></div>}
            <div className="flex justify-between"><span className="text-[#756e67]">Est. Shipping</span><span>{shipping === 0 ? "FREE" : formatINR(shipping)}</span></div>
            <div className="flex justify-between font-semibold text-base border-t border-[#e8e2d8] pt-3">
              <span>Total</span><span>{formatINR(Math.max(0, cartSubtotal - discount + shipping))}</span>
            </div>
          </div>

          <p className="text-[11px] text-[#756e67]">
            Estimated delivery: <strong>10–15 business days</strong> across India.
          </p>

          <Link href="/checkout" className="w-full h-12 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.6px] flex items-center justify-center gap-2 hover:bg-[#79152a]">
            Proceed to Checkout <ArrowRight size={14} />
          </Link>
        </aside>
      </div>
    </div>
  );
}
