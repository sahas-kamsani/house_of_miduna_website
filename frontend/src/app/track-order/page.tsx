"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Package, Search, Truck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/lib/context";
import { formatDate, formatINR, statusBadgeClass, statusLabel } from "@/lib/format";
import type { Order } from "@/lib/types";

interface LiveTrackingScan {
  status: string;
  location: string;
  instructions: string;
  timestamp: string;
}

interface LiveTracking {
  provider: string;
  awb: string;
  tracking_url: string;
  current_status: string;
  mapped_order_status?: string | null;
  location: string;
  instructions: string;
  status_time: string;
  expected_delivery: string;
  origin: string;
  destination: string;
  scans: LiveTrackingScan[];
}

type TrackedOrder = Order & { live_tracking?: LiveTracking };

function TrackOrderContent() {
  const params = useSearchParams();
  const { toast } = useApp();
  const [orderNumber, setOrderNumber] = useState(params.get("order") || "");
  const [contact, setContact] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const lookup = async (ordNo: string, contactVal: string) => {
    setError("");
    setLoading(true);
    try {
      const qs = new URLSearchParams({ order_number: ordNo.trim() });
      if (contactVal.trim()) qs.set("contact", contactVal.trim());
      const res = await apiFetch<{ order: Order }>(`/orders/track?${qs.toString()}`);
      setOrder(res.order);
    } catch (err: any) {
      setOrder(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = params.get("order");
    if (initial) lookup(initial, "");
  }, [params]);

  const handleCancel = async () => {
    if (!order) return;
    let verifyContact = contact.trim();
    if (!verifyContact) {
      verifyContact = prompt("Enter the email or phone number used on this order to confirm cancellation:") || "";
      if (!verifyContact.trim()) return;
    }
    if (!confirm("Are you sure you want to cancel this order?")) return;
    try {
      const res = await apiFetch<{ order: Order }>(`/orders/${order.order_number}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: "Cancelled by customer via Track Order", contact: verifyContact.trim() }),
      });
      setOrder(res.order);
      toast("Order cancelled & inventory updated.");
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const steps = order?.is_preorder
    ? ["preorder_waiting", "processing", "dispatched", "delivered"]
    : ["confirmed", "processing", "dispatched", "delivered"];
  const activeStepIdx = order ? steps.indexOf(order.status) : -1;

  return (
    <div className="max-w-3xl mx-auto px-6 py-14">
      <div className="text-center mb-10">
        <p className="text-[10px] uppercase tracking-[2.6px] text-[#756e67] mb-2">Live Status</p>
        <h1 className="font-serif-display text-4xl sm:text-5xl">Track Your Order</h1>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          lookup(orderNumber, contact);
        }}
        className="bg-white border border-[#e8e2d8] rounded-2xl p-6 grid sm:grid-cols-12 gap-3 shadow-sm"
      >
        <input
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
          placeholder="Order Number (e.g. HOM-2026-1001)"
          className="sm:col-span-5 h-11 px-4 rounded-full border border-[#ddd5ca] text-xs uppercase"
        />
        <input
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="Email or Phone (optional)"
          className="sm:col-span-4 h-11 px-4 rounded-full border border-[#ddd5ca] text-xs"
        />
        <button
          type="submit"
          disabled={loading}
          className="sm:col-span-3 h-11 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-widest flex items-center justify-center gap-1.5"
        >
          <Search size={13} /> {loading ? "..." : "Track"}
        </button>
      </form>

      {error && <p className="mt-4 text-center text-sm text-rose-700">{error}</p>}

      {order && (
        <div className="mt-8 bg-white border border-[#e8e2d8] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8e2d8] pb-4">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-[#756e67]">
                {order.source} Order · {formatDate(order.created_at)}
              </p>
              <h2 className="font-serif-display text-3xl text-[#2c2724]">{order.order_number}</h2>
            </div>
            <span className={`px-3 py-1 rounded-full border text-xs font-medium ${statusBadgeClass(order.status)}`}>
              {statusLabel(order.status)}
            </span>
          </div>

          {/* Progress */}
          {!["cancelled", "refunded"].includes(order.status) && (
            <div className="grid grid-cols-4 gap-2 py-2">
              {steps.map((s, idx) => {
                const done = idx <= activeStepIdx;
                const Icon = idx === 0 ? Clock : idx === 1 ? Package : idx === 2 ? Truck : CheckCircle2;
                return (
                  <div key={s} className="text-center">
                    <div className={`w-9 h-9 mx-auto rounded-full flex items-center justify-center mb-1.5 ${done ? "bg-[#79152a] text-white" : "bg-[#f6f3ec] text-[#9a8f84]"}`}>
                      <Icon size={16} />
                    </div>
                    <p className={`text-[10px] ${done ? "font-semibold text-[#2c2724]" : "text-[#9a8f84]"}`}>
                      {statusLabel(s)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Courier & Payment summary */}
          <div className="grid sm:grid-cols-2 gap-4 bg-[#f6f3ec] rounded-xl p-4 text-xs">
            <div className="space-y-1">
              <p><strong>Delivery ETA:</strong> {order.estimated_delivery_text}</p>
              {order.courier_name && <p><strong>Courier:</strong> {order.courier_name}</p>}
              {order.awb_number && <p><strong>AWB:</strong> {order.awb_number}</p>}
              {order.masked && (
                <p className="text-[10px] text-[#756e67]">
                  Enter your matching email/phone above to view full shipping address &amp; contact details.
                </p>
              )}
              {order.tracking_url && (
                <a href={order.tracking_url} target="_blank" rel="noopener noreferrer" className="text-[#79152a] underline">
                  Open Courier Tracking ↗
                </a>
              )}
            </div>
            <div className="space-y-1">
              <p><strong>Total:</strong> {formatINR(order.total_amount)}</p>
              <p><strong>Paid:</strong> {formatINR(order.amount_paid)} ({statusLabel(order.payment_status)})</p>
              {order.balance_due > 0 && (
                <p className="text-amber-800"><strong>Balance Due:</strong> {formatINR(order.balance_due)}</p>
              )}
            </div>
          </div>

          {/* Live Delhivery Courier Tracking */}
          {order.live_tracking && (
            <div className="border border-[#e2d7c6] bg-[#faf6ef] rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Truck size={15} className="text-[#79152a]" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#501422]">
                    Live Delhivery Tracking
                  </h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#ddd5ca] text-[10px] font-medium text-[#501422]">
                  {order.live_tracking.current_status || "In Progress"}
                </span>
              </div>
              <div className="grid sm:grid-cols-2 gap-2 text-xs text-[#5e574f]">
                <p><strong>AWB:</strong> {order.live_tracking.awb}</p>
                {order.live_tracking.location && (
                  <p><strong>Last Location:</strong> {order.live_tracking.location}</p>
                )}
                {order.live_tracking.expected_delivery && (
                  <p><strong>Expected Delivery:</strong> {formatDate(order.live_tracking.expected_delivery)}</p>
                )}
                {order.live_tracking.instructions && (
                  <p className="sm:col-span-2 text-[#501422]">{order.live_tracking.instructions}</p>
                )}
              </div>
              {order.live_tracking.scans?.length > 0 && (
                <div className="pt-2 border-t border-[#e8dfd1] space-y-2 max-h-60 overflow-y-auto pr-1">
                  {order.live_tracking.scans.map((scan, idx) => (
                    <div key={idx} className="text-xs pl-3 border-l-2 border-[#79152a]/30">
                      <p className="font-medium text-[#2c2724]">
                        {scan.status}
                        {scan.location ? <span className="text-[#756e67] font-normal"> · {scan.location}</span> : null}
                      </p>
                      {scan.instructions && <p className="text-[11px] text-[#5e574f]">{scan.instructions}</p>}
                      {scan.timestamp && <p className="text-[10px] text-[#9a8f84]">{formatDate(scan.timestamp)}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Items */}
          <div className="space-y-2">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 py-2 border-b border-[#f0ece5]">
                <img src={item.image_url || "/images/logo.png"} alt={item.product_name} className="w-12 h-16 rounded-lg object-cover bg-[#eee7dc]" />
                <div className="flex-1">
                  <p className="text-sm font-medium">{item.product_name}</p>
                  <p className="text-[11px] text-[#756e67]">{item.size} · {item.color} · Qty {item.quantity}</p>
                </div>
                <strong className="text-sm">{formatINR(item.line_total)}</strong>
              </div>
            ))}
          </div>

          {/* History */}
          <div>
            <h3 className="text-[10px] uppercase tracking-widest text-[#756e67] mb-3">Updates Timeline</h3>
            <div className="space-y-2.5 border-l border-[#ddd5ca] pl-4">
              {order.status_history.map((h, i) => (
                <div key={i} className="text-xs">
                  <p className="font-semibold text-[#2c2724]">{statusLabel(h.status)}</p>
                  <p className="text-[#5e574f]">{h.note}</p>
                  <p className="text-[10px] text-[#9a8f84]">{formatDate(h.timestamp)}</p>
                </div>
              ))}
            </div>
          </div>

          {["pending_payment", "confirmed", "preorder_waiting"].includes(order.status) && (
            <button
              onClick={handleCancel}
              className="px-5 py-2 rounded-full border border-rose-300 text-rose-700 text-xs hover:bg-rose-50"
            >
              Request Cancellation
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-sm">Loading...</div>}>
      <TrackOrderContent />
    </Suspense>
  );
}
