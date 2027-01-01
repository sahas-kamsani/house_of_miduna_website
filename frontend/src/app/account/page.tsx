"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, Heart, LogOut, MapPin, Package, Plus, ShoppingBag, Sparkles, Trash2, User } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import PageLoader from "@/components/PageLoader";
import { apiFetch, getSessionId } from "@/lib/api";
import { useApp } from "@/lib/context";
import { formatDate, formatINR, statusBadgeClass, statusLabel } from "@/lib/format";
import type { Address, Order, Product } from "@/lib/types";

function AccountContent() {
  const params = useSearchParams();
  const { user, authLoading, loginWithToken, logout, addToCart, toggleWishlist, toast } = useApp();

  // Auth states
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotMsg, setForgotMsg] = useState("");
  const [accountDataLoading, setAccountDataLoading] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [alternatePhone, setAlternatePhone] = useState("");
  const [gender, setGender] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [location, setLocation] = useState("");
  const [preferredSize, setPreferredSize] = useState("");
  const [busy, setBusy] = useState(false);
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
  const googleBtnRef = React.useRef<HTMLDivElement | null>(null);

  // Load Google Identity Services button when configured
  useEffect(() => {
    if (user || !googleClientId || !googleBtnRef.current) return;
    const renderGoogle = () => {
      const g = (window as any).google;
      if (!g?.accounts?.id || !googleBtnRef.current) return;
      g.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response: { credential?: string }) => {
          if (!response.credential) return;
          try {
            const res = await apiFetch<{ token: string; user: any; created?: boolean }>("/auth/google", {
              method: "POST",
              body: JSON.stringify({ credential: response.credential }),
            });
            loginWithToken(res.token, res.user);
            toast(res.created ? `Welcome, ${res.user.full_name}!` : `Welcome back, ${res.user.full_name}!`);
          } catch (err: any) {
            toast(err.message || "Google sign-in failed.", "error");
          }
        },
      });
      googleBtnRef.current.innerHTML = "";
      const btnWidth = Math.min(320, Math.max(200, (googleBtnRef.current.parentElement?.clientWidth || 260) - 4));
      g.accounts.id.renderButton(googleBtnRef.current, {
        theme: "outline",
        size: "large",
        shape: "pill",
        width: btnWidth,
        text: authMode === "register" ? "signup_with" : "continue_with",
      });
    };
    if ((window as any).google?.accounts?.id) {
      renderGoogle();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = renderGoogle;
    document.head.appendChild(script);
  }, [user, googleClientId, authMode, loginWithToken, toast]);

  // Account data
  const [tab, setTab] = useState(params.get("tab") || "orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [selectedWishlistIds, setSelectedWishlistIds] = useState<number[]>([]);
  const [newAddrOpen, setNewAddrOpen] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: "Home",
    full_name: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    pincode: "",
  });

  // Verify magic link token if present in URL
  useEffect(() => {
    const token = params.get("magic_token");
    if (token) {
      apiFetch<{ token: string; user: any }>("/auth/magic-link/verify", {
        method: "POST",
        body: JSON.stringify({ token }),
      })
        .then((res) => {
          loginWithToken(res.token, res.user);
          toast("Signed in with magic link!");
        })
        .catch((err) => toast(err.message, "error"));
    }
  }, [params, loginWithToken, toast]);

  const loadAccountData = () => {
    if (!user) return;
    setAccountDataLoading(true);
    Promise.all([
      apiFetch<{ orders: Order[]; addresses: Address[] }>("/auth/me")
        .then((d) => {
          setOrders(d.orders || []);
          setAddresses(d.addresses || []);
        })
        .catch(() => {}),
      apiFetch<{ products: Product[] }>("/wishlist")
        .then((d) => setWishlist(d.products || []))
        .catch(() => {}),
    ]).finally(() => setAccountDataLoading(false));
  };

  useEffect(() => {
    if (user) loadAccountData();
  }, [user]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (authMode === "login") {
        const res = await apiFetch<{ token: string; user: any }>("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        loginWithToken(res.token, res.user);
        toast(`Welcome back, ${res.user.full_name}!`);
      } else {
        const res = await apiFetch<{ token: string; user: any }>("/auth/register", {
          method: "POST",
          body: JSON.stringify({
            email,
            password,
            full_name: fullName,
            phone,
            alternate_phone: alternatePhone || undefined,
            gender: gender || undefined,
            date_of_birth: dateOfBirth || undefined,
            location: location || undefined,
            preferred_size: preferredSize || undefined,
            session_id: getSessionId(),
          }),
        });
        loginWithToken(res.token, res.user);
        toast("Account created successfully!");
      }
    } catch (err: any) {
      toast(err.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/auth/addresses", {
        method: "POST",
        body: JSON.stringify(addrForm),
      });
      setNewAddrOpen(false);
      setAddrForm({ label: "Home", full_name: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" });
      loadAccountData();
      toast("Address saved!");
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const deleteAddress = async (id: number) => {
    await apiFetch(`/auth/addresses/${id}`, { method: "DELETE" });
    loadAccountData();
    toast("Address removed.");
  };

  if (authLoading || (user && accountDataLoading && orders.length === 0 && wishlist.length === 0 && addresses.length === 0)) {
    return <PageLoader label="Loading your account..." />;
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-6 py-16">
        <div className="bg-white border border-[#e8e2d8] rounded-3xl p-8 luxury-shadow space-y-6">
          <div className="text-center">
            <img src="/images/logo.png" alt="House of Midhuna" className="h-16 mx-auto mb-3 object-contain" />
            <h1 className="font-serif-display text-3xl text-[#2c2724]">
              {authMode === "login" ? "Welcome Back" : "Join the House"}
            </h1>
            <p className="text-xs text-[#756e67] mt-1">
              Manage orders, saved addresses &amp; wishlist
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-[#f6f3ec] p-1 rounded-full">
            {([
              { id: "login", label: "Sign In" },
              { id: "register", label: "Register" },
            ] as const).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setAuthMode(m.id)}
                className={`py-2.5 px-1 sm:px-2 rounded-full text-[9.5px] sm:text-[11px] font-medium uppercase tracking-[0.5px] sm:tracking-[1.2px] leading-none transition-colors whitespace-nowrap ${
                  authMode === m.id
                    ? "bg-[#45151d] text-white shadow-sm"
                    : "text-[#5e574f] hover:text-[#45151d]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleAuth} className="space-y-3.5">
            {authMode === "register" && (
              <>
                <input required placeholder="Full Name *" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full h-11 px-4 rounded-xl border border-[#ddd5ca] text-sm tracking-normal placeholder:text-[#9a8f84] focus:outline-none focus:border-[#79152a]" />
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  title="Enter a valid 10-digit mobile number"
                  placeholder="Mobile / WhatsApp Number (10 digits) *"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  className="w-full h-11 px-4 rounded-xl border border-[#ddd5ca] text-sm tracking-normal placeholder:text-[#9a8f84] focus:outline-none focus:border-[#79152a]"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <select value={gender} onChange={(e) => setGender(e.target.value)} className="h-11 px-3 rounded-xl border border-[#ddd5ca] text-sm bg-white text-[#2c2724] focus:outline-none focus:border-[#79152a]">
                    <option value="">Gender</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                  <input type="date" aria-label="Date of Birth" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className="h-11 px-3 rounded-xl border border-[#ddd5ca] text-sm bg-white text-[#2c2724] focus:outline-none focus:border-[#79152a]" />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input placeholder="City / Location" value={location} onChange={(e) => setLocation(e.target.value)} className="h-11 px-3 rounded-xl border border-[#ddd5ca] text-sm tracking-normal placeholder:text-[#9a8f84] focus:outline-none focus:border-[#79152a]" />
                  <select value={preferredSize} onChange={(e) => setPreferredSize(e.target.value)} className="h-11 px-3 rounded-xl border border-[#ddd5ca] text-sm bg-white text-[#2c2724] focus:outline-none focus:border-[#79152a]">
                    <option value="">Preferred Size</option>
                    {["XS", "S", "M", "L", "XL", "XXL", "Free Size"].map((sz) => (
                      <option key={sz} value={sz}>{sz}</option>
                    ))}
                  </select>
                </div>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  title="Enter a valid 10-digit mobile number"
                  placeholder="Alternate Mobile (10 digits, optional)"
                  value={alternatePhone}
                  onChange={(e) => setAlternatePhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  className="w-full h-11 px-4 rounded-xl border border-[#ddd5ca] text-sm tracking-normal placeholder:text-[#9a8f84] focus:outline-none focus:border-[#79152a]"
                />
              </>
            )}
            <input
              type="email"
              required
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-11 px-4 rounded-xl border border-[#ddd5ca] text-sm tracking-normal placeholder:text-[#9a8f84] focus:outline-none focus:border-[#79152a]"
            />
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 pl-4 pr-11 rounded-xl border border-[#ddd5ca] text-sm tracking-normal placeholder:text-[#9a8f84] focus:outline-none focus:border-[#79152a]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#756e67] hover:text-[#45151d] p-1"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full h-12 rounded-full bg-[#45151d] text-white text-[11px] font-medium uppercase tracking-[1.6px] hover:bg-[#79152a] disabled:opacity-50 transition-colors"
            >
              {busy ? "Please wait..." : authMode === "login" ? "Sign In" : "Create Account"}
            </button>
            {authMode === "login" && (
              <div className="text-right">
                <button
                  type="button"
                  onClick={() => {
                    setForgotOpen((o) => !o);
                    setForgotEmail(email);
                    setForgotMsg("");
                  }}
                  className="text-[11px] text-[#79152a] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}
          </form>

          {authMode === "login" && forgotOpen && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setForgotMsg("");
                try {
                  const res = await apiFetch<{ message: string }>("/auth/forgot-password", {
                    method: "POST",
                    body: JSON.stringify({ email: forgotEmail }),
                  });
                  setForgotMsg(res.message);
                  toast("Reset link sent if account exists.");
                } catch (err: any) {
                  toast(err.message || "Could not send reset link.", "error");
                } finally {
                  setBusy(false);
                }
              }}
              className="p-4 rounded-2xl bg-[#f6f3ec] border border-[#e8e2d8] space-y-2.5 text-xs"
            >
              <p className="font-medium text-[#2c2724]">Reset your password via email</p>
              <input
                type="email"
                required
                placeholder="Enter your registered email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-white border border-[#ddd5ca] text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full h-9 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-wider disabled:opacity-50"
              >
                Send Reset Link
              </button>
              {forgotMsg && <p className="text-emerald-800 text-[11px]">{forgotMsg}</p>}
            </form>
          )}

          {/* Divider & Google Sign-In */}
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-[10px] uppercase tracking-[1.8px] text-[#9a8f84]">
              <span className="h-px flex-1 bg-[#e8e2d8]" />
              <span>or</span>
              <span className="h-px flex-1 bg-[#e8e2d8]" />
            </div>
            {googleClientId ? (
              <div ref={googleBtnRef} className="flex justify-center w-full max-w-full overflow-hidden" />
            ) : (
              <button
                type="button"
                onClick={() =>
                  toast("Add NEXT_PUBLIC_GOOGLE_CLIENT_ID & GOOGLE_CLIENT_ID in .env to enable Google Sign-In.", "info")
                }
                className="w-full h-11 rounded-full border border-[#ddd5ca] bg-white text-[12px] font-medium text-[#2c2724] flex items-center justify-center gap-2.5 hover:border-[#45151d] transition-colors"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/>
                  <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/>
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
                </svg>
                Continue with Google
              </button>
            )}
          </div>

          <div className="border-t border-[#e8e2d8] pt-4 text-[11px] text-[#756e67] text-center">
            <p>Shoppers can also use Guest Checkout.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1320px] mx-auto px-6 lg:px-10 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e8e2d8] pb-6 mb-8">
        <div>
          <p className="text-[10px] uppercase tracking-[2.4px] text-[#756e67]">My Account</p>
          <h1 className="font-serif-display text-4xl text-[#2c2724]">Namaste, {user.full_name}</h1>
          <p className="text-xs text-[#756e67]">{user.email} {user.phone ? `· ${user.phone}` : ""}</p>
        </div>
        <div className="flex items-center gap-3">
          {user.role === "admin" && (
            <Link href="/admin" className="h-10 px-5 rounded-full bg-[#c79a52] text-[#2c2724] text-[10px] uppercase tracking-wider font-semibold flex items-center gap-1.5">
              <Sparkles size={13} /> Open Admin Dashboard
            </Link>
          )}
          <button onClick={logout} className="h-10 px-5 rounded-full border border-[#ddd5ca] text-xs flex items-center gap-1.5 hover:border-[#79152a]">
            <LogOut size={13} /> Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-8">
        {[
          { id: "orders", label: `Orders (${orders.length})`, icon: Package },
          { id: "wishlist", label: `Wishlist (${wishlist.length})`, icon: Heart },
          { id: "addresses", label: `Addresses (${addresses.length})`, icon: MapPin },
          { id: "profile", label: "Profile", icon: User },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`h-10 px-5 rounded-full text-[10px] uppercase tracking-[1.4px] flex items-center gap-2 border transition-colors ${
              tab === id ? "bg-[#45151d] text-white border-[#45151d]" : "bg-white border-[#ddd5ca] text-[#514943]"
            }`}
          >
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>

      {tab === "orders" && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-[#f6f3ec] rounded-2xl p-12 text-center">
              <p className="font-serif-display text-2xl mb-3">No orders yet</p>
              <Link href="/shop" className="px-6 py-2.5 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-widest">Start Shopping</Link>
            </div>
          ) : (
            orders.map((order) => (
              <div key={order.id} className="bg-white border border-[#e8e2d8] rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm text-[#2c2724]">{order.order_number}</p>
                    <p className="text-[11px] text-[#756e67]">{formatDate(order.created_at)} · {order.source}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-medium ${statusBadgeClass(order.status)}`}>
                      {statusLabel(order.status)}
                    </span>
                    <strong className="text-sm">{formatINR(order.total_amount)}</strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 pt-2 border-t border-[#f0ece5]">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex items-center gap-2.5 text-xs">
                      <img src={item.image_url || "/images/logo.png"} alt="" className="w-10 h-12 rounded object-cover" />
                      <span>{item.product_name} ×{item.quantity}</span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-[#756e67]">{order.estimated_delivery_text}</span>
                  <Link href={`/track-order?order=${order.order_number}`} className="text-[#79152a] underline">
                    Track Details →
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "wishlist" && (
        wishlist.length === 0 ? (
          <div className="bg-[#f6f3ec] rounded-2xl p-12 text-center">
            <p className="font-serif-display text-2xl mb-3">Your wishlist is empty</p>
            <Link href="/shop" className="px-6 py-2.5 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-widest">Explore Pieces</Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#f6f3ec] border border-[#e8e2d8] rounded-2xl px-4 py-3">
              <label className="flex items-center gap-2 text-xs text-[#2c2724] cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedWishlistIds.length === wishlist.length && wishlist.length > 0}
                  onChange={(e) =>
                    setSelectedWishlistIds(e.target.checked ? wishlist.map((p) => p.id) : [])
                  }
                  className="accent-[#45151d]"
                />
                Select all ({selectedWishlistIds.length}/{wishlist.length})
              </label>
              <div className="flex flex-wrap gap-2">
                {selectedWishlistIds.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      const items = wishlist.filter((p) => selectedWishlistIds.includes(p.id));
                      for (const p of items) {
                        addToCart({
                          product_id: p.id,
                          variant_id: p.variants?.[0]?.id || null,
                          slug: p.slug,
                          name: p.name,
                          sku: p.variants?.[0]?.sku || p.sku,
                          image: p.primary_image,
                          unit_price: p.base_price,
                          size: p.sizes?.[0] || "Free Size",
                          color: p.colors?.[0]?.name || "",
                          quantity: 1,
                          is_preorder: p.is_preorder,
                          preorder_dispatch_date: p.preorder_dispatch_date,
                          preorder_advance_percent: 100,
                          payment_mode: "full",
                        });
                        await toggleWishlist(p.id);
                      }
                      const removedIds = new Set(items.map((x) => x.id));
                      setWishlist((prev) => prev.filter((w) => !removedIds.has(w.id)));
                      setSelectedWishlistIds([]);
                      toast(`Moved ${items.length} selected item(s) to bag`);
                    }}
                    className="h-9 px-4 rounded-full border border-[#45151d] text-[#45151d] text-[10px] uppercase tracking-wider hover:bg-[#45151d] hover:text-white transition-colors"
                  >
                    Add Selected ({selectedWishlistIds.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const items = [...wishlist];
                    for (const p of items) {
                      addToCart({
                        product_id: p.id,
                        variant_id: p.variants?.[0]?.id || null,
                        slug: p.slug,
                        name: p.name,
                        sku: p.variants?.[0]?.sku || p.sku,
                        image: p.primary_image,
                        unit_price: p.base_price,
                        size: p.sizes?.[0] || "Free Size",
                        color: p.colors?.[0]?.name || "",
                        quantity: 1,
                        is_preorder: p.is_preorder,
                        preorder_dispatch_date: p.preorder_dispatch_date,
                        preorder_advance_percent: 100,
                        payment_mode: "full",
                      });
                      await toggleWishlist(p.id);
                    }
                    setWishlist([]);
                    setSelectedWishlistIds([]);
                    toast(`Moved all ${items.length} item(s) to bag`);
                  }}
                  className="h-9 px-4 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-wider flex items-center gap-1.5 hover:bg-[#79152a] transition-colors"
                >
                  <ShoppingBag size={13} /> Add All to Bag
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
              {wishlist.map((p) => {
                const checked = selectedWishlistIds.includes(p.id);
                return (
                  <div key={p.id} className="space-y-2">
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#514943] cursor-pointer select-none px-1">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedWishlistIds((prev) =>
                            e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                          )
                        }
                        aria-label={`Select ${p.name}`}
                        className="accent-[#45151d] w-4 h-4"
                      />
                      <span>Select</span>
                    </label>
                    <ProductCard product={p} />
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          addToCart({
                            product_id: p.id,
                            variant_id: p.variants?.[0]?.id || null,
                            slug: p.slug,
                            name: p.name,
                            sku: p.variants?.[0]?.sku || p.sku,
                            image: p.primary_image,
                            unit_price: p.base_price,
                            size: p.sizes?.[0] || "Free Size",
                            color: p.colors?.[0]?.name || "",
                            quantity: 1,
                            is_preorder: p.is_preorder,
                            preorder_dispatch_date: p.preorder_dispatch_date,
                            preorder_advance_percent: 100,
                            payment_mode: "full",
                          });
                          await toggleWishlist(p.id);
                          setWishlist((prev) => prev.filter((w) => w.id !== p.id));
                          setSelectedWishlistIds((prev) => prev.filter((id) => id !== p.id));
                          toast(`Moved ${p.name} to bag`);
                        }}
                        className="flex-1 h-9 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 hover:bg-[#79152a]"
                      >
                        <ShoppingBag size={12} /> Add to Bag
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await toggleWishlist(p.id);
                          setWishlist((prev) => prev.filter((w) => w.id !== p.id));
                          setSelectedWishlistIds((prev) => prev.filter((id) => id !== p.id));
                        }}
                        aria-label={`Remove ${p.name} from wishlist`}
                        className="h-9 px-2.5 rounded-full border border-[#ddd5ca] text-[#756e67] hover:text-rose-700 hover:border-rose-300"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )
      )}

      {tab === "addresses" && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {addresses.map((a) => (
              <div key={a.id} className="bg-white border border-[#e8e2d8] rounded-2xl p-5 relative">
                <button onClick={() => deleteAddress(a.id)} className="absolute top-4 right-4 text-[#9a8f84] hover:text-rose-700">
                  <Trash2 size={14} />
                </button>
                <span className="text-[10px] uppercase tracking-wider text-[#79152a] font-semibold">{a.label}</span>
                <p className="font-medium text-sm mt-1">{a.full_name}</p>
                <p className="text-xs text-[#5e574f] mt-1">{a.line1}{a.line2 ? `, ${a.line2}` : ""}</p>
                <p className="text-xs text-[#5e574f]">{a.city}, {a.state} — {a.pincode}</p>
                <p className="text-xs text-[#756e67] mt-1">{a.phone}</p>
              </div>
            ))}
            <button
              onClick={() => setNewAddrOpen(true)}
              className="min-h-[140px] border-2 border-dashed border-[#ddd5ca] rounded-2xl flex flex-col items-center justify-center text-xs text-[#756e67] hover:border-[#79152a] hover:text-[#79152a]"
            >
              <Plus size={20} className="mb-1" /> Add New Address
            </button>
          </div>

          {newAddrOpen && (
            <form onSubmit={addAddress} className="bg-[#f6f3ec] rounded-2xl p-6 max-w-xl space-y-3 border border-[#e8e2d8]">
              <h3 className="font-serif-display text-2xl">Save Address</h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <input required placeholder="Label (Home / Office)" value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
                <input required placeholder="Full Name" value={addrForm.full_name} onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  placeholder="Phone (10 digits)"
                  value={addrForm.phone}
                  onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                  className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm"
                />
                <input
                  required
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="PIN Code (6 digits)"
                  value={addrForm.pincode}
                  onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })}
                  className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm"
                />
              </div>
              <input required placeholder="Address Line 1" value={addrForm.line1} onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })} className="w-full h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
              <div className="grid sm:grid-cols-2 gap-3">
                <input required placeholder="City" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
                <input required placeholder="State" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
              </div>
              <div className="flex gap-2">
                <button type="submit" className="px-6 h-10 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-wider">Save</button>
                <button type="button" onClick={() => setNewAddrOpen(false)} className="px-5 h-10 rounded-full border border-[#ddd5ca] text-xs">Cancel</button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === "profile" && (
        <div className="bg-white border border-[#e8e2d8] rounded-2xl p-6 max-w-lg text-sm space-y-2">
          <p><strong>Name:</strong> {user.full_name}</p>
          <p><strong>Email:</strong> {user.email}</p>
          <p><strong>Phone:</strong> {user.phone || "Not added"}</p>
          <p><strong>Role:</strong> {user.role}</p>
          <p><strong>Lifetime Orders:</strong> {orders.length}</p>
          <p><strong>Total Purchases:</strong> {formatINR(orders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total_amount, 0))}</p>
        </div>
      )}
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-sm">Loading...</div>}>
      <AccountContent />
    </Suspense>
  );
}
