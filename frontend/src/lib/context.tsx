"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, getSessionId, getToken, setToken, trackEvent } from "./api";
import type { CartItem, User } from "./types";

interface Toast {
  id: string;
  message: string;
  tone?: "success" | "error" | "info";
}

interface AppContextValue {
  user: User | null;
  authLoading: boolean;
  loginWithToken: (token: string, user: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;

  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (item: Omit<CartItem, "key">) => void;
  updateQty: (key: string, quantity: number) => void;
  updatePaymentMode: (key: string, mode: "full" | "advance") => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;

  wishlistIds: number[];
  toggleWishlist: (productId: number) => Promise<void>;

  couponCode: string;
  setCouponCode: (code: string) => void;

  toast: (message: string, tone?: "success" | "error" | "info") => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback((message: string, tone: "success" | "error" | "info" = "success") => {
    const id = Math.random().toString(36).slice(2);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToasts([{ id, message, tone }]);
    toastTimerRef.current = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setWishlistIds([]);
      setAuthLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ user: User; wishlist_product_ids: number[] }>("/auth/me");
      setUser(data.user);
      setWishlistIds(data.wishlist_product_ids || []);
    } catch {
      setToken(null);
      setUser(null);
      setWishlistIds([]);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  // Load persisted cart + auth
  useEffect(() => {
    try {
      const raw = localStorage.getItem("hom_cart");
      if (raw) setCart(JSON.parse(raw));
      const savedCoupon = localStorage.getItem("hom_coupon");
      if (savedCoupon) setCouponCode(savedCoupon);
    } catch {}
    setHydrated(true);
    refreshUser();
  }, [refreshUser]);

  // Persist cart & sync to backend for abandoned-cart analytics
  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem("hom_cart", JSON.stringify(cart));
    const timer = setTimeout(() => {
      if (cart.length > 0) {
        apiFetch("/cart/sync", {
          method: "POST",
          body: JSON.stringify({
            session_id: getSessionId(),
            coupon_code: couponCode || undefined,
            items: cart.map((i) => ({
              product_id: i.product_id,
              variant_id: i.variant_id,
              quantity: i.quantity,
              payment_mode: i.payment_mode,
            })),
          }),
        }).catch(() => {});
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [cart, couponCode, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    if (couponCode) localStorage.setItem("hom_coupon", couponCode);
    else localStorage.removeItem("hom_coupon");
  }, [couponCode, hydrated]);

  const loginWithToken = useCallback((token: string, nextUser: User) => {
    setToken(token);
    setUser(nextUser);
    refreshUser();
  }, [refreshUser]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setWishlistIds([]);
    toast("Signed out gracefully.", "info");
  }, [toast]);

  const addToCart = useCallback(
    (incoming: Omit<CartItem, "key">) => {
      const key = `${incoming.product_id}-${incoming.variant_id || "base"}-${incoming.payment_mode}`;
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.key === key);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], quantity: next[idx].quantity + incoming.quantity };
          return next;
        }
        return [...prev, { ...incoming, key }];
      });
      trackEvent("add_to_cart", {
        product_id: incoming.product_id,
        metadata: { qty: incoming.quantity, price: incoming.unit_price },
      });
      toast(`Added ${incoming.name} to bag`);
    },
    [toast]
  );

  const updateQty = useCallback((key: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => i.key !== key));
      return;
    }
    setCart((prev) => prev.map((i) => (i.key === key ? { ...i, quantity } : i)));
  }, []);

  const updatePaymentMode = useCallback((key: string, mode: "full" | "advance") => {
    setCart((prev) => prev.map((i) => (i.key === key ? { ...i, payment_mode: mode } : i)));
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
    trackEvent("remove_from_cart");
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setCouponCode("");
  }, []);

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (!user) {
        toast("Please sign in to save pieces to your wishlist.", "info");
        return;
      }
      try {
        const res = await apiFetch<{ in_wishlist: boolean }>(`/wishlist/${productId}`, {
          method: "POST",
        });
        setWishlistIds((prev) =>
          res.in_wishlist
            ? Array.from(new Set([...prev, productId]))
            : prev.filter((id) => id !== productId)
        );
        toast(res.in_wishlist ? "Saved to your wishlist" : "Removed from wishlist");
      } catch (err: any) {
        toast(err.message || "Could not update wishlist", "error");
      }
    },
    [user, toast]
  );

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartSubtotal = cart.reduce((sum, i) => sum + i.unit_price * i.quantity, 0);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        loginWithToken,
        logout,
        refreshUser,
        cart,
        cartCount,
        cartSubtotal,
        cartOpen,
        setCartOpen,
        addToCart,
        updateQty,
        updatePaymentMode,
        removeFromCart,
        clearCart,
        wishlistIds,
        toggleWishlist,
        couponCode,
        setCouponCode,
        toast,
      }}
    >
      {children}
      {/* Toast Notifications (single non-stacking pill) */}
      <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[120] w-full max-w-[92vw] sm:max-w-md flex flex-col items-center pointer-events-none px-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2.5 rounded-full text-xs text-center tracking-wide shadow-lg border backdrop-blur-md transition-all max-w-full ${
              t.tone === "error"
                ? "bg-rose-900/95 text-white border-rose-700"
                : t.tone === "info"
                ? "bg-[#2c2724]/95 text-[#fbfaf7] border-[#4f4640]"
                : "bg-[#45151d]/95 text-[#fbfaf7] border-[#c79a52]/40"
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
