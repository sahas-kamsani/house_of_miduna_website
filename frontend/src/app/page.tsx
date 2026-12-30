"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  Instagram,
  MessageCircle,
  Play,
} from "lucide-react";
import ProductCard from "@/components/ProductCard";
import { apiFetch, trackEvent } from "@/lib/api";
import { useApp } from "@/lib/context";
import { INSTAGRAM_URL, SUPPORT_EMAIL, YOUTUBE_URL, buildWhatsAppLink } from "@/lib/format";
import type { FaqItem, Product } from "@/lib/types";

const YT_SHORTS = [
  { id: "biBGZhW9Cgg", title: "Navratri Lookbook · Ep 1", fallback: "/images/hom-red-lotus-front.jpg" },
  { id: "TKxGGe3AG5Y", title: "Navratri Lookbook · Ep 2", fallback: "/images/hom-lime-gather-front.jpg" },
  { id: "nduGKZWazV4", title: "Navratri Lookbook · Ep 3", fallback: "/images/hom-forest-lotus-front.jpg" },
  { id: "ANEBgMT-7Zc", title: "Navratri Lookbook · Ep 4", fallback: "/images/hom-leaf-gather-front.jpg" },
  { id: "VgX5D1TgQC0", title: "Bathukamma · Dress M01", fallback: "/images/hom-red-lotus-back.jpg" },
  { id: "DHmyoxLILUE", title: "Outfit inspo", fallback: "/images/hom-forest-lotus-flare.jpg" },
];

const MARQUEE_ITEMS = [
  "New Arrivals",
  "Sarees",
  "Dresses",
  "Frocks",
  "Pre-Orders",
  "Ethnic Wear",
  "Western Wear",
  "Fusion",
  "Daily Wear",
  "Fashion · Beauty · Travel",
  "@Varshithagoud3107",
  "Dress Your Confidence",
];

const CATEGORY_CARDS = [
  {
    num: "01",
    title: "Ethnic Wear & Sarees",
    desc: "Festive Paithani borders, lotus motifs & celebration-ready drapes.",
    href: "/shop?category=frocks",
    bg: "bg-[#8b3038]",
    img: "/images/hom-red-lotus-front.jpg",
  },
  {
    num: "02",
    title: "Daily Dresses",
    desc: "Airy cotton-linen pleated dresses with floral yoke embroidery.",
    href: "/shop?category=dresses",
    bg: "bg-[#5a1d28]",
    img: "/images/hom-lime-gather-front.jpg",
  },
  {
    num: "03",
    title: "Festive Frocks & Fusion",
    desc: "East meets west — statement pleated frocks with woven borders.",
    href: "/shop?category=frocks",
    bg: "bg-[#bc8247]",
    img: "/images/hom-forest-lotus-front.jpg",
  },
  {
    num: "04",
    title: "Pre-Order Edit",
    desc: "Reserve upcoming embroidered styles with full online payment & priority dispatch.",
    href: "/pre-orders",
    bg: "bg-[#baa58e]",
    img: "/images/hom-leaf-gather-front.jpg",
  },
];

interface IgPost {
  id: string;
  image_url: string;
  caption: string;
  permalink: string;
  likes?: number;
  media_type?: string;
  is_video?: boolean;
  video_url?: string | null;
  embed_url?: string | null;
  source?: string;
}

interface IgFeedResponse {
  handle: string;
  profile_url: string;
  profile_embed_url?: string;
  mode: "graph_api_live" | "manual_embeds" | "curated_preview";
  videos?: IgPost[];
  posts: IgPost[];
}

