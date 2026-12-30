const WHATSAPP = "919398062893";
const COUPONS = {
  MIDHUNA10: { type: "percent", value: 10, min: 2500, max: 1500 },
  FESTIVE500: { type: "flat", value: 500, min: 4500 },
};

const DEFAULT_CONTENT = {
  top_bar: "Delivery across India · 10–15 days · Free shipping ₹3,999+ · Code: MIDHUNA10",
  marquee: "New Arrivals, Sarees, Dresses, Frocks, Pre-Orders (50% Advance), Free Shipping ₹3,999+, Code: MIDHUNA10, @Varshithagoud3107, Dress Your Confidence",
  hero_eyebrow: "House of Midhuna",
  hero_line1: "Dress Your",
  hero_highlight: "Confidence",
  hero_sub: "Wear who you are — beautifully.",
  hero_lead: "Ethnic wear, sarees, flowing dresses, festive frocks & limited-loom pre-orders — designed for women who want elegance that travels with them, wherever they are.",
  hero_cta1: "Shop Collection",
  hero_cta2: "Pre-Order Edit",
  cat_title: "What we offer",
  cat_lead: "Four worlds of style — click any category to filter the shop.",
  col_title: "Featured collections",
  col_lead: "Filter, check PIN delivery, add to bag, apply coupons, checkout or order on WhatsApp.",
  about_title: "A house built for her",
  about_quote: "“Dress Your Confidence.”",
  cta_title: "Dress Your Confidence",
  cta_lead: "Order directly on this site or message us on WhatsApp for personal styling.",
  whatsapp: "919398062893",
  email: "houseofmidhuna@gmail.com",
  logo_url: "assets/logo.png",
  hero_image: "assets/logo.png",
  cat1_image: "assets/saree-kanjeevaram.jpg",
  cat2_image: "assets/hom-lime-gather-front.jpg",
  cat3_image: "assets/hom-red-lotus-front.jpg",
  cat4_image: "assets/hom-forest-lotus-front.jpg",
  look1_image: "assets/hom-red-lotus-front.jpg",
  look2_image: "assets/hom-forest-lotus-flare.jpg",
  look3_image: "assets/hom-lime-gather-flare.jpg",
  look4_image: "assets/hom-leaf-gather-flare.jpg",
  yt_avatar_image: "assets/logo.png",
};
const ALL_STD_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "Free Size"];

const DEFAULT_PRODUCTS = [
  {
    id: 1,
    sku: "HOM-FRK-001",
    name: "Vermilion Red Lotus Paithani Frock",
    category: "Frocks",
    price: 3499,
    compare: 4199,
    sizes: ["S", "M", "L", "XL"],
    color: "Vermilion Red",
    isPreorder: false,
    badge: "New · Bestseller",
    fabric: "Rich tissue-cotton silk blend with woven lotus motifs & peacock Paithani border. Dry clean only.",
    desc: "Statement vermilion red silk pleated frock dotted with woven lotus motifs, wide peacock Paithani border & tailored back tie-up.",
    images: ["assets/hom-red-lotus-front.jpg", "assets/hom-red-lotus-back.jpg", "assets/hom-red-lotus-collage.jpg"],
    reviews: [{ author: "Ananya Reddy", rating: 5, comment: "Gorgeous Paithani border & lovely tie-back finish!" }],
  },
  {
    id: 2,
    sku: "HOM-FRK-002",
    name: "Forest Green Lotus Paithani Frock",
    category: "Frocks",
    price: 3699,
    compare: 4399,
    sizes: ["XS", "S", "M", "L"],
    color: "Forest Green",
    isPreorder: true,
    dispatch: "18 Jan 2027",
    advancePct: 50,
    badge: "Pre-Order · 50% Adv",
    fabric: "Handloom tissue-cotton silk with woven lotus butis & soft cotton lining. Dry clean only.",
    desc: "Deep forest green festive frock adorned with scattered colourful lotus weaves & antique-gold peacock Paithani border.",
    images: ["assets/hom-forest-lotus-front.jpg", "assets/hom-forest-lotus-flare.jpg"],
    reviews: [{ author: "Meera R.", rating: 5, comment: "Booked on 50% advance — worth every rupee!" }],
  },
  {
    id: 3,
    sku: "HOM-DRS-001",
    name: "Lime Yellow Embroidered Gather Dress",
    category: "Dresses",
    price: 2499,
    compare: 2999,
    sizes: ["XS", "S", "M", "L", "XL"],
    color: "Lime Yellow",
    isPreorder: false,
    badge: "New · Daily Luxe",
    fabric: "Pure breathable cotton-linen slub with soft mul lining & floral yoke embroidery. Cold gentle wash.",
    desc: "Sunlit lime yellow pleated dress featuring scalloped neckline trim & delicate floral yoke embroidery.",
    images: ["assets/hom-lime-gather-front.jpg", "assets/hom-lime-gather-flare.jpg", "assets/hom-lime-gather-detail.jpg"],
    reviews: [{ author: "Priya Sharma", rating: 5, comment: "Super airy fabric and lovely embroidery." }],
  },
  {
    id: 4,
    sku: "HOM-DRS-002",
    name: "Leaf Green Embroidered Gather Dress",
    category: "Dresses",
    price: 2499,
    compare: 2999,
    sizes: ["S", "M", "L", "XL"],
    color: "Leaf Green",
    isPreorder: false,
    badge: "Bestseller",
    fabric: "Soft handloom cotton-linen blend with hand-embroidered yoke & lining. Gentle wash or dry clean.",
    desc: "Vibrant leaf green gathered dress detailed with dainty floral beadwork across the yoke & airy sleeves.",
    images: ["assets/hom-leaf-gather-front.jpg", "assets/hom-leaf-gather-flare.jpg"],
    reviews: [{ author: "Divya Nair", rating: 4, comment: "Comfortable & flattering all day." }],
  },
  {
    id: 5,
    sku: "HOM-SAR-001",
    name: "Heritage Wine Kanjeevaram Saree",
    category: "Sarees",
    price: 8950,
    compare: 10500,
    sizes: ["Free Size"],
    color: "Deep Wine",
    isPreorder: false,
    badge: "Saree · Bestseller",
    fabric: "100% Pure Kanjeevaram Mulberry Silk with tested antique gold zari. Dry clean only.",
    desc: "A luminous deep burgundy Kanjeevaram silk saree finished with an antique gold zari border and woven pallu.",
    images: ["assets/saree-kanjeevaram.jpg", "assets/saree-rose-banarasi.jpg"],
    reviews: [{ author: "Kavya M.", rating: 5, comment: "Heirloom quality drape!" }],
  },
  {
    id: 6,
    sku: "HOM-SAR-002",
    name: "Rose-Wine Banarasi Organza Saree",
    category: "Sarees",
    price: 6900,
    compare: 7900,
    sizes: ["Free Size"],
    color: "Rose Wine",
    isPreorder: true,
    dispatch: "22 Jan 2027",
    advancePct: 50,
    badge: "Pre-Order · Saree",
    fabric: "Handloom silk organza with fine gold zari motifs. Dry clean only.",
    desc: "Feather-light Banarasi organza saree in dusty rose-wine with delicate floral zari butis.",
    images: ["assets/saree-rose-banarasi.jpg", "assets/saree-kanjeevaram.jpg"],
    reviews: [{ author: "Sravanthi K.", rating: 5, comment: "Such a graceful festive organza sheen." }],
  },
];

