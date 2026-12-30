"use client";

import React from "react";
import Link from "next/link";
import { Heart, MessageCircle, Star } from "lucide-react";
import { useApp } from "@/lib/context";
import { buildWhatsAppLink, formatINR } from "@/lib/format";
import { apiFetch, trackEvent } from "@/lib/api";
import type { Product } from "@/lib/types";

export default function ProductCard({ product }: { product: Product }) {
  const { wishlistIds, toggleWishlist } = useApp();
  const inWishlist = wishlistIds.includes(product.id);

  const discount =
    product.compare_at_price && product.compare_at_price > product.base_price
      ? Math.round(
          ((product.compare_at_price - product.base_price) /
            product.compare_at_price) *
            100
        )
      : 0;

  const waMessage = `Hi House of Midhuna, I would like to ${
    product.is_preorder ? "pre-order" : "order"
  } ${product.name} (${product.sku}) — ${formatINR(product.base_price)}.`;

  return (
    <article className="group flex flex-col">
      <div className="hom-card-media relative aspect-[3/4] overflow-hidden rounded-xl bg-[#eee7dc]">
        <Link href={`/product/${product.slug}`} className="block w-full h-full">
          <img
            src={product.primary_image}
            alt={product.name}
            className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
          />
        </Link>

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-none">
          {product.is_preorder && (
            <span className="px-2.5 py-1 rounded-full bg-[#c79a52] text-white text-[9px] uppercase tracking-[1.2px] font-medium shadow-sm">
              Pre-Order
            </span>
          )}
          {!product.is_preorder && product.is_new_arrival && (
            <span className="px-2.5 py-1 rounded-full bg-[#79152a] text-white text-[9px] uppercase tracking-[1.2px] font-medium shadow-sm">
              New
            </span>
          )}
          {product.is_bestseller && (
            <span className="px-2.5 py-1 rounded-full bg-[#fbfaf7]/95 text-[#45151d] text-[9px] uppercase tracking-[1.2px] font-medium shadow-sm">
              Bestseller
            </span>
          )}
          {discount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#2c2724]/85 text-white text-[9px] tracking-wide">
              -{discount}%
            </span>
          )}
        </div>

        {/* Wishlist button */}
        <button
          onClick={() => toggleWishlist(product.id)}
          aria-label="Toggle wishlist"
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[#fbfaf7]/90 backdrop-blur-sm flex items-center justify-center text-[#45151d] hover:bg-white shadow-sm transition-transform active:scale-90"
        >
          <Heart
            size={14}
            className={inWishlist ? "fill-[#79152a] text-[#79152a]" : ""}
          />
        </button>

        {/* Hover Quick Action Bar */}
        <div className="absolute inset-x-3 bottom-3 flex gap-2 translate-y-4 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
          <Link
            href={`/product/${product.slug}`}
            className="flex-1 h-10 rounded-full bg-[#fbfaf7]/95 text-[#2c2724] text-[9px] uppercase tracking-[1.3px] font-medium flex items-center justify-center hover:bg-[#45151d] hover:text-white transition-colors shadow"
          >
            View Piece
          </Link>
          <a
            href={buildWhatsAppLink(waMessage)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              trackEvent("whatsapp_click", { product_id: product.id });
              apiFetch("/whatsapp/lead", {
                method: "POST",
                body: JSON.stringify({ product_id: product.id, message: waMessage }),
              }).catch(() => {});
            }}
            aria-label="Order on WhatsApp"
            className="w-10 h-10 rounded-full bg-[#247a5a] text-white flex items-center justify-center hover:bg-[#1e674b] transition-colors shadow shrink-0"
          >
            <MessageCircle size={15} />
          </a>
        </div>
      </div>

      {/* Info */}
      <div className="pt-3.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link
            href={`/product/${product.slug}`}
            className="font-serif-display text-[19px] leading-snug text-[#2c2724] hover:text-[#79152a] transition-colors block truncate"
          >
            {product.name}
          </Link>
          <div className="flex items-center gap-2 text-[11px] text-[#756e67] mt-0.5">
            <span>{product.category_name}</span>
            {product.colors.length > 0 && (
              <>
                <span>·</span>
                <span className="truncate">{product.colors[0].name}</span>
              </>
            )}
          </div>
          {product.review_count > 0 && (
            <div className="flex items-center gap-1 mt-1 text-[11px] text-[#756e67]">
              <Star size={11} className="fill-[#c79a52] text-[#c79a52]" />
              <span>{product.avg_rating}</span>
              <span className="text-[#9a8f84]">({product.review_count})</span>
            </div>
          )}
        </div>
        <div className="text-right shrink-0">
          <strong className="text-sm font-semibold text-[#2c2724] block">
            {formatINR(product.base_price)}
          </strong>
          {product.compare_at_price && product.compare_at_price > product.base_price && (
            <span className="text-[11px] text-[#9a8f84] line-through">
              {formatINR(product.compare_at_price)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
