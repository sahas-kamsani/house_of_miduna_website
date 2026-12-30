"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Heart,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import { useApp } from "@/lib/context";
import { trackEvent } from "@/lib/api";
import { buildWhatsAppLink } from "@/lib/format";

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, cartCount, setCartOpen, wishlistIds } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const [logoUrl, setLogoUrl] = useState("/images/logo.png");
  const [announcementText, setAnnouncementText] = useState("Delivery across India · 10–15 days · Sarees · Dresses · Frocks · Pre-Orders");
  const [whatsappNum, setWhatsappNum] = useState("919398062893");

  useEffect(() => {
    fetch("/api/content")
      .then((r) => r.json())
      .then((d) => {
        if (d?.content?.logo_url) setLogoUrl(d.content.logo_url);
        if (d?.content?.announcement_text) setAnnouncementText(d.content.announcement_text);
        if (d?.content?.whatsapp_number) setWhatsappNum(d.content.whatsapp_number);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    trackEvent("search", { metadata: { query: searchQuery.trim() } });
    router.push(`/shop?q=${encodeURIComponent(searchQuery.trim())}`);
    setSearchOpen(false);
  };

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/shop", label: "Collections" },
    { href: "/#categories", label: "Categories" },
    { href: "/pre-orders", label: "Pre-Orders" },
    { href: "/#youtube", label: "YouTube" },
    { href: "/#about", label: "About" },
    { href: "/#lookbook", label: "Lookbook" },
    { href: "/track-order", label: "Track Order" },
    { href: "/support", label: "FAQ" },
  ];

  return (
    <>
      {/* Exact Top Bar (CMS-editable) */}
      <div className="bg-[#45151d] text-white text-[11px] sm:text-[12px] tracking-[0.6px] h-9 flex items-center justify-center gap-3 sm:gap-5 px-4 overflow-hidden whitespace-nowrap">
        <span>{announcementText}</span>
        <span className="w-1 h-1 rounded-full bg-white/50 hidden md:inline-block" />
        <a
          href={`https://wa.me/${whatsappNum}`}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-white/40 underline-offset-4 hover:text-[#e7cda0] transition-colors hidden md:inline"
        >
          WhatsApp us
        </a>
      </div>

      {/* Main Sticky Header matching user's UI */}
      <header
        className={`sticky top-0 z-50 transition-all duration-300 border-b border-[#2c2724]/8 ${
          scrolled
            ? "bg-[#fbfaf7]/96 backdrop-blur-md shadow-[0_10px_30px_rgba(65,43,32,0.08)] h-[72px]"
            : "bg-[#fbfaf7] h-[86px]"
        }`}
      >
        <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4">
          {/* Brand with Logo + Wordmark */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <img
              src={logoUrl}
              alt="House of Midhuna"
              className={`object-contain transition-all duration-300 ${
                scrolled ? "h-12 w-12" : "h-14 w-14"
              }`}
            />
            <span className="flex flex-col leading-none">
              <span className="font-serif-display text-[20px] sm:text-[22px] font-semibold tracking-tight text-[#45151d]">
                House of Midhuna
              </span>
              <span className="text-[9px] uppercase tracking-[2px] text-[#756e67] mt-1">
                Dress Your Confidence
              </span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center gap-5">
            {navLinks.map((link) => {
              const isActive = link.href === "/" ? pathname === "/" : pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative text-[10.5px] uppercase tracking-[1.25px] transition-colors py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1px] after:bg-[#79152a] after:transition-all after:duration-200 ${
                    isActive
                      ? "text-[#79152a] font-medium after:w-full"
                      : "text-[#2c2724] hover:text-[#79152a] after:w-0 hover:after:w-full"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Icons + CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              onClick={() => setSearchOpen(!searchOpen)}
              aria-label="Search products"
              className="p-2 text-[#2c2724] hover:text-[#79152a] transition-colors"
            >
              <Search size={17} />
            </button>

            <Link
              href="/account?tab=wishlist"
              aria-label="Wishlist"
              className="hidden sm:flex relative p-2 text-[#2c2724] hover:text-[#79152a] transition-colors"
            >
              <Heart size={17} />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1 right-0.5 w-4 h-4 rounded-full bg-[#c79a52] text-white text-[9px] flex items-center justify-center font-semibold">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <Link
              href="/account"
              aria-label="Account"
              className="p-2 text-[#2c2724] hover:text-[#79152a] transition-colors"
            >
              <User size={17} />
            </Link>

            {user?.role === "admin" && (
              <Link
                href="/admin"
                className="hidden md:flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#c79a52] text-[#45151d] text-[10px] uppercase tracking-wider hover:bg-[#45151d] hover:text-white transition-colors"
              >
                <ShieldCheck size={12} />
                Admin
              </Link>
            )}

            <button
              onClick={() => setCartOpen(true)}
              aria-label="Open shopping bag"
              className="relative p-2 text-[#2c2724] hover:text-[#79152a] transition-colors"
            >
              <ShoppingBag size={17} />
              {cartCount > 0 && (
                <span className="absolute top-0.5 right-0 w-4 h-4 rounded-full bg-[#79152a] text-white text-[9px] flex items-center justify-center font-semibold">
                  {cartCount}
                </span>
              )}
            </button>

            <a
              href={buildWhatsAppLink("Hi House of Midhuna, I'd like to order")}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent("whatsapp_click", { path: "header" })}
              className="hidden lg:flex items-center h-9 px-4 rounded-full bg-[#247a5a] text-white text-[9.5px] uppercase tracking-[1.2px] hover:bg-[#1e684c] transition-colors shadow-[0_8px_20px_rgba(36,122,90,0.18)] whitespace-nowrap"
            >
              Shop on WhatsApp
            </a>

            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              className="xl:hidden p-2 text-[#2c2724] hover:text-[#79152a]"
            >
              {mobileOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>

        {/* Inline Search Drawer */}
        {searchOpen && (
          <div className="absolute left-0 right-0 top-full bg-[#fbfaf7] border-b border-[#e8e2d8] px-4 py-4 shadow-md">
            <form onSubmit={handleSearch} className="max-w-2xl mx-auto flex items-center gap-3">
              <Search size={18} className="text-[#756e67]" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sarees, dresses, frocks, fabrics..."
                className="flex-1 bg-transparent border-b border-[#cfc5b9] py-2 text-sm focus:outline-none focus:border-[#79152a]"
              />
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-widest hover:bg-[#79152a]"
              >
                Search
              </button>
              <button type="button" onClick={() => setSearchOpen(false)} className="p-1 text-[#756e67]">
                <X size={18} />
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 xl:hidden">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
          <nav className="relative ml-auto bg-[#fbfaf7] w-[82%] max-w-xs h-full pt-24 pb-8 px-6 flex flex-col gap-1 shadow-2xl overflow-y-auto">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="py-3 border-b border-[#e8e2d8] font-serif-display text-xl text-[#2c2724] hover:text-[#79152a]"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/account"
              onClick={() => setMobileOpen(false)}
              className="py-3 border-b border-[#e8e2d8] font-serif-display text-xl text-[#2c2724]"
            >
              My Account &amp; Wishlist
            </Link>
            {user?.role === "admin" && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="py-3 border-b border-[#e8e2d8] font-serif-display text-xl text-[#79152a]"
              >
                Admin Dashboard
              </Link>
            )}
            <a
              href={buildWhatsAppLink("Hi House of Midhuna, I'd like to order")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 h-11 rounded-full bg-[#247a5a] text-white text-xs uppercase tracking-widest flex items-center justify-center"
            >
              Shop on WhatsApp
            </a>
          </nav>
        </div>
      )}
    </>
  );
}
