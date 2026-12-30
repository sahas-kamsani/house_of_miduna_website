document.getElementById("year").textContent = new Date().getFullYear();

// Mobile menu
const toggle = document.querySelector(".nav-toggle");
const nav = document.getElementById("site-nav");
if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  nav.querySelectorAll("a").forEach((a) =>
    a.addEventListener("click", () => nav.classList.remove("open"))
  );
}

// Animations toggle
const motionBtn = document.getElementById("motion-toggle");
const updateMotionLabel = () => {
  if (!motionBtn) return;
  const on = document.documentElement.classList.contains("motion");
  motionBtn.textContent = on ? "Pause animations" : "Play animations";
};
if (motionBtn) {
  updateMotionLabel();
  motionBtn.addEventListener("click", () => {
    const on = document.documentElement.classList.toggle("motion");
    try { localStorage.setItem("hom-animations", on ? "on" : "off"); } catch (e) {}
    updateMotionLabel();
  });
}

// Inline YouTube video embed
const ytBtn = document.getElementById("yt-play-btn");
if (ytBtn) {
  ytBtn.addEventListener("click", () => {
    ytBtn.outerHTML = '<div class="yt-embed"><iframe src="https://www.youtube.com/embed/Jkh462sY4P0?autoplay=1&rel=0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>';
  });
}

// Product photo gallery lightbox
const lightbox = document.getElementById("lightbox");
const lbImg = document.getElementById("lightbox-img");
const lbThumbs = document.getElementById("lightbox-thumbs");
const lbTitle = document.getElementById("lightbox-title");
const lbDesc = document.getElementById("lightbox-desc");
const lbPrice = document.getElementById("lightbox-price");
const lbWa = document.getElementById("lightbox-wa");
const lbClose = document.getElementById("lightbox-close");

document.querySelectorAll(".open-gallery").forEach((btn) => {
  btn.addEventListener("click", () => {
    const card = btn.closest(".product-card");
    const imgs = JSON.parse(card.dataset.gallery || "[]");
    const name = card.dataset.name;
    const price = card.dataset.price;
    lbTitle.textContent = name;
    lbDesc.textContent = card.dataset.desc;
    lbPrice.textContent = price;
    lbWa.href = "https://wa.me/919398062893?text=" + encodeURIComponent(`Hi House of Midhuna, I'd like to order ${name} (${price})`);
    lbImg.src = imgs[0] || "";
    lbThumbs.innerHTML = "";
    imgs.forEach((src, i) => {
      const t = document.createElement("img");
      t.src = src;
      if (i === 0) t.className = "active";
      t.addEventListener("click", () => {
        lbImg.src = src;
        lbThumbs.querySelectorAll("img").forEach((x) => x.classList.remove("active"));
        t.classList.add("active");
      });
      lbThumbs.appendChild(t);
    });
    lightbox.hidden = false;
  });
});

if (lbClose && lightbox) {
  lbClose.addEventListener("click", () => (lightbox.hidden = true));
  lightbox.addEventListener("click", (e) => { if (e.target === lightbox) lightbox.hidden = true; });
}

// Contact form -> WhatsApp
const form = document.getElementById("contact-form");
const note = document.getElementById("form-note");
if (form) {
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const d = new FormData(form);
    const msg = `Hi House of Midhuna,\nName: ${d.get("name")}\nContact: ${d.get("contact")}\nMessage: ${d.get("message")}`;
    window.open("https://wa.me/919398062893?text=" + encodeURIComponent(msg), "_blank", "noopener,noreferrer");
    if (note) note.hidden = false;
  });
}
