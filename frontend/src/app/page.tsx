"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import ProductCard from "@/components/ProductCard";
import { apiFetch } from "@/lib/api";
import type { Category, Product } from "@/lib/types";

interface HeroSlide {
  image: string;
  alt: string;
  eyebrow: string;
  href: string;
  label: string;
}

const DEFAULT_SLIDES: HeroSlide[] = [
  {
    image: "/images/saree-kanjeevaram.jpg",
    alt: "Heritage Wine Kanjeevaram Saree",
    eyebrow: "✧   The festive edit",
    href: "/product/heritage-wine-kanjeevaram-saree",
    label: "Shop this look",
  },
  {
    image: "/images/hom-red-lotus-front.jpg",
    alt: "Vermilion Red Lotus Paithani Frock",
    eyebrow: "✧   Paithani lotus collection",
    href: "/product/vermilion-red-lotus-paithani-frock",
    label: "Shop this look",
  },
  {
    image: "/images/hom-lime-gather-front.jpg",
    alt: "Lime Yellow Embroidered Gather Dress",
    eyebrow: "✧   Hand-embroidered cotton-linen",
    href: "/product/lime-yellow-embroidered-gather-dress",
    label: "Shop this look",
  },
];

export default function HomePage() {
  const [slideIdx, setSlideIdx] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [siteContent, setSiteContent] = useState<Record<string, any> | null>(null);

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
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIdx((i) => (i + 1) % DEFAULT_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const slides = DEFAULT_SLIDES;
  const activeSlide = slides[slideIdx];
  const prevSlide = () => setSlideIdx((i) => (i - 1 + slides.length) % slides.length);
  const nextSlide = () => setSlideIdx((i) => (i + 1) % slides.length);

  const filteredProducts = products.filter((p) => {
    if (activeFilter === "all") return true;
    if (activeFilter === "preorder") return p.is_preorder;
    return p.category_slug === activeFilter;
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
    { id: "preorder", label: "Pre-Orders" },
  ];

  return (
    <div className="bg-[#fffaf1] text-[#501422]">
      {/* ==================== 1. EDITORIAL HERO CAROUSEL (98c1b89) ==================== */}
      <section className="relative isolate overflow-hidden bg-[#370b15] text-[#fff8e9] h-[590px] md:h-[clamp(540px,48vw,780px)] flex items-end md:items-center px-[6%] md:px-[9%] pb-20 md:pb-0">
        {/* Background Portrait */}
        <img
          id="portrait"
          key={activeSlide.image}
          src={activeSlide.image}
          alt={activeSlide.alt}
          className="absolute right-0 top-0 h-full w-full md:w-[60%] object-cover object-[50%_18%] -z-20 transition-opacity duration-700"
        />
        {/* Wine gradient overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[linear-gradient(transparent_27%,#30071255_45%,#300712ef_95%)] md:bg-[linear-gradient(90deg,#390b16_22%,#390b16_40%,transparent_66%),linear-gradient(transparent_78%,#22060985)]"
        />

        {/* Hero Copy */}
        <div className="max-w-xl">
          <small className="block font-sans text-[11px] sm:text-[12px] uppercase tracking-[2.6px] text-[#efd296] font-medium">
            {siteContent?.hero_eyebrow || activeSlide.eyebrow}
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
        </div>

        {/* Slide Controls */}
        <div className="absolute bottom-5 md:bottom-[5%] left-[6%] md:left-[9%] flex items-center gap-3 text-[13px] tracking-[2px]">
          <button
            type="button"
            onClick={prevSlide}
            aria-label="Previous look"
            className="text-[22px] px-1 hover:opacity-70"
          >
            ←
          </button>
          <span>
            {String(slideIdx + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
          </span>
          <button
            type="button"
            onClick={nextSlide}
            aria-label="Next look"
            className="text-[22px] px-1 hover:opacity-70"
          >
            →
          </button>
        </div>

        {/* Shop this look */}
        <Link
          href={activeSlide.href}
          className="absolute bottom-7 md:bottom-[5%] right-[6%] text-[10px] sm:text-[12px] uppercase tracking-[2.4px] border-b border-[#fff8e9] pb-1 hover:opacity-75 transition-opacity"
        >
          {activeSlide.label} &nbsp; ↗
        </Link>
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
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-8">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="aspect-[3/4] bg-[#f6ecdc] animate-pulse" />
            ))}
          </div>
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

      {/* ==================== 3. OUR STORY — BY VARSHITHA (98c1b89) ==================== */}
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
              Our story
            </small>
            <h2 className="font-serif-display font-medium text-[clamp(40px,4vw,72px)] leading-none text-[#501422] mt-3 mb-6">
              By Varshitha
            </h2>
            <p className="text-[16px] leading-[1.7] text-[#501422]/90 mb-4">
              At House of Midhuna, we love seeing a familiar detail in a new setting. A woven
              Paithani border swings at the hem of a frock. Lotus motifs catch the light as you turn.
            </p>
            <p className="text-[16px] leading-[1.7] text-[#501422]/90 mb-6">
              From a silk saree for a wedding to a gathered dress for Sunday lunch, our collection
              brings those details into the moments you dress for.
            </p>
            <div className="flex flex-wrap justify-center md:justify-start gap-6 text-[15px] text-[#501422]">
              <a
                href="https://www.instagram.com/wardrobewins_3107/"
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
