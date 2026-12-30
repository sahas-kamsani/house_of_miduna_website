const WHATSAPP = "919398062893";
const COUPONS = {
  MIDHUNA10: { type: "percent", value: 10, min: 2500, max: 1500 },
  FESTIVE500: { type: "flat", value: 500, min: 4500 },
};

const PRODUCTS = [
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
  document.getElementById("pdp-sizes").innerHTML = activePdp.sizes.map((s) => `<button type="button" class="size-chip ${s === pdpSize ? "active" : ""}" onclick="setPdpSize('${s}')">${s}</button>`).join("");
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

// Admin Modal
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
}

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
updateCounts();
renderProducts();
renderCart();
renderWishlist();

// Mobile Admin button inside drawer
document.getElementById("open-admin-mobile")?.addEventListener("click", () => {
  document.getElementById("site-nav").classList.remove("open");
  renderAdmin();
  document.getElementById("admin-modal").hidden = false;
});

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

// Everywhere Animated Luxury Cursor: rotating gold halo + sparkle trail + click ripple
if (window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
  const dot = document.getElementById("hom-cursor-dot");
  const ring = document.getElementById("hom-cursor-ring");
  if (dot && ring) {
    let tx = -100, ty = -100, rx = -100, ry = -100;
    let lastSpark = 0;
    const INTERACTIVE = "a, button, summary, input, select, textarea, .product-media, .category-card, .look, .yt-theme, .short-card";

    window.addEventListener("mousemove", (e) => {
      tx = e.clientX;
      ty = e.clientY;
      dot.style.left = tx + "px";
      dot.style.top = ty + "px";
      dot.classList.add("visible");
      ring.classList.add("visible");

      // Spawn subtle golden sparkle particles anywhere cursor moves
      const now = performance.now();
      if (document.documentElement.classList.contains("motion") && now - lastSpark > 42) {
        lastSpark = now;
        const spark = document.createElement("span");
        spark.className = "hom-cursor-spark";
        const jx = (Math.random() - 0.5) * 14;
        const jy = (Math.random() - 0.5) * 14;
        spark.style.left = tx + jx + "px";
        spark.style.top = ty + jy + "px";
        document.body.appendChild(spark);
        setTimeout(() => spark.remove(), 760);
      }

      // Spotlight glow inside cards under cursor
      const card = e.target.closest(".product-card, .category-card, .yt-theme, .look, .logo-frame");
      if (card) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", ((e.clientX - rect.left) / rect.width) * 100 + "%");
        card.style.setProperty("--my", ((e.clientY - rect.top) / rect.height) * 100 + "%");
      }

      // Expand gold halo on interactive hover targets
      const hoverable = Boolean(e.target.closest(INTERACTIVE));
      dot.classList.toggle("hover", hoverable);
      ring.classList.toggle("hover", hoverable);
    }, { passive: true });

    // Expanding gold ripple on click anywhere on the page
    window.addEventListener("mousedown", (e) => {
      if (!document.documentElement.classList.contains("motion")) return;
      const ripple = document.createElement("span");
      ripple.className = "hom-cursor-ripple";
      ripple.style.left = e.clientX + "px";
      ripple.style.top = e.clientY + "px";
      document.body.appendChild(ripple);
      setTimeout(() => ripple.remove(), 580);
    });

    document.addEventListener("mouseleave", () => {
      dot.classList.remove("visible");
      ring.classList.remove("visible");
    });

    const animateRing = () => {
      rx += (tx - rx) * 0.16;
      ry += (ty - ry) * 0.16;
      ring.style.left = rx + "px";
      ring.style.top = ry + "px";
      requestAnimationFrame(animateRing);
    };
    requestAnimationFrame(animateRing);
  }
}
