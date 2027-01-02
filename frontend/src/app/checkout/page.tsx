"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, CreditCard, Lock, MessageCircle, ShieldCheck, Smartphone } from "lucide-react";
import { apiFetch, getSessionId, getTrafficSource, trackEvent } from "@/lib/api";
import { useApp } from "@/lib/context";
import { buildWhatsAppLink, formatINR } from "@/lib/format";
import type { Address, CartItem, Order } from "@/lib/types";

function CheckoutContent() {
  const searchParams = useSearchParams();
  const isBuyNow = searchParams.get("mode") === "buy_now";
  const { cart, clearCart, user, toast } = useApp();
  const [buyNowItem, setBuyNowItem] = useState<CartItem | null>(null);
  const [buyNowLoaded, setBuyNowLoaded] = useState(!isBuyNow);

  useEffect(() => {
    if (!isBuyNow) {
      setBuyNowItem(null);
      setBuyNowLoaded(true);
      return;
    }
    try {
      const raw = sessionStorage.getItem("hom_buy_now");
      setBuyNowItem(raw ? (JSON.parse(raw) as CartItem) : null);
    } catch {
      setBuyNowItem(null);
    } finally {
      setBuyNowLoaded(true);
    }
  }, [isBuyNow]);

  const checkoutItems = useMemo(
    () => (isBuyNow ? (buyNowItem ? [buyNowItem] : []) : cart),
    [isBuyNow, buyNowItem, cart]
  );
  const finishCheckoutClear = () => {
    if (isBuyNow) {
      try {
        sessionStorage.removeItem("hom_buy_now");
      } catch {
        // ignore storage errors
      }
      setBuyNowItem(null);
    } else {
      clearCart();
    }
  };

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");
  const [pinStatus, setPinStatus] = useState<{ serviceable: boolean; message?: string; estimated_delivery?: string; shipping_charge?: number } | null>(null);
  const [pinChecking, setPinChecking] = useState(false);
  const [notes, setNotes] = useState("");
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);

  const [paymentMethod, setPaymentMethod] = useState<
    "razorpay_upi" | "razorpay_card" | "razorpay_netbanking"
  >("razorpay_upi");

  const [quote, setQuote] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);

  // Payment simulation modal for Razorpay demo mode
  const [pendingOrder, setPendingOrder] = useState<{
    order: Order;
    payable_now: number;
    payment: any;
  } | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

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

  const checkPincode = async (pin: string) => {
    if (pin.length !== 6) {
      setPinStatus({ serviceable: false, message: "Enter a valid 6-digit Indian PIN code." });
      return;
    }
    setPinChecking(true);
    try {
      const res = await apiFetch<any>(`/shipping/pincode/${encodeURIComponent(pin)}?subtotal=${quote?.subtotal || 0}`);
      setPinStatus(res);
    } catch (err: any) {
      setPinStatus({ serviceable: false, message: err.message || "Could not verify PIN code." });
    } finally {
      setPinChecking(false);
    }
  };

  useEffect(() => {
    if (checkoutItems.length === 0) return;
    const pinToUse = pincode.length === 6 ? pincode : "";
    apiFetch("/orders/quote", {
      method: "POST",
      body: JSON.stringify({
        items: checkoutItems.map((i) => ({
          product_id: i.product_id,
          variant_id: i.variant_id,
          quantity: i.quantity,
          payment_mode: i.payment_mode,
        })),
        pincode: pinToUse,
        payment_method: paymentMethod,
      }),
    })
      .then((res) => {
        setQuote(res);
        if (pinToUse.length === 6 && res?.shipping_info) {
          setPinStatus(res.shipping_info);
        }
      })
      .catch(() => {});
  }, [checkoutItems, pincode, paymentMethod]);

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
          finishCheckoutClear();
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
    setSubmitting(true);
    try {
      const res = await apiFetch<{ order: Order; payable_now: number; payment: any }>("/orders", {
        method: "POST",
        body: JSON.stringify({
          email,
          session_id: getSessionId(),
          traffic_source: getTrafficSource(),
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
          items: checkoutItems.map((i) => ({
            product_id: i.product_id,
            variant_id: i.variant_id,
            quantity: i.quantity,
            size: i.size,
            color: i.color,
            payment_mode: i.payment_mode,
          })),
        }),
      });

      if (res.payment?.mode === "live") {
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
      finishCheckoutClear();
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

  if (!buyNowLoaded) {
    return <div className="py-24 text-center text-sm text-[#756e67]">Preparing checkout...</div>;
  }

  if (checkoutItems.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-6 py-24 text-center">
        <h1 className="font-serif-display text-4xl mb-4">
          {isBuyNow ? "No item selected for Buy Now" : "Your bag is empty"}
        </h1>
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

      <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs sm:text-sm text-amber-950 leading-relaxed">
          <strong className="font-semibold">Notice:</strong> Online payment integration (Razorpay) will be completed in{" "}
          <strong>3–4 days</strong>. Till then, please place &amp; confirm your order directly on{" "}
          <strong>WhatsApp</strong> using the green button in Order Summary.
        </div>
        <a
          href={buildWhatsAppLink("Hi House of Midhuna, I would like to place an order via WhatsApp.")}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-full bg-[#247a5a] text-white text-[10px] uppercase tracking-[1.4px] font-medium hover:bg-[#1d664a]"
        >
          <MessageCircle size={13} /> Order on WhatsApp
        </a>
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
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  title="Enter a valid 10-digit mobile number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="10-digit mobile number"
                  className="mt-1 w-full h-11 px-3.5 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]"
                />
              </label>
              <label className="text-[10px] uppercase tracking-wider text-[#756e67]">
                6-Digit PIN Code *
                <div className="mt-1 flex gap-2">
                  <input
                    required
                    value={pincode}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                      setPincode(v);
                      setPinStatus(null);
                    }}
                    placeholder="Enter 6-digit PIN"
                    className="flex-1 h-11 px-3.5 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]"
                  />
                  <button
                    type="button"
                    disabled={pinChecking || pincode.length !== 6}
                    onClick={() => checkPincode(pincode)}
                    className="px-4 h-11 rounded-lg bg-[#45151d] text-white text-[10px] uppercase tracking-wider disabled:opacity-40 shrink-0"
                  >
                    {pinChecking ? "..." : "Check"}
                  </button>
                </div>
                {pinStatus && (
                  <p className={`mt-1.5 text-[11px] normal-case ${pinStatus.serviceable ? "text-emerald-700" : "text-rose-700"}`}>
                    {pinStatus.serviceable
                      ? `✓ Deliverable · ${pinStatus.estimated_delivery || "7–10 days"} · Shipping: ${pinStatus.shipping_charge === 0 ? "FREE" : formatINR(pinStatus.shipping_charge)}`
                      : pinStatus.message || "PIN code not serviceable."}
                  </p>
                )}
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

          {/* Payment Method (Online Prepaid Only — COD removed) */}
          <div className="bg-white rounded-2xl border border-[#e8e2d8] p-6 space-y-4">
            <h2 className="font-serif-display text-2xl">2. Payment Method</h2>
            <p className="text-xs text-[#756e67]">
              Secure online payment only — Cash on Delivery (COD) is not available.
            </p>
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
              Razorpay online payment integration will be ready in <strong>3–4 days</strong>. Till then, please complete your order via <strong>WhatsApp</strong> using the &ldquo;Order &amp; Pay via WhatsApp&rdquo; button.
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              {([
                { id: "razorpay_upi", title: "UPI (GPay / PhonePe / Paytm)", sub: "Zero hassle instant confirmation", icon: Smartphone },
                { id: "razorpay_card", title: "Debit / Credit Card", sub: "Visa, Mastercard, RuPay", icon: CreditCard },
                { id: "razorpay_netbanking", title: "Net Banking", sub: "All major Indian banks", icon: ShieldCheck },
              ] as const).map(({ id, title, sub, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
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
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif-display text-2xl">Order Summary</h2>
              {isBuyNow && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#79152a]/10 text-[#79152a] text-[10px] uppercase tracking-wider font-medium">
                  Direct Buy Now
                </span>
              )}
            </div>
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {checkoutItems.map((item) => (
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

            <div className="space-y-2 text-sm border-t border-[#e8e2d8] pt-4">
              <div className="flex justify-between"><span className="text-[#756e67]">Subtotal</span><span>{formatINR(quote?.subtotal)}</span></div>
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
              disabled={submitting}
              className="w-full h-12 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.6px] font-medium hover:bg-[#79152a] disabled:opacity-50 transition-colors"
            >
              {submitting
                ? "Processing..."
                : `Pay ${formatINR(quote?.payable_now || quote?.total_amount)} Securely`}
            </button>

            <a
              href={buildWhatsAppLink(
                [
                  "Hi House of Midhuna, I would like to place & pay for my order via WhatsApp:",
                  ...checkoutItems.map(
                    (i, idx) =>
                      `${idx + 1}. ${i.name} (${i.sku}) | Size: ${i.size}${i.color ? ` | Colour: ${i.color}` : ""} | Qty: ${i.quantity} — ${formatINR(i.unit_price * i.quantity)}`
                  ),
                  `Subtotal: ${formatINR(quote?.subtotal)}`,
                  `Shipping: ${quote?.shipping_charge === 0 ? "FREE" : formatINR(quote?.shipping_charge)}`,
                  `Order Total: ${formatINR(quote?.total_amount)}`,
                  fullName ? `Name: ${fullName}` : "",
                  phone ? `Phone: ${phone}` : "",
                  line1 ? `Address: ${line1}${line2 ? `, ${line2}` : ""}, ${city}, ${stateName} - ${pincode}` : pincode ? `PIN: ${pincode}` : "",
                ]
                  .filter(Boolean)
                  .join("\n")
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-11 rounded-full bg-[#247a5a] text-white text-[10px] uppercase tracking-[1.4px] font-medium flex items-center justify-center gap-2 hover:bg-[#1d664a] transition-colors"
            >
              <MessageCircle size={15} /> Order &amp; Pay via WhatsApp
            </a>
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

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="py-24 text-center text-sm text-[#756e67]">Preparing checkout...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