const SEED_ORDERS = [
  { id: "HOM-2026-1001", source: "WEBSITE", name: "Ananya Reddy", total: 8950, paid: 8950, status: "Delivered", items: "Heritage Wine Kanjeevaram Saree ×1", eta: "Delivered", courier: "Delhivery (DEL984512340)" },
  { id: "HOM-2026-1002", source: "WHATSAPP", name: "Kavya Menon", total: 3499, paid: 3499, status: "Dispatched", items: "Vermilion Red Lotus Paithani Frock ×1", eta: "10–15 days", courier: "Blue Dart (BD776621098)" },
  { id: "HOM-2026-1003", source: "WEBSITE", name: "Priya Sharma", total: 3699, paid: 1850, status: "Pre-Order Waiting", items: "Forest Green Lotus Paithani Frock ×1 (50% Adv)", eta: "Dispatch ~18 Jan 2027", courier: "Shiprocket" },
];

const loadLS = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const saveLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const inr = (n) => "₹" + Math.round(n || 0).toLocaleString("en-IN");
const waUrl = (msg) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;

let PRODUCTS = loadLS("hom_pg_products", DEFAULT_PRODUCTS);
let siteContent = { ...DEFAULT_CONTENT, ...loadLS("hom_pg_content", {}) };
let cart = loadLS("hom_pg_cart", []);
let wishlist = loadLS("hom_pg_wish", []);
let orders = loadLS("hom_pg_orders", SEED_ORDERS);
let customReviews = loadLS("hom_pg_reviews", {});
let appliedCoupon = loadLS("hom_pg_coupon", "");
let activeCat = "All";
let searchQ = "";
let sortBy = "featured";
let activePdp = null;
let pdpSize = "";
let pdpMode = "advance";
let apVariants = {}; // { size: stockQty }

function applySiteContent() {
  const c = siteContent;
  const set = (sel, txt) => { const el = document.querySelector(sel); if (el && txt != null) el.textContent = txt; };
  set(".top-bar span:first-child", c.top_bar);
  set(".hero .eyebrow", c.hero_eyebrow);
  const lines = document.querySelectorAll(".hero h1 .line");
  if (lines[0]) lines[0].textContent = c.hero_line1;
  if (lines[1]) lines[1].innerHTML = `<em>${c.hero_highlight}</em>`;
  set(".hero-sub", c.hero_sub);
  set(".hero-lead", c.hero_lead);
  set(".hero-actions .btn-primary", c.hero_cta1);
  set("#hero-preorder-btn", c.hero_cta2);
  set("#categories h2", c.cat_title);
  set("#categories .section-lead", c.cat_lead);
  set("#collections h2", c.col_title);
  set("#collections .section-lead", c.col_lead);
  set("#about h2", c.about_title);
  set(".about-panel blockquote p", c.about_quote);
  set(".shop-cta h2", c.cta_title);
  set(".shop-cta p", c.cta_lead);
  const setImg = (sel, src) => { document.querySelectorAll(sel).forEach((el) => { if (src) el.src = src; }); };
  setImg(".brand-logo, .footer-logo, .contact-logo", c.logo_url);
  setImg(".logo-frame img", c.hero_image);
  setImg(".yt-avatar", c.yt_avatar_image);
  const cats = document.querySelectorAll(".category-card img");
  [c.cat1_image, c.cat2_image, c.cat3_image, c.cat4_image].forEach((src, i) => { if (cats[i] && src) cats[i].src = src; });
  const looks = document.querySelectorAll(".lookbook-grid .look img");
  [c.look1_image, c.look2_image, c.look3_image, c.look4_image].forEach((src, i) => { if (looks[i] && src) looks[i].src = src; });
  const track = document.querySelector(".strip-track");
  if (track && c.marquee) {
    const items = c.marquee.split(",").map((x) => x.trim()).filter(Boolean);
    track.innerHTML = [...items, ...items].map((it) => `<span>${it}</span><span class="dot"></span>`).join("");
  }
}

const toast = (msg) => {
  const wrap = document.getElementById("toasts");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 2600);
};

// Year + menu + animations toggle + YouTube
document.getElementById("year").textContent = new Date().getFullYear();
document.querySelector(".nav-toggle")?.addEventListener("click", () => {
  document.getElementById("site-nav").classList.toggle("open");
});
const mBtn = document.getElementById("motion-toggle");
const syncM = () => (mBtn.textContent = document.documentElement.classList.contains("motion") ? "Pause animations" : "Play animations");
syncM();
mBtn.addEventListener("click", () => {
  const on = document.documentElement.classList.toggle("motion");
  saveLS("hom-animations", on ? "on" : "off");
  syncM();
});
document.getElementById("yt-play-btn")?.addEventListener("click", (e) => {
  e.currentTarget.outerHTML = '<div class="yt-embed"><iframe src="https://www.youtube.com/embed/Jkh462sY4P0?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>';
});

