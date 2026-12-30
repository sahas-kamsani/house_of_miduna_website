"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, MessageCircle, Star } from "lucide-react";
import { useApp } from "@/lib/context";
import { buildWhatsAppLink, formatINR } from "@/lib/format";
import { apiFetch, trackEvent } from "@/lib/api";
import type { Product } from "@/lib/types";

interface BadgeDefaults {
  badge_new_label: string;
  badge_bestseller_label: string;
  badge_preorder_label: string;
  badge_show_discount: boolean;
  badge_discount_format: string;
}

const DEFAULT_BADGES: BadgeDefaults = {
  badge_new_label: "New",
  badge_bestseller_label: "Bestseller",
  badge_preorder_label: "Pre-Order",
  badge_show_discount: true,
  badge_discount_format: "-{pct}%",
};

let cachedBadgePromise: Promise<BadgeDefaults> | null = null;

function loadGlobalBadges(): Promise<BadgeDefaults> {
  if (!cachedBadgePromise) {
    cachedBadgePromise = fetch("/api/content")
      .then((r) => r.json())
      .then((d) => {
        const c = d?.content || {};
        return {
          badge_new_label: c.badge_new_label || DEFAULT_BADGES.badge_new_label,
          badge_bestseller_label: c.badge_bestseller_label || DEFAULT_BADGES.badge_bestseller_label,
          badge_preorder_label: c.badge_preorder_label || DEFAULT_BADGES.badge_preorder_label,
          badge_show_discount: c.badge_show_discount !== false,
          badge_discount_format: c.badge_discount_format || DEFAULT_BADGES.badge_discount_format,
        };
      })
      .catch(() => DEFAULT_BADGES);
  }
  return cachedBadgePromise;
}

export default function ProductCard({ product }: { product: Product }) {
  const { wishlistIds, toggleWishlist } = useApp();
  const [badges, setBadges] = useState<BadgeDefaults>(DEFAULT_BADGES);
  const inWishlist = wishlistIds.includes(product.id);

  useEffect(() => {
    let active = true;
    loadGlobalBadges().then((b) => {
      if (active) setBadges(b);
    });
    return () => {
      active = false;
    };
  }, []);

  const discount =
    product.compare_at_price && product.compare_at_price > product.base_price
      ? Math.round(
          ((product.compare_at_price - product.base_price) /
            product.compare_at_price) *
            100
        )
      : 0;

  const customDiscountText = (product.discount_badge_text || "").trim();
  const showDiscountPill =
    badges.badge_show_discount &&
    product.show_discount_badge !== false &&
    (Boolean(customDiscountText) || discount > 0);
  const discountLabel = customDiscountText
    ? customDiscountText
    : badges.badge_discount_format.replace("{pct}", String(discount));
  const extraTags = (product.custom_badges || []).filter(Boolean);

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

        {/* Badges (editable globally in CMS & per product in Admin) */}
        <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5 pointer-events-none">
          {product.is_preorder && badges.badge_preorder_label && (
            <span className="px-2.5 py-1 rounded-full bg-[#c79a52] text-white text-[9px] uppercase tracking-[1.2px] font-medium shadow-sm">
              {badges.badge_preorder_label}
            </span>
          )}
          {!product.is_preorder && product.is_new_arrival && badges.badge_new_label && (
            <span className="px-2.5 py-1 rounded-full bg-[#79152a] text-white text-[9px] uppercase tracking-[1.2px] font-medium shadow-sm">
              {badges.badge_new_label}
            </span>
          )}
          {product.is_bestseller && badges.badge_bestseller_label && (
            <span className="px-2.5 py-1 rounded-full bg-[#fbfaf7]/95 text-[#45151d] text-[9px] uppercase tracking-[1.2px] font-medium shadow-sm">
              {badges.badge_bestseller_label}
            </span>
          )}
          {showDiscountPill && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#2c2724]/85 text-white text-[9px] uppercase tracking-[0.8px]">
              {discountLabel}
            </span>
          )}
          {extraTags.map((tag) => (
            <span
              key={tag}
              className="px-2.5 py-0.5 rounded-full bg-[#45151d]/90 text-[#e7cda0] text-[9px] uppercase tracking-[0.8px] shadow-sm"
            >
              {tag}
            </span>
          ))}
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
