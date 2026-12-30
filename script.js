const menuButton = document.querySelector(".menu-button");
const mobileNav = document.querySelector(".mobile-nav");
const header = document.querySelector(".site-header");
const progress = document.querySelector(".scroll-progress");

document.querySelector("#year").textContent = new Date().getFullYear();

window.addEventListener("scroll", () => {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  progress.style.width = `${scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0}%`;
  header.classList.toggle("scrolled", window.scrollY > 420);
}, { passive:true });

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("visible");
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold:.12 });

document.querySelectorAll(".offer-card, .new-arrivals, .product-card, .story-copy, .story-card, .social-strip, .mood-card, .collection-grid article, .contact-section > *").forEach((element, index) => {
  element.classList.add("reveal");
  element.style.setProperty("--reveal-delay", `${index % 4 * 90}ms`);
  revealObserver.observe(element);
});

menuButton.addEventListener("click", () => {
  const open = mobileNav.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(open));
  mobileNav.setAttribute("aria-hidden", String(!open));
});

mobileNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mobileNav.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
    mobileNav.setAttribute("aria-hidden", "true");
  });
});

document.querySelector("#newsletter-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = event.currentTarget.querySelector("input");
  input.value = "";
  input.placeholder = "Thank you for joining";
});

document.querySelector("#contact-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const text = [
    "Hi House of Midhuna,",
    `Name: ${data.get("name")}`,
    `Contact: ${data.get("contact")}`,
    `Message: ${data.get("message")}`
  ].join("\n");
  window.open(`https://api.whatsapp.com/send?phone=919398062893&text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
});
