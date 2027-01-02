"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import ProductCard from "@/components/ProductCard";
import PageLoader from "@/components/PageLoader";
import InstagramReelsSection, { type InstagramFeedItem } from "@/components/InstagramReelsSection";
import { apiFetch } from "@/lib/api";
import { buildWhatsAppLink } from "@/lib/format";
import type { Category, Product } from "@/lib/types";

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [siteContent, setSiteContent] = useState<Record<string, any> | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [igPosts, setIgPosts] = useState<InstagramFeedItem[]>([]);
  const [igMeta, setIgMeta] = useState<{ handle?: string; profile_url?: string }>({});
  const [reelsLoading, setReelsLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<{ products: Product[] }>("/products"),
      apiFetch<{ categories: Category[] }>("/categories"),
      apiFetch<{ content: Record<string, any> }>("/content"),
    ])
      .then(([prodRes, catRes, cmsRes]) => {
        setProducts(prodRes.products || []);
        setCategories(catRes.categories || []);
        setSiteContent(cmsRes.content || null);
        setHeroImgFailed(false);
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    apiFetch<{ handle?: string; profile_url?: string; posts?: InstagramFeedItem[] }>("/instagram/feed")
      .then((igRes) => {
        setIgPosts(igRes.posts || []);
        setIgMeta({ handle: igRes.handle, profile_url: igRes.profile_url });
      })
      .catch(() => {})
      .finally(() => setReelsLoading(false));
  }, []);

  const heroImage = siteContent?.hero_image ? String(siteContent.hero_image).trim() : "";
  const heroEyebrow = siteContent?.hero_eyebrow || "✧   The festive edit";
  const igHandleClean = String(siteContent?.instagram_handle || igMeta.handle || "wardrobewins_3107")
    .replace(/^https?:\/\/(?:www\.|m\.)?instagram\.com\//i, "")
    .split("?")[0]
    .replace(/^\/+|\/+$/g, "")
    .replace(/^@+/, "") || "wardrobewins_3107";
  const igProfileUrl = `https://www.instagram.com/${igHandleClean}/`;

  const CATEGORY_ORDER: Record<string, number> = { sarees: 0, dresses: 1, frocks: 2 };
  const filteredProducts = products
    .filter((p) => {
      if (activeFilter === "all") return true;
      if (activeFilter === "preorder") return p.is_preorder;
      return p.category_slug === activeFilter;
    })
    .sort((a, b) => {
      if (activeFilter !== "all") return 0;
      const ra = CATEGORY_ORDER[(a.category_slug || "").toLowerCase()] ?? 99;
      const rb = CATEGORY_ORDER[(b.category_slug || "").toLowerCase()] ?? 99;
      return ra - rb;
    });

  const filterButtons = [
    { id: "all", label: "All" },
    ...(categories.length > 0
      ? categories.map((c) => ({ id: c.slug, label: c.name }))
      : [
          { id: "sarees", label: "Sarees" },
          { id: "dresses", label: "Dresses" },
          { id: "frocks", label: "Frocks" },
        ]),
  ];

  return (
    <div className="bg-[#fffaf1] text-[#501422]">
      {/* ==================== 1. SINGLE EDITORIAL HERO BANNER ==================== */}
      <section className="relative isolate overflow-hidden bg-[#370b15] text-[#fff8e9] h-[460px] sm:h-[560px] md:h-[clamp(540px,48vw,780px)] flex items-end md:items-center px-[5%] md:px-[9%] pb-14 sm:pb-16 md:pb-0">
        {/* Background Portrait (only renders once CMS content loads; hides cleanly if removed or broken) */}
        {heroImage && !heroImgFailed && (
          <img
            id="portrait"
            key={heroImage}
            src={heroImage}
            alt={siteContent?.hero_line1 ? `${siteContent.hero_line1} ${siteContent.hero_highlight || ""}`.trim() : "House of Midhuna"}
            fetchPriority="high"
            decoding="async"
            onError={() => setHeroImgFailed(true)}
            className="absolute right-0 top-0 h-full w-full md:w-[60%] object-cover object-[50%_18%] -z-20 transition-opacity duration-500"
          />
        )}
        {/* Wine gradient overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[linear-gradient(transparent_27%,#30071255_45%,#300712ef_95%)] md:bg-[linear-gradient(90deg,#390b16_22%,#390b16_40%,transparent_66%),linear-gradient(transparent_78%,#22060985)]"
        />

        {/* Hero Copy */}
        <div className="max-w-xl">
          <small className="block font-sans text-[11px] sm:text-[12px] uppercase tracking-[2.6px] text-[#efd296] font-medium">
            {heroEyebrow}
          </small>
          <h1 className="font-serif-display font-medium text-[clamp(54px,13vw,112px)] md:text-[clamp(64px,6.8vw,118px)] leading-[0.95] my-4 md:my-7 text-[#fff8e9]">
            {siteContent?.hero_line1 || "Dress Your"}
            <br />
            <em className="text-[#efd296] italic">
              {siteContent?.hero_highlight || "Confidence"}
            </em>
          </h1>
          <a
            href="#shop"
            className="inline-block bg-[#fff6e4] text-[#501422] px-6 py-4 text-[12px] font-medium uppercase tracking-[1.8px] hover:opacity-85 transition-opacity"
          >
            {siteContent?.hero_cta1 || "Shop the collection"} &nbsp; ⟶
          </a>
          <p className="mt-5 inline-flex flex-wrap items-center gap-x-2 gap-y-1 border border-[#efd296]/40 bg-[#300712]/70 backdrop-blur-xs px-3.5 py-2 text-[11px] sm:text-xs text-[#fff8e9]/95 leading-snug">
            <span>
              Online payments (Razorpay) will be live in 3–4 days — till then, you can order directly on
            </span>
            <a
              href={buildWhatsAppLink("Hi House of Midhuna, I would like to place an order.")}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#efd296] underline underline-offset-2 hover:opacity-85"
            >
              WhatsApp ↗
            </a>
          </p>
        </div>
      </section>

      {/* ==================== 2. THE COLLECTION (Live Backend Catalog) ==================== */}
      <section id="shop" className="max-w-[1440px] mx-auto px-[5%] sm:px-[6%] py-14 sm:py-20 text-center scroll-mt-20">
        <small className="block text-[11px] sm:text-[12px] uppercase tracking-[2.6px] text-[#895a21] font-medium">
          House of Midhuna
        </small>
        <h2 className="font-serif-display font-medium text-[clamp(42px,4vw,74px)] leading-none text-[#501422] mt-3 mb-7">
          The Collection
        </h2>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-7 mb-10">
          {filterButtons.map((btn) => {
            const active = activeFilter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveFilter(btn.id)}
                className={`text-[14px] sm:text-[15px] pb-1 border-b transition-colors ${
                  active
                    ? "border-[#501422] text-[#501422] font-medium"
                    : "border-transparent text-[#895a21] hover:text-[#501422]"
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>

        {/* 3-Column Editorial Grid */}
        {loading ? (
          <PageLoader label="Loading collection..." />
        ) : filteredProducts.length === 0 ? (
          <p className="py-12 text-sm text-[#895a21]">No pieces found in this category yet.</p>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-7 sm:gap-x-7 sm:gap-y-10 text-left">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        <div className="mt-12">
          <Link
            href="/shop"
            className="inline-block border border-[#501422] text-[#501422] px-8 py-3.5 text-[11px] uppercase tracking-[2px] hover:bg-[#501422] hover:text-[#fff8e9] transition-colors"
          >
            Browse Full Catalogue ⟶
          </Link>
        </div>
      </section>

      {/* ==================== 3. INSTAGRAM REELS & HIGHLIGHTS ==================== */}
      <InstagramReelsSection
        posts={igPosts}
        loading={reelsLoading}
        handle={`@${igHandleClean}`}
        profileUrl={igProfileUrl}
      />

      {/* ==================== 4. OUR STORY — BY VARSHITHA (98c1b89) ==================== */}
      <section
        id="story"
        className="bg-[#f6ecdc] px-[7%] md:px-[12%] py-14 md:py-20 scroll-mt-20"
      >
        <div className="max-w-[1280px] mx-auto flex flex-col md:flex-row items-center gap-10 md:gap-[8%]">
          <img
            src={siteContent?.logo_url || "/images/logo.png"}
            alt="House of Midhuna by Varshitha"
            loading="lazy"
            className="w-64 sm:w-80 md:w-[40%] max-w-[420px] object-contain mix-blend-multiply"
          />
          <div className="flex-1 text-center md:text-left">
            <small className="block text-[11px] sm:text-[12px] uppercase tracking-[2.6px] text-[#895a21] font-medium">
              {siteContent?.about_eyebrow || "Our story"}
            </small>
            <h2 className="font-serif-display font-medium text-[clamp(40px,4vw,72px)] leading-none text-[#501422] mt-3 mb-6">
              {siteContent?.about_title || "By Varshitha"}
            </h2>
            <p className="text-[16px] leading-[1.7] text-[#501422]/90 mb-4 whitespace-pre-line">
              {siteContent?.about_body ||
                "At House of Midhuna, we love seeing a familiar detail in a new setting. A woven Paithani border swings at the hem of a frock. Lotus motifs catch the light as you turn."}
            </p>
            {(siteContent?.about_body2 !== "") && (
              <p className="text-[16px] leading-[1.7] text-[#501422]/90 mb-6 whitespace-pre-line">
                {siteContent?.about_body2 ||
                  "From a silk saree for a wedding to a gathered dress for Sunday lunch, our collection brings those details into the moments you dress for."}
              </p>
            )}
            <div className="flex flex-wrap justify-center md:justify-start gap-6 text-[15px] text-[#501422]">
              <a
                href={igProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 hover:opacity-70"
              >
                Instagram ↗
              </a>
              <a
                href="https://www.youtube.com/@Varshithagoud3107"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 hover:opacity-70"
              >
                YouTube ↗
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
