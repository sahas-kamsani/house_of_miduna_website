"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Heart, LogOut, MapPin, Package, Plus, Sparkles, Trash2, User } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/lib/context";
import { formatDate, formatINR, statusBadgeClass, statusLabel } from "@/lib/format";
import type { Address, Order, Product } from "@/lib/types";

function AccountContent() {
  const params = useSearchParams();
  const { user, authLoading, signIn, logout, toast } = useApp();

  // Auth states
  const [authMode, setAuthMode] = useState<"login" | "register" | "magic">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [enroll, setEnroll] = useState(false);
  const enrollmentCode = React.useRef<HTMLInputElement>(null);
  const [emailLinks,setEmailLinks] = useState(false);
  useEffect(()=>{apiFetch("/health").then(data=>setEmailLinks(Boolean(data.email_links))).catch(()=>{});},[]);
  useEffect(()=>{
    if (!user) return;
    if (params.get("next") === "checkout") window.location.replace("/checkout");
    if (params.get("next") === "admin" && user.role === "admin") window.location.replace("/admin");
  }, [user,params]);
  const [busy, setBusy] = useState(false);
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
  const googleBtnRef = React.useRef<HTMLDivElement | null>(null);

  // Load Google Identity Services button when configured
  useEffect(() => {
    if (authLoading || user || !googleClientId || !googleBtnRef.current) return;
    const renderGoogle = () => {
      const g = (window as any).google;
      if (!g?.accounts?.id || !googleBtnRef.current) return;
      g.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response: { credential?: string }) => {
          if (!response.credential) return;
          try {
            const res = await apiFetch<{ user: any; created?: boolean }>("/auth/google", {
              method: "POST",
              body: JSON.stringify({ credential: response.credential, enrollment_code: enrollmentCode.current?.value.trim() }),
            });
            signIn(res.user);
            toast(res.created ? `Welcome, ${res.user.full_name}!` : `Welcome back, ${res.user.full_name}!`);
          } catch (err: any) {
            if (err.enrollmentRequired) setEnroll(true);
            toast(err.message || "Google sign-in failed.", "error");
          }
        },
      });
      googleBtnRef.current.innerHTML = "";
      g.accounts.id.renderButton(googleBtnRef.current, {
        theme: "outline",
        size: "large",
        shape: "pill",
        width: 250,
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
  }, [authLoading, user, googleClientId, authMode, signIn, toast]);

  // Account data
  const [tab, setTab] = useState(params.get("tab") || "orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [wishlist, setWishlist] = useState<Product[]>([]);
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
      apiFetch<{ user: any }>("/auth/magic-link/verify", {
        method: "POST",
        body: JSON.stringify({ token }),
      })
        .then((res) => {
          signIn(res.user);
          toast("Signed in with magic link!");
        })
        .catch((err) => toast(err.message, "error"));
    }
  }, [params, signIn, toast]);

  const loadAccountData = () => {
    if (!user) return;
    apiFetch<{ orders: Order[]; addresses: Address[] }>("/auth/me")
      .then((d) => {
        setOrders(d.orders || []);
        setAddresses(d.addresses || []);
      })
      .catch(() => {});
    apiFetch<{ products: Product[] }>("/wishlist")
      .then((d) => setWishlist(d.products || []))
      .catch(() => {});
  };

  useEffect(() => {
    if (user) loadAccountData();
  }, [user]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);

    try {
      if (authMode === "login") {
        const res = await apiFetch<{ user: any }>("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        signIn(res.user);
        toast(`Welcome back, ${res.user.full_name}!`);
      } else if (authMode === "register") {
        const res = await apiFetch<{ user: any }>("/auth/register", {
          method: "POST",
          body: JSON.stringify({ email, password, full_name: fullName, phone }),
        });
        signIn(res.user);
        toast("Account created successfully!");
      } else {
        const res = await apiFetch<{ message: string }>("/auth/magic-link/request", {
          method: "POST",
          body: JSON.stringify({ email, full_name: fullName }),
        });
        toast(res.message);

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

  if (authLoading) return <div className="py-24 text-center text-sm text-[#756e67]">Loading account...</div>;

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-6 py-16">
        <div className="bg-white border border-[#e8e2d8] rounded-3xl p-8 luxury-shadow space-y-6">
          <div className="text-center">
            <img src="/images/logo.png" alt="House of Midhuna" className="h-16 mx-auto mb-3 object-contain" />
            <h1 className="font-serif-display text-3xl text-[#2c2724]">
              {authMode === "login" ? "Welcome Back" : authMode === "register" ? "Join the House" : "Email Magic Link"}
            </h1>
            <p className="text-xs text-[#756e67] mt-1">
              Manage orders, saved addresses &amp; wishlist
            </p>
          </div>

          <div className={`grid ${emailLinks?"grid-cols-3":"grid-cols-2"} gap-1 bg-[#f6f3ec] p-1 rounded-full`}>
            {([
              { id: "login", label: "Sign In" },
              { id: "register", label: "Register" },
              { id: "magic", label: "Magic Link" },
            ] as const).filter(m=>m.id!=="magic"||emailLinks).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setAuthMode(m.id)}
                className={`py-2.5 px-2 rounded-full text-[11px] font-medium uppercase tracking-[1.2px] leading-none transition-colors whitespace-nowrap ${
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
                <input required placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full h-11 px-4 rounded-xl border border-[#ddd5ca] text-sm tracking-normal placeholder:text-[#9a8f84] focus:outline-none focus:border-[#79152a]" />
                <input placeholder="Mobile / WhatsApp Number" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full h-11 px-4 rounded-xl border border-[#ddd5ca] text-sm tracking-normal placeholder:text-[#9a8f84] focus:outline-none focus:border-[#79152a]" />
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
            {authMode !== "magic" && (
              <input
                type="password"
                required
                minLength={authMode==="register"?10:1} placeholder={authMode==="register"?"Password (10+ characters)":"Password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-4 rounded-xl border border-[#ddd5ca] text-sm tracking-normal placeholder:text-[#9a8f84] focus:outline-none focus:border-[#79152a]"
              />
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full h-12 rounded-full bg-[#45151d] text-white text-[11px] font-medium uppercase tracking-[1.6px] hover:bg-[#79152a] disabled:opacity-50 transition-colors"
            >
              {busy ? "Please wait..." : authMode === "login" ? "Sign In" : authMode === "register" ? "Create Account" : "Send Sign-In Link"}
            </button>
          </form>

          {enroll && <label className="block text-sm">First sign-in only. Enter your VPS owner enrollment code, then select Google again.
            <input ref={enrollmentCode} type="password" autoComplete="off" className="w-full p-3 border rounded-lg mt-2" />
          </label>}
          {googleClientId && <div ref={googleBtnRef} className="flex justify-center" />}
          <div className="border-t border-[#e8e2d8] pt-4 text-[11px] text-[#756e67] text-center">
            <p>Sign in to check out and track your orders.</p>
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
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {wishlist.map((p) => <ProductCard key={p.id} product={p} />)}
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
                <input required placeholder="Phone" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
                <input required placeholder="PIN Code" value={addrForm.pincode} onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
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