export default function HomePage() {
  const { toast } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [siteContent, setSiteContent] = useState<Record<string, any> | null>(null);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [igPosts, setIgPosts] = useState<IgPost[]>([]);
  const [igMode, setIgMode] = useState<IgFeedResponse["mode"]>("curated_preview");
  const [igProfileEmbed, setIgProfileEmbed] = useState("https://www.instagram.com/wardrobewins_3107/embed");
  const [showProfileEmbed, setShowProfileEmbed] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);

  // Contact form
  const [contactForm, setContactForm] = useState({ name: "", contact: "", message: "" });
  const [formSentUrl, setFormSentUrl] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    Promise.all([
      apiFetch<{ products: Product[] }>("/products?sort=newest"),
      apiFetch<{ faqs: FaqItem[] }>("/faqs"),
      apiFetch<IgFeedResponse>("/instagram/feed"),
      apiFetch<{ content: Record<string, any> }>("/content"),
    ])
      .then(([p, f, ig, cms]) => {
        setProducts(p.products || []);
        setFaqs(f.faqs || []);
        if (f.faqs?.[0]) setOpenFaq(f.faqs[0].id);
        setIgPosts(ig.posts || []);
        setIgMode(ig.mode || "curated_preview");
        if (ig.profile_embed_url) setIgProfileEmbed(ig.profile_embed_url);
        if (cms?.content) setSiteContent(cms.content);
      })
      .catch(() => {})
      .finally(() => setLoadingProducts(false));
  }, []);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await apiFetch<{ whatsapp_url: string }>("/contact", {
        method: "POST",
        body: JSON.stringify(contactForm),
      });
      setFormSentUrl(res.whatsapp_url);
      trackEvent("whatsapp_click", { path: "contact_form" });
      window.open(res.whatsapp_url, "_blank", "noopener,noreferrer");
      toast("Enquiry saved! Press send in WhatsApp to finish.");
      setContactForm({ name: "", contact: "", message: "" });
    } catch (err: any) {
      toast(err.message || "Could not send enquiry.", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-[#fbfaf7] text-[#2c2724]">
      {/* ==================== 1. HERO ==================== */}
      <section
        id="home"
        style={{ background: "linear-gradient(105deg,#fff 0%,#faf8f3 70%,#f3eee4 100%)" }}
        className="scroll-mt-24 relative overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="absolute -top-32 -right-32 w-[540px] h-[540px] rounded-full bg-[#c79a52]/10 blur-3xl pointer-events-none"
        />
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-14 lg:py-24 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 hom-hero-enter">
            <p className="text-[10px] uppercase tracking-[3px] text-[#756e67] mb-4">
              {siteContent?.hero_eyebrow || "House of Midhuna"}
            </p>
            <h1 className="font-serif-display text-[60px] sm:text-[82px] xl:text-[104px] leading-[0.86] font-medium tracking-[-2.5px] text-[#2c2724]">
              <span className="block">{siteContent?.hero_line1 || "Dress Your"}</span>
              <span className="block">
                <em className="text-[#79152a] font-medium">{siteContent?.hero_highlight || "Confidence"}</em>
              </span>
            </h1>
            <p className="mt-7 font-serif-display italic text-xl text-[#79152a]">
              {siteContent?.hero_sub || "Wear who you are — beautifully."}
            </p>
            <p className="mt-3 max-w-xl font-serif-display text-[19px] leading-[1.75] text-[#716a63]">
              {siteContent?.hero_lead || "Ethnic wear, western styles, fusion looks, and daily essentials — designed for women who want elegance that travels with them, wherever they are."}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/shop"
                className="h-12 px-7 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.5px] inline-flex items-center justify-center hover:bg-[#79152a] hover:-translate-y-0.5 transition-all shadow-md"
              >
                {siteContent?.hero_cta1 || "Explore Collections"}
              </Link>
              <a
                href={`https://wa.me/${siteContent?.whatsapp_number || "919398062893"}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent("whatsapp_click", { path: "hero" })}
                className="h-12 px-7 rounded-full border border-[#cfc5b9] text-[#514943] text-[10px] uppercase tracking-[1.5px] inline-flex items-center justify-center hover:border-[#45151d] hover:text-[#45151d] hover:-translate-y-0.5 transition-all"
              >
                {siteContent?.hero_cta2 || "Chat on WhatsApp"}
              </a>
            </div>
            <div className="mt-10 flex flex-wrap gap-7 sm:gap-9 pt-2">
              <div className="pr-7 border-r border-[#e8e2d8]">
                <strong className="font-serif-display text-[26px] font-medium text-[#756e67] block leading-none">
                  {siteContent?.hero_stat1_value || "4"}
                </strong>
                <span className="text-[9px] uppercase tracking-[1.5px] text-[#91877e] mt-1.5 block">
                  {siteContent?.hero_stat1_label || "Style worlds"}
                </span>
              </div>
              <div className="pr-7 border-r border-[#e8e2d8]">
                <strong className="font-serif-display text-[26px] font-medium text-[#756e67] block leading-none">
                  {siteContent?.hero_stat2_value || "10–15d"}
                </strong>
                <span className="text-[9px] uppercase tracking-[1.5px] text-[#91877e] mt-1.5 block">
                  {siteContent?.hero_stat2_label || "India delivery"}
                </span>
              </div>
              <div>
                <strong className="font-serif-display text-[26px] font-medium text-[#756e67] block leading-none">
                  {siteContent?.hero_stat3_value || "1:1"}
                </strong>
                <span className="text-[9px] uppercase tracking-[1.5px] text-[#91877e] mt-1.5 block">
                  {siteContent?.hero_stat3_label || "Personal styling"}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col items-center lg:items-end hom-hero-enter-delay">
            <div className="hom-spotlight logo-frame relative w-full max-w-[440px] aspect-square rounded-[22px] bg-white border border-[#dfd9cf] shadow-[0_22px_55px_rgba(78,58,45,0.1)] grid place-items-center p-6 overflow-hidden transition-shadow duration-300 hover:shadow-[0_28px_65px_rgba(121,21,42,0.16)]">
              <img
                src={siteContent?.hero_image || "/images/logo.png"}
                alt="House of Midhuna emblem"
                className="w-[92%] h-[92%] object-contain"
              />
              <svg className="hom-frame-line" aria-hidden="true">
                <rect x="0.5%" y="0.5%" width="99%" height="99%" rx="18" pathLength="1" />
              </svg>
              <span className="hom-frame-sweep" aria-hidden="true" />
            </div>
            <p className="mt-4 text-[10px] uppercase tracking-[3px] text-[#8a8178]">
              House of Midhuna
            </p>
          </div>
        </div>
      </section>

      {/* ==================== 2. MARQUEE STRIP ==================== */}
      <section className="hom-strip bg-[#45151d] text-white py-3.5 overflow-hidden border-y border-[#c79a52]/25">
        <div className="hom-strip-track font-serif-display text-[15px] tracking-[1.2px]">
          {[...(siteContent?.marquee_items || MARQUEE_ITEMS), ...(siteContent?.marquee_items || MARQUEE_ITEMS)].map((item: string, idx: number) => (
            <React.Fragment key={`${item}-${idx}`}>
              <span>{item}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#c79a52]" />
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* ==================== 3. CATEGORIES (What we offer) ==================== */}
      <section id="categories" className="scroll-mt-24 bg-[#fdfcf9] py-20 lg:py-24">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12">
        <div className="text-center mb-12">
          <p className="text-[10px] uppercase tracking-[3px] text-[#756e67] mb-2">Discover</p>
          <h2 className="font-serif-display text-4xl sm:text-[54px] font-medium text-[#2c2724] leading-tight">
            What we offer
          </h2>
          <p className="mt-2 font-serif-display text-lg text-[#897f76]">
            Four worlds of style — one house of confidence.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {CATEGORY_CARDS.map((card, idx) => {
            const dynamicImg = siteContent?.[`cat${idx + 1}_image`] || card.img;
            return (
            <Link
              key={card.num}
              href={card.href}
              className={`hom-spotlight category-card group relative h-[320px] rounded-[18px] overflow-hidden text-white p-6 flex flex-col justify-end transition-all duration-500 hover:-translate-y-1.5 shadow-[0_14px_34px_rgba(48,25,20,0.12)] ${card.bg}`}
            >
              <img
                src={dynamicImg}
                alt={card.title}
                className="absolute inset-0 w-full h-full object-cover object-top opacity-70 group-hover:scale-105 group-hover:opacity-80 transition-all duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#2b1015]/88 via-[#2b1015]/20 to-transparent" />
              <span className="relative z-10 text-[10px] tracking-[2px] mb-auto text-white/85">
                {card.num}
              </span>
              <h3 className="relative z-10 font-serif-display text-[30px] leading-tight font-medium">
                {card.title}
              </h3>
              <p className="relative z-10 mt-1.5 font-serif-display text-[15px] text-white/85 leading-snug">
                {card.desc}
              </p>
            </Link>
            );
          })}
        </div>
        </div>
      </section>

      {/* ==================== 4. FEATURED COLLECTIONS (LIVE DB PRODUCTS) ==================== */}
      <section id="collections" className="scroll-mt-24 bg-[#fffdf8] border-y border-[#e8e2d8] py-20 lg:py-24">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <p className="text-[10px] uppercase tracking-[3px] text-[#756e67] mb-2">Shop</p>
              <h2 className="font-serif-display text-4xl sm:text-[54px] font-medium text-[#2c2724] leading-none">
                Featured <em className="text-[#79152a] font-medium">collections</em>
              </h2>
              <p className="mt-2 font-serif-display text-lg text-[#897f76]">
                Order online directly or enquire on WhatsApp for sizes, colours &amp; shipping.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <Link
                href="/shop"
                className="text-[10px] uppercase tracking-[1.5px] border-b border-[#2c2724] pb-1.5 inline-flex items-center gap-2 hover:text-[#79152a] hover:border-[#79152a]"
              >
                Shop full catalog <ArrowRight size={13} />
              </Link>
              <a
                href="https://wa.me/919398062893?text=Hi%20House%20of%20Midhuna%2C%20what%27s%20new%20this%20week%3F"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] uppercase tracking-[1.5px] text-[#247a5a] border-b border-[#247a5a] pb-1.5 inline-flex items-center gap-1.5"
              >
                Ask what&apos;s new &rarr;
              </a>
            </div>
          </div>

          {loadingProducts ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-10">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="space-y-3">
                  <div className="aspect-[3/4] rounded-xl bg-[#eee7dc] animate-pulse" />
                  <div className="h-4 bg-[#eee7dc] rounded w-2/3 animate-pulse" />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="py-16 text-center bg-[#f6f3ec] rounded-2xl border border-[#e8e2d8]">
              <p className="font-serif-display text-2xl text-[#2c2724]">
                Collections are loading — make sure the Flask API is running on port 5001.
              </p>
              <Link href="/shop" className="mt-4 inline-block px-6 py-2.5 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-widest">
                Open Shop
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-10">
              {products.slice(0, 6).map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ==================== 5. VARSHITHAGOUD ON YOUTUBE ==================== */}
      <section id="youtube" className="scroll-mt-24 max-w-[1440px] mx-auto px-6 lg:px-12 py-20 lg:py-24">
        <div className="text-center mb-12">
          <p className="text-[10px] uppercase tracking-[3px] text-[#756e67] mb-2">On camera</p>
          <h2 className="font-serif-display text-4xl sm:text-[54px] font-medium text-[#2c2724]">
            Varshithagoud on YouTube
          </h2>
          <p className="mt-2 font-serif-display text-lg text-[#897f76]">
            Fashion ideas, beauty tips, and travel experiences — style, glow, and adventure.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          {/* Featured Video */}
          <article className="lg:col-span-8 bg-white border border-[#e8e2d8] rounded-2xl overflow-hidden flex flex-col luxury-shadow">
            <div className="relative aspect-video bg-[#2c2724] overflow-hidden">
              {videoPlaying ? (
                <iframe
                  src="https://www.youtube.com/embed/Jkh462sY4P0?autoplay=1&rel=0"
                  title="My Journey - How I landed as Data Engineer"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setVideoPlaying(true)}
                  aria-label="Play My Journey - How I landed as Data Engineer"
                  className="group relative w-full h-full block"
                >
                  <img
                    src={siteContent?.yt_thumb_image || "https://i.ytimg.com/vi/Jkh462sY4P0/hqdefault.jpg"}
                    onError={(e) => {
                      const img = e.currentTarget as HTMLImageElement;
                      img.onerror = null;
                      img.src = "/images/hom-red-lotus-front.jpg";
                    }}
                    alt="My Journey — How I landed as Data Engineer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-[#2c1216]/35 group-hover:bg-[#2c1216]/20 transition-colors flex items-center justify-center">
                    <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/95 text-[#79152a] shadow-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Play size={28} className="fill-[#79152a] ml-1" />
                    </span>
                  </div>
                </button>
              )}
            </div>
            <div className="p-6 sm:p-7 flex flex-col flex-1 justify-between">
              <div>
                <span className="inline-block px-2.5 py-1 rounded-full bg-[#79152a] text-white text-[9px] uppercase tracking-wider mb-3">
                  Featured
                </span>
                <h3 className="font-serif-display text-2xl sm:text-3xl text-[#2c2724]">
                  My Journey — How I landed as Data Engineer
                </h3>
                <p className="mt-2 text-sm text-[#6b645c] leading-relaxed">
                  The latest public video on @Varshithagoud3107. Watch on the site, then subscribe
                  for styling, glow, and travel stories.
                </p>
              </div>
              <a
                href="https://www.youtube.com/watch?v=Jkh462sY4P0"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[1.5px] text-[#79152a] border-b border-[#79152a] pb-1 w-fit"
              >
                Open on YouTube &rarr;
              </a>
            </div>
          </article>

          {/* Channel Card */}
          <aside className="lg:col-span-4 bg-[#f6f3ec] border border-[#e8e2d8] rounded-2xl p-7 text-center flex flex-col items-center justify-center">
            <img
              src={siteContent?.yt_avatar_image || "/images/logo.png"}
              alt="Varshithagoud YouTube"
              className="w-24 h-24 rounded-full object-contain bg-white border-2 border-[#c79a52] p-1 shadow-md mb-4"
            />
            <h3 className="font-serif-display text-3xl text-[#2c2724]">Varshithagoud</h3>
            <p className="text-[11px] uppercase tracking-[1.8px] text-[#79152a] mt-1">
              @Varshithagoud3107
            </p>
            <p className="mt-3 font-serif-display text-base text-[#5e574f] leading-relaxed max-w-xs">
              Hello guys ✨ — this is your space for fashion ideas, beauty tips, and travel
              experiences.
            </p>
            <div className="mt-6 w-full grid grid-cols-2 gap-4 py-4 border-y border-[#e8e2d8]">
              <div>
                <strong className="font-serif-display text-3xl text-[#45151d] block leading-none">
                  196
                </strong>
                <span className="text-[9px] uppercase tracking-[1.5px] text-[#756e67] mt-1 block">
                  Subscribers
                </span>
              </div>
              <div>
                <strong className="font-serif-display text-3xl text-[#45151d] block leading-none">
                  125
                </strong>
                <span className="text-[9px] uppercase tracking-[1.5px] text-[#756e67] mt-1 block">
                  Videos
                </span>
              </div>
            </div>
            <a
              href="https://www.youtube.com/@Varshithagoud3107?sub_confirmation=1"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 w-full h-11 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.5px] flex items-center justify-center hover:bg-[#79152a] transition-colors"
            >
              Subscribe on YouTube
            </a>
          </aside>
        </div>

        {/* 3 Themes */}
        <div className="mt-8 grid md:grid-cols-3 gap-4">
          {[
            { num: "01", title: "Fashion ideas", desc: "Looks, layering, and everyday elegance." },
            { num: "02", title: "Beauty tips", desc: "Glow notes that travel with you." },
            { num: "03", title: "Travel experiences", desc: "Wardrobe stories from the road." },
          ].map((t) => (
            <a
              key={t.num}
              href="https://www.youtube.com/@Varshithagoud3107/videos"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white border border-[#e8e2d8] rounded-2xl p-6 hover:border-[#c79a52] hover:-translate-y-1 transition-all"
            >
              <span className="text-[10px] tracking-[2px] text-[#c79a52] font-semibold">
                {t.num}
              </span>
              <h3 className="font-serif-display text-2xl text-[#2c2724] mt-2">{t.title}</h3>
              <p className="text-xs text-[#756e67] mt-1">{t.desc}</p>
            </a>
          ))}
        </div>

        {/* Shorts Row */}
        <div className="mt-12">
          <div className="flex items-end justify-between mb-5">
            <div>
              <p className="text-[10px] uppercase tracking-[2.4px] text-[#756e67]">Shorts</p>
              <h3 className="font-serif-display text-3xl text-[#2c2724]">From @Varshithagoud3107</h3>
            </div>
            <a
              href="https://www.youtube.com/@Varshithagoud3107/shorts"
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-5 rounded-full border border-[#cfc5b9] text-[10px] uppercase tracking-[1.4px] flex items-center hover:border-[#45151d]"
            >
              All Shorts
            </a>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {YT_SHORTS.map((s) => (
              <a
                key={s.id}
                href={`https://www.youtube.com/shorts/${s.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative aspect-[3/4] rounded-xl overflow-hidden bg-[#2c2724]"
              >
                <img
                  src={`https://i.ytimg.com/vi/${s.id}/hqdefault.jpg`}
                  onError={(e) => {
                    const img = e.currentTarget as HTMLImageElement;
                    img.onerror = null;
                    img.src = s.fallback;
                  }}
                  alt={s.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                <span className="absolute bottom-2.5 left-2.5 right-2.5 text-[11px] font-medium text-white leading-snug">
                  {s.title}
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== 6. ABOUT / OUR STORY ==================== */}
      <section id="about" className="scroll-mt-24 bg-[#f5f2eb] border-y border-[#e8e2d8] py-20 lg:py-24">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-[10px] uppercase tracking-[3px] text-[#756e67]">Our story</p>
            <h2 className="font-serif-display text-4xl sm:text-[54px] leading-tight font-medium text-[#2c2724]">
              A house built for <em className="text-[#70645b]">her</em>
            </h2>
            <p className="font-serif-display text-[19px] text-[#6b645c] leading-[1.75] max-w-2xl">
              <strong>House of Midhuna</strong> is a women&apos;s clothing label created for women
              who dress with intention. From festive ethnic wear to western cuts, fusion statements,
              and daily essentials — every piece is chosen so you feel radiant in your own skin.
            </p>
            <p className="font-serif-display text-[19px] text-[#6b645c] leading-[1.75] max-w-2xl">
              Founded by <strong>Varshitha</strong>, the house lives online too — Instagram{" "}
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="underline text-[#79152a]">
                @wardrobewins_3107
              </a>{" "}
              and YouTube{" "}
              <a href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer" className="underline text-[#79152a]">
                @Varshithagoud3107
              </a>{" "}
              for fashion ideas, beauty tips, and travel.
            </p>
            <div className="pt-4 flex flex-wrap gap-3">
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 px-6 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.5px] inline-flex items-center gap-2 hover:bg-[#79152a]"
              >
                <Instagram size={14} /> Follow on Instagram
              </a>
              <a
                href={YOUTUBE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 px-6 rounded-full border border-[#cfc5b9] text-[#45151d] text-[10px] uppercase tracking-[1.5px] inline-flex items-center hover:border-[#45151d]"
              >
                Watch on YouTube
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#79152a] text-white rounded-[20px] p-9 sm:p-11 luxury-shadow">
            <blockquote>
              <p className="font-serif-display italic text-3xl sm:text-4xl leading-snug">
                “Dress Your Confidence.”
              </p>
              <cite className="block not-italic mt-2 font-serif-display text-base text-white/75">
                Wear who you are — beautifully.
              </cite>
            </blockquote>
            <ul className="mt-7 space-y-2.5 font-serif-display text-[17px] text-white/92">
              <li>• Ethnic, western, fusion &amp; daily wear</li>
              <li>• Delivered across India in 10–15 days</li>
              <li>• Pre-orders with full online payment &amp; tracking</li>
              <li>• Personal styling &amp; orders on WhatsApp</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ==================== 7. LOOKBOOK MOODS ==================== */}
      <section id="lookbook" className="scroll-mt-24 bg-[#fff] py-20 lg:py-24">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-12">
        <div className="text-center mb-12">
          <p className="text-[10px] uppercase tracking-[3px] text-[#756e67] mb-2">Inspiration</p>
          <h2 className="font-serif-display text-4xl sm:text-[54px] font-medium text-[#2c2724]">
            Lookbook moods
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 md:grid-rows-2 gap-4 md:h-[560px]">
          <Link
            href="/product/vermilion-red-lotus-paithani-frock"
            className="group relative md:col-span-2 md:row-span-2 rounded-2xl overflow-hidden bg-[#8b3038] min-h-[320px]"
          >
            <img src={siteContent?.lookbook1_image || "/images/hom-red-lotus-front.jpg"} alt="Style" className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#2c1116]/70 via-transparent to-transparent" />
            <span className="absolute bottom-5 left-5 text-white font-serif-display text-2xl">
              <b className="block font-sans text-[9px] tracking-[2px] text-[#e7cda0]">01</b> Heritage Red Lotus
            </span>
          </Link>
          <Link
            href="/product/forest-green-lotus-paithani-frock"
            className="group relative rounded-2xl overflow-hidden bg-[#5a1d28] min-h-[250px]"
          >
            <img src={siteContent?.lookbook2_image || "/images/hom-forest-lotus-flare.jpg"} alt="Glow" className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#2c1116]/70 via-transparent to-transparent" />
            <span className="absolute bottom-4 left-4 text-white font-serif-display text-xl">
              <b className="block font-sans text-[9px] tracking-[2px] text-[#e7cda0]">02</b> Forest Green Flare
            </span>
          </Link>
          <Link
            href="/product/lime-yellow-embroidered-gather-dress"
            className="group relative rounded-2xl overflow-hidden bg-[#bc8247] min-h-[250px]"
          >
            <img src={siteContent?.lookbook3_image || "/images/hom-lime-gather-flare.jpg"} alt="Adventure" className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#2c1116]/70 via-transparent to-transparent" />
            <span className="absolute bottom-4 left-4 text-white font-serif-display text-xl">
              <b className="block font-sans text-[9px] tracking-[2px] text-[#e7cda0]">03</b> Sunlit Lime Gather
            </span>
          </Link>
          <Link
            href="/product/leaf-green-embroidered-gather-dress"
            className="group relative md:col-span-2 rounded-2xl overflow-hidden bg-[#baa58e] min-h-[250px]"
          >
            <img src={siteContent?.lookbook4_image || "/images/hom-leaf-gather-flare.jpg"} alt="Fashion · Beauty · Travel" className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#2c1116]/70 via-transparent to-transparent" />
            <span className="absolute bottom-4 left-5 text-white font-serif-display text-2xl">
              <b className="block font-sans text-[9px] tracking-[2px] text-[#e7cda0]">04</b> Fashion · Beauty · Travel
            </span>
          </Link>
        </div>

        {/* Instagram @wardrobewins_3107 — Videos, Reels & Live Profile Embed */}
        <div className="mt-16 pt-12 border-t border-[#e8e2d8]">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-[10px] uppercase tracking-[2.4px] text-[#756e67]">
                Instagram · @wardrobewins_3107
              </p>
              <h3 className="font-serif-display text-3xl text-[#2c2724] mt-1">
                {igMode === "graph_api_live"
                  ? "Latest Reels & Videos (Live)"
                  : igMode === "manual_embeds"
                  ? "Featured Instagram Reels"
                  : "From @wardrobewins_3107"}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {igMode === "curated_preview" && (
                <button
                  type="button"
                  onClick={() => setShowProfileEmbed((v) => !v)}
                  className="h-9 px-4 rounded-full border border-[#45151d] text-[#45151d] text-[10px] uppercase tracking-[1.3px] hover:bg-[#45151d] hover:text-white transition-colors"
                >
                  {showProfileEmbed ? "Hide Live Profile Card" : "Preview Live Profile"}
                </button>
              )}
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-4 rounded-full bg-[#79152a] text-white text-[10px] uppercase tracking-[1.3px] inline-flex items-center gap-1.5 hover:bg-[#45151d] transition-colors"
              >
                <Instagram size={13} /> Follow ↗
              </a>
            </div>
          </div>

          {igMode === "graph_api_live" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {igPosts.slice(0, 8).map((post) => (
                <div key={post.id} className="bg-white border border-[#e8e2d8] rounded-2xl overflow-hidden flex flex-col">
                  <div className="relative aspect-[3/4] bg-[#2c2724]">
                    {post.is_video && post.video_url ? (
                      <video
                        src={post.video_url}
                        poster={post.image_url}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img src={post.image_url} alt={post.caption} className="w-full h-full object-cover" />
                    )}
                    {post.is_video && (
                      <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-black/65 text-white text-[9px] uppercase tracking-wider">
                        Reel / Video
                      </span>
                    )}
                  </div>
                  <div className="p-3.5 flex items-center justify-between gap-2 text-xs">
                    <p className="text-[#5e574f] truncate flex-1">{post.caption || "@wardrobewins_3107"}</p>
                    <a href={post.permalink} target="_blank" rel="noopener noreferrer" className="text-[#79152a] shrink-0 underline">
                      IG ↗
                    </a>
                  </div>
                </div>
              ))}
            </div>
          ) : igMode === "manual_embeds" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {igPosts.map((post) => (
                <div key={post.id} className="bg-white border border-[#e8e2d8] rounded-2xl overflow-hidden shadow-sm">
                  {post.embed_url ? (
                    <iframe
                      src={post.embed_url}
                      title={post.caption || "Instagram Reel"}
                      loading="lazy"
                      className="w-full h-[540px] border-0 bg-white"
                      allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  ) : (
                    <img src={post.image_url} alt={post.caption} className="w-full aspect-[3/4] object-cover" />
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-6">
              {showProfileEmbed && (
                <div className="bg-white border border-[#e8e2d8] rounded-2xl overflow-hidden shadow-sm">
                  <iframe
                    src={igProfileEmbed}
                    title="Instagram @wardrobewins_3107 Profile"
                    className="w-full h-[480px] border-0 bg-white"
                    loading="lazy"
                  />
                </div>
              )}
              {igPosts.length > 0 && (
                <div className="grid grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {igPosts.map((post) => (
                    <a
                      key={post.id}
                      href={post.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="aspect-square rounded-xl overflow-hidden bg-[#eee7dc] group relative"
                    >
                      <img
                        src={post.image_url}
                        alt={post.caption}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </a>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-[#756e67]">
                To show live Reels &amp; videos automatically on this page, add any Reel URL in{" "}
                <Link href="/admin" className="underline text-[#79152a]">Admin → Instagram Reels</Link>{" "}
                or connect your Instagram Business/Creator Graph API token in <code>backend/.env</code>.
              </p>
            </div>
          )}
        </div>
        </div>
      </section>

      {/* ==================== 8. FAQ ==================== */}
      <section id="faq" className="scroll-mt-24 bg-[#f6f3ec] border-t border-[#e8e2d8] py-20">
        <div className="max-w-3xl mx-auto px-6">
          <div className="text-center mb-10">
            <p className="text-[10px] uppercase tracking-[3px] text-[#756e67] mb-2">Help</p>
            <h2 className="font-serif-display text-4xl sm:text-[50px] font-medium text-[#2c2724]">
              Frequently asked
            </h2>
          </div>
          <div className="divide-y divide-[#dfd7cb] border-y border-[#dfd7cb]">
            {faqs.map((f) => {
              const isOpen = openFaq === f.id;
              return (
                <div key={f.id} className="py-4">
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : f.id)}
                    className="w-full flex items-center justify-between gap-4 text-left"
                  >
                    <span className="font-serif-display text-[22px] text-[#2c2724]">
                      {f.question}
                    </span>
                    <ChevronDown
                      size={18}
                      className={`text-[#79152a] shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-sm text-[#5e574f] leading-relaxed">{f.answer}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== 9. SHOP CTA BANNER ==================== */}
      <section className="bg-[#45151d] text-white py-20 px-6 text-center">
        <div className="max-w-2xl mx-auto">
          <p className="text-[10px] uppercase tracking-[3px] text-[#e7cda0] mb-3">
            {siteContent?.cta_eyebrow || "Ready when you are"}
          </p>
          <h2 className="font-serif-display text-5xl sm:text-6xl font-medium">
            {siteContent?.cta_title || "Dress Your Confidence"}
          </h2>
          <p className="mt-3 font-serif-display text-xl text-white/75">
            {siteContent?.cta_lead || "Message us for the latest drops, sizes, pre-orders, and fast India delivery."}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href="https://wa.me/919398062893?text=Hi%20House%20of%20Midhuna%2C%20I%27d%20like%20to%20shop"
              target="_blank"
              rel="noopener noreferrer"
              className="h-12 px-7 rounded-full bg-white text-[#45151d] text-[10px] uppercase tracking-[1.5px] font-medium inline-flex items-center hover:bg-[#e7cda0] transition-colors"
            >
              WhatsApp +91 93980 62893
            </a>
            <a
              href={YOUTUBE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="h-12 px-7 rounded-full border border-white/45 text-white text-[10px] uppercase tracking-[1.5px] inline-flex items-center hover:bg-white hover:text-[#45151d] transition-colors"
            >
              YouTube @Varshithagoud3107
            </a>
          </div>
        </div>
      </section>

      {/* ==================== 10. CONTACT ==================== */}
      <section id="contact" className="scroll-mt-24 bg-[#f3eee6] py-20 px-6 lg:px-12">
        <div className="max-w-[1320px] mx-auto">
          <div className="text-center mb-12">
            <p className="text-[10px] uppercase tracking-[3px] text-[#756e67] mb-2">Connect</p>
            <h2 className="font-serif-display text-4xl sm:text-[50px] font-medium text-[#2c2724]">
              Contact House of Midhuna
            </h2>
            <p className="mt-2 font-serif-display text-lg text-[#746b64]">
              Orders, styling queries, and collaborations — we&apos;d love to hear from you.
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleContactSubmit}
              className="lg:col-span-7 bg-white/75 border border-[#e5ded3] rounded-2xl p-7 sm:p-8 space-y-4"
            >
              <label className="block text-[10px] uppercase tracking-[1.4px] text-[#776f66]">
                Name
                <input
                  required
                  value={contactForm.name}
                  onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                  placeholder="Your name"
                  className="mt-1.5 w-full h-11 px-3.5 rounded-lg border border-[#ddd5ca] bg-white text-sm normal-case text-[#2c2724] focus:outline-none focus:border-[#79152a]"
                />
              </label>
              <label className="block text-[10px] uppercase tracking-[1.4px] text-[#776f66]">
                Email / Phone
                <input
                  required
                  value={contactForm.contact}
                  onChange={(e) => setContactForm({ ...contactForm, contact: e.target.value })}
                  placeholder="How can we reach you?"
                  className="mt-1.5 w-full h-11 px-3.5 rounded-lg border border-[#ddd5ca] bg-white text-sm normal-case text-[#2c2724] focus:outline-none focus:border-[#79152a]"
                />
              </label>
              <label className="block text-[10px] uppercase tracking-[1.4px] text-[#776f66]">
                Message
                <textarea
                  required
                  rows={4}
                  value={contactForm.message}
                  onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                  placeholder="Tell us what you're looking for..."
                  className="mt-1.5 w-full p-3.5 rounded-lg border border-[#ddd5ca] bg-white text-sm normal-case text-[#2c2724] focus:outline-none focus:border-[#79152a]"
                />
              </label>
              <button
                type="submit"
                disabled={sending}
                className="w-full h-12 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.6px] hover:bg-[#79152a] disabled:opacity-50 transition-colors"
              >
                {sending ? "Sending..." : "Send on WhatsApp"}
              </button>
              {formSentUrl && (
                <p className="text-xs text-[#5e574f]">
                  Press send in WhatsApp to finish. Didn&apos;t open?{" "}
                  <a href={formSentUrl} target="_blank" rel="noopener noreferrer" className="underline text-[#79152a]">
                    Open WhatsApp
                  </a>.
                </p>
              )}
            </form>

            <aside className="lg:col-span-5 bg-white border border-[#e5ded3] rounded-2xl p-7 shadow-[0_14px_38px_rgba(68,49,38,0.08)]">
              <img src="/images/logo.png" alt="House of Midhuna" className="h-24 mx-auto object-contain mb-3" />
              <h3 className="font-serif-display text-2xl text-center text-[#2c2724]">
                House of Midhuna
              </h3>
              <p className="text-[9px] uppercase tracking-[2px] text-[#9a8f84] text-center mb-5">
                Dress Your Confidence
              </p>
              <ul className="divide-y divide-[#f0ece5] text-xs mb-6">
                <li className="py-2.5 flex justify-between gap-2">
                  <strong className="text-[#756e67]">Instagram</strong>
                  <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="text-[#79152a] hover:underline">
                    @wardrobewins_3107
                  </a>
                </li>
                <li className="py-2.5 flex justify-between gap-2">
                  <strong className="text-[#756e67]">YouTube</strong>
                  <a href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer" className="text-[#79152a] hover:underline">
                    @Varshithagoud3107
                  </a>
                </li>
                <li className="py-2.5 flex justify-between gap-2">
                  <strong className="text-[#756e67]">Email</strong>
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[#2c2724] hover:underline">
                    {SUPPORT_EMAIL}
                  </a>
                </li>
                <li className="py-2.5 flex justify-between gap-2">
                  <strong className="text-[#756e67]">WhatsApp</strong>
                  <a href="https://wa.me/919398062893" target="_blank" rel="noopener noreferrer" className="text-[#247a5a] hover:underline">
                    +91 93980 62893
                  </a>
                </li>
                <li className="py-2.5 flex justify-between gap-2">
                  <strong className="text-[#756e67]">Delivery</strong>
                  <span className="text-[#2c2724]">India (10–15 days)</span>
                </li>
              </ul>
              <a
                href={buildWhatsAppLink("Hi House of Midhuna!")}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-11 rounded-full bg-[#247a5a] text-white text-[10px] uppercase tracking-[1.5px] flex items-center justify-center gap-2 hover:bg-[#1e674b]"
              >
                <MessageCircle size={15} /> Open WhatsApp chat
              </a>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
