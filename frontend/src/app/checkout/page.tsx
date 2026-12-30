"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, CreditCard, Lock, ShieldCheck, Smartphone, Truck } from "lucide-react";
import { apiFetch, getSessionId, getTrafficSource, trackEvent } from "@/lib/api";
import { useApp } from "@/lib/context";
import { formatINR } from "@/lib/format";
import type { Address, Order } from "@/lib/types";

const RAZORPAY_ENABLED = process.env.NEXT_PUBLIC_RAZORPAY_ENABLED === "true";

export default function CheckoutPage() {
  const { cart, couponCode, setCouponCode, clearCart, user, toast } = useApp();

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("500033");
  const [notes, setNotes] = useState("");
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);

  const [paymentMethod, setPaymentMethod] = useState<
    "razorpay_upi" | "razorpay_card" | "razorpay_netbanking" | "cod"
  >(RAZORPAY_ENABLED ? "razorpay_upi" : "cod");
  const [couponInput, setCouponInput] = useState(couponCode);

  const [quote, setQuote] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);

  // Payment simulation modal for Razorpay demo mode
  const [pendingOrder, setPendingOrder] = useState<{
    order: Order;
    payable_now: number;
    payment: any;
  } | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const hasPreorderItems = cart.some((item) => item.is_preorder);

  useEffect(() => {
    trackEvent("checkout_start");
    if (user) {
      setEmail(user.email);
      setFullName(user.full_name);
      if (user.phone) setPhone(user.phone);
      apiFetch<{ addresses: Address[] }>("/auth/addresses")
        .then((d) => {
          setSavedAddresses(d.addresses || []);
          const def = d.addresses.find((a) => a.is_default) || d.addresses[0];
          if (def) fillAddress(def);
        })
        .catch(() => {});
    }
  }, [user]);

  const fillAddress = (addr: Address) => {
    setFullName(addr.full_name);
    setPhone(addr.phone);
    setLine1(addr.line1);
    setLine2(addr.line2 || "");
    setCity(addr.city);
    setStateName(addr.state);
    setPincode(addr.pincode);
  };

  useEffect(() => {
    if (cart.length === 0) return;
    apiFetch("/orders/quote", {
      method: "POST",
      body: JSON.stringify({
        items: cart.map((i) => ({
          product_id: i.product_id,
          variant_id: i.variant_id,
          quantity: i.quantity,
          payment_mode: i.payment_mode,
        })),
        pincode: pincode.length === 6 ? pincode : "500033",
        coupon_code: couponCode,
        payment_method: paymentMethod,
      }),
    })
      .then(setQuote)
      .catch(() => {});
  }, [cart, pincode, couponCode, paymentMethod]);

  const loadRazorpayScript = (): Promise<boolean> =>
    new Promise((resolve) => {
      if ((window as any).Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const openLiveRazorpay = async (res: { order: Order; payable_now: number; payment: any }) => {
    const loaded = await loadRazorpayScript();
    if (!loaded || !(window as any).Razorpay) {
      toast("Unable to load Razorpay Checkout. Please check your internet connection.", "error");
      return;
    }

    const rzp = new (window as any).Razorpay({
      key: res.payment.key_id,
      amount: res.payment.amount_paise,
      currency: res.payment.currency || "INR",
      name: "House of Midhuna",
      description: `Order ${res.order.order_number}`,
      image: "/images/logo.png",
      order_id: res.payment.razorpay_order_id,
      prefill: {
        name: fullName,
        email,
        contact: phone,
      },
      notes: {
        order_number: res.order.order_number,
      },
      theme: {
        color: "#45151d",
      },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        try {
          const verified = await apiFetch<{ order: Order }>(
            `/orders/${res.order.order_number}/verify-payment`,
            {
              method: "POST",
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                session_id: getSessionId(),
                traffic_source: getTrafficSource(),
              }),
            }
          );
          setConfirmedOrder(verified.order);
          clearCart();
          toast("Payment verified & order confirmed!");
        } catch (err: any) {
          toast(
            err.message || "Payment received — confirmation is syncing. Please check Track Order shortly.",
            "error"
          );
        }
      },
      modal: {
        ondismiss: () => {
          toast(`Payment cancelled. Order ${res.order.order_number} is saved as pending payment.`, "info");
        },
      },
    });
    rzp.on("payment.failed", (resp: any) => {
      toast(resp?.error?.description || "Payment failed. Please try another method.", "error");
    });
    rzp.open();
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!RAZORPAY_ENABLED && hasPreorderItems) {
      toast("Pre-orders are temporarily unavailable while online payments are paused.", "error");
      return;
    }
    if (!RAZORPAY_ENABLED && paymentMethod !== "cod") {
      toast("Online payments are currently unavailable. Please place a COD order instead.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ order: Order; payable_now: number; payment: any }>("/orders", {
        method: "POST",
        body: JSON.stringify({
          email,
          session_id: getSessionId(),
          traffic_source: getTrafficSource(),
          coupon_code: couponCode || undefined,
          payment_method: paymentMethod,
          notes,
          shipping_address: {
            full_name: fullName,
            phone,
            line1,
            line2,
            city,
            state: stateName,
            pincode,
          },
          items: cart.map((i) => ({
            product_id: i.product_id,
            variant_id: i.variant_id,
            quantity: i.quantity,
            size: i.size,
            color: i.color,
            payment_mode: i.payment_mode,
          })),
        }),
      });

      if (paymentMethod === "cod") {
        setConfirmedOrder(res.order);
        clearCart();
        toast("Order confirmed!");
      } else if (res.payment?.mode === "live") {
        await openLiveRazorpay(res);
      } else {
        setPendingOrder(res);
      }
    } catch (err: any) {
      toast(err.message || "Could not place order.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const completeSimulatedPayment = async () => {
    if (!pendingOrder) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{ order: Order }>(
        `/orders/${pendingOrder.order.order_number}/verify-payment`,
        {
          method: "POST",
          body: JSON.stringify({
            razorpay_order_id: pendingOrder.payment.razorpay_order_id,
            razorpay_payment_id: "pay_sim_" + Math.random().toString(36).slice(2, 12),
            razorpay_signature: "sim_verified",
            paid_amount: pendingOrder.payable_now,
            session_id: getSessionId(),
            traffic_source: getTrafficSource(),
          }),
        }
      );
      setPendingOrder(null);
      setConfirmedOrder(res.order);
      clearCart();
      toast("Payment verified & order confirmed!");
    } catch (err: any) {
      toast(err.message || "Payment verification failed.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-16">
        <div className="bg-white border border-[#e8e2d8] rounded-3xl p-8 sm:p-12 text-center luxury-shadow">
          <CheckCircle2 size={54} className="mx-auto text-emerald-700 mb-4" />
          <p className="text-[10px] uppercase tracking-[2.6px] text-[#756e67]">Order Confirmed</p>
          <h1 className="font-serif-display text-4xl sm:text-5xl text-[#2c2724] mt-2">
            Thank you, {confirmedOrder.customer_name}
          </h1>
          <p className="mt-3 text-sm text-[#5e574f]">
            Order Number: <strong className="text-[#79152a]">{confirmedOrder.order_number}</strong>
          </p>
          <div className="mt-6 bg-[#f6f3ec] rounded-2xl p-5 text-left text-xs space-y-2">
            <div className="flex justify-between"><span className="text-[#756e67]">Status</span><strong className="capitalize">{confirmedOrder.status.replace(/_/g, " ")}</strong></div>
            <div className="flex justify-between"><span className="text-[#756e67]">Total Amount</span><strong>{formatINR(confirmedOrder.total_amount)}</strong></div>
            <div className="flex justify-between"><span className="text-[#756e67]">Amount Paid</span><strong className="text-emerald-700">{formatINR(confirmedOrder.amount_paid)}</strong></div>
            {confirmedOrder.balance_due > 0 && (
              <div className="flex justify-between text-amber-800"><span>Balance Due</span><strong>{formatINR(confirmedOrder.balance_due)}</strong></div>
            )}
            <div className="flex justify-between"><span className="text-[#756e67]">Estimated Delivery</span><strong>{confirmedOrder.estimated_delivery_text}</strong></div>
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href={`/track-order?order=${confirmedOrder.order_number}`}
              className="h-11 px-7 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.5px] flex items-center"
            >
              Track Order
            </Link>
            {confirmedOrder.whatsapp_update_url && (
              <a
                href={confirmedOrder.whatsapp_update_url}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 px-7 rounded-full bg-[#247a5a] text-white text-[10px] uppercase tracking-[1.5px] flex items-center"
              >
                Get WhatsApp Updates
              </a>
            )}
            <Link
              href="/shop"
              className="h-11 px-7 rounded-full border border-[#cfc5b9] text-[#45151d] text-[10px] uppercase tracking-[1.5px] flex items-center"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-6 py-24 text-center">
        <h1 className="font-serif-display text-4xl mb-4">Your bag is empty</h1>
        <Link href="/shop" className="inline-block px-7 py-3 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-widest">
          Explore Collection
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1320px] mx-auto px-6 lg:px-10 py-12">
      <div className="flex items-center justify-between mb-8">
        <div>
          <p className="text-[10px] uppercase tracking-[2.6px] text-[#756e67]">Secure Checkout</p>
          <h1 className="font-serif-display text-4xl sm:text-5xl">Complete Your Order</h1>
        </div>
        <span className="hidden sm:flex items-center gap-1.5 text-xs text-emerald-800">
          <Lock size={14} /> SSL Encrypted
        </span>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid lg:grid-cols-12 gap-10">
        {/* Shipping & Payment */}
        <div className="lg:col-span-7 space-y-8">
          {savedAddresses.length > 0 && (
            <div className="bg-[#f6f3ec] rounded-2xl p-5 border border-[#e8e2d8]">
              <p className="text-[10px] uppercase tracking-[1.8px] text-[#756e67] mb-3">Saved Addresses</p>
              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((addr) => (
                  <button
                    type="button"
                    key={addr.id}
                    onClick={() => fillAddress(addr)}
                    className="px-3.5 py-2 rounded-xl bg-white border border-[#ddd5ca] text-xs text-left hover:border-[#79152a]"
                  >
                    <strong>{addr.label}</strong> — {addr.city} ({addr.pincode})
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Contact & Shipping */}
          <div className="bg-white rounded-2xl border border-[#e8e2d8] p-6 space-y-4">
            <h2 className="font-serif-display text-2xl">1. Contact &amp; Shipping Details</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="text-[10px] uppercase tracking-wider text-[#756e67]">
                Full Name *
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-full h-11 px-3.5 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]" />
              </label>
              <label className="text-[10px] uppercase tracking-wider text-[#756e67]">
                Email (for confirmation) *
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full h-11 px-3.5 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]" />
              </label>
              <label className="text-[10px] uppercase tracking-wider text-[#756e67]">
                Mobile / WhatsApp Number *
                <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98XXXXXXXX" className="mt-1 w-full h-11 px-3.5 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]" />
              </label>
              <label className="text-[10px] uppercase tracking-wider text-[#756e67]">
                6-Digit PIN Code *
                <input required value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))} className="mt-1 w-full h-11 px-3.5 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]" />
              </label>
            </div>
            <label className="block text-[10px] uppercase tracking-wider text-[#756e67]">
              Address Line 1 *
              <input required value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="House / Flat No., Street, Area" className="mt-1 w-full h-11 px-3.5 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]" />
            </label>
            <div className="grid sm:grid-cols-3 gap-4">
              <label className="text-[10px] uppercase tracking-wider text-[#756e67]">
                Landmark (Optional)
                <input value={line2} onChange={(e) => setLine2(e.target.value)} className="mt-1 w-full h-11 px-3.5 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]" />
              </label>
              <label className="text-[10px] uppercase tracking-wider text-[#756e67]">
                City *
                <input required value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 w-full h-11 px-3.5 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]" />
              </label>
              <label className="text-[10px] uppercase tracking-wider text-[#756e67]">
                State *
                <input required value={stateName} onChange={(e) => setStateName(e.target.value)} className="mt-1 w-full h-11 px-3.5 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]" />
              </label>
            </div>
            <label className="block text-[10px] uppercase tracking-wider text-[#756e67]">
              Order Notes / Styling Request
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full p-3 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]" />
            </label>
          </div>

          {/* Payment Method */}
          <div className="bg-white rounded-2xl border border-[#e8e2d8] p-6 space-y-4">
            <h2 className="font-serif-display text-2xl">2. Payment Method</h2>
            {!RAZORPAY_ENABLED && (
              <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                Online payments are paused for now. Cash on Delivery is available for ready-to-ship items; pre-orders are temporarily unavailable.
              </p>
            )}
            <div className="grid sm:grid-cols-2 gap-3">
              {([
                { id: "razorpay_upi", title: "UPI (GPay / PhonePe / Paytm)", sub: "Zero hassle instant confirmation", icon: Smartphone },
                { id: "razorpay_card", title: "Debit / Credit Card", sub: "Visa, Mastercard, RuPay", icon: CreditCard },
                { id: "razorpay_netbanking", title: "Net Banking", sub: "All major Indian banks", icon: ShieldCheck },
                { id: "cod", title: "Cash on Delivery (COD)", sub: "₹49 handling fee · ready-to-ship only", icon: Truck },
              ] as const).filter(({ id }) => RAZORPAY_ENABLED || id === "cod").map(({ id, title, sub, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id as any)}
                  className={`p-4 rounded-xl border text-left transition-all flex items-start gap-3 ${
                    paymentMethod === id
                      ? "border-[#79152a] bg-[#79152a]/5"
                      : "border-[#e8e2d8] hover:border-[#c79a52]"
                  }`}
                >
                  <Icon size={18} className="text-[#79152a] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-[#2c2724]">{title}</p>
                    <p className="text-[11px] text-[#756e67] mt-0.5">{sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Summary */}
        <aside className="lg:col-span-5">
          <div className="bg-[#f6f3ec] rounded-2xl border border-[#e8e2d8] p-6 sticky top-28 space-y-5">
            <h2 className="font-serif-display text-2xl">Order Summary</h2>
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div key={item.key} className="flex gap-3 items-center">
                  <img src={item.image} alt={item.name} className="w-12 h-16 rounded-lg object-cover bg-[#eee7dc]" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-[#2c2724] truncate">{item.name}</p>
                    <p className="text-[11px] text-[#756e67]">
                      {item.size} · Qty {item.quantity}
                      {item.is_preorder ? " · Pre-Order" : ""}
                    </p>
                  </div>
                  <strong className="text-xs">{formatINR(item.unit_price * item.quantity)}</strong>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Coupon (e.g. MIDHUNA10)"
                className="flex-1 h-10 px-3.5 rounded-full bg-white border border-[#ddd5ca] text-xs uppercase"
              />
              <button
                type="button"
                onClick={() => setCouponCode(couponInput)}
                className="px-4 h-10 rounded-full border border-[#45151d] text-[10px] uppercase tracking-wider"
              >
                Apply
              </button>
            </div>
            {quote?.coupon_error && <p className="text-xs text-rose-700">{quote.coupon_error}</p>}

            <div className="space-y-2 text-sm border-t border-[#e8e2d8] pt-4">
              <div className="flex justify-between"><span className="text-[#756e67]">Subtotal</span><span>{formatINR(quote?.subtotal)}</span></div>
              {quote?.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatINR(quote.discount_amount)}</span></div>
              )}
              <div className="flex justify-between">
                <span className="text-[#756e67]">Shipping</span>
                <span>{quote?.shipping_charge === 0 ? "FREE" : formatINR(quote?.shipping_charge)}</span>
              </div>
              {quote?.cod_fee > 0 && (
                <div className="flex justify-between"><span className="text-[#756e67]">COD Fee</span><span>{formatINR(quote.cod_fee)}</span></div>
              )}
              <div className="flex justify-between font-semibold text-base border-t border-[#e8e2d8] pt-3">
                <span>Order Total</span><span>{formatINR(quote?.total_amount)}</span>
              </div>
              {quote?.balance_due > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs space-y-1">
                  <div className="flex justify-between text-amber-900 font-semibold">
                    <span>Payable Now</span><span>{formatINR(quote.payable_now)}</span>
                  </div>
                  <div className="flex justify-between text-amber-800">
                    <span>Balance Before Dispatch</span><span>{formatINR(quote.balance_due)}</span>
                  </div>
                </div>
              )}
            </div>

            {quote?.shipping_info?.serviceable && (
              <p className="text-[11px] text-emerald-800">
                ✓ Deliverable to {quote.shipping_info.pincode} · {quote.shipping_info.estimated_delivery}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || (!RAZORPAY_ENABLED && hasPreorderItems)}
              className="w-full h-12 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.6px] font-medium hover:bg-[#79152a] disabled:opacity-50 transition-colors"
            >
              {submitting
                ? "Processing..."
                : !RAZORPAY_ENABLED && hasPreorderItems
                ? "Pre-Orders Temporarily Unavailable"
                : paymentMethod === "cod"
                ? `Place COD Order · ${formatINR(quote?.total_amount)}`
                : `Pay ${formatINR(quote?.payable_now || quote?.total_amount)} Securely`}
            </button>
          </div>
        </aside>
      </form>

      {/* Built-in Razorpay Test Simulation Modal */}
      {pendingOrder && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-[#e8e2d8]">
            <div className="bg-[#45151d] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-[#e7cda0]">Razorpay Checkout (Test Mode)</p>
                <p className="font-serif-display text-xl">House of Midhuna</p>
              </div>
              <strong className="text-lg">{formatINR(pendingOrder.payable_now)}</strong>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <p className="text-xs text-[#5e574f]">
                Order <strong>{pendingOrder.order.order_number}</strong> created. Add live Razorpay keys
                in <code>backend/.env</code> for production capture, or simulate a successful{" "}
                <strong>{paymentMethod.replace("razorpay_", "").toUpperCase()}</strong> payment below.
              </p>
              <button
                onClick={completeSimulatedPayment}
                disabled={submitting}
                className="w-full h-12 rounded-full bg-emerald-700 text-white text-xs uppercase tracking-widest hover:bg-emerald-800 disabled:opacity-50"
              >
                {submitting ? "Verifying..." : `Simulate Successful Payment (${formatINR(pendingOrder.payable_now)})`}
              </button>
              <button
                onClick={() => setPendingOrder(null)}
                className="w-full h-10 rounded-full border border-[#ddd5ca] text-xs text-[#756e67]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
