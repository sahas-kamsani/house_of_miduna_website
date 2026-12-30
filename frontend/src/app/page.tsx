"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, ShoppingBag, UserRound } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/lib/context";
import type { Product } from "@/lib/types";
import { formatINR } from "@/lib/format";
import "./boutique.css";

const original = ["HOM-SAR-001", "HOM-FRK-001", "HOM-DRS-001", "HOM-SAR-002", "HOM-FRK-002", "HOM-DRS-002"];
const rank = (p: Product) => (original.includes(p.sku) ? original.indexOf(p.sku) : original.length);
const availability = (p: Product) => (p.is_preorder ? " · Pre-order" : p.in_stock ? "" : " · Sold out");

export default function Home() {
  const { user, cartCount, addToCart, setCartOpen, wishlistIds, toggleWishlist } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState("Loading collection…");
  const [slide, setSlide] = useState(0);
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState(false);
  const [term, setTerm] = useState("");
  const [product, setProduct] = useState<Product | null>(null);
  const [variant, setVariant] = useState<number>();
  const [photo, setPhoto] = useState(0);
  const [cms, setCms] = useState<Record<string, string>>({});
  const phone = cms.whatsapp_number || "919398062893";
  const email = cms.support_email || "varshitha@houseofmidhuna.com";
  const [announcement, setAnnouncement] = useState(
    "Delivery across India  ✦  Free shipping on orders of ₹3,999+",
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const query = useRef<HTMLInputElement>(null);
  useEffect(() => {
    apiFetch<{ products: Product[] }>("/products?details=1")
      .then(({ products }) => {
        setProducts(products.sort((a, b) => rank(a) - rank(b)));
        setStatus("No matches. Try another style or category.");
      })
      .catch(() => setStatus("Unable to load the collection. Please refresh."));
    apiFetch("/content")
      .then(({ content }) => {
        setCms(content);
        if (content.announcement_text)
          setAnnouncement(
            content.announcement_text.replace(
              "{threshold}",
              formatINR(Number(content.free_shipping_threshold)),
            ),
          );
      })
      .catch(() => {});
  }, []);
  const looks = products.slice(0, 3);
  const look = looks[slide];
  const visible = products.filter(
    (p) =>
      (category === "All" || p.category_name === category || (category === "Pre-orders" && p.is_preorder)) &&
      [p.name, p.fabric_details, p.category_name, ...p.colors.map((c) => c.name)]
        .join(" ")
        .toLowerCase()
        .includes(term.toLowerCase().trim()),
  );
  const open = (p: Product) => {
    setPhoto(0);
    setVariant(p.variants?.find((v) => v.is_active && (p.is_preorder || v.stock_qty > 0))?.id);
    setProduct(p);
    dialog.current?.showModal();
  };
  const selected = product?.variants?.find((v) => v.id === variant);
  const photos = product?.media.filter((m) => m.type === "image") || [];
  function add() {
    if (!product || !selected) return;
    addToCart({
      product_id: product.id,
      variant_id: selected.id,
      slug: product.slug,
      name: product.name,
      sku: selected.sku,
      image: product.primary_image,
      unit_price: selected.effective_price,
      size: selected.size,
      color: selected.color,
      quantity: 1,
      is_preorder: product.is_preorder,
      preorder_dispatch_date: product.preorder_dispatch_date,
      preorder_advance_percent: 100,
      payment_mode: "full",
    });
    dialog.current?.close();
    setCartOpen(true);
  }
  return (
    <div id="home" className="boutique">
      <aside>{announcement}</aside>
      <header>
        <a className="brand" href="#home">
          <span style={cms.logo_url ? { backgroundImage: "url(" + cms.logo_url + ")" } : undefined} />
          <div>
            House of Midhuna<small>By Varshitha</small>
          </div>
        </a>
        <nav>
          <a href="#shop">Collections</a>
          <a href="#story">Our Story</a>
          <a href="#contact">Contact</a>
        </nav>
        <div className="tools">
          <button
            aria-label="Search"
            onClick={() => {
              setSearch(true);
              setCategory("All");
              document.getElementById("shop")?.scrollIntoView();
              requestAnimationFrame(() => query.current?.focus());
            }}
          >
            <Search />
          </button>
          <Link href="/account" aria-label="My account">
            <UserRound />
          </Link>
          <button id="bag" aria-label="Shopping bag" onClick={() => setCartOpen(true)}>
            <ShoppingBag />
            <b>{cartCount}</b>
          </button>
        </div>
      </header>
      <main>
        <section className="hero">
          <img
            id="portrait"
            src={(slide === 0 && cms.hero_image) || look?.primary_image || "/images/saree-kanjeevaram.jpg"}
            alt={look?.name || "Heritage Wine Kanjeevaram Saree"}
          />
          <div className="intro">
            <small>✧ &nbsp; {cms.hero_eyebrow || "The festive edit"}</small>
            <h1>
              {cms.hero_line1 || "Dress Your"}
              <br />
              <em>{cms.hero_highlight || "Confidence"}</em>
            </h1>
            <a className="cta" href="#shop">
              {cms.hero_cta1 || "Shop the collection"} &nbsp; ⟶
            </a>
          </div>
          {look && (
            <>
              <div className="controls">
                <button
                  aria-label="Previous look"
                  onClick={() => setSlide((slide + looks.length - 1) % looks.length)}
                >
                  ←
                </button>
                <span>
                  0{slide + 1} / 0{looks.length}
                </span>
                <button aria-label="Next look" onClick={() => setSlide((slide + 1) % looks.length)}>
                  →
                </button>
              </div>
              <button id="look" onClick={() => open(look)}>
                {cms.hero_cta2 || "Shop this look"} &nbsp; ↗
              </button>
            </>
          )}
        </section>
        <section id="shop">
          <small>House of Midhuna</small>
          <h2>The Collection</h2>
          <div id="filters">
            {["All", ...new Set(products.map((p) => p.category_name).filter(Boolean)), "Pre-orders"].map(
              (c) =>
                c && (
                  <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>
                    {c}
                  </button>
                ),
            )}
          </div>
          {search && (
            <input
              ref={query}
              type="search"
              aria-label="Search collection"
              placeholder="Search by style, colour or fabric"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
          )}
          <div id="grid">
            {visible.length
              ? visible.map((p) => (
                  <button key={p.id} onClick={() => open(p)}>
                    <img loading="lazy" src={p.primary_image} alt="" />
                    <h3>{p.name}</h3>
                    {formatINR(p.base_price)}
                    {availability(p)}
                  </button>
                ))
              : status}
          </div>
        </section>
        <section id="story">
          <img src={cms.logo_url || "/images/logo.png"} alt="House of Midhuna by Varshitha" loading="lazy" />
          <div>
            <small>Our story</small>
            <h2>By Varshitha</h2>
            <p>
              At House of Midhuna, we love seeing a familiar detail in a new setting. A woven Paithani border
              swings at the hem of a frock. Lotus motifs catch the light as you turn.
            </p>
            <p>
              From a silk saree for a wedding to a gathered dress for Sunday lunch, our collection brings
              those details into the moments you dress for.
            </p>
            <a href={"https://www.instagram.com/" + (cms.instagram_handle || "wardrobewins_3107") + "/"}>
              Instagram ↗
            </a>
            　
            <a
              href={
                cms.youtube_url?.startsWith("https://")
                  ? cms.youtube_url
                  : "https://www.youtube.com/@Varshithagoud3107"
              }
            >
              YouTube ↗
            </a>
          </div>
        </section>
      </main>
      <footer id="contact">
        <h2>Get in touch</h2>
        <p>For styling, sizing, returns or order updates, contact Varshitha.</p>
        <a href={"mailto:" + email}>{email}</a>　<a href={"https://wa.me/" + phone}>WhatsApp ↗</a>
        <p>Delivery across India in 10–15 days for ready stock. Confirm pre-order dates before payment.</p>
        <p>
          <Link href="/account">My account</Link> · <Link href="/track-order">Track order</Link> ·{" "}
          <Link href="/support">Help</Link> · <Link href="/policies/privacy-policy">Privacy</Link> ·{" "}
          <Link href="/policies/return-exchange-refund-policy">Returns</Link>
        </p>
        <small>© House of Midhuna</small>
      </footer>
      <dialog ref={dialog} aria-label="Shopping details" onClose={() => setProduct(null)}>
        <button id="close" aria-label="Close" onClick={() => dialog.current?.close()}>
          ×
        </button>
        {product && (
          <div id="panel">
            <img src={photos[photo]?.url || product.primary_image} alt={product.name} />
            {photos.length > 1 && (
              <button onClick={() => setPhoto((photo + 1) % photos.length)}>Next photo →</button>
            )}
            <h3>{product.name}</h3>
            {formatINR(selected?.effective_price ?? product.base_price)}
            {availability(product)}
            <p>{product.fabric_details || product.description}</p>
            {product.in_stock && (
              <label>
                Size{" "}
                <select value={variant} onChange={(e) => setVariant(Number(e.target.value))}>
                  {product.variants
                    ?.filter((v) => v.is_active)
                    .map((v) => (
                      <option key={v.id} value={v.id} disabled={!product.is_preorder && !v.stock_qty}>
                        {v.size} · {v.color}
                        {!product.is_preorder && !v.stock_qty ? " · Sold out" : ""}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <button disabled={!selected} className="solid" onClick={add}>
              {selected ? "Add to bag" : "Sold out"}
            </button>
            <div className="row">
              <Link href={"/product/" + product.slug}>Product details</Link>
              {user ? (
                <button onClick={() => toggleWishlist(product.id)}>
                  {wishlistIds.includes(product.id) ? "♥ Saved" : "♡ Save"}
                </button>
              ) : (
                <Link href="/account">Sign in to save</Link>
              )}
            </div>
            <a
              href={
                "https://wa.me/" +
                phone +
                "?text=" +
                encodeURIComponent(
                  "Hello Varshitha, please confirm availability for " +
                    product.name +
                    " " +
                    (selected?.size || ""),
                )
              }
            >
              Enquire on WhatsApp ↗
            </a>
          </div>
        )}
      </dialog>
    </div>
  );
}