// Render products
function renderProducts() {
  const grid = document.getElementById("product-grid");
  let list = PRODUCTS.filter((p) => {
    if (activeCat === "Pre-Order") return p.isPreorder;
    if (activeCat !== "All" && p.category !== activeCat) return false;
    if (searchQ && !(p.name + p.category + p.fabric).toLowerCase().includes(searchQ)) return false;
    return true;
  });
  if (sortBy === "price_asc") list.sort((a, b) => a.price - b.price);
  if (sortBy === "price_desc") list.sort((a, b) => b.price - a.price);

  if (!list.length) {
    grid.innerHTML = `<p class="tiny">No pieces matched. Try another filter.</p>`;
    return;
  }

  grid.innerHTML = list.map((p) => {
    const saved = wishlist.includes(p.id);
    const waMsg = `Hi House of Midhuna, I would like to ${p.isPreorder ? "pre-order" : "order"} ${p.name} (${inr(p.price)}).`;
    return `
      <article class="product-card">
        <div class="product-media" onclick="openPdp(${p.id})">
          <img src="${p.images[0]}" alt="${p.name}" />
          <span class="product-tag ${p.isPreorder ? "gold" : ""}">${p.badge}</span>
          <button type="button" class="wish-btn ${saved ? "saved" : ""}" onclick="event.stopPropagation();toggleWish(${p.id})" aria-label="Wishlist">${saved ? "♥" : "♡"}</button>
          <div class="product-peek">
            <button type="button" onclick="event.stopPropagation();openPdp(${p.id})">Quick View</button>
            <button type="button" class="add" onclick="event.stopPropagation();quickAdd(${p.id})">Add to Bag</button>
          </div>
        </div>
        <div class="product-body">
          <h3 onclick="openPdp(${p.id})">${p.name}</h3>
          <p class="price">${inr(p.price)} <small>${p.sizes.join(" · ")}</small></p>
          <div class="card-foot">
            <button type="button" onclick="quickAdd(${p.id})">+ Add to Bag</button>
            <a href="${waUrl(waMsg)}" target="_blank" rel="noopener">Order on WhatsApp ↗</a>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

function updateCounts() {
  const cCount = cart.reduce((s, i) => s + i.qty, 0);
  const wCount = wishlist.length;
  const cEl = document.getElementById("cart-count");
  const wEl = document.getElementById("wish-count");
  cEl.textContent = cCount;
  wEl.textContent = wCount;
  cEl.hidden = cCount === 0;
  wEl.hidden = wCount === 0;
}

window.toggleWish = (id) => {
  if (wishlist.includes(id)) {
    wishlist = wishlist.filter((x) => x !== id);
    toast("Removed from wishlist");
  } else {
    wishlist.push(id);
    toast("Saved to wishlist");
  }
  saveLS("hom_pg_wish", wishlist);
  updateCounts();
  renderProducts();
  renderWishlist();
};

window.quickAdd = (id) => {
  const p = PRODUCTS.find((x) => x.id === id);
  addToCart(p, p.sizes[0], p.isPreorder ? "advance" : "full");
};

function addToCart(p, size, mode) {
  const key = `${p.id}-${size}-${mode}`;
  const found = cart.find((i) => i.key === key);
  if (found) found.qty += 1;
  else cart.push({ key, id: p.id, name: p.name, price: p.price, size, img: p.images[0], qty: 1, isPreorder: p.isPreorder, advancePct: p.advancePct || 100, mode });
  saveLS("hom_pg_cart", cart);
  updateCounts();
  renderCart();
  toast(`${p.name} added to bag`);
}

function getTotals() {
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  let discount = 0;
  const c = COUPONS[appliedCoupon];
  if (c && subtotal >= c.min) {
    discount = c.type === "percent" ? Math.min(c.max || 99999, Math.round(subtotal * c.value / 100)) : Math.min(c.value, subtotal);
  }
  const after = Math.max(0, subtotal - discount);
  const shipping = cart.length === 0 ? 0 : (after >= 3999 ? 0 : 99);
  const total = after + shipping;
  const payableRatio = subtotal > 0 ? cart.reduce((s, i) => s + i.price * i.qty * (i.isPreorder && i.mode === "advance" ? i.advancePct / 100 : 1), 0) / subtotal : 1;
  const payableNow = Math.round(after * payableRatio) + shipping;
  return { subtotal, discount, shipping, total, payableNow, hasAdvance: payableNow < total };
}

function renderCart() {
  const body = document.getElementById("cart-items");
  if (!cart.length) {
    body.innerHTML = `<p class="tiny">Your shopping bag is empty. Add a piece to begin!</p>`;
  } else {
    body.innerHTML = cart.map((i) => `
      <div class="cart-row">
        <img src="${i.img}" alt="${i.name}" />
        <div class="cart-row-info">
          <h4>${i.name}</h4>
          <p class="tiny">${i.size}${i.isPreorder ? ` · Pre-Order (${i.mode === "advance" ? i.advancePct + "% Adv" : "Full"})` : ""}</p>
          <strong>${inr(i.price * i.qty)}</strong>
          <div class="cart-qty">
            <button onclick="chgQty('${i.key}',-1)">-</button>
            <span>${i.qty}</span>
            <button onclick="chgQty('${i.key}',1)">+</button>
            <button onclick="rmItem('${i.key}')" style="margin-left:auto;border:0;color:#9a2b34">✕</button>
          </div>
        </div>
      </div>
    `).join("");
  }
  const t = getTotals();
  document.getElementById("ship-note").textContent =
    t.subtotal >= 3999 ? "✨ Complimentary shipping unlocked! Delivery 10–15 days." : `Add ${inr(3999 - t.subtotal)} more for FREE shipping across India.`;
  document.getElementById("sum-subtotal").textContent = inr(t.subtotal);
  document.getElementById("sum-discount-row").hidden = t.discount <= 0;
  document.getElementById("sum-discount").textContent = "-" + inr(t.discount);
  document.getElementById("sum-shipping").textContent = t.shipping === 0 ? "FREE" : inr(t.shipping);
  document.getElementById("sum-total").textContent = inr(t.total);
  document.getElementById("sum-due-row").hidden = !t.hasAdvance;
  document.getElementById("sum-due").textContent = inr(t.payableNow);
}

window.chgQty = (key, delta) => {
  const i = cart.find((x) => x.key === key);
  if (!i) return;
  i.qty += delta;
  if (i.qty <= 0) cart = cart.filter((x) => x.key !== key);
  saveLS("hom_pg_cart", cart);
  updateCounts();
  renderCart();
};
window.rmItem = (key) => { cart = cart.filter((x) => x.key !== key); saveLS("hom_pg_cart", cart); updateCounts(); renderCart(); };

function renderWishlist() {
  const body = document.getElementById("wish-items");
  const items = PRODUCTS.filter((p) => wishlist.includes(p.id));
  if (!items.length) {
    body.innerHTML = `<p class="tiny">Tap ♥ on any piece to save it here.</p>`;
    return;
  }
  body.innerHTML = items.map((p) => `
    <div class="cart-row">
      <img src="${p.images[0]}" alt="${p.name}" />
      <div class="cart-row-info">
        <h4>${p.name}</h4>
        <strong>${inr(p.price)}</strong>
        <div class="cart-qty">
          <button type="button" class="btn btn-primary sm" style="width:auto;border-radius:999px" onclick="quickAdd(${p.id})">Add to Bag</button>
          <button type="button" style="border:0;color:#9a2b34" onclick="toggleWish(${p.id})">Remove</button>
        </div>
      </div>
    </div>
  `).join("");
}

// Product Detail Modal
window.openPdp = (id) => {
  const p = PRODUCTS.find((x) => x.id === id);
  activePdp = p;
  pdpSize = p.sizes[0];
  pdpMode = p.isPreorder ? "advance" : "full";
  document.getElementById("pdp-meta").textContent = `${p.category} · ${p.sku}`;
  document.getElementById("pdp-title").textContent = p.name;
  document.getElementById("pdp-price").textContent = inr(p.price);
  document.getElementById("pdp-desc").textContent = p.desc;
  document.getElementById("pdp-fabric").textContent = p.fabric;
  document.getElementById("pdp-pin-result").textContent = "";
  document.getElementById("pdp-main-img").src = p.images[0];
  document.getElementById("pdp-thumbs").innerHTML = p.images.map((src, i) => `<img src="${src}" class="${i === 0 ? "active" : ""}" onclick="selThumb(this,'${src}')" />`).join("");
  renderPdpSizes();
  renderPdpPreorder();
  renderPdpReviews();
  syncPdpWa();
  document.getElementById("pdp-modal").hidden = false;
};
window.selThumb = (el, src) => {
  document.getElementById("pdp-main-img").src = src;
  document.querySelectorAll("#pdp-thumbs img").forEach((x) => x.classList.remove("active"));
  el.classList.add("active");
};
function renderPdpSizes() {
  const stockMap = activePdp.stockBySize || {};
  document.getElementById("pdp-sizes").innerHTML = activePdp.sizes.map((s) => {
    const qty = stockMap[s];
    const oos = !activePdp.isPreorder && qty === 0;
    return `<button type="button" class="size-chip ${s === pdpSize ? "active" : ""} ${oos ? "oos" : ""}" ${oos ? "disabled" : ""} onclick="setPdpSize('${s}')">${s}${qty != null && qty <= 3 && qty > 0 ? ` (${qty} left)` : oos ? " (Out)" : ""}</button>`;
  }).join("");
}
window.setPdpSize = (s) => { pdpSize = s; renderPdpSizes(); syncPdpWa(); };
function renderPdpPreorder() {
  const box = document.getElementById("pdp-preorder-box");
  if (!activePdp.isPreorder) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `<strong>Pre-Order Reservation</strong> · Est. Dispatch <strong>${activePdp.dispatch}</strong>
    <div class="mode-btns">
      <button type="button" class="mode-btn ${pdpMode === "advance" ? "active" : ""}" onclick="pdpMode='advance';renderPdpPreorder()">Pay 50% Advance<br><strong>${inr(activePdp.price * 0.5)}</strong></button>
      <button type="button" class="mode-btn ${pdpMode === "full" ? "active" : ""}" onclick="pdpMode='full';renderPdpPreorder()">Pay Full Amount<br><strong>${inr(activePdp.price)}</strong></button>
    </div>`;
}
function syncPdpWa() {
  document.getElementById("pdp-wa-link").href = waUrl(`Hi House of Midhuna,\nI would like to ${activePdp.isPreorder ? "pre-order" : "order"}:\n• ${activePdp.name} (${activePdp.sku})\n• Size: ${pdpSize}\n• Price: ${inr(activePdp.price)}`);
}
function renderPdpReviews() {
  const all = [...(customReviews[activePdp.id] || []), ...activePdp.reviews];
  document.getElementById("pdp-rev-count").textContent = all.length;
  document.getElementById("pdp-reviews").innerHTML = all.map((r) => `<div class="rev-item"><strong>${r.author}</strong> · ${"★".repeat(r.rating)}<br>${r.comment}</div>`).join("");
}
document.getElementById("pdp-add-cart").addEventListener("click", () => { addToCart(activePdp, pdpSize, pdpMode); document.getElementById("pdp-modal").hidden = true; document.getElementById("cart-drawer").hidden = false; });
document.getElementById("pdp-buy-now").addEventListener("click", () => { addToCart(activePdp, pdpSize, pdpMode); document.getElementById("pdp-modal").hidden = true; openCheckout(); });
document.getElementById("pdp-pin-btn").addEventListener("click", () => {
  const pin = document.getElementById("pdp-pin-input").value.replace(/\D/g, "");
  const out = document.getElementById("pdp-pin-result");
  if (pin.length !== 6 || pin.startsWith("0")) { out.style.color = "#b42318"; out.textContent = "Enter a valid 6-digit Indian PIN code."; return; }
  out.style.color = "#1b6a48";
  out.textContent = `✓ Deliverable to ${pin} in 10–15 business days. ${activePdp.price >= 3999 ? "FREE shipping" : "Shipping ₹99"} · COD ${pin.startsWith("9") ? "unavailable" : "available"}.`;
});
document.getElementById("rev-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  customReviews[activePdp.id] = [{ author: fd.get("author"), rating: Number(fd.get("rating")), comment: fd.get("comment") }, ...(customReviews[activePdp.id] || [])];
  saveLS("hom_pg_reviews", customReviews);
  e.target.reset();
  renderPdpReviews();
  toast("Thank you for your review!");
});

// Coupons & Checkout
document.getElementById("apply-coupon").addEventListener("click", () => {
  const code = document.getElementById("coupon-input").value.trim().toUpperCase();
  const msg = document.getElementById("coupon-msg");
  const sub = cart.reduce((s, i) => s + i.price * i.qty, 0);
  if (!COUPONS[code]) { appliedCoupon = ""; msg.textContent = "Try MIDHUNA10 or FESTIVE500."; }
  else if (sub < COUPONS[code].min) { appliedCoupon = ""; msg.textContent = `Minimum order ${inr(COUPONS[code].min)} required.`; }
  else { appliedCoupon = code; msg.textContent = `✓ Coupon ${code} applied!`; toast(`Applied ${code}`); }
  saveLS("hom_pg_coupon", appliedCoupon);
  renderCart();
});

function openCheckout() {
  if (!cart.length) { toast("Add an item to your bag first"); return; }
  document.getElementById("cart-drawer").hidden = true;
  document.getElementById("checkout-confirm").hidden = true;
  document.getElementById("checkout-form").hidden = false;
  const t = getTotals();
  document.getElementById("checkout-summary").innerHTML = `
    <div><strong>Items:</strong> ${cart.map((i) => `${i.name} (${i.size}) ×${i.qty}`).join(", ")}</div>
    <div><strong>Order Total:</strong> ${inr(t.total)} · <strong>Payable Now:</strong> ${inr(t.payableNow)}</div>
    <div>Estimated Delivery: <strong>10–15 business days</strong></div>`;
  document.getElementById("checkout-modal").hidden = false;
}
document.getElementById("open-checkout-btn").addEventListener("click", openCheckout);
document.getElementById("checkout-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const t = getTotals();
  const ordNo = "HOM-2026-" + Math.floor(2000 + Math.random() * 7999);
  const isCod = fd.get("method") === "COD";
  const newOrder = {
    id: ordNo,
    source: "WEBSITE",
    name: fd.get("name"),
    total: t.total + (isCod ? 49 : 0),
    paid: isCod ? 0 : t.payableNow,
    status: cart.some((i) => i.isPreorder) ? "Pre-Order Waiting" : "Confirmed",
    items: cart.map((i) => `${i.name} (${i.size}) ×${i.qty}`).join(", "),
    eta: "10–15 business days",
    courier: "Shiprocket (AWB assigned soon)",
  };
  orders = [newOrder, ...orders];
  saveLS("hom_pg_orders", orders);
  cart = [];
  appliedCoupon = "";
  saveLS("hom_pg_cart", cart);
  saveLS("hom_pg_coupon", "");
  updateCounts();
  renderCart();
  document.getElementById("checkout-form").hidden = true;
  const box = document.getElementById("checkout-confirm");
  box.hidden = false;
  box.innerHTML = `<strong>✓ Order Confirmed: ${ordNo}</strong><p>Thank you, ${newOrder.name}! Total: ${inr(newOrder.total)} · Paid: ${inr(newOrder.paid)}.</p>
    <p class="tiny">To complete real payment &amp; dispatch via WhatsApp:</p>
    <a class="btn btn-wa full" href="${waUrl(`Hi House of Midhuna, confirming order ${ordNo}:\n${newOrder.items}\nTotal: ${inr(newOrder.total)}\nShip to: ${fd.get("line1")}, ${fd.get("city")} - ${fd.get("pincode")}`)}" target="_blank" rel="noopener">Confirm Order on WhatsApp</a>`;
  toast(`Order ${ordNo} placed!`);
});

// Track Order
document.getElementById("track-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const code = document.getElementById("track-input").value.trim().toUpperCase();
  const o = orders.find((x) => x.id === code);
  const out = document.getElementById("track-result");
  if (!o) { out.innerHTML = `<p class="tiny" style="color:#b42318">No order found with ${code}.</p>`; return; }
  out.innerHTML = `<div class="track-card">
    <div><strong>${o.id}</strong> · <span class="badge">${o.status}</span> (${o.source})</div>
    <div><strong>Customer:</strong> ${o.name}</div>
    <div><strong>Items:</strong> ${o.items}</div>
    <div><strong>Total:</strong> ${inr(o.total)} · <strong>Paid:</strong> ${inr(o.paid)}</div>
    <div><strong>Delivery:</strong> ${o.eta} · ${o.courier}</div>
  </div>`;
});

// Upgraded Admin Console: Orders + Products/Sizes Builder + Banners/Content CMS
function renderAdmin() {
  const rev = orders.reduce((s, o) => s + o.total, 0);
  const waCount = orders.filter((o) => o.source === "WHATSAPP").length;
  document.getElementById("admin-kpis").innerHTML = `
    <div class="kpi"><span>Total Revenue</span><strong>${inr(rev)}</strong></div>
    <div class="kpi"><span>Orders</span><strong>${orders.length}</strong></div>
    <div class="kpi"><span>WhatsApp Orders</span><strong>${waCount}</strong></div>
    <div class="kpi"><span>Products</span><strong>${PRODUCTS.length}</strong></div>`;
  document.getElementById("admin-orders").innerHTML = `<table class="adm"><thead><tr><th>Order</th><th>Source</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr></thead><tbody>
    ${orders.map((o) => `<tr><td><strong>${o.id}</strong></td><td>${o.source}</td><td>${o.name}</td><td>${o.items}</td><td>${inr(o.total)}</td><td>${o.status}</td></tr>`).join("")}
  </tbody></table>`;
  renderAdminProducts();
  renderAdminCmsFields();
  renderAdminAssets();
}

const ASSET_SLOTS = [
  ["logo_url", "Header & Footer Logo"],
  ["hero_image", "Hero Emblem Image"],
  ["cat1_image", "Category 01 (Sarees)"],
  ["cat2_image", "Category 02 (Dresses)"],
  ["cat3_image", "Category 03 (Frocks)"],
  ["cat4_image", "Category 04 (Pre-Order)"],
  ["look1_image", "Lookbook Tile 01"],
  ["look2_image", "Lookbook Tile 02"],
  ["look3_image", "Lookbook Tile 03"],
  ["look4_image", "Lookbook Tile 04"],
  ["yt_avatar_image", "YouTube Channel Avatar"],
];
function renderAdminAssets() {
  const wrap = document.getElementById("adm-asset-slots");
  if (!wrap) return;
  wrap.innerHTML = ASSET_SLOTS.map(([k, lbl]) => `
    <div class="adm-prod-item" style="flex-direction:column;align-items:stretch">
      <div style="display:flex;gap:10px;align-items:center">
        <img src="${siteContent[k] || "assets/logo.png"}" alt="${lbl}" />
        <div class="meta"><strong>${lbl}</strong>
          <label class="btn btn-ghost sm" style="margin-top:6px;width:auto">Upload Photo
            <input type="file" accept="image/*" hidden onchange="uploadSlotAsset('${k}', this)" />
          </label>
        </div>
      </div>
      <input value="${String(siteContent[k] || "").replace(/"/g, "&quot;")}" onchange="saveSlotAsset('${k}', this.value)" style="margin-top:6px;height:34px;padding:0 10px;border:1px solid #ddd5ca;border-radius:8px;font-size:11px;background:#fff" />
    </div>
  `).join("");
}
window.saveSlotAsset = (key, val) => {
  siteContent[key] = val.trim();
  saveLS("hom_pg_content", siteContent);
  applySiteContent();
  renderAdminAssets();
  toast("Asset updated live!");
};
window.uploadSlotAsset = (key, input) => {
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => window.saveSlotAsset(key, reader.result);
  reader.readAsDataURL(file);
};
document.getElementById("adm-assets-reset")?.addEventListener("click", () => {
  ASSET_SLOTS.forEach(([k]) => { siteContent[k] = DEFAULT_CONTENT[k]; });
  saveLS("hom_pg_content", siteContent);
  applySiteContent();
  renderAdminAssets();
  toast("Default images restored!");
});

function renderAdminProducts() {
  document.getElementById("adm-prod-list").innerHTML = PRODUCTS.map((p) => `
    <div class="adm-prod-item">
      <img src="${p.images[0]}" alt="${p.name}" />
      <div class="meta">
        <strong>${p.name}</strong>
        <span>${p.category} · ${inr(p.price)}</span><br/>
        <span class="tiny">Sizes: ${p.sizes.join(", ")}</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:5px">
        <button type="button" class="btn btn-ghost sm" onclick="editAdminProd(${p.id})">Edit</button>
        <button type="button" class="btn btn-ghost sm" style="color:#b42318;border-color:#f3c4c0" onclick="delAdminProd(${p.id})">Del</button>
      </div>
    </div>
  `).join("");
}

function renderApSizeBuilder() {
  const activeSizes = Object.keys(apVariants);
  const chips = Array.from(new Set([...ALL_STD_SIZES, ...activeSizes]));
  document.getElementById("ap-size-chips").innerHTML = chips.map((sz) => {
    const on = Object.prototype.hasOwnProperty.call(apVariants, sz);
    return `<button type="button" class="size-chip ${on ? "active" : ""}" onclick="toggleApSize('${sz}')">${on ? "✓ " : "+ "}${sz}</button>`;
  }).join("");
  document.getElementById("ap-stock-table").innerHTML = activeSizes.map((sz) => `
    <label class="stock-chip"><strong>${sz}</strong> Qty:
      <input type="number" min="0" value="${apVariants[sz]}" onchange="apVariants['${sz}']=Math.max(0,Number(this.value)||0)" />
    </label>
  `).join("");
}
window.toggleApSize = (sz) => {
  if (Object.prototype.hasOwnProperty.call(apVariants, sz)) delete apVariants[sz];
  else apVariants[sz] = 10;
  renderApSizeBuilder();
};

window.editAdminProd = (id) => {
  const p = PRODUCTS.find((x) => x.id === id);
  if (!p) return;
  document.getElementById("adm-prod-form-title").textContent = "Edit Product";
  document.getElementById("ap-id").value = p.id;
  document.getElementById("ap-name").value = p.name;
  document.getElementById("ap-sku").value = p.sku || "";
  document.getElementById("ap-cat").value = p.category;
  document.getElementById("ap-price").value = p.price;
  document.getElementById("ap-color").value = p.color || "";
  document.getElementById("ap-img").value = p.images[0] || "";
  document.getElementById("ap-desc").value = p.desc || "";
  document.getElementById("ap-fabric").value = p.fabric || "";
  document.getElementById("ap-preorder").checked = !!p.isPreorder;
  apVariants = {};
  (p.sizes || ["M"]).forEach((s) => { apVariants[s] = p.stockBySize?.[s] ?? 10; });
  renderApSizeBuilder();
  document.getElementById("adm-prod-form").hidden = false;
  document.getElementById("adm-prod-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
};

window.delAdminProd = (id) => {
  if (!confirm("Delete this product?")) return;
  PRODUCTS = PRODUCTS.filter((x) => x.id !== id);
  saveLS("hom_pg_products", PRODUCTS);
  renderAdminProducts();
  renderProducts();
  toast("Product deleted");
};

document.getElementById("adm-new-prod")?.addEventListener("click", () => {
  document.getElementById("adm-prod-form").reset();
  document.getElementById("adm-prod-form-title").textContent = "Add New Product";
  document.getElementById("ap-id").value = "";
  apVariants = { XS: 5, S: 10, M: 10, L: 8, XL: 5 };
  renderApSizeBuilder();
  document.getElementById("adm-prod-form").hidden = false;
});
document.getElementById("ap-cancel")?.addEventListener("click", () => {
  document.getElementById("adm-prod-form").hidden = true;
});
document.getElementById("ap-add-custom-size")?.addEventListener("click", () => {
  const val = document.getElementById("ap-custom-size").value.trim();
  if (!val) return;
  apVariants[val] = 10;
  document.getElementById("ap-custom-size").value = "";
  renderApSizeBuilder();
});
document.getElementById("ap-file")?.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => { document.getElementById("ap-img").value = reader.result; toast("Photo loaded!"); };
  reader.readAsDataURL(file);
});
document.getElementById("adm-prod-form")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const sizes = Object.keys(apVariants);
  if (!sizes.length) { toast("Select at least one size (XS, S, M, L, XL...)"); return; }
  const idVal = document.getElementById("ap-id").value;
  const img = document.getElementById("ap-img").value.trim() || "assets/hom-red-lotus-front.jpg";
  const isPre = document.getElementById("ap-preorder").checked;
  const payload = {
    id: idVal ? Number(idVal) : Date.now(),
    sku: document.getElementById("ap-sku").value.trim() || "HOM-" + Math.floor(100 + Math.random() * 900),
    name: document.getElementById("ap-name").value.trim(),
    category: document.getElementById("ap-cat").value,
    price: Number(document.getElementById("ap-price").value) || 0,
    color: document.getElementById("ap-color").value.trim() || "Signature",
    sizes,
    stockBySize: { ...apVariants },
    isPreorder: isPre,
    dispatch: isPre ? "15–20 Days" : undefined,
    advancePct: 50,
    badge: isPre ? "Pre-Order · 50% Adv" : "New Arrival",
    fabric: document.getElementById("ap-fabric").value.trim() || "Handpicked premium fabric.",
    desc: document.getElementById("ap-desc").value.trim() || "Curated House of Midhuna silhouette.",
    images: [img],
    reviews: [],
  };
  if (idVal) {
    const idx = PRODUCTS.findIndex((x) => x.id === Number(idVal));
    if (idx >= 0) {
      payload.reviews = PRODUCTS[idx].reviews || [];
      payload.images = [img, ...PRODUCTS[idx].images.filter((u) => u !== img)];
      PRODUCTS[idx] = payload;
    }
  } else {
    PRODUCTS.unshift(payload);
  }
  saveLS("hom_pg_products", PRODUCTS);
  document.getElementById("adm-prod-form").hidden = true;
  renderAdminProducts();
  renderProducts();
  toast(idVal ? "Product updated live!" : "Product added live!");
});

const CMS_LABELS = [
  ["top_bar", "Top Announcement Bar"],
  ["hero_eyebrow", "Hero Eyebrow"],
  ["hero_line1", "Hero Heading Line 1"],
  ["hero_highlight", "Hero Highlight (Wine Italic)"],
  ["hero_sub", "Hero Tagline"],
  ["hero_cta1", "Hero Button 1"],
  ["hero_cta2", "Hero Button 2"],
  ["cat_title", "Categories Heading"],
  ["cat_lead", "Categories Subtitle"],
  ["col_title", "Collections Heading"],
  ["col_lead", "Collections Subtitle"],
  ["about_title", "About Heading"],
  ["about_quote", "About Quote"],
  ["cta_title", "Bottom Banner Heading"],
  ["cta_lead", "Bottom Banner Subtitle"],
  ["whatsapp", "WhatsApp Number (91...)"],
  ["email", "Support Email"],
];
function renderAdminCmsFields() {
  const wrap = document.getElementById("adm-cms-fields");
  wrap.innerHTML = CMS_LABELS.map(([k, lbl]) => `
    <label class="cms-field">${lbl}
      <input data-cms-key="${k}" value="${String(siteContent[k] ?? "").replace(/"/g, "&quot;")}" />
    </label>
  `).join("") + `
    <label class="cms-field" style="grid-column:1/-1">Hero Lead Description
      <textarea data-cms-key="hero_lead" rows="2">${siteContent.hero_lead ?? ""}</textarea>
    </label>
    <label class="cms-field" style="grid-column:1/-1">Scrolling Marquee Items (comma-separated)
      <input data-cms-key="marquee" value="${String(siteContent.marquee ?? "").replace(/"/g, "&quot;")}" />
    </label>
  `;
}
document.getElementById("adm-cms-save")?.addEventListener("click", () => {
  document.querySelectorAll("[data-cms-key]").forEach((el) => {
    siteContent[el.dataset.cmsKey] = el.value;
  });
  saveLS("hom_pg_content", siteContent);
  applySiteContent();
  toast("Banners & site content saved live!");
});
document.getElementById("adm-cms-reset")?.addEventListener("click", () => {
  siteContent = { ...DEFAULT_CONTENT };
  saveLS("hom_pg_content", siteContent);
  applySiteContent();
  renderAdminCmsFields();
  toast("Restored default banners & copy");
});
document.querySelectorAll("[data-adm-tab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const t = btn.dataset.admTab;
    document.querySelectorAll("[data-adm-tab]").forEach((b) => b.classList.toggle("active", b === btn));
    document.getElementById("adm-pane-orders").hidden = t !== "orders";
    document.getElementById("adm-pane-products").hidden = t !== "products";
    document.getElementById("adm-pane-banners").hidden = t !== "banners";
    document.getElementById("adm-pane-assets").hidden = t !== "assets";
  });
});

// Filters & buttons
document.querySelectorAll("#filter-pills .pill").forEach((b) => {
  b.addEventListener("click", () => {
    activeCat = b.dataset.cat;
    document.querySelectorAll("#filter-pills .pill").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    renderProducts();
  });
});
document.querySelectorAll(".cat-jump").forEach((b) => {
  b.addEventListener("click", () => {
    activeCat = b.dataset.filter;
    document.querySelectorAll("#filter-pills .pill").forEach((x) => x.classList.toggle("active", x.dataset.cat === activeCat));
    renderProducts();
    document.getElementById("collections").scrollIntoView({ behavior: "smooth" });
  });
});
document.getElementById("hero-preorder-btn").addEventListener("click", () => {
  activeCat = "Pre-Order";
  document.querySelectorAll("#filter-pills .pill").forEach((x) => x.classList.toggle("active", x.dataset.cat === "Pre-Order"));
  renderProducts();
  document.getElementById("collections").scrollIntoView({ behavior: "smooth" });
});
document.getElementById("search-input").addEventListener("input", (e) => { searchQ = e.target.value.trim().toLowerCase(); renderProducts(); });
document.getElementById("sort-select").addEventListener("change", (e) => { sortBy = e.target.value; renderProducts(); });

// Open/Close controls
document.getElementById("open-cart").addEventListener("click", () => { renderCart(); document.getElementById("cart-drawer").hidden = false; });
document.getElementById("open-wishlist").addEventListener("click", () => { renderWishlist(); document.getElementById("wish-drawer").hidden = false; });
document.getElementById("open-track").addEventListener("click", () => { document.getElementById("track-modal").hidden = false; });
document.getElementById("nav-track-link")?.addEventListener("click", (e) => { e.preventDefault(); document.getElementById("track-modal").hidden = false; });
document.getElementById("nav-preorder-link")?.addEventListener("click", (e) => {
  e.preventDefault();
  activeCat = "Pre-Order";
  document.querySelectorAll("#filter-pills .pill").forEach((x) => x.classList.toggle("active", x.dataset.cat === "Pre-Order"));
  renderProducts();
  document.getElementById("collections").scrollIntoView({ behavior: "smooth" });
});
document.getElementById("open-search")?.addEventListener("click", () => {
  document.getElementById("collections").scrollIntoView({ behavior: "smooth" });
  setTimeout(() => document.getElementById("search-input")?.focus(), 400);
});
document.getElementById("open-admin").addEventListener("click", () => { renderAdmin(); document.getElementById("admin-modal").hidden = false; });
document.querySelectorAll("[data-close]").forEach((btn) => {
  btn.addEventListener("click", () => (document.getElementById(btn.dataset.close).hidden = true));
});
document.querySelectorAll(".modal-backdrop,.drawer-backdrop").forEach((bd) => {
  bd.addEventListener("click", (e) => { if (e.target === bd) bd.hidden = true; });
});

// Contact form -> WhatsApp
document.getElementById("contact-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const msg = `Hi House of Midhuna,\nName: ${fd.get("name")}\nContact: ${fd.get("contact")}\nMessage: ${fd.get("message")}`;
  window.open(waUrl(msg), "_blank", "noopener,noreferrer");
  document.getElementById("form-note").hidden = false;
  toast("Opening WhatsApp...");
});

// Initial render
applySiteContent();
updateCounts();
renderProducts();
renderCart();
renderWishlist();

// Google Sign-In on GitHub Pages
const GOOGLE_CLIENT_ID = "577380191299-oldms5vmkh3s2jdqj62u67cfl3uumh37.apps.googleusercontent.com";
let pgUser = loadLS("hom_pg_user", null);

function decodeJwtPayload(token) {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(atob(base64).split("").map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("")));
  } catch {
    return null;
  }
}

function syncAccountModal() {
  const out = document.getElementById("acc-logged-out");
  const inn = document.getElementById("acc-logged-in");
  if (!out || !inn) return;
  if (pgUser) {
    out.hidden = true;
    inn.hidden = false;
    document.getElementById("acc-name").textContent = pgUser.name || "Member";
    document.getElementById("acc-email").textContent = pgUser.email || "";
    if (pgUser.picture) document.getElementById("acc-avatar").src = pgUser.picture;
  } else {
    out.hidden = false;
    inn.hidden = true;
    renderPgGoogleButton();
  }
}

function renderPgGoogleButton() {
  const holder = document.getElementById("pg-google-btn");
  if (!holder || !window.google?.accounts?.id) return;
  window.google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: (res) => {
      if (!res?.credential) return;
      const info = decodeJwtPayload(res.credential);
      if (!info?.email) { toast("Could not read Google account."); return; }
      pgUser = { name: info.name, email: info.email, picture: info.picture };
      saveLS("hom_pg_user", pgUser);
      syncAccountModal();
      toast(`Welcome, ${pgUser.name}!`);
    },
  });
  holder.innerHTML = "";
  window.google.accounts.id.renderButton(holder, {
    theme: "outline",
    size: "large",
    shape: "pill",
    width: 300,
    text: "continue_with",
  });
}

// Re-bind account icon to open Account/Google Sign-In modal
document.getElementById("open-track")?.addEventListener("click", (e) => {
  e.stopImmediatePropagation();
  syncAccountModal();
  document.getElementById("account-modal").hidden = false;
}, true);
document.getElementById("acc-go-track")?.addEventListener("click", () => {
  document.getElementById("account-modal").hidden = true;
  document.getElementById("track-modal").hidden = false;
});
document.getElementById("acc-view-orders")?.addEventListener("click", () => {
  document.getElementById("account-modal").hidden = true;
  document.getElementById("track-modal").hidden = false;
});
document.getElementById("acc-signout")?.addEventListener("click", () => {
  pgUser = null;
  saveLS("hom_pg_user", null);
  syncAccountModal();
  toast("Signed out");
});
window.addEventListener("load", () => setTimeout(renderPgGoogleButton, 300));

// Admin button is hidden from all public users.
// Open privately via URL ?admin=1 (or #admin) OR keyboard shortcut Cmd/Ctrl + Shift + A.
const openAdminModal = () => {
  renderAdmin();
  document.getElementById("admin-modal").hidden = false;
};
document.getElementById("open-admin")?.addEventListener("click", openAdminModal);
document.getElementById("open-admin-mobile")?.addEventListener("click", () => {
  document.getElementById("site-nav").classList.remove("open");
  openAdminModal();
});
window.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "a") {
    e.preventDefault();
    openAdminModal();
  }
});
if (new URLSearchParams(window.location.search).get("admin") === "1" || window.location.hash === "#admin") {
  setTimeout(openAdminModal, 200);
}

// Interactive White-Space Silk Aura & Gold-Petal Particle Canvas
(function initWhitespaceAura() {
  const canvas = document.getElementById("hom-aura-canvas");
  const aura = document.getElementById("hom-cursor-aura");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let w = window.innerWidth, h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);

  const mouse = { x: -999, y: -999, active: false };
  let ax = -999, ay = -999;

  // Ambient floating silk/gold dust particles across open spaces
  const COUNT = Math.min(48, Math.max(24, Math.floor((w * h) / 30000)));
  const particles = Array.from({ length: COUNT }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    vx: (Math.random() - 0.5) * 0.35,
    vy: (Math.random() - 0.5) * 0.35 - 0.08,
    r: 1.5 + Math.random() * 2.8,
    hue: Math.random() > 0.35 ? "rgba(199,154,82," : "rgba(121,21,42,",
    alpha: 0.16 + Math.random() * 0.32,
  }));

  // Burst sparkles spawned smoothly as cursor glides through white space
  const bursts = [];
  let lastBurst = 0;

  window.addEventListener("mousemove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
    if (aura) aura.classList.add("visible");

    const now = performance.now();
    if (document.documentElement.classList.contains("motion") && now - lastBurst > 28) {
      lastBurst = now;
      bursts.push({
        x: e.clientX + (Math.random() - 0.5) * 18,
        y: e.clientY + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 0.9,
        vy: -0.4 - Math.random() * 0.8,
        r: 2 + Math.random() * 3.2,
        life: 1,
        color: Math.random() > 0.3 ? "199,154,82" : "168,90,99",
      });
      if (bursts.length > 70) bursts.shift();
    }
  }, { passive: true });

  document.addEventListener("mouseleave", () => {
    mouse.active = false;
    if (aura) aura.classList.remove("visible");
  });

  function frame() {
    ctx.clearRect(0, 0, w, h);
    const motionOn = document.documentElement.classList.contains("motion");
    if (motionOn) {
      // Smoothly glide warm radial silk aura
      if (aura && mouse.active) {
        ax += (mouse.x - ax) * 0.1;
        ay += (mouse.y - ay) * 0.1;
        aura.style.left = ax + "px";
        aura.style.top = ay + "px";
      }

      // Draw & softly connect floating particles near cursor
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10;
        if (p.y > h + 10) p.y = -10;

        if (mouse.active) {
          const dx = mouse.x - p.x;
          const dy = mouse.y - p.y;
          const dist = Math.hypot(dx, dy);
          // Delicate orbital swirl / glow when cursor enters nearby white space
          if (dist < 170 && dist > 1) {
            const pull = (1 - dist / 170) * 0.45;
            p.x += (-dy / dist) * pull * 1.1;
            p.y += (dx / dist) * pull * 1.1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.strokeStyle = `rgba(199,154,82,${(1 - dist / 170) * 0.18})`;
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `${p.hue}${p.alpha})`;
        ctx.fill();
      }

      // Draw glowing gold/rose sparkles gliding behind cursor
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.x += b.vx;
        b.y += b.vy;
        b.life -= 0.022;
        if (b.life <= 0) {
          bursts.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * b.life, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${b.color},${b.life * 0.62})`;
        ctx.fill();
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

// Subtle Sparkle Dust Trail + Interactive Card Spotlight (no cursor circles)
if (window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
  let lastSpark = 0;
  window.addEventListener("mousemove", (e) => {
    const now = performance.now();
    if (document.documentElement.classList.contains("motion") && now - lastSpark > 46) {
      lastSpark = now;
      const spark = document.createElement("span");
      spark.className = "hom-cursor-spark";
      spark.style.left = e.clientX + (Math.random() - 0.5) * 14 + "px";
      spark.style.top = e.clientY + (Math.random() - 0.5) * 14 + "px";
      document.body.appendChild(spark);
      setTimeout(() => spark.remove(), 760);
    }

    const card = e.target.closest(".product-card, .category-card, .yt-theme, .look, .logo-frame");
    if (card) {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", ((e.clientX - rect.left) / rect.width) * 100 + "%");
      card.style.setProperty("--my", ((e.clientY - rect.top) / rect.height) * 100 + "%");
    }
  }, { passive: true });
}
