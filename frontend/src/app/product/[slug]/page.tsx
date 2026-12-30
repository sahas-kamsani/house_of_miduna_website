"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronRight,
  Heart,
  MapPin,
  MessageCircle,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  X,
} from "lucide-react";
import ProductCard from "@/components/ProductCard";
import { apiFetch, trackEvent } from "@/lib/api";
import { useApp } from "@/lib/context";
import { buildWhatsAppLink, formatDate, formatINR } from "@/lib/format";
import type { PincodeResult, Product, ProductVariant } from "@/lib/types";

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { addToCart, setCartOpen, wishlistIds, toggleWishlist, user, toast } = useApp();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeMediaIdx, setActiveMediaIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [qty, setQty] = useState(1);
  const [paymentMode, setPaymentMode] = useState<"full" | "advance">("advance");
  const [sizeChartOpen, setSizeChartOpen] = useState(false);

  // PIN code serviceability
  const [pincode, setPincode] = useState("");
  const [pinResult, setPinResult] = useState<PincodeResult | null>(null);
  const [pinChecking, setPinChecking] = useState(false);

  // Review form
  const [revName, setRevName] = useState("");
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState("");
  const [revComment, setRevComment] = useState("");
  const [revSubmitting, setRevSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    setPinResult(null);
    setPincode("");
    setQty(1);
    apiFetch<{ product: Product }>(`/products/${slug}`)
      .then((d) => {
        const p = d.product;
        setProduct(p);
        setActiveMediaIdx(0);
        setSelectedSize(p.sizes[0] || "Free Size");
        setSelectedColor(p.colors[0]?.name || "");
        setPaymentMode(p.is_preorder ? "advance" : "full");
        trackEvent("product_view", { product_id: p.id, category_id: p.category_id });
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [slug]);

  const activeVariant: ProductVariant | undefined = useMemo(() => {
    if (!product?.variants?.length) return undefined;
    return (
      product.variants.find(
        (v) => v.size === selectedSize && (!selectedColor || v.color === selectedColor)
      ) || product.variants[0]
    );
  }, [product, selectedSize, selectedColor]);

  const displayPrice = activeVariant?.effective_price || product?.base_price || 0;
  const isAvailable = product?.is_preorder || (activeVariant ? activeVariant.stock_qty > 0 : product?.in_stock);

  const handleCheckPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinChecking(true);
    try {
      const res = await apiFetch<PincodeResult>(
        `/shipping/pincode/${encodeURIComponent(pincode)}?subtotal=${displayPrice}`
      );
      setPinResult(res);
    } catch (err: any) {
      setPinResult({ serviceable: false, pincode, message: err.message });
    } finally {
      setPinChecking(false);
    }
  };

  const handleAdd = (buyNow = false) => {
    if (!product) return;
    addToCart({
      product_id: product.id,
      variant_id: activeVariant?.id || null,
      slug: product.slug,
      name: product.name,
      sku: activeVariant?.sku || product.sku,
      image: product.primary_image,
      unit_price: displayPrice,
      size: activeVariant?.size || selectedSize,
      color: activeVariant?.color || selectedColor,
      quantity: qty,
      is_preorder: product.is_preorder,
      preorder_dispatch_date: product.preorder_dispatch_date,
      preorder_advance_percent: product.preorder_advance_percent,
      payment_mode: product.is_preorder ? paymentMode : "full",
    });
    if (buyNow) router.push("/checkout");
    else setCartOpen(true);
  };

  const buildOrderWaUrl = () => {
    if (!product) return "#";
    const lines = [
      "Hi House of Midhuna,",
      `I would like to ${product.is_preorder ? "pre-order" : "order"}:`,
      `• Piece: ${product.name} (${activeVariant?.sku || product.sku})`,
      `• Price: ${formatINR(displayPrice)}`,
      selectedSize ? `• Size: ${selectedSize}` : "",
      selectedColor ? `• Colour: ${selectedColor}` : "",
      `• Quantity: ${qty}`,
      product.is_preorder && product.preorder_dispatch_date
        ? `• Est. Dispatch: ${product.preorder_dispatch_date}`
        : "",
      typeof window !== "undefined" ? `• Link: ${window.location.href}` : "",
    ].filter(Boolean);
    return buildWhatsAppLink(lines.join("\n"));
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setRevSubmitting(true);
    try {
      const res = await apiFetch<{ review: any }>(`/products/${product.slug}/reviews`, {
        method: "POST",
        body: JSON.stringify({
          author_name: user?.full_name || revName,
          rating: revRating,
          title: revTitle,
          comment: revComment,
        }),
      });
      setProduct({
        ...product,
        reviews: [res.review, ...(product.reviews || [])],
        review_count: (product.review_count || 0) + 1,
      });
      setRevName("");
      setRevTitle("");
      setRevComment("");
      setRevRating(5);
      toast("Thank you for sharing your review!");
    } catch (err: any) {
      toast(err.message || "Could not submit review.", "error");
    } finally {
      setRevSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-14 grid lg:grid-cols-2 gap-12">
        <div className="aspect-[3/4] rounded-2xl bg-[#eee7dc] animate-pulse" />
        <div className="space-y-4">
          <div className="h-10 bg-[#eee7dc] rounded w-3/4 animate-pulse" />
          <div className="h-6 bg-[#eee7dc] rounded w-1/3 animate-pulse" />
          <div className="h-32 bg-[#eee7dc] rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center">
        <h1 className="font-serif-display text-4xl">Piece not found</h1>
        <Link href="/shop" className="mt-6 inline-block px-6 py-2.5 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-widest">
          Back to Shop
        </Link>
      </div>
    );
  }

  const mediaList = product.media?.length
    ? product.media
    : [{ url: product.primary_image, type: "image" as const, alt: product.name }];
  const activeMedia = mediaList[activeMediaIdx] || mediaList[0];
  const inWishlist = wishlistIds.includes(product.id);

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-10">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-[11px] text-[#756e67] mb-8">
        <Link href="/" className="hover:text-[#79152a]">Home</Link>
        <ChevronRight size={12} />
        <Link href={`/shop?category=${product.category_slug || "all"}`} className="hover:text-[#79152a]">
          {product.category_name}
        </Link>
        <ChevronRight size={12} />
        <span className="text-[#2c2724] truncate">{product.name}</span>
      </nav>

      {/* Main Grid */}
      <div className="grid lg:grid-cols-12 gap-10 lg:gap-14">
        {/* Media Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#eee7dc] relative border border-[#e8e2d8]">
            {activeMedia.type === "video" ? (
              <video
                src={activeMedia.url}
                controls
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src={activeMedia.url}
                alt={activeMedia.alt || product.name}
                className="w-full h-full object-cover object-top"
              />
            )}
            {product.is_preorder && (
              <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#c79a52] text-white text-[10px] uppercase tracking-[1.4px] font-medium shadow">
                <Sparkles size={12} /> Pre-Order
              </span>
            )}
          </div>

          {mediaList.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {mediaList.map((m, idx) => (
                <button
                  key={`${m.url}-${idx}`}
                  onClick={() => setActiveMediaIdx(idx)}
                  className={`w-20 h-24 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                    idx === activeMediaIdx ? "border-[#79152a]" : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                >
                  {m.type === "video" ? (
                    <div className="w-full h-full bg-[#2c2724] text-white text-[10px] flex items-center justify-center">
                      VIDEO
                    </div>
                  ) : (
                    <img src={m.url} alt="" className="w-full h-full object-cover" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Details */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] uppercase tracking-[2.4px] text-[#756e67]">
                {product.collection_tag || product.category_name} · {product.sku}
              </p>
              <button
                onClick={() => toggleWishlist(product.id)}
                className="flex items-center gap-1.5 text-xs text-[#45151d] hover:text-[#79152a]"
              >
                <Heart size={15} className={inWishlist ? "fill-[#79152a] text-[#79152a]" : ""} />
                {inWishlist ? "Saved" : "Save"}
              </button>
            </div>
            <h1 className="font-serif-display text-4xl sm:text-5xl font-medium text-[#2c2724] mt-2 leading-[1.08]">
              {product.name}
            </h1>

            {product.review_count > 0 && (
              <div className="flex items-center gap-2 mt-2.5 text-xs text-[#756e67]">
                <div className="flex">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={13}
                      className={s <= Math.round(product.avg_rating) ? "fill-[#c79a52] text-[#c79a52]" : "text-[#ddd5ca]"}
                    />
                  ))}
                </div>
                <span>{product.avg_rating} ({product.review_count} reviews)</span>
              </div>
            )}

            <div className="mt-4 flex items-baseline gap-3">
              <strong className="text-2xl font-semibold text-[#45151d]">
                {formatINR(displayPrice)}
              </strong>
              {product.compare_at_price && product.compare_at_price > displayPrice && (
                <>
                  <span className="text-base text-[#9a8f84] line-through">
                    {formatINR(product.compare_at_price)}
                  </span>
                  <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                    Save {formatINR(product.compare_at_price - displayPrice)}
                  </span>
                </>
              )}
              <span className="text-[11px] text-[#756e67]">Incl. of all taxes</span>
            </div>
          </div>

          <p className="font-serif-display text-lg text-[#5e574f] leading-relaxed">
            {product.description}
          </p>

          {/* Pre-order Payment Mode Box */}
          {product.is_preorder && (
            <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-amber-900">
                <span className="font-semibold uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles size={13} /> Pre-Order Reservation
                </span>
                <span>Est. Dispatch: <strong>{product.preorder_dispatch_date || "TBA"}</strong></span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => setPaymentMode("advance")}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    paymentMode === "advance"
                      ? "bg-white border-[#79152a] shadow-sm"
                      : "border-amber-200/80 text-amber-900/75"
                  }`}
                >
                  <p className="text-xs font-semibold text-[#2c2724]">
                    Pay {product.preorder_advance_percent}% Advance
                  </p>
                  <p className="text-sm font-semibold text-[#79152a] mt-0.5">
                    {formatINR(displayPrice * (product.preorder_advance_percent / 100))}
                  </p>
                  <p className="text-[10px] text-[#756e67]">Balance before dispatch</p>
                </button>
                <button
                  onClick={() => setPaymentMode("full")}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    paymentMode === "full"
                      ? "bg-white border-[#79152a] shadow-sm"
                      : "border-amber-200/80 text-amber-900/75"
                  }`}
                >
                  <p className="text-xs font-semibold text-[#2c2724]">Pay Full Amount</p>
                  <p className="text-sm font-semibold text-[#79152a] mt-0.5">
                    {formatINR(displayPrice)}
                  </p>
                  <p className="text-[10px] text-[#756e67]">Priority dispatch slot</p>
                </button>
              </div>
            </div>
          )}

          {/* Color Selector */}
          {product.colors.length > 0 && (
            <div>
              <p className="text-[10px] uppercase tracking-[1.8px] text-[#756e67] mb-2.5">
                Colour: <strong className="text-[#2c2724]">{selectedColor}</strong>
              </p>
              <div className="flex flex-wrap gap-2.5">
                {product.colors.map((c) => (
                  <button
                    key={c.name}
                    onClick={() => setSelectedColor(c.name)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs transition-all ${
                      selectedColor === c.name
                        ? "border-[#45151d] bg-[#45151d]/5 font-medium"
                        : "border-[#ddd5ca] hover:border-[#45151d]"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size Selector */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-[10px] uppercase tracking-[1.8px] text-[#756e67]">
                Size: <strong className="text-[#2c2724]">{selectedSize}</strong>
              </p>
              {product.size_chart && (
                <button
                  onClick={() => setSizeChartOpen(true)}
                  className="text-xs text-[#79152a] flex items-center gap-1 underline"
                >
                  <Ruler size={13} /> Size Chart
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((sz) => (
                <button
                  key={sz}
                  onClick={() => setSelectedSize(sz)}
                  className={`min-w-[54px] h-10 px-4 rounded-xl border text-xs transition-all ${
                    selectedSize === sz
                      ? "bg-[#45151d] text-white border-[#45151d]"
                      : "bg-white border-[#ddd5ca] text-[#2c2724] hover:border-[#45151d]"
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs">
              {isAvailable ? (
                <span className="text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 size={13} />
                  {product.is_preorder
                    ? "Available for Pre-Order"
                    : activeVariant && activeVariant.stock_qty <= 3
                    ? `Only ${activeVariant.stock_qty} left in stock!`
                    : "In Stock & Ready to Prepare"}
                </span>
              ) : (
                <span className="text-rose-700">Currently out of stock</span>
              )}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3 pt-2">
            <div className="flex gap-3">
              <div className="flex items-center border border-[#cfc5b9] rounded-full bg-white h-12 px-2">
                <button onClick={() => setQty(Math.max(1, qty - 1))} className="px-3 text-lg">-</button>
                <span className="w-7 text-center text-sm font-medium">{qty}</span>
                <button onClick={() => setQty(qty + 1)} className="px-3 text-lg">+</button>
              </div>
              <button
                disabled={!isAvailable}
                onClick={() => handleAdd(false)}
                className="flex-1 h-12 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.6px] font-medium flex items-center justify-center gap-2 hover:bg-[#79152a] disabled:opacity-40 transition-colors"
              >
                <ShoppingBag size={15} />
                {product.is_preorder ? "Pre-Order Now" : "Add to Bag"}
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <button
                disabled={!isAvailable}
                onClick={() => handleAdd(true)}
                className="h-12 rounded-full border border-[#45151d] text-[#45151d] text-[10px] uppercase tracking-[1.6px] font-medium hover:bg-[#45151d] hover:text-white disabled:opacity-40 transition-colors"
              >
                Buy Now
              </button>
              <a
                href={buildOrderWaUrl()}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackEvent("whatsapp_click", { product_id: product.id });
                  apiFetch("/whatsapp/lead", {
                    method: "POST",
                    body: JSON.stringify({
                      product_id: product.id,
                      message: `WhatsApp order click: ${product.name} (${selectedSize}/${selectedColor}) ×${qty}`,
                    }),
                  }).catch(() => {});
                }}
                className="h-12 rounded-full bg-[#247a5a] text-white text-[10px] uppercase tracking-[1.5px] font-medium flex items-center justify-center gap-2 hover:bg-[#1e674b] transition-colors"
              >
                <MessageCircle size={15} /> Order on WhatsApp
              </a>
            </div>
          </div>

          {/* Delivery & PIN Code Check */}
          <div className="rounded-2xl bg-[#f6f3ec] border border-[#e8e2d8] p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#2c2724]">
              <Truck size={15} className="text-[#79152a]" />
              Estimated Delivery: <strong>10–15 business days</strong> across India
            </div>
            <form onSubmit={handleCheckPin} className="flex gap-2">
              <div className="flex-1 flex items-center bg-white border border-[#ddd5ca] rounded-full px-4 h-10">
                <MapPin size={14} className="text-[#756e67] mr-2" />
                <input
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Enter 6-digit PIN code"
                  className="flex-1 bg-transparent text-xs focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={pinChecking || pincode.length !== 6}
                className="px-5 h-10 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-wider disabled:opacity-40"
              >
                {pinChecking ? "..." : "Check"}
              </button>
            </form>
            {pinResult && (
              <div className={`text-xs ${pinResult.serviceable ? "text-emerald-800" : "text-rose-700"}`}>
                {pinResult.serviceable ? (
                  <>
                    ✓ Deliverable to <strong>{pinResult.pincode}</strong> — {pinResult.estimated_delivery}.{" "}
                    Shipping: <strong>{pinResult.shipping_charge === 0 ? "FREE" : formatINR(pinResult.shipping_charge)}</strong>.{" "}
                    {pinResult.cod_available ? "COD available." : "Prepaid only."}
                  </>
                ) : (
                  pinResult.message
                )}
              </div>
            )}
          </div>

          {/* Fabric & Care Details */}
          <div className="border-t border-[#e8e2d8] divide-y divide-[#e8e2d8] text-sm">
            <details open className="py-4 group">
              <summary className="flex justify-between cursor-pointer text-[11px] uppercase tracking-[1.6px] font-semibold text-[#45151d]">
                Fabric &amp; Craftsmanship
              </summary>
              <p className="mt-2.5 text-xs text-[#5e574f] leading-relaxed">
                {product.fabric_details || "Premium handpicked fabric with refined finish."}
              </p>
            </details>
            <details className="py-4">
              <summary className="flex justify-between cursor-pointer text-[11px] uppercase tracking-[1.6px] font-semibold text-[#45151d]">
                Care Instructions
              </summary>
              <p className="mt-2.5 text-xs text-[#5e574f] leading-relaxed">
                {product.care_instructions || "Dry clean recommended. Store in breathable muslin."}
              </p>
            </details>
            <details className="py-4">
              <summary className="flex justify-between cursor-pointer text-[11px] uppercase tracking-[1.6px] font-semibold text-[#45151d]">
                Shipping, Returns &amp; Exchanges
              </summary>
              <p className="mt-2.5 text-xs text-[#5e574f] leading-relaxed flex items-start gap-2">
                <ShieldCheck size={14} className="text-[#79152a] shrink-0 mt-0.5" />
                Delivered in 10–15 days. Size exchange/return eligible within 7 days of delivery with intact tags. See{" "}
                <Link href="/policies/return-exchange-refund-policy" className="underline text-[#79152a]">
                  full policy
                </Link>.
              </p>
            </details>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-20 pt-14 border-t border-[#e8e2d8] grid lg:grid-cols-12 gap-12">
        <div className="lg:col-span-7 space-y-6">
          <div>
            <p className="text-[10px] uppercase tracking-[2.4px] text-[#756e67]">Verified Voices</p>
            <h2 className="font-serif-display text-4xl font-medium">Customer Reviews</h2>
          </div>

          {(product.reviews || []).length === 0 ? (
            <p className="text-sm text-[#756e67]">Be the first to review this piece.</p>
          ) : (
            <div className="space-y-4">
              {(product.reviews || []).map((r) => (
                <div key={r.id} className="bg-white border border-[#e8e2d8] rounded-2xl p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <strong className="text-sm text-[#2c2724]">{r.author_name}</strong>
                      {r.is_verified_purchase && (
                        <span className="text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Verified Buyer
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#9a8f84]">{formatDate(r.created_at)}</span>
                  </div>
                  <div className="flex gap-0.5 my-1.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={12} className={s <= r.rating ? "fill-[#c79a52] text-[#c79a52]" : "text-[#ddd5ca]"} />
                    ))}
                  </div>
                  {r.title && <p className="text-sm font-medium text-[#2c2724]">{r.title}</p>}
                  <p className="text-xs text-[#5e574f] mt-1 leading-relaxed">{r.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={submitReview} className="lg:col-span-5 bg-[#f6f3ec] border border-[#e8e2d8] rounded-2xl p-6 h-fit space-y-4">
          <h3 className="font-serif-display text-2xl text-[#2c2724]">Write a Review</h3>
          {!user && (
            <label className="block text-[10px] uppercase tracking-wider text-[#756e67]">
              Your Name
              <input
                required
                value={revName}
                onChange={(e) => setRevName(e.target.value)}
                className="mt-1 w-full h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm normal-case text-[#2c2724]"
              />
            </label>
          )}
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[#756e67] mb-1.5">Rating</p>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <button key={s} type="button" onClick={() => setRevRating(s)}>
                  <Star size={20} className={s <= revRating ? "fill-[#c79a52] text-[#c79a52]" : "text-[#ccc]"} />
                </button>
              ))}
            </div>
          </div>
          <label className="block text-[10px] uppercase tracking-wider text-[#756e67]">
            Headline (optional)
            <input
              value={revTitle}
              onChange={(e) => setRevTitle(e.target.value)}
              className="mt-1 w-full h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm normal-case text-[#2c2724]"
            />
          </label>
          <label className="block text-[10px] uppercase tracking-wider text-[#756e67]">
            Your Experience
            <textarea
              required
              rows={3}
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              className="mt-1 w-full p-3 rounded-lg bg-white border border-[#ddd5ca] text-sm normal-case text-[#2c2724]"
            />
          </label>
          <button
            type="submit"
            disabled={revSubmitting}
            className="w-full h-11 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.5px] hover:bg-[#79152a] disabled:opacity-50"
          >
            {revSubmitting ? "Submitting..." : "Submit Review"}
          </button>
        </form>
      </section>

      {/* Related Products */}
      {(product.related_products || []).length > 0 && (
        <section className="mt-20 pt-14 border-t border-[#e8e2d8]">
          <h2 className="font-serif-display text-4xl font-medium mb-8">You May Also Love</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {(product.related_products || []).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Size Chart Modal */}
      {sizeChartOpen && product.size_chart && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="bg-[#fbfaf7] rounded-2xl max-w-lg w-full p-6 border border-[#e8e2d8] shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-serif-display text-2xl">Size Guide ({product.size_chart.unit})</h3>
              <button onClick={() => setSizeChartOpen(false)}><X size={20} /></button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#ddd5ca] text-[10px] uppercase tracking-wider text-[#756e67]">
                    <th className="py-2 pr-3">Size</th>
                    <th className="py-2 pr-3">Bust / Saree</th>
                    <th className="py-2 pr-3">Waist / Blouse</th>
                    <th className="py-2 pr-3">Hip / Width</th>
                    <th className="py-2">Length</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eee8df]">
                  {product.size_chart.rows.map((row) => (
                    <tr key={row.size}>
                      <td className="py-2.5 pr-3 font-semibold">{row.size}</td>
                      <td className="py-2.5 pr-3">{row.bust}</td>
                      <td className="py-2.5 pr-3">{row.waist}</td>
                      <td className="py-2.5 pr-3">{row.hip}</td>
                      <td className="py-2.5">{row.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
