"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, Menu, Search, ShieldCheck, ShoppingBag, User, X } from "lucide-react";
import { useApp } from "@/lib/context";
import { trackEvent } from "@/lib/api";

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, cartCount, wishlistIds, setCartOpen } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [logoUrl, setLogoUrl] = useState("/images/logo.png");
  const [announcementText, setAnnouncementText] = useState(
    "Delivery across India  ✦  Free shipping on orders of ₹3,999+"
  );

  useEffect(() => {
    fetch("/api/content")
      .then((r) => r.json())
      .then((d) => {
        if (d?.content?.logo_url) setLogoUrl(d.content.logo_url);
        if (d?.content?.announcement_text) {
          const cleaned = String(d.content.announcement_text)
            .replace(/\s*[·✦|,-]\s*Pre-Orders?\b/gi, "")
            .replace(/\bPre-Orders?\s*[·✦|,-]\s*/gi, "")
            .replace(/10–15/g, "7–10")
            .replace(/10-15/g, "7–10")
            .trim();
          setAnnouncementText(cleaned);
        }
      })
      .catch(() => {});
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
    { href: "/#shop", label: "Collections" },
    { href: "/#story", label: "Our Story" },
    { href: "/track-order", label: "Track Order" },
    { href: "/#contact", label: "Contact" },
  ];

  return (
    <>
      {/* Editorial Announcement Strip matching 98c1b89 */}
      <aside className="bg-[#501422] text-[#fff8e9] text-center py-[7px] px-4 text-[12px] sm:text-[13px] tracking-[0.8px] leading-snug">
        {announcementText}
      </aside>

      {/* Minimalist Header matching 98c1b89 */}
      <header className="sticky top-0 z-50 bg-[#fffaf1]/95 backdrop-blur-md border-b border-[#dccbbb]/60 px-3 sm:px-[6%] py-2.5 sm:py-3">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 shrink-0 min-w-0 overflow-visible pr-1">
            <img
              src={logoUrl}
              alt="House of Midhuna"
              className="h-[38px] sm:h-[54px] w-auto object-contain mix-blend-multiply shrink-0"
            />
            <div className="text-left leading-tight whitespace-nowrap">
              <span
                className="block text-[15px] sm:text-[24px] text-[#501422] tracking-[0.02em] leading-[1.15]"
                style={{ fontFamily: "Georgia, 'Cormorant Garamond', serif", fontVariant: "small-caps" }}
              >
                House of Midhuna
              </span>
              <small className="block text-[8px] sm:text-[10px] uppercase tracking-[2px] sm:tracking-[3.4px] text-[#895a21] font-medium mt-0.5">
                By Varshitha
              </small>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-[2.6vw]">
            {navLinks.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-[15px] text-[#501422] transition-opacity hover:opacity-70 ${
                    active ? "underline underline-offset-8 decoration-[#895a21]" : ""
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Tools */}
          <div className="flex items-center gap-1 sm:gap-3.5 shrink-0 text-[#501422]">
            <button
              onClick={() => setSearchOpen(!searchOpen)}
              aria-label="Search"
              className="p-1.5 hover:opacity-70 transition-opacity"
            >
              <Search size={19} className="sm:w-[21px] sm:h-[21px]" strokeWidth={1.5} />
            </button>

            <Link
              href="/account"
              aria-label="Account"
              className="hidden sm:inline-flex p-1.5 hover:opacity-70 transition-opacity"
            >
              <User size={21} strokeWidth={1.5} />
            </Link>

            {(user?.role === "admin" || user?.role === "super_admin") && (
              <Link
                href="/admin"
                className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 border border-[#895a21] text-[#501422] text-[10px] uppercase tracking-[1.6px] hover:bg-[#501422] hover:text-[#fff8e9] transition-colors"
              >
                <ShieldCheck size={12} /> Admin
              </Link>
            )}

            <Link
              href="/account?tab=wishlist"
              aria-label="Wishlist"
              className="relative p-1.5 hover:opacity-70 transition-opacity"
            >
              <Heart size={20} strokeWidth={1.5} />
              {wishlistIds.length > 0 && (
                <b className="absolute -right-1 -top-0.5 rounded-full bg-[#895a21] text-white text-[10px] leading-[17px] w-[17px] h-[17px] text-center font-normal">
                  {wishlistIds.length}
                </b>
              )}
            </Link>

            <button
              onClick={() => setCartOpen(true)}
              aria-label="Shopping bag"
              className="relative p-1.5 hover:opacity-70 transition-opacity"
            >
              <ShoppingBag size={21} strokeWidth={1.5} />
              <b className="absolute -right-1 -top-0.5 rounded-full bg-[#501422] text-white text-[10px] leading-[17px] w-[17px] h-[17px] text-center font-normal">
                {cartCount}
              </b>
            </button>

            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle menu"
              className="lg:hidden p-1.5 hover:opacity-70"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Inline Search */}
        {searchOpen && (
          <form
            onSubmit={handleSearch}
            className="max-w-xl mx-auto mt-3 pt-3 border-t border-[#dccbbb] flex items-center gap-3"
          >
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by style, colour or fabric..."
              className="flex-1 bg-transparent py-2 text-sm text-[#501422] placeholder:text-[#895a21]/70 focus:outline-none border-b border-[#501422]/40"
            />
            <button
              type="submit"
              className="px-5 py-2 bg-[#501422] text-[#fff8e9] text-[11px] uppercase tracking-[2px]"
            >
              Search
            </button>
          </form>
        )}

        {/* Mobile Nav — Vertical Dropdown */}
        {mobileOpen && (
          <nav className="lg:hidden pt-3 mt-3 border-t border-[#dccbbb] flex flex-col divide-y divide-[#dccbbb]/50 text-[15px] text-[#501422]">
            {navLinks.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setMobileOpen(false)} className="py-2.5 px-1">
                {link.label}
              </Link>
            ))}
            <Link href="/account?tab=wishlist" onClick={() => setMobileOpen(false)} className="py-2.5 px-1">
              Wishlist {wishlistIds.length > 0 ? `(${wishlistIds.length})` : ""}
            </Link>
            <Link href="/cart" onClick={() => setMobileOpen(false)} className="py-2.5 px-1">
              Shopping Bag {cartCount > 0 ? `(${cartCount})` : ""}
            </Link>
            <Link href="/account" onClick={() => setMobileOpen(false)} className="py-2.5 px-1">
              Account
            </Link>
            {(user?.role === "admin" || user?.role === "super_admin") && (
              <Link href="/admin" onClick={() => setMobileOpen(false)} className="py-2.5 px-1 font-medium underline">
                Admin
              </Link>
            )}
          </nav>
        )}
      </header>
    </>
  );
}
