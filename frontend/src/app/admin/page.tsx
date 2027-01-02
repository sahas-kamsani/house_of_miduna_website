"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Boxes,
  Database,
  Download,
  FileText,
  FolderPlus,
  Image as ImageIcon,
  Instagram,
  Layers,
  Lock,
  MessageCircle,
  Package,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Send,
  ShieldCheck,
  ShoppingCart,
  Tag,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiFetch, getToken } from "@/lib/api";
import { useApp } from "@/lib/context";
import { formatDate, formatINR, nearestColorName, statusBadgeClass, statusLabel } from "@/lib/format";
import type {
  Category,
  Coupon,
  InventoryItem,
  InventorySummary,
  NotificationEntry,
  Order,
  PolicyPage,
  Product,
  Review,
  StockMovement,
} from "@/lib/types";

type AdminTab =
  | "overview"
  | "orders"
  | "inventory"
  | "products"
  | "categories"
  | "customers"
  | "coupons"
  | "instagram"
  | "assets"
  | "content"
  | "security"
  | "engagement"
  | "policies";

const CHART_COLORS = ["#79152a", "#c79a52", "#45151d", "#247a5a", "#a85a63", "#8b7c6d"];

export default function AdminDashboardPage() {
  const { user, authLoading, loginWithToken, toast } = useApp();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [loading, setLoading] = useState(false);

  // Admin Login fallback if not signed in as admin
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Dashboard data
  const [overview, setOverview] = useState<any>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState<"ALL" | "WEBSITE" | "WHATSAPP" | "PREORDER">("ALL");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [customerSubTab, setCustomerSubTab] = useState<"users" | "visitors">("users");
  const [visitors, setVisitors] = useState<any[]>([]);
  const [visitorSummary, setVisitorSummary] = useState<any>(null);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userForm, setUserForm] = useState({ full_name: "", email: "", phone: "", password: "", role: "customer", is_active: true });
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [newsletterCount, setNewsletterCount] = useState(0);
  const [policies, setPolicies] = useState<PolicyPage[]>([]);
  const [igStatus, setIgStatus] = useState<any>(null);
  const [newIgUrl, setNewIgUrl] = useState("");
  const [newIgCaption, setNewIgCaption] = useState("");
  const [syncingIg, setSyncingIg] = useState(false);
  const [addingIg, setAddingIg] = useState(false);
  const [deletingIgId, setDeletingIgId] = useState<number | null>(null);
  const [editingIgId, setEditingIgId] = useState<number | null>(null);
  const [editingIgUrl, setEditingIgUrl] = useState("");
  const [editingIgCaption, setEditingIgCaption] = useState("");
  const [savingIgId, setSavingIgId] = useState<number | null>(null);
  const [editingHandle, setEditingHandle] = useState(false);
  const [handleInput, setHandleInput] = useState("");
  const [savingHandle, setSavingHandle] = useState(false);
  const [contentForm, setContentForm] = useState<Record<string, any> | null>(null);
  const [customSizeInput, setCustomSizeInput] = useState("");
  const [variantColor, setVariantColor] = useState("Wine");
  const [variantHex, setVariantHex] = useState("#79152a");
  const [bulkStock, setBulkStock] = useState("10");
  const [mediaAssets, setMediaAssets] = useState<any[]>([]);
  const [securityStatus, setSecurityStatus] = useState<any>(null);
  const [pwForm, setPwForm] = useState({ current_password: "", new_password: "", confirm_password: "" });

  // Inventory & Order Notification state
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [inventorySummary, setInventorySummary] = useState<InventorySummary | null>(null);
  const [inventoryFilter, setInventoryFilter] = useState<"all" | "low_stock" | "out_of_stock" | "in_stock" | "preorder">("all");
  const [inventorySearch, setInventorySearch] = useState("");
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [notifyOrder, setNotifyOrder] = useState<Order | null>(null);
  const [notifyLogs, setNotifyLogs] = useState<NotificationEntry[]>([]);
  const [notifyMessage, setNotifyMessage] = useState("");
  const [notifyChannel, setNotifyChannel] = useState<"both" | "email" | "whatsapp">("both");
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  // Forms / modals
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waForm, setWaForm] = useState({
    customer_name: "",
    phone: "",
    email: "",
    product_id: "",
    variant_id: "",
    size: "M",
    color: "Wine",
    quantity: 1,
    unit_price: "",
    amount_paid: "",
    city: "Hyderabad",
    state: "Telangana",
    pincode: "500033",
    is_preorder: false,
    notes: "",
  });
  const [newCat, setNewCat] = useState({ name: "", description: "", parent_id: "", accent_color: "#79152a" });
  const [newCoupon, setNewCoupon] = useState({ code: "", description: "", discount_type: "percent", value: "10", min_order_amount: "2000" });
  const [editingPolicy, setEditingPolicy] = useState<PolicyPage | null>(null);

  const loadAll = useCallback(async () => {
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) return;
    setLoading(true);
    try {
      const [ov, ord, prod, cat, cust, cpn, rev, enq, pol, ig, cmsData, assetsRes, secRes, invRes, mvRes, visRes] = await Promise.all([
        apiFetch("/admin/overview"),
        apiFetch<{ orders: Order[] }>("/admin/orders"),
        apiFetch<{ products: Product[] }>("/admin/products"),
        apiFetch<{ categories: Category[] }>("/admin/categories"),
        apiFetch<{ customers: any[] }>("/admin/users"),
        apiFetch<{ coupons: Coupon[] }>("/admin/coupons"),
        apiFetch<{ reviews: Review[] }>("/admin/reviews"),
        apiFetch<{ enquiries: any[]; newsletter_count: number }>("/admin/enquiries"),
        apiFetch<{ policies: PolicyPage[] }>("/admin/policies"),
        apiFetch("/admin/instagram"),
        apiFetch<{ content: Record<string, any> }>("/admin/content"),
        apiFetch<{ assets: any[] }>("/uploads/list"),
        apiFetch("/admin/security/status"),
        apiFetch<{ items: InventoryItem[]; summary: InventorySummary }>("/admin/inventory"),
        apiFetch<{ movements: StockMovement[] }>("/admin/inventory/movements?limit=40"),
        apiFetch<{ visitors: any[]; summary: any }>("/admin/visitors"),
      ]);
      setOverview(ov);
      setOrders(ord.orders || []);
      setProducts(prod.products || []);
      setCategories(cat.categories || []);
      setCustomers(cust.customers || []);
      setVisitors(visRes.visitors || []);
      setVisitorSummary(visRes.summary || null);
      setCoupons(cpn.coupons || []);
      setReviews(rev.reviews || []);
      setEnquiries(enq.enquiries || []);
      setNewsletterCount(enq.newsletter_count || 0);
      setPolicies(pol.policies || []);
      setIgStatus(ig);
      setContentForm(cmsData.content);
      setMediaAssets(assetsRes.assets || []);
      setSecurityStatus(secRes);
      setInventoryItems(invRes.items || []);
      setInventorySummary(invRes.summary || null);
      setStockMovements(mvRes.movements || []);
    } catch (err: any) {
      toast(err.message || "Failed to load admin data.", "error");
    } finally {
      setLoading(false);
    }
  }, [user, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ token: string; user: any }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      if (res.user.role !== "admin") {
        toast("This account does not have admin privileges.", "error");
        return;
      }
      loginWithToken(res.token, res.user);
      toast("Signed in to Admin Console");
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleUploadFile = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await apiFetch<{ url: string; type: "image" | "video" }>("/uploads", {
        method: "POST",
        body: fd,
      });
      setEditingProduct((prev: any) => ({
        ...prev,
        media: [...(prev.media || []), { url: res.url, type: res.type, alt: prev.name || "" }],
      }));
      toast(`Uploaded ${res.type}!`);
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingProduct.id) {
        await apiFetch(`/admin/products/${editingProduct.id}`, {
          method: "PUT",
          body: JSON.stringify(editingProduct),
        });
        toast("Product updated!");
      } else {
        await apiFetch("/admin/products", {
          method: "POST",
          body: JSON.stringify(editingProduct),
        });
        toast("Product created!");
      }
      setEditingProduct(null);
      loadAll();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const deleteProduct = async (id: number) => {
    if (!confirm("Delete this product permanently?")) return;
    try {
      await apiFetch(`/admin/products/${id}`, { method: "DELETE" });
      toast("Product removed.");
      loadAll();
    } catch (err: any) {
      toast(err.message || "Could not delete product.", "error");
    }
  };

  const createWaOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ order: Order }>("/admin/orders/whatsapp", {
        method: "POST",
        body: JSON.stringify({
          ...waForm,
          product_id: waForm.product_id ? Number(waForm.product_id) : undefined,
          variant_id: waForm.variant_id ? Number(waForm.variant_id) : undefined,
          quantity: Number(waForm.quantity) || 1,
          unit_price: waForm.unit_price ? Number(waForm.unit_price) : undefined,
          amount_paid: waForm.amount_paid ? Number(waForm.amount_paid) : 0,
        }),
      });
      setWaModalOpen(false);
      toast(`WhatsApp Order ${res.order.order_number} created & stock updated!`);
      if (res.order.whatsapp_update_url && confirm(`Order ${res.order.order_number} created! Open WhatsApp to send confirmation to ${res.order.customer_name}?`)) {
        window.open(res.order.whatsapp_update_url, "_blank", "noopener,noreferrer");
      }
      loadAll();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const adjustInventory = async (variantId: number, payload: { delta?: number; set_qty?: number; reason?: string; note?: string }) => {
    try {
      await apiFetch("/admin/inventory/adjust", {
        method: "POST",
        body: JSON.stringify({ variant_id: variantId, ...payload }),
      });
      toast("Inventory updated & logged!");
      loadAll();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const openNotifyModal = async (order: Order) => {
    setNotifyOrder(order);
    setNotifyMessage("");
    setNotifyChannel("both");
    try {
      const res = await apiFetch<{ notifications: NotificationEntry[] }>(`/admin/orders/${order.id}/notifications`);
      setNotifyLogs(res.notifications || []);
    } catch {
      setNotifyLogs([]);
    }
  };

  const sendOrderUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyOrder) return;
    try {
      const res = await apiFetch<{ email_status: string; whatsapp_update_url: string; order: Order }>(
        `/admin/orders/${notifyOrder.id}/notify`,
        {
          method: "POST",
          body: JSON.stringify({ channel: notifyChannel, message: notifyMessage }),
        }
      );
      toast(`Update sent (Email: ${res.email_status})`);
      if (notifyChannel !== "email" && res.whatsapp_update_url) {
        window.open(res.whatsapp_update_url, "_blank", "noopener,noreferrer");
      }
      setNotifyMessage("");
      openNotifyModal(res.order);
      loadAll();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const updateOrderStatus = async (order: Order, nextStatus: string, awb?: string, courier?: string) => {
    try {
      const restock = nextStatus === "cancelled" ? confirm(`Return items from ${order.order_number} back to inventory stock?`) : false;
      const res = await apiFetch<{ order: Order }>(`/admin/orders/${order.id}`, {
        method: "PUT",
        body: JSON.stringify({
          status: nextStatus,
          restock,
          awb_number: awb ?? order.awb_number,
          courier_name: courier ?? order.courier_name,
          tracking_url: awb ? `https://shiprocket.co/tracking/${awb}` : order.tracking_url,
        }),
      });
      toast(`Order ${order.order_number} updated to ${statusLabel(nextStatus)} — customer notified!`);
      if (res.order.whatsapp_update_url && nextStatus === "dispatched") {
        if (confirm("Email update sent! Open WhatsApp to also share tracking link?")) {
          window.open(res.order.whatsapp_update_url, "_blank", "noopener,noreferrer");
        }
      }
      loadAll();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const generateBalanceLink = async (order: Order) => {
    try {
      const res = await apiFetch<{ balance_payment_link: string }>(`/admin/orders/${order.id}/balance-link`, {
        method: "POST",
      });
      navigator.clipboard?.writeText(res.balance_payment_link).catch(() => {});
      toast("Balance payment link generated & copied!");
      loadAll();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const refundOrder = async (order: Order) => {
    const amt = prompt(`Refund amount for ${order.order_number} (Paid: ₹${order.amount_paid}):`, String(order.amount_paid));
    if (!amt) return;
    const reason = prompt("Refund reason:", "Admin initiated refund") || "Admin initiated refund";
    const restock = confirm("Restock returned item(s) back to inventory?");
    try {
      await apiFetch(`/admin/orders/${order.id}/refund`, {
        method: "POST",
        body: JSON.stringify({ amount: Number(amt), reason, restock }),
      });
      toast("Refund initiated & customer notified!");
      loadAll();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const downloadAuthenticated = async (endpoint: string, filename: string) => {
    const token = getToken();
    const res = await fetch(`/api${endpoint}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      toast("Download failed", "error");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (authLoading) return <div className="py-24 text-center text-sm">Checking admin access...</div>;

  if (!user || user.role !== "admin") {
    return (
      <div className="max-w-md mx-auto px-6 py-20">
        <form onSubmit={handleAdminLogin} className="bg-white border border-[#e8e2d8] rounded-3xl p-8 space-y-4 luxury-shadow">
          <div className="text-center mb-2">
            <img src="/images/logo.png" alt="" className="h-14 mx-auto mb-2 object-contain" />
            <h1 className="font-serif-display text-3xl text-[#2c2724]">Admin Console</h1>
            <p className="text-xs text-[#756e67]">House of Midhuna Management Dashboard</p>
          </div>
          <input type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="Admin Email" className="w-full h-11 px-4 rounded-xl border border-[#ddd5ca] text-sm" />
          <input type="password" required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="Admin Password" className="w-full h-11 px-4 rounded-xl border border-[#ddd5ca] text-sm" />
          <button type="submit" className="w-full h-11 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-[1.6px] hover:bg-[#79152a]">
            Sign In to Admin
          </button>
          <p className="text-[11px] text-[#756e67] text-center pt-2 border-t border-[#e8e2d8] flex items-center justify-center gap-1.5">
            <Lock size={12} className="text-[#79152a]" /> Restricted access · Protected by brute-force lockout (5 attempts).
          </p>
        </form>
      </div>
    );
  }

  const filteredOrders = orders.filter((o) => {
    if (orderFilter === "WEBSITE") return o.source === "WEBSITE";
    if (orderFilter === "WHATSAPP") return o.source === "WHATSAPP";
    if (orderFilter === "PREORDER") return o.is_preorder;
    return true;
  });

  const kpis = overview?.kpis || {};

  return (
    <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-10 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e8e2d8] pb-6">
        <div>
          <p className="text-[10px] uppercase tracking-[2.4px] text-[#756e67]">House of Midhuna · Super Admin</p>
          <h1 className="font-serif-display text-4xl text-[#2c2724]">Operations &amp; Analytics</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => downloadAuthenticated("/admin/export/orders.csv", "house-of-midhuna-orders.csv")}
            className="h-9 px-4 rounded-full border border-[#ddd5ca] bg-white text-[11px] flex items-center gap-1.5 hover:border-[#45151d]"
          >
            <Download size={13} /> Orders CSV
          </button>
          <button
            onClick={() => downloadAuthenticated("/admin/backup/db", "house-of-midhuna-backup.db")}
            className="h-9 px-4 rounded-full border border-[#ddd5ca] bg-white text-[11px] flex items-center gap-1.5 hover:border-[#45151d]"
          >
            <Database size={13} /> DB Backup
          </button>
          <button
            onClick={loadAll}
            className="h-9 px-4 rounded-full bg-[#45151d] text-white text-[11px] flex items-center gap-1.5"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {([
          { id: "overview", label: "Analytics & Overview", icon: BarChart3 },
          { id: "orders", label: `Orders (${orders.length})`, icon: ShoppingCart },
          {
            id: "inventory",
            label: `Inventory${inventorySummary && (inventorySummary.low_stock_skus + inventorySummary.out_of_stock_skus) > 0 ? ` (${inventorySummary.low_stock_skus + inventorySummary.out_of_stock_skus}!)` : ""}`,
            icon: Boxes,
          },
          { id: "products", label: `Products (${products.length})`, icon: Package },
          { id: "categories", label: `Categories (${categories.length})`, icon: Layers },
          { id: "customers", label: `Customers (${customers.length})`, icon: Users },
          { id: "instagram", label: "Instagram Reels", icon: Instagram },
          { id: "content", label: "Banners & Site CMS", icon: FileText },
          { id: "assets", label: `Assets & Media (${mediaAssets.length})`, icon: ImageIcon },
          { id: "security", label: "Security", icon: ShieldCheck },
          { id: "engagement", label: `Reviews & WA Leads (${enquiries.length})`, icon: MessageCircle },
          { id: "policies", label: "Legal Policies CMS", icon: FileText },
        ] as Array<{ id: AdminTab; label: string; icon: any }>).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`h-10 px-4 rounded-full text-[11px] flex items-center gap-1.5 border transition-colors ${
              tab === id ? "bg-[#45151d] text-white border-[#45151d]" : "bg-white border-[#ddd5ca] text-[#514943] hover:border-[#79152a]"
            }`}
          >
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>

      {/* ==================== TAB 1: ANALYTICS & OVERVIEW ==================== */}
      {tab === "overview" && overview && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Daily Sales", val: formatINR(kpis.daily_sales), sub: `Weekly: ${formatINR(kpis.weekly_sales)}` },
              { label: "Monthly Sales (30d)", val: formatINR(kpis.monthly_sales), sub: `${kpis.total_orders} valid orders total` },
              { label: "Website vs WhatsApp", val: formatINR(kpis.website_sales), sub: `WA: ${formatINR(kpis.whatsapp_sales)} (${kpis.whatsapp_orders} orders)` },
              { label: "Conversion Rate", val: `${kpis.conversion_rate}%`, sub: `${kpis.unique_visitors_period} unique visitors (30d)` },
              { label: "Visitors Today", val: kpis.daily_visitors, sub: `${kpis.unique_visitors_today} unique today` },
              { label: "Add-to-Cart Activity", val: kpis.add_to_cart_count, sub: `${kpis.abandoned_cart_count} abandoned carts` },
              { label: "WhatsApp Clicks", val: kpis.whatsapp_clicks, sub: `${kpis.preorder_orders} pre-order bookings` },
              { label: "Customers & Stock", val: kpis.total_customers, sub: `${kpis.low_stock_variants} low-stock variants` },
            ].map((card) => (
              <div key={card.label} className="bg-white border border-[#e8e2d8] rounded-2xl p-5">
                <p className="text-[10px] uppercase tracking-[1.6px] text-[#756e67]">{card.label}</p>
                <p className="font-serif-display text-3xl text-[#45151d] mt-1">{card.val}</p>
                <p className="text-[11px] text-[#756e67] mt-1">{card.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Sales Trend */}
            <div className="lg:col-span-8 bg-white border border-[#e8e2d8] rounded-2xl p-6">
              <h2 className="font-serif-display text-2xl mb-4">14-Day Sales &amp; Visitor Trend</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overview.sales_trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eee8df" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="sales" name="Sales (₹)" stroke="#79152a" fill="#79152a" fillOpacity={0.14} />
                    <Area type="monotone" dataKey="visitors" name="Visitors" stroke="#c79a52" fill="#c79a52" fillOpacity={0.18} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Traffic Sources */}
            <div className="lg:col-span-4 bg-white border border-[#e8e2d8] rounded-2xl p-6">
              <h2 className="font-serif-display text-2xl mb-4">Traffic Sources</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.traffic_sources} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#eee8df" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis dataKey="source" type="category" width={92} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="visitors" radius={[0, 6, 6, 0]}>
                      {(overview.traffic_sources || []).map((_: any, i: number) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Most Viewed Products */}
            <div className="bg-white border border-[#e8e2d8] rounded-2xl p-6">
              <h3 className="font-serif-display text-2xl mb-3">Most Viewed Products</h3>
              <ul className="divide-y divide-[#f0ece5] text-xs">
                {(overview.most_viewed_products || []).map((p: any) => (
                  <li key={p.product_id} className="py-2.5 flex justify-between gap-2">
                    <Link href={`/product/${p.slug}`} className="hover:text-[#79152a] font-medium truncate">
                      {p.name}
                    </Link>
                    <span className="text-[#756e67] shrink-0">{p.views} views</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Popular Categories */}
            <div className="bg-white border border-[#e8e2d8] rounded-2xl p-6">
              <h3 className="font-serif-display text-2xl mb-3">Popular Categories</h3>
              <ul className="divide-y divide-[#f0ece5] text-xs">
                {(overview.popular_categories || []).map((c: any) => (
                  <li key={c.category_id} className="py-2.5 flex justify-between gap-2">
                    <span className="font-medium">{c.name}</span>
                    <span className="text-[#756e67]">{c.units_sold} sold · {c.views} views</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Abandoned Carts */}
            <div className="bg-white border border-[#e8e2d8] rounded-2xl p-6">
              <h3 className="font-serif-display text-2xl mb-3">Abandoned Carts</h3>
              {(overview.abandoned_carts || []).length === 0 ? (
                <p className="text-xs text-[#756e67]">No abandoned carts right now.</p>
              ) : (
                <ul className="divide-y divide-[#f0ece5] text-xs">
                  {overview.abandoned_carts.map((c: any) => (
                    <li key={c.id} className="py-2.5 space-y-0.5">
                      <div className="flex justify-between">
                        <strong>{c.email || c.phone || c.session_id.slice(0, 12)}</strong>
                        <span className="text-[#79152a] font-semibold">{formatINR(c.estimated_value)}</span>
                      </div>
                      <p className="text-[#756e67] truncate">{c.items.join(", ")}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: UNIFIED ORDERS ==================== */}
      {tab === "orders" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {(["ALL", "WEBSITE", "WHATSAPP", "PREORDER"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setOrderFilter(f)}
                  className={`px-4 h-9 rounded-full text-[10px] uppercase tracking-wider border ${
                    orderFilter === f ? "bg-[#79152a] text-white border-[#79152a]" : "bg-white border-[#ddd5ca]"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <button
              onClick={() => setWaModalOpen(true)}
              className="h-9 px-5 rounded-full bg-[#247a5a] text-white text-[10px] uppercase tracking-wider flex items-center gap-1.5"
            >
              <Plus size={14} /> Log WhatsApp Order
            </button>
          </div>

          <div className="bg-white border border-[#e8e2d8] rounded-2xl overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[920px]">
              <thead className="bg-[#f6f3ec] text-[10px] uppercase tracking-wider text-[#756e67]">
                <tr>
                  <th className="p-3.5">Order / Source</th>
                  <th className="p-3.5">Customer</th>
                  <th className="p-3.5">Items</th>
                  <th className="p-3.5">Amounts</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0ece5]">
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="align-top">
                    <td className="p-3.5">
                      <p className="font-semibold text-[#2c2724]">{o.order_number}</p>
                      <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[9px] font-semibold ${o.source === "WHATSAPP" ? "bg-emerald-50 text-emerald-800" : "bg-indigo-50 text-indigo-800"}`}>
                        {o.source}
                      </span>
                      {o.is_preorder && (
                        <span className="ml-1 inline-block px-2 py-0.5 rounded-full text-[9px] bg-amber-100 text-amber-900">
                          PRE-ORDER
                        </span>
                      )}
                      <p className="text-[10px] text-[#9a8f84] mt-1">{formatDate(o.created_at)}</p>
                    </td>
                    <td className="p-3.5">
                      <p className="font-medium">{o.customer_name}</p>
                      <p className="text-[#756e67]">{o.guest_phone}</p>
                      <p className="text-[#756e67]">{o.guest_email}</p>
                    </td>
                    <td className="p-3.5 max-w-[210px]">
                      {o.items.map((i) => (
                        <p key={i.id} className="truncate">{i.product_name} ({i.size}) ×{i.quantity}</p>
                      ))}
                    </td>
                    <td className="p-3.5">
                      <p><strong>{formatINR(o.total_amount)}</strong></p>
                      <p className="text-emerald-700">Paid: {formatINR(o.amount_paid)}</p>
                      {o.balance_due > 0 && <p className="text-amber-800">Due: {formatINR(o.balance_due)}</p>}
                      {o.refund_amount > 0 && <p className="text-rose-700">Refunded: {formatINR(o.refund_amount)}</p>}
                    </td>
                    <td className="p-3.5">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-medium mb-2 ${statusBadgeClass(o.status)}`}>
                        {statusLabel(o.status)}
                      </span>
                      <select
                        value={o.status}
                        onChange={(e) => {
                          const next = e.target.value;
                          if (next === "dispatched") {
                            const awb = prompt("Enter Courier AWB number:", o.awb_number || "") || "";
                            const courier = prompt("Enter Courier Name:", o.courier_name || "Delhivery") || "Delhivery";
                            updateOrderStatus(o, next, awb, courier);
                          } else {
                            updateOrderStatus(o, next);
                          }
                        }}
                        className="block w-36 h-8 px-2 rounded-lg border border-[#ddd5ca] text-[11px] bg-white"
                      >
                        <option value="pending_payment">Pending Payment</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="preorder_waiting">Pre-Order Waiting</option>
                        <option value="processing">Processing</option>
                        <option value="dispatched">Dispatched</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      {o.awb_number && <p className="text-[10px] text-[#756e67] mt-1">AWB: {o.awb_number}</p>}
                    </td>
                    <td className="p-3.5 space-y-1.5">
                      <button
                        onClick={() => openNotifyModal(o)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded border border-[#45151d]/40 bg-[#fbfaf7] text-[#45151d] text-[10px] hover:bg-[#f6f3ec]"
                      >
                        <Send size={10} /> Notify Customer
                      </button>
                      <button
                        onClick={() => setInvoiceOrder(o)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded border border-[#ddd5ca] text-[#514943] text-[10px] hover:border-[#45151d]"
                      >
                        <Printer size={10} /> Packing Slip
                      </button>
                      {o.whatsapp_update_url && (
                        <a
                          href={o.whatsapp_update_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-300 bg-emerald-50 text-emerald-800 text-[10px] hover:bg-emerald-100"
                        >
                          <MessageCircle size={10} /> WA Update
                        </a>
                      )}
                      {o.balance_due > 0 && (
                        <button
                          onClick={() => generateBalanceLink(o)}
                          className="block px-2.5 py-1 rounded border border-amber-300 bg-amber-50 text-amber-900 text-[10px] hover:bg-amber-100"
                        >
                          Balance Link
                        </button>
                      )}
                      {o.amount_paid > 0 && o.status !== "refunded" && (
                        <button
                          onClick={() => refundOrder(o)}
                          className="block px-2.5 py-1 rounded border border-rose-300 text-rose-700 text-[10px] hover:bg-rose-50"
                        >
                          Issue Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB: INVENTORY MANAGEMENT & LEDGER ==================== */}
      {tab === "inventory" && (
        <div className="space-y-6">
          {inventorySummary && (
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: "Total SKUs", val: inventorySummary.total_skus, sub: `${inventorySummary.preorder_skus} pre-order SKUs` },
                { label: "Units in Stock", val: inventorySummary.total_units, sub: "Across all active sizes" },
                { label: "Inventory Value", val: formatINR(inventorySummary.inventory_value), sub: "At selling price" },
                { label: "Low Stock Alerts", val: inventorySummary.low_stock_skus, sub: `≤ ${inventorySummary.default_threshold} units left`, warn: inventorySummary.low_stock_skus > 0 },
                { label: "Out of Stock", val: inventorySummary.out_of_stock_skus, sub: "Needs immediate restock", warn: inventorySummary.out_of_stock_skus > 0 },
              ].map((card) => (
                <div key={card.label} className={`rounded-2xl p-4 border ${card.warn ? "bg-amber-50 border-amber-300" : "bg-white border-[#e8e2d8]"}`}>
                  <p className="text-[10px] uppercase tracking-wider text-[#756e67]">{card.label}</p>
                  <p className="font-serif-display text-3xl text-[#2c2724] mt-1">{card.val}</p>
                  <p className="text-[11px] text-[#756e67] mt-0.5">{card.sub}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {([
                { id: "all", label: "All SKUs" },
                { id: "low_stock", label: "Low Stock" },
                { id: "out_of_stock", label: "Out of Stock" },
                { id: "in_stock", label: "In Stock" },
                { id: "preorder", label: "Pre-Orders" },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setInventoryFilter(f.id)}
                  className={`px-3.5 h-9 rounded-full text-[10px] uppercase tracking-wider border ${
                    inventoryFilter === f.id ? "bg-[#45151d] text-white border-[#45151d]" : "bg-white border-[#ddd5ca]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={inventorySearch}
                onChange={(e) => setInventorySearch(e.target.value)}
                placeholder="Search SKU, product, size..."
                className="h-9 px-3.5 rounded-full border border-[#ddd5ca] bg-white text-xs w-52"
              />
              <button
                onClick={() => downloadAuthenticated("/admin/export/inventory.csv", "house-of-midhuna-inventory.csv")}
                className="h-9 px-4 rounded-full border border-[#ddd5ca] bg-white text-[11px] flex items-center gap-1.5 hover:border-[#45151d]"
              >
                <Download size={13} /> Inventory CSV
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#e8e2d8] rounded-2xl overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[860px]">
              <thead className="bg-[#f6f3ec] text-[10px] uppercase tracking-wider text-[#756e67]">
                <tr>
                  <th className="p-3.5">Product / SKU</th>
                  <th className="p-3.5">Variant</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Unit Price</th>
                  <th className="p-3.5">Stock Qty</th>
                  <th className="p-3.5">Quick Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0ece5]">
                {inventoryItems
                  .filter((item) => {
                    if (inventoryFilter !== "all" && item.status !== inventoryFilter) return false;
                    const q = inventorySearch.trim().toLowerCase();
                    if (!q) return true;
                    return `${item.product_name} ${item.sku} ${item.size} ${item.color} ${item.category_name}`.toLowerCase().includes(q);
                  })
                  .map((item) => (
                    <tr key={item.variant_id}>
                      <td className="p-3.5 flex items-center gap-2.5">
                        <img src={item.primary_image} alt="" className="w-10 h-12 rounded-lg object-cover bg-[#eee7dc]" />
                        <div>
                          <p className="font-medium text-[#2c2724]">{item.product_name}</p>
                          <p className="text-[10px] font-mono text-[#756e67]">{item.sku}</p>
                        </div>
                      </td>
                      <td className="p-3.5">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3 h-3 rounded-full border border-black/10" style={{ background: item.color_hex }} />
                          {item.color} · <strong>{item.size}</strong>
                        </span>
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[10px] font-medium ${
                            item.status === "out_of_stock"
                              ? "bg-rose-50 text-rose-800 border-rose-200"
                              : item.status === "low_stock"
                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                : item.status === "preorder"
                                  ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                                  : "bg-emerald-50 text-emerald-800 border-emerald-200"
                          }`}
                        >
                          {statusLabel(item.status)}
                        </span>
                      </td>
                      <td className="p-3.5">{formatINR(item.unit_price)}</td>
                      <td className="p-3.5">
                        <strong className="text-sm">{item.stock_qty}</strong>
                        <span className="text-[10px] text-[#9a8f84] ml-1">(min {item.low_stock_threshold})</span>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => adjustInventory(item.variant_id, { delta: -1, reason: "manual_adjust", note: "Quick -1 adjustment" })}
                            disabled={item.stock_qty <= 0}
                            className="w-7 h-7 rounded-full border border-[#ddd5ca] text-sm hover:border-[#45151d] disabled:opacity-40"
                          >
                            −
                          </button>
                          <button
                            onClick={() => adjustInventory(item.variant_id, { delta: 5, reason: "restock", note: "Quick +5 restock" })}
                            className="px-2.5 h-7 rounded-full border border-emerald-300 bg-emerald-50 text-emerald-800 text-[10px] hover:bg-emerald-100"
                          >
                            +5
                          </button>
                          <button
                            onClick={() => {
                              const next = prompt(`Set exact stock qty for ${item.sku}:`, String(item.stock_qty));
                              if (next === null) return;
                              const note = prompt("Reason / Note:", "Physical stock count") || "Physical stock count";
                              adjustInventory(item.variant_id, { set_qty: Math.max(0, Number(next)), reason: "restock", note });
                            }}
                            className="px-2.5 h-7 rounded-full border border-[#ddd5ca] text-[10px] hover:border-[#45151d]"
                          >
                            Set
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white border border-[#e8e2d8] rounded-2xl p-5 space-y-3">
            <h3 className="font-serif-display text-2xl text-[#2c2724]">Stock Movement Audit Ledger</h3>
            {stockMovements.length === 0 ? (
              <p className="text-xs text-[#756e67]">No stock movements logged yet. Adjust stock or place an order to see audit entries here.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] text-left">
                  <thead className="bg-[#f6f3ec] text-[9px] uppercase tracking-wider text-[#756e67]">
                    <tr>
                      <th className="p-2.5">When</th>
                      <th className="p-2.5">SKU / Item</th>
                      <th className="p-2.5">Change</th>
                      <th className="p-2.5">Before → After</th>
                      <th className="p-2.5">Reason / Note</th>
                      <th className="p-2.5">Actor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0ece5]">
                    {stockMovements.map((mv) => (
                      <tr key={mv.id}>
                        <td className="p-2.5 text-[#756e67] whitespace-nowrap">{formatDate(mv.created_at)}</td>
                        <td className="p-2.5">
                          <span className="font-mono font-medium">{mv.sku}</span>
                          {mv.order_number && <span className="ml-1 text-[10px] text-[#79152a]">({mv.order_number})</span>}
                        </td>
                        <td className={`p-2.5 font-semibold ${mv.delta >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                          {mv.delta >= 0 ? `+${mv.delta}` : mv.delta}
                        </td>
                        <td className="p-2.5">{mv.qty_before} → {mv.qty_after}</td>
                        <td className="p-2.5">
                          <span className="capitalize">{statusLabel(mv.reason)}</span>
                          {mv.note && <span className="text-[#756e67]"> · {mv.note}</span>}
                        </td>
                        <td className="p-2.5 text-[#756e67]">{mv.actor_email || "system"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: PRODUCTS ==================== */}
      {tab === "products" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => {
                setVariantColor("Wine");
                setVariantHex("#79152a");
                setEditingProduct({
                  name: "",
                  sku: "",
                  category_id: categories[0]?.id || 1,
                  collection_tag: "Heritage Bloom",
                  description: "",
                  fabric_details: "",
                  care_instructions: "Dry clean only.",
                  base_price: 4500,
                  compare_at_price: "",
                  delivery_days_min: 7,
                  delivery_days_max: 10,
                  is_active: true,
                  is_new_arrival: true,
                  is_bestseller: false,
                  is_featured: true,
                  is_preorder: false,
                  preorder_dispatch_date: "",
                  preorder_advance_percent: 100,
                  show_discount_badge: true,
                  discount_badge_text: "",
                  custom_badges: [],
                  media: [],
                  variants: [
                    { size: "S", color: "Wine", color_hex: "#79152a", stock_qty: 8 },
                    { size: "M", color: "Wine", color_hex: "#79152a", stock_qty: 10 },
                    { size: "L", color: "Wine", color_hex: "#79152a", stock_qty: 6 },
                  ],
                });
              }}
              className="h-10 px-5 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-wider flex items-center gap-1.5"
            >
              <Plus size={14} /> Add New Product
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {products.map((p) => (
              <div key={p.id} className="bg-white border border-[#e8e2d8] rounded-2xl p-4 flex gap-4">
                <img src={p.primary_image} alt={p.name} className="w-20 h-28 rounded-xl object-cover bg-[#eee7dc] shrink-0" />
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <p className="text-[10px] text-[#756e67] uppercase">{p.category_name} · {p.sku}</p>
                    <h3 className="font-serif-display text-lg leading-tight truncate">{p.name}</h3>
                    <p className="text-sm font-semibold text-[#45151d] mt-1">{formatINR(p.base_price)}</p>
                    <div className="flex flex-wrap gap-1 mt-1.5 text-[9px] uppercase">
                      {p.is_bestseller && <span className="px-1.5 py-0.5 bg-[#f6f3ec] rounded">Bestseller</span>}
                      {p.is_preorder && <span className="px-1.5 py-0.5 bg-amber-100 text-amber-900 rounded">Pre-Order</span>}
                      <span className="px-1.5 py-0.5 bg-stone-100 rounded">Stock: {p.total_stock}</span>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => {
                        const normalizeVariantColor = (rawColor: string | undefined, hex: string | undefined) => {
                          const safeHex = hex || "#79152a";
                          const detected = nearestColorName(safeHex);
                          const c = (rawColor || "").trim();
                          if (!c || c.toLowerCase() === "default") return detected;
                          if (c.toLowerCase() === "wine" && detected !== "Wine" && detected !== "Maroon" && detected !== "Burgundy") {
                            return detected;
                          }
                          return c;
                        };
                        const cloned = {
                          ...p,
                          media: (p.media || []).map((m: any) => ({ ...m })),
                          variants: (p.variants || []).map((v: any) => ({
                            ...v,
                            color: normalizeVariantColor(v.color, v.color_hex),
                          })),
                          custom_badges: [...(p.custom_badges || [])],
                        };
                        const firstHex = cloned.variants[0]?.color_hex || p.colors?.[0]?.hex || "#79152a";
                        const firstColor = cloned.variants[0]?.color || normalizeVariantColor(p.colors?.[0]?.name, firstHex);
                        setVariantColor(firstColor);
                        setVariantHex(firstHex);
                        setEditingProduct(cloned);
                      }}
                      className="px-3 py-1 rounded-full border border-[#45151d] text-[10px] uppercase tracking-wider"
                    >
                      Edit
                    </button>
                    <button onClick={() => deleteProduct(p.id)} className="px-3 py-1 rounded-full border border-rose-300 text-rose-700 text-[10px] uppercase tracking-wider">Delete</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: CATEGORIES ==================== */}
      {tab === "categories" && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch("/admin/categories", { method: "POST", body: JSON.stringify(newCat) });
                setNewCat({ name: "", description: "", parent_id: "", accent_color: "#79152a" });
                toast("Category created!");
                loadAll();
              } catch (err: any) {
                toast(err.message, "error");
              }
            }}
            className="lg:col-span-4 bg-white border border-[#e8e2d8] rounded-2xl p-6 space-y-3 h-fit"
          >
            <h2 className="font-serif-display text-2xl flex items-center gap-2"><FolderPlus size={18} /> Add Category</h2>
            <input required placeholder="Category / Subcategory Name" value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-[#ddd5ca] text-sm" />
            <select value={newCat.parent_id} onChange={(e) => setNewCat({ ...newCat, parent_id: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-[#ddd5ca] text-sm bg-white">
              <option value="">Top-Level Category</option>
              {categories.filter((c) => !c.parent_id).map((c) => (
                <option key={c.id} value={c.id}>Subcategory of {c.name}</option>
              ))}
            </select>
            <textarea rows={2} placeholder="Short description" value={newCat.description} onChange={(e) => setNewCat({ ...newCat, description: e.target.value })} className="w-full p-3 rounded-lg border border-[#ddd5ca] text-sm" />
            <button type="submit" className="w-full h-10 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-wider">Create</button>
          </form>

          <div className="lg:col-span-8 bg-white border border-[#e8e2d8] rounded-2xl divide-y divide-[#f0ece5]">
            {categories.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-medium text-sm">
                    {c.parent_id ? "↳ " : ""}{c.name} <span className="text-[11px] text-[#756e67]">(/{c.slug})</span>
                  </p>
                  {c.description && <p className="text-xs text-[#756e67]">{c.description}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setEditingCategory({ ...c })}
                    className="text-[#514943] hover:text-[#45151d]"
                    title="Edit category"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        await apiFetch(`/admin/categories/${c.id}`, { method: "DELETE" });
                        toast("Category deleted.");
                        loadAll();
                      } catch (err: any) {
                        toast(err.message, "error");
                      }
                    }}
                    className="text-[#9a8f84] hover:text-rose-700"
                    title="Delete category"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 5: USERS, ROLES & VISITORS ==================== */}
      {tab === "customers" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCustomerSubTab("users")}
                className={`h-9 px-4 rounded-full text-[11px] uppercase tracking-wider border ${
                  customerSubTab === "users" ? "bg-[#45151d] text-white border-[#45151d]" : "bg-white border-[#ddd5ca]"
                }`}
              >
                Users &amp; Roles ({customers.length})
              </button>
              <button
                onClick={() => setCustomerSubTab("visitors")}
                className={`h-9 px-4 rounded-full text-[11px] uppercase tracking-wider border ${
                  customerSubTab === "visitors" ? "bg-[#45151d] text-white border-[#45151d]" : "bg-white border-[#ddd5ca]"
                }`}
              >
                Website Visitors ({visitorSummary?.total_visitors ?? visitors.length})
              </button>
            </div>
            {customerSubTab === "users" && (
              <button
                onClick={() => {
                  setEditingUser(null);
                  setUserForm({ full_name: "", email: "", phone: "", password: "", role: "customer", is_active: true });
                  setUserModalOpen(true);
                }}
                className="h-9 px-5 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-wider flex items-center gap-1.5"
              >
                <Plus size={14} /> Create User
              </button>
            )}
          </div>

          {customerSubTab === "users" ? (
            <div className="bg-white border border-[#e8e2d8] rounded-2xl overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#f6f3ec] text-[10px] uppercase tracking-wider text-[#756e67]">
                  <tr>
                    <th className="p-3.5">User</th>
                    <th className="p-3.5">Email</th>
                    <th className="p-3.5">Phone</th>
                    <th className="p-3.5">Role</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Orders</th>
                    <th className="p-3.5">Total Spend</th>
                    <th className="p-3.5">Joined</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0ece5]">
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="p-3.5">
                        <div className="font-medium">{c.full_name}</div>
                        {(c.gender || c.location || c.preferred_size || c.date_of_birth) && (
                          <div className="text-[10px] text-[#756e67]">
                            {[c.gender, c.location, c.preferred_size ? `Size ${c.preferred_size}` : "", c.date_of_birth ? `DOB ${c.date_of_birth}` : ""].filter(Boolean).join(" · ")}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5">{c.email}</td>
                      <td className="p-3.5">
                        <div>{c.phone || "—"}</div>
                        {c.alternate_phone && <div className="text-[10px] text-[#9a8f84]">Alt: {c.alternate_phone}</div>}
                      </td>
                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-semibold ${
                          c.role === "admin" || c.role === "super_admin"
                            ? "bg-[#45151d] text-white"
                            : c.role === "staff"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-[#f6f3ec] text-[#514943]"
                        }`}>
                          {c.role}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <span className={`text-[10px] font-medium ${c.is_active ? "text-emerald-700" : "text-rose-700"}`}>
                          {c.is_active ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="p-3.5">{c.order_count ?? 0}</td>
                      <td className="p-3.5 font-semibold text-[#45151d]">{formatINR(c.total_spend ?? 0)}</td>
                      <td className="p-3.5 text-[#756e67]">{formatDate(c.created_at)}</td>
                      <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => {
                            setEditingUser(c);
                            setUserForm({
                              full_name: c.full_name || "",
                              email: c.email || "",
                              phone: c.phone || "",
                              password: "",
                              role: c.role || "customer",
                              is_active: c.is_active !== false,
                            });
                            setUserModalOpen(true);
                          }}
                          className="px-2.5 py-1 rounded-full border border-[#45151d] text-[10px] uppercase"
                        >
                          Edit
                        </button>
                        {c.id !== user?.id && (
                          <button
                            onClick={async () => {
                              if (!confirm(`Delete user ${c.email}?`)) return;
                              try {
                                await apiFetch(`/admin/users/${c.id}`, { method: "DELETE" });
                                toast("User deleted.");
                                loadAll();
                              } catch (err: any) {
                                toast(err.message || "Could not delete user.", "error");
                              }
                            }}
                            className="px-2.5 py-1 rounded-full border border-rose-300 text-rose-700 text-[10px] uppercase"
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-4">
              {visitorSummary && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div className="bg-white border border-[#e8e2d8] rounded-xl p-4">
                    <p className="text-[10px] uppercase tracking-wider text-[#756e67]">Total Visitors</p>
                    <p className="font-serif-display text-3xl text-[#45151d] mt-1">{visitorSummary.total_visitors}</p>
                  </div>
                  <div className="bg-white border border-[#e8e2d8] rounded-xl p-4">
                    <p className="text-[10px] uppercase tracking-wider text-[#756e67]">Logged-In Visitors</p>
                    <p className="font-serif-display text-3xl text-emerald-800 mt-1">{visitorSummary.logged_in_visitors}</p>
                  </div>
                  <div className="bg-white border border-[#e8e2d8] rounded-xl p-4">
                    <p className="text-[10px] uppercase tracking-wider text-[#756e67]">Guest Visitors</p>
                    <p className="font-serif-display text-3xl text-[#756e67] mt-1">{visitorSummary.guest_visitors}</p>
                  </div>
                  <div className="bg-white border border-[#e8e2d8] rounded-xl p-4">
                    <p className="text-[10px] uppercase tracking-wider text-[#756e67]">Total Page Views</p>
                    <p className="font-serif-display text-3xl text-[#79152a] mt-1">{visitorSummary.total_page_views}</p>
                  </div>
                </div>
              )}
              <div className="bg-white border border-[#e8e2d8] rounded-2xl overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#f6f3ec] text-[10px] uppercase tracking-wider text-[#756e67]">
                    <tr>
                      <th className="p-3.5">Visitor / User</th>
                      <th className="p-3.5">Device</th>
                      <th className="p-3.5">Source</th>
                      <th className="p-3.5">Landing → Last Page</th>
                      <th className="p-3.5">Views</th>
                      <th className="p-3.5">IP Address</th>
                      <th className="p-3.5">Last Seen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0ece5]">
                    {visitors.length === 0 ? (
                      <tr><td colSpan={7} className="p-8 text-center text-[#756e67]">No visitor sessions recorded yet.</td></tr>
                    ) : visitors.map((v) => (
                      <tr key={v.id}>
                        <td className="p-3.5">
                          {v.user_email ? (
                            <div>
                              <strong className="text-[#45151d]">{v.user_name}</strong>
                              <p className="text-[10px] text-[#756e67]">{v.user_email} · {v.user_role}</p>
                            </div>
                          ) : (
                            <div>
                              <span className="text-[#756e67]">Guest Visitor</span>
                              <p className="text-[10px] text-[#9a8f84] font-mono">{String(v.session_id).slice(0, 14)}</p>
                            </div>
                          )}
                        </td>
                        <td className="p-3.5 capitalize">{v.device_type} · {v.browser} ({v.os_name})</td>
                        <td className="p-3.5">{v.source}</td>
                        <td className="p-3.5 font-mono text-[10px]">{v.landing_path} → {v.last_path}</td>
                        <td className="p-3.5 font-semibold">{v.page_views}</td>
                        <td className="p-3.5 font-mono text-[10px] text-[#756e67]">{v.ip_address || "—"}</td>
                        <td className="p-3.5 text-[#756e67]">{formatDate(v.last_seen_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Create / Edit User Modal */}
          {userModalOpen && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    if (editingUser) {
                      await apiFetch(`/admin/users/${editingUser.id}`, {
                        method: "PUT",
                        body: JSON.stringify(userForm),
                      });
                      toast("User updated!");
                    } else {
                      await apiFetch("/admin/users", {
                        method: "POST",
                        body: JSON.stringify(userForm),
                      });
                      toast("User created!");
                    }
                    setUserModalOpen(false);
                    loadAll();
                  } catch (err: any) {
                    toast(err.message || "Could not save user.", "error");
                  }
                }}
                className="bg-[#fbfaf7] rounded-2xl max-w-md w-full p-6 border border-[#e8e2d8] shadow-2xl space-y-4"
              >
                <h3 className="font-serif-display text-2xl">{editingUser ? "Edit User & Role" : "Create New User"}</h3>
                <div className="space-y-3 text-xs">
                  <input
                    required
                    placeholder="Full Name"
                    value={userForm.full_name}
                    onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#ddd5ca]"
                  />
                  <input
                    required
                    type="email"
                    disabled={!!editingUser}
                    placeholder="Email Address"
                    value={userForm.email}
                    onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] disabled:opacity-60"
                  />
                  <input
                    placeholder="Phone Number (optional)"
                    value={userForm.phone}
                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#ddd5ca]"
                  />
                  <input
                    type="password"
                    required={!editingUser}
                    minLength={6}
                    placeholder={editingUser ? "New Password (leave blank to keep)" : "Password (min 6 chars)"}
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#ddd5ca]"
                  />
                  <select
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-[#ddd5ca]"
                  >
                    <option value="customer">Customer</option>
                    <option value="staff">Staff</option>
                    <option value="admin">Admin</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={userForm.is_active}
                      onChange={(e) => setUserForm({ ...userForm, is_active: e.target.checked })}
                      className="accent-[#45151d]"
                    />
                    Account Active
                  </label>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setUserModalOpen(false)} className="px-4 h-9 rounded-full border border-[#ddd5ca] text-xs">Cancel</button>
                  <button type="submit" className="px-5 h-9 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-wider">
                    {editingUser ? "Save User" : "Create User"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 6: COUPONS ==================== */}
      {tab === "coupons" && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch("/admin/coupons", {
                  method: "POST",
                  body: JSON.stringify({
                    ...newCoupon,
                    value: Number(newCoupon.value),
                    min_order_amount: Number(newCoupon.min_order_amount),
                  }),
                });
                setNewCoupon({ code: "", description: "", discount_type: "percent", value: "10", min_order_amount: "2000" });
                toast("Coupon created!");
                loadAll();
              } catch (err: any) {
                toast(err.message, "error");
              }
            }}
            className="lg:col-span-4 bg-white border border-[#e8e2d8] rounded-2xl p-6 space-y-3 h-fit"
          >
            <h2 className="font-serif-display text-2xl">Create Coupon</h2>
            <input required placeholder="CODE (e.g. DIWALI15)" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} className="w-full h-10 px-3 rounded-lg border border-[#ddd5ca] text-sm uppercase" />
            <input placeholder="Description" value={newCoupon.description} onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-[#ddd5ca] text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={newCoupon.discount_type} onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value })} className="h-10 px-3 rounded-lg border border-[#ddd5ca] text-sm bg-white">
                <option value="percent">Percent (%)</option>
                <option value="flat">Flat (₹)</option>
              </select>
              <input type="number" required value={newCoupon.value} onChange={(e) => setNewCoupon({ ...newCoupon, value: e.target.value })} placeholder="Value" className="h-10 px-3 rounded-lg border border-[#ddd5ca] text-sm" />
            </div>
            <input type="number" value={newCoupon.min_order_amount} onChange={(e) => setNewCoupon({ ...newCoupon, min_order_amount: e.target.value })} placeholder="Min Order ₹" className="w-full h-10 px-3 rounded-lg border border-[#ddd5ca] text-sm" />
            <button type="submit" className="w-full h-10 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-wider">Create Coupon</button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {coupons.map((c) => (
              <div key={c.id} className="bg-white border border-[#e8e2d8] rounded-2xl p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-sm text-[#79152a]">{c.code} · {c.discount_type === "percent" ? `${c.value}% OFF` : `₹${c.value} OFF`}</p>
                  <p className="text-xs text-[#756e67]">{c.description} · Min {formatINR(c.min_order_amount)} · Used {c.used_count}×</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      await apiFetch(`/admin/coupons/${c.id}`, { method: "PUT", body: JSON.stringify({ is_active: !c.is_active }) });
                      loadAll();
                    }}
                    className={`px-3 py-1 rounded-full text-[10px] border ${c.is_active ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-stone-100 text-stone-600"}`}
                  >
                    {c.is_active ? "Active" : "Paused"}
                  </button>
                  <button onClick={async () => { await apiFetch(`/admin/coupons/${c.id}`, { method: "DELETE" }); loadAll(); }} className="text-[#9a8f84] hover:text-rose-700"><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB: INSTAGRAM REELS & FEED ==================== */}
      {tab === "instagram" && (() => {
        const currentHandle =
          String(contentForm?.instagram_handle || igStatus?.handle || "wardrobewins_3107")
            .replace(/^https?:\/\/(?:www\.|m\.)?instagram\.com\//i, "")
            .split("?")[0]
            .replace(/^\/+|\/+$/g, "")
            .replace(/^@+/, "") || "wardrobewins_3107";
        const currentProfileUrl = `https://www.instagram.com/${currentHandle}/`;
        return (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-5">
            {/* Status card */}
            <div className="bg-white border border-[#e8e2d8] rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif-display text-2xl flex items-center gap-2 min-w-0 truncate">
                  <Instagram size={18} className="text-[#79152a] shrink-0" />
                  <span className="truncate">@{currentHandle}</span>
                  {!editingHandle && (
                    <button
                      type="button"
                      title="Edit Instagram handle everywhere"
                      onClick={() => {
                        setHandleInput(currentHandle);
                        setEditingHandle(true);
                      }}
                      className="text-[#756e67] hover:text-[#79152a] shrink-0 ml-1"
                    >
                      <Pencil size={14} />
                    </button>
                  )}
                </h2>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border shrink-0 ${
                  igStatus?.mode === "graph_api_live"
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : igStatus?.mode === "manual_embeds"
                    ? "bg-sky-50 text-sky-800 border-sky-200"
                    : "bg-amber-50 text-amber-800 border-amber-200"
                }`}>
                  {igStatus?.mode || "preview"}
                </span>
              </div>

              {editingHandle && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const cleaned = handleInput
                      .trim()
                      .replace(/^https?:\/\/(?:www\.|m\.)?instagram\.com\//i, "")
                      .split("?")[0]
                      .replace(/^\/+|\/+$/g, "")
                      .replace(/^@+/, "");
                    if (!cleaned) {
                      toast("Please enter a valid Instagram handle.", "error");
                      return;
                    }
                    setSavingHandle(true);
                    try {
                      await apiFetch("/admin/content", {
                        method: "PUT",
                        body: JSON.stringify({
                          ...(contentForm || {}),
                          instagram_handle: cleaned,
                        }),
                      });
                      setEditingHandle(false);
                      toast(`Instagram handle updated to @${cleaned} across the site!`);
                      await loadAll();
                    } catch (err: any) {
                      toast(err.message, "error");
                    } finally {
                      setSavingHandle(false);
                    }
                  }}
                  className="bg-[#faf6ef] border border-[#e8e2d8] rounded-xl p-3 space-y-2"
                >
                  <label className="block text-[10px] uppercase tracking-wider text-[#756e67]">
                    Instagram Handle (updates homepage, reels &amp; support)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-[#756e67]">@</span>
                    <input
                      required
                      value={handleInput}
                      onChange={(e) => setHandleInput(e.target.value)}
                      placeholder="wardrobewins_3107"
                      className="flex-1 h-9 px-3 rounded-lg border border-[#ddd5ca] bg-white text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={savingHandle}
                      className="h-8 px-4 rounded-full bg-[#79152a] text-white text-[10px] uppercase tracking-wider flex items-center gap-1.5 disabled:opacity-60"
                    >
                      {savingHandle ? (
                        <>
                          <RefreshCw size={11} className="animate-spin" /> Saving...
                        </>
                      ) : (
                        "Save Handle"
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={savingHandle}
                      onClick={() => setEditingHandle(false)}
                      className="h-8 px-4 rounded-full border border-[#ddd5ca] bg-white text-[#5e574f] text-[10px] uppercase tracking-wider"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <p className="text-xs text-[#5e574f] leading-relaxed">
                Meta retired the old Basic Display API (Dec 2024). To pull videos automatically,
                set <code>INSTAGRAM_ACCESS_TOKEN</code> in <code>backend/.env</code> for a free{" "}
                <strong>Business/Creator account</strong>, or paste any Reel URL below for instant
                official embedding.
              </p>
              {igStatus?.api_error && (
                <p className="text-xs text-rose-700 bg-rose-50 p-2.5 rounded-lg">{igStatus.api_error}</p>
              )}
              <div className="flex gap-2">
                <button
                  disabled={syncingIg}
                  onClick={async () => {
                    setSyncingIg(true);
                    try {
                      const res = await apiFetch<{ video_count: number; total_items: number }>("/admin/instagram/sync", { method: "POST" });
                      toast(`Synced ${res.total_items} items (${res.video_count} videos)!`);
                      loadAll();
                    } catch (err: any) {
                      toast(err.message, "error");
                    } finally {
                      setSyncingIg(false);
                    }
                  }}
                  className="h-9 px-4 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-wider flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw size={12} className={syncingIg ? "animate-spin" : ""} /> Sync Graph API
                </button>
                <a
                  href={currentProfileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-4 rounded-full border border-[#ddd5ca] text-[10px] uppercase tracking-wider flex items-center"
                >
                  Open Profile ↗
                </a>
              </div>
            </div>

            {/* Add Reel/Post URL */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setAddingIg(true);
                try {
                  await apiFetch("/admin/instagram", {
                    method: "POST",
                    body: JSON.stringify({ url: newIgUrl, caption: newIgCaption }),
                  });
                  setNewIgUrl("");
                  setNewIgCaption("");
                  toast("Instagram Reel added to homepage!");
                  await loadAll();
                } catch (err: any) {
                  toast(err.message, "error");
                } finally {
                  setAddingIg(false);
                }
              }}
              className="bg-white border border-[#e8e2d8] rounded-2xl p-6 space-y-3"
            >
              <h3 className="font-serif-display text-2xl">Add Reel / Video URL</h3>
              <p className="text-[11px] text-[#756e67]">
                Paste any Reel or Post link from <code>@{currentHandle}</code> — renders immediately on the homepage with Meta&apos;s official video player.
              </p>
              <input
                required
                value={newIgUrl}
                onChange={(e) => setNewIgUrl(e.target.value)}
                placeholder="https://www.instagram.com/reel/SHORTCODE/"
                className="w-full h-10 px-3 rounded-lg border border-[#ddd5ca] text-xs"
              />
              <input
                value={newIgCaption}
                onChange={(e) => setNewIgCaption(e.target.value)}
                placeholder="Optional caption / outfit label"
                className="w-full h-10 px-3 rounded-lg border border-[#ddd5ca] text-xs"
              />
              <button
                type="submit"
                disabled={addingIg}
                className="w-full h-10 rounded-full bg-[#79152a] text-white text-xs uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {addingIg ? (
                  <>
                    <RefreshCw size={12} className="animate-spin" /> Adding...
                  </>
                ) : (
                  "Add to Homepage"
                )}
              </button>
            </form>
          </div>

          {/* Saved Embeds */}
          <div className="lg:col-span-7 bg-white border border-[#e8e2d8] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif-display text-2xl">Saved Instagram Reels &amp; Posts</h3>
              <a
                href="/#reels"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] uppercase tracking-wider text-[#79152a] hover:underline"
              >
                View on Homepage ↗
              </a>
            </div>
            {loading && !igStatus ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#895a21]">
                <RefreshCw size={14} className="animate-spin" /> Loading saved reels...
              </div>
            ) : (igStatus?.saved_posts || []).length === 0 ? (
              <div className="bg-[#f6f3ec] rounded-xl p-8 text-center text-xs text-[#756e67]">
                No Reel URLs added yet. Paste a link on the left (e.g. from your Instagram app → Share → Copy link) to display real videos on the homepage!
              </div>
            ) : (
              <div className="divide-y divide-[#f0ece5]">
                {(igStatus.saved_posts || []).map((post: any) => {
                  const isEditing = editingIgId === post.id;
                  return (
                    <div key={post.id} className="py-3 text-xs">
                      {isEditing ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            setSavingIgId(post.id);
                            try {
                              await apiFetch(`/admin/instagram/${post.id}`, {
                                method: "PUT",
                                body: JSON.stringify({
                                  url: editingIgUrl,
                                  caption: editingIgCaption,
                                }),
                              });
                              toast("Reel updated!");
                              setEditingIgId(null);
                              await loadAll();
                            } catch (err: any) {
                              toast(err.message, "error");
                            } finally {
                              setSavingIgId(null);
                            }
                          }}
                          className="space-y-2 bg-[#faf6ef] p-3 rounded-xl border border-[#e8e2d8]"
                        >
                          <div className="space-y-1">
                            <label className="block text-[10px] uppercase tracking-wider text-[#756e67]">
                              Reel / Post URL
                            </label>
                            <input
                              required
                              value={editingIgUrl}
                              onChange={(e) => setEditingIgUrl(e.target.value)}
                              placeholder="https://www.instagram.com/reel/SHORTCODE/"
                              className="w-full h-9 px-3 rounded-lg border border-[#ddd5ca] bg-white text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-[10px] uppercase tracking-wider text-[#756e67]">
                              Caption / Description
                            </label>
                            <input
                              value={editingIgCaption}
                              onChange={(e) => setEditingIgCaption(e.target.value)}
                              placeholder="Caption or outfit description"
                              className="w-full h-9 px-3 rounded-lg border border-[#ddd5ca] bg-white text-xs"
                            />
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="submit"
                              disabled={savingIgId === post.id}
                              className="h-8 px-4 rounded-full bg-[#79152a] text-white text-[10px] uppercase tracking-wider flex items-center gap-1.5 disabled:opacity-60"
                            >
                              {savingIgId === post.id ? (
                                <>
                                  <RefreshCw size={11} className="animate-spin" /> Saving...
                                </>
                              ) : (
                                "Save"
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={savingIgId === post.id}
                              onClick={() => setEditingIgId(null)}
                              className="h-8 px-4 rounded-full border border-[#ddd5ca] bg-white text-[#5e574f] text-[10px] uppercase tracking-wider"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <span className="px-2 py-0.5 rounded bg-[#f6f3ec] text-[#79152a] uppercase text-[9px] font-semibold mr-2">
                              {post.media_type}
                            </span>
                            <a href={post.permalink} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline truncate">
                              {post.caption || post.shortcode}
                            </a>
                            <p className="text-[10px] text-[#9a8f84] truncate mt-0.5">{post.permalink}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              title="Edit link & description"
                              onClick={() => {
                                setEditingIgId(post.id);
                                setEditingIgUrl(post.permalink || "");
                                setEditingIgCaption(post.caption || "");
                              }}
                              className="text-[#756e67] hover:text-[#79152a]"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              title="Delete Reel"
                              disabled={deletingIgId === post.id}
                              onClick={async () => {
                                setDeletingIgId(post.id);
                                try {
                                  await apiFetch(`/admin/instagram/${post.id}`, { method: "DELETE" });
                                  toast("Removed Reel.");
                                  await loadAll();
                                } catch (err: any) {
                                  toast(err.message, "error");
                                } finally {
                                  setDeletingIgId(null);
                                }
                              }}
                              className="text-[#9a8f84] hover:text-rose-700 disabled:opacity-50"
                            >
                              {deletingIgId === post.id ? <RefreshCw size={14} className="animate-spin" /> : <Trash2 size={15} />}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        );
      })()}

      {/* ==================== TAB: BANNERS & SITE CONTENT CMS ==================== */}
      {tab === "content" && contentForm && (
        <div className="bg-white border border-[#e8e2d8] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8e2d8] pb-4">
            <div>
              <h2 className="font-serif-display text-3xl text-[#2c2724]">Site Banners &amp; Content Editor</h2>
              <p className="text-xs text-[#756e67]">Edit any banner heading, marquee strip, CTA, or contact text across the storefront — updates go live immediately.</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  const res = await apiFetch<{ content: Record<string, any> }>("/admin/content/reset", { method: "POST" });
                  setContentForm(res.content);
                  toast("Restored default site content.");
                }}
                className="h-9 px-4 rounded-full border border-[#ddd5ca] text-xs"
              >
                Reset Defaults
              </button>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch("/admin/content", { method: "PUT", body: JSON.stringify({ content: contentForm }) });
                  toast("Site banners & content saved live!");
                }}
                className="h-9 px-6 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-wider"
              >
                Save Changes
              </button>
            </div>
          </div>

          {/* Dedicated Homepage Banner Image Upload / Edit / Delete */}
          <div className="bg-[#f6f3ec] border border-[#e8e2d8] rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="w-32 h-24 rounded-xl overflow-hidden bg-[#370b15] border border-[#ddd5ca] shrink-0 flex items-center justify-center">
              {contentForm.hero_image ? (
                <img src={contentForm.hero_image} alt="Banner preview" className="w-full h-full object-cover object-top" />
              ) : (
                <span className="text-[10px] text-[#efd296]/80 text-center px-2">No banner image</span>
              )}
            </div>
            <div className="flex-1 w-full space-y-2">
              <p className="text-[10px] uppercase tracking-wider font-semibold text-[#45151d]">
                Homepage Banner Image (Single Image)
              </p>
              <input
                value={contentForm.hero_image ?? ""}
                onChange={(e) => setContentForm({ ...contentForm, hero_image: e.target.value })}
                placeholder="Upload below or paste image URL..."
                className="w-full h-9 px-3 rounded-lg bg-white border border-[#ddd5ca] text-xs text-[#2c2724]"
              />
              <div className="flex flex-wrap gap-2">
                <label className="cursor-pointer h-8 px-4 rounded-full bg-[#45151d] text-white text-[10px] uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-[#79152a]">
                  <Upload size={12} /> Upload Banner Image
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const fd = new FormData();
                        fd.append("file", file);
                        const res = await apiFetch<{ url: string }>("/uploads", { method: "POST", body: fd });
                        const next = { ...contentForm, hero_image: res.url };
                        setContentForm(next);
                        await apiFetch("/admin/content", { method: "PUT", body: JSON.stringify({ content: next }) });
                        toast("Banner image uploaded & saved live!");
                      } catch (err: any) {
                        toast(err.message || "Failed to upload banner image.", "error");
                      }
                      e.target.value = "";
                    }}
                  />
                </label>
                {contentForm.hero_image && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm("Remove the homepage banner image?")) return;
                      const next = { ...contentForm, hero_image: "" };
                      setContentForm(next);
                      await apiFetch("/admin/content", { method: "PUT", body: JSON.stringify({ content: next }) });
                      toast("Banner image removed.");
                    }}
                    className="h-8 px-4 rounded-full border border-rose-300 text-rose-700 text-[10px] uppercase tracking-wider hover:bg-rose-50 inline-flex items-center gap-1"
                  >
                    <Trash2 size={12} /> Delete Banner
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4 text-xs">
            {[
              ["hero_eyebrow", "Hero Eyebrow"],
              ["hero_line1", "Hero Heading Line 1"],
              ["hero_highlight", "Hero Heading Highlight (Wine Italic)"],
              ["hero_sub", "Hero Sub-Tagline"],
              ["hero_cta1", "Hero Primary Button Text"],
              ["hero_cta2", "Hero Secondary Button Text"],
              ["hero_stat1_value", "Trust Metric 1 Value"],
              ["hero_stat1_label", "Trust Metric 1 Label"],
              ["hero_stat2_value", "Trust Metric 2 Value"],
              ["hero_stat2_label", "Trust Metric 2 Label"],
              ["hero_stat3_value", "Trust Metric 3 Value"],
              ["hero_stat3_label", "Trust Metric 3 Label"],
              ["hero_image", "Homepage Banner Image URL (Single Image)"],
              ["announcement_text", "Top Bar Announcement"],
              ["cta_eyebrow", "Bottom Banner Eyebrow"],
              ["cta_title", "Bottom Banner Heading"],
              ["whatsapp_number", "WhatsApp Number (91...)"],
              ["support_email", "Support Email"],
              ["order_prefix", "Order ID Prefix (e.g. HOM)"],
              ["free_shipping_threshold", "Free Shipping Threshold (₹)"],
              ["cod_fee", "Cash on Delivery Fee (₹)"],
              ["low_stock_threshold", "Default Low-Stock Alert Qty"],
              ["gst_percent", "GST % (for Invoice display)"],
              ["dispatch_city", "Dispatch City"],
              ["business_hours", "Support Hours"],
              ["store_address", "Store / Packing Slip Address"],
              ["instagram_handle", "Instagram Handle (without @)"],
              ["youtube_url", "YouTube Channel URL"],
              ["seo_title", "Default SEO Title"],
              ["seo_description", "Default SEO Meta Description"],
              ["badge_new_label", "Product Tag: New Label"],
              ["badge_bestseller_label", "Product Tag: Bestseller Label"],
              ["badge_preorder_label", "Product Tag: Pre-Order Label"],
              ["badge_discount_format", "Discount Tag Format (e.g. -{pct}% or {pct}% OFF)"],
              ["about_eyebrow", "Our Story Eyebrow"],
              ["about_title", "Our Story Heading"],
            ].map(([key, label]) => (
              <label key={key} className="block text-[10px] uppercase tracking-wider text-[#756e67]">
                {label}
                <input
                  value={contentForm[key] ?? ""}
                  onChange={(e) => setContentForm({ ...contentForm, [key]: e.target.value })}
                  className="mt-1 w-full h-10 px-3 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]"
                />
              </label>
            ))}
            <label className="md:col-span-2 block text-[10px] uppercase tracking-wider text-[#756e67]">
              Our Story — Paragraph 1
              <textarea
                rows={3}
                value={contentForm.about_body ?? ""}
                onChange={(e) => setContentForm({ ...contentForm, about_body: e.target.value })}
                className="mt-1 w-full p-3 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]"
              />
            </label>
            <label className="md:col-span-2 block text-[10px] uppercase tracking-wider text-[#756e67]">
              Our Story — Paragraph 2 (optional)
              <textarea
                rows={3}
                value={contentForm.about_body2 ?? ""}
                onChange={(e) => setContentForm({ ...contentForm, about_body2: e.target.value })}
                className="mt-1 w-full p-3 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]"
              />
            </label>
            <label className="md:col-span-2 flex items-center gap-2 text-xs text-[#2c2724] bg-[#f6f3ec] border border-[#e8e2d8] rounded-xl px-4 py-3 cursor-pointer">
              <input
                type="checkbox"
                checked={contentForm.badge_show_discount !== false}
                onChange={(e) => setContentForm({ ...contentForm, badge_show_discount: e.target.checked })}
                className="accent-[#79152a]"
              />
              Show discount percentage tag (e.g. <strong>-17%</strong>) globally on product cards with Compare-At price
            </label>
            <label className="md:col-span-2 block text-[10px] uppercase tracking-wider text-[#756e67]">
              Hero Lead Description
              <textarea
                rows={2}
                value={contentForm.hero_lead ?? ""}
                onChange={(e) => setContentForm({ ...contentForm, hero_lead: e.target.value })}
                className="mt-1 w-full p-3 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]"
              />
            </label>
            <label className="md:col-span-2 block text-[10px] uppercase tracking-wider text-[#756e67]">
              Bottom Banner Description
              <input
                value={contentForm.cta_lead ?? ""}
                onChange={(e) => setContentForm({ ...contentForm, cta_lead: e.target.value })}
                className="mt-1 w-full h-10 px-3 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]"
              />
            </label>
            <label className="md:col-span-2 block text-[10px] uppercase tracking-wider text-[#756e67]">
              Scrolling Marquee Items (comma-separated)
              <input
                value={Array.isArray(contentForm.marquee_items) ? contentForm.marquee_items.join(", ") : ""}
                onChange={(e) =>
                  setContentForm({
                    ...contentForm,
                    marquee_items: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="mt-1 w-full h-10 px-3 rounded-lg border border-[#ddd5ca] text-sm normal-case text-[#2c2724]"
              />
            </label>
          </div>
        </div>
      )}

      {/* ==================== TAB: ASSETS & MEDIA MANAGER ==================== */}
      {tab === "assets" && contentForm && (
        <div className="space-y-6">
          {/* Replace any storefront image slot */}
          <div className="bg-white border border-[#e8e2d8] rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8e2d8] pb-4">
              <div>
                <h2 className="font-serif-display text-3xl text-[#2c2724]">Storefront Brand &amp; Section Assets</h2>
                <p className="text-xs text-[#756e67]">Upload a new photo or video directly to replace the Logo, Hero Emblem, Category Cards, Lookbook Tiles, or YouTube art.</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch("/admin/content", { method: "PUT", body: JSON.stringify({ content: contentForm }) });
                  toast("All storefront assets saved live!");
                }}
                className="h-9 px-6 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-wider"
              >
                Save Asset Slots
              </button>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                ["logo_url", "Header & Footer Logo"],
                ["hero_image", "Hero Emblem / Banner Image"],
                ["cat1_image", "Category Card 01 (Sarees / Ethnic)"],
                ["cat2_image", "Category Card 02 (Dresses)"],
                ["cat3_image", "Category Card 03 (Frocks)"],
                ["cat4_image", "Category Card 04 (Pre-Order)"],
                ["lookbook1_image", "Lookbook Tile 01"],
                ["lookbook2_image", "Lookbook Tile 02"],
                ["lookbook3_image", "Lookbook Tile 03"],
                ["lookbook4_image", "Lookbook Tile 04"],
                ["yt_avatar_image", "YouTube Channel Avatar"],
                ["yt_thumb_image", "YouTube Featured Thumbnail"],
              ].map(([key, label]) => (
                <div key={key} className="border border-[#e8e2d8] rounded-xl p-3.5 bg-[#fbfaf7] space-y-2.5">
                  <div className="flex items-center gap-3">
                    <img
                      src={contentForm[key] || "/images/logo.png"}
                      alt={label}
                      className="w-14 h-16 rounded-lg object-cover object-top bg-white border border-[#e8e2d8] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-[#2c2724] leading-snug">{label}</p>
                      <label className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#45151d] text-[10px] uppercase tracking-wider cursor-pointer hover:bg-[#45151d] hover:text-white transition-colors">
                        <Upload size={11} /> Upload New
                        <input
                          type="file"
                          accept="image/*,video/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const fd = new FormData();
                            fd.append("file", file);
                            try {
                              const res = await apiFetch<{ url: string }>("/uploads", { method: "POST", body: fd });
                              const updated = { ...contentForm, [key]: res.url };
                              setContentForm(updated);
                              await apiFetch("/admin/content", { method: "PUT", body: JSON.stringify({ content: { [key]: res.url } }) });
                              toast(`${label} updated live!`);
                              loadAll();
                            } catch (err: any) {
                              toast(err.message, "error");
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  <input
                    value={contentForm[key] || ""}
                    onChange={(e) => setContentForm({ ...contentForm, [key]: e.target.value })}
                    placeholder="/images/... or https://..."
                    className="w-full h-8 px-2.5 rounded-lg border border-[#ddd5ca] bg-white text-[11px]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* General Media Library */}
          <div className="bg-white border border-[#e8e2d8] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif-display text-2xl">Uploaded Media Library ({mediaAssets.length})</h3>
              <label className="h-9 px-4 rounded-full bg-[#79152a] text-white text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer">
                <Upload size={13} /> Upload File
                <input
                  type="file"
                  accept="image/*,video/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const fd = new FormData();
                    fd.append("file", file);
                    try {
                      await apiFetch("/uploads", { method: "POST", body: fd });
                      toast("Asset uploaded to library!");
                      loadAll();
                    } catch (err: any) {
                      toast(err.message, "error");
                    }
                  }}
                />
              </label>
            </div>
            {mediaAssets.length === 0 ? (
              <p className="text-xs text-[#756e67] bg-[#f6f3ec] rounded-xl p-6 text-center">
                No custom uploads yet. Upload images/videos above to reuse across banners, categories, and products.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {mediaAssets.map((asset) => (
                  <div key={asset.filename} className="border border-[#e8e2d8] rounded-xl overflow-hidden bg-[#fbfaf7] flex flex-col">
                    <div className="aspect-square bg-[#eee7dc]">
                      {asset.type === "video" ? (
                        <video src={asset.url} className="w-full h-full object-cover" />
                      ) : (
                        <img src={asset.url} alt={asset.filename} className="w-full h-full object-cover" />
                      )}
                    </div>
                    <div className="p-2 flex items-center justify-between gap-1 text-[10px]">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(asset.url).catch(() => {});
                          toast("URL copied!");
                        }}
                        className="text-[#45151d] underline truncate"
                      >
                        Copy URL
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!confirm("Delete this uploaded asset?")) return;
                          await apiFetch(`/uploads/${asset.filename}`, { method: "DELETE" });
                          toast("Asset deleted.");
                          loadAll();
                        }}
                        className="text-rose-700"
                      >
                        Del
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB: STRICT SECURITY & ACCESS ==================== */}
      {tab === "security" && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (pwForm.new_password !== pwForm.confirm_password) {
                toast("New passwords do not match.", "error");
                return;
              }
              try {
                await apiFetch("/auth/change-password", {
                  method: "POST",
                  body: JSON.stringify({
                    current_password: pwForm.current_password,
                    new_password: pwForm.new_password,
                  }),
                });
                setPwForm({ current_password: "", new_password: "", confirm_password: "" });
                toast("Admin password updated securely!");
              } catch (err: any) {
                toast(err.message, "error");
              }
            }}
            className="lg:col-span-6 bg-white border border-[#e8e2d8] rounded-2xl p-6 space-y-4"
          >
            <h2 className="font-serif-display text-3xl flex items-center gap-2">
              <Lock size={20} className="text-[#79152a]" /> Change Admin Password
            </h2>
            <p className="text-xs text-[#756e67]">
              Strict policy: minimum <strong>10 characters</strong> with uppercase, lowercase, number, and symbol.
            </p>
            <input type="password" required placeholder="Current Password" value={pwForm.current_password} onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })} className="w-full h-11 px-4 rounded-xl border border-[#ddd5ca] text-sm" />
            <input type="password" required placeholder="New Strong Password" value={pwForm.new_password} onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })} className="w-full h-11 px-4 rounded-xl border border-[#ddd5ca] text-sm" />
            <input type="password" required placeholder="Confirm New Password" value={pwForm.confirm_password} onChange={(e) => setPwForm({ ...pwForm, confirm_password: e.target.value })} className="w-full h-11 px-4 rounded-xl border border-[#ddd5ca] text-sm" />
            <button type="submit" className="w-full h-11 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-widest hover:bg-[#79152a]">
              Update Admin Password
            </button>
          </form>

          <div className="lg:col-span-6 bg-white border border-[#e8e2d8] rounded-2xl p-6 space-y-4">
            <h2 className="font-serif-display text-3xl flex items-center gap-2">
              <ShieldCheck size={20} className="text-emerald-700" /> Access &amp; Security Posture
            </h2>
            <ul className="divide-y divide-[#f0ece5] text-xs">
              <li className="py-2.5 flex justify-between"><span>Admin Protection</span><strong className="text-emerald-700">Strict JWT + Role Check</strong></li>
              <li className="py-2.5 flex justify-between"><span>Brute-Force Protection</span><strong>{securityStatus?.brute_force_lockout || "5 attempts → 15m lock"}</strong></li>
              <li className="py-2.5 flex justify-between"><span>Upload Endpoint Guard</span><strong className="text-emerald-700">Admin-only + Safe Paths</strong></li>
              <li className="py-2.5 flex justify-between"><span>Database</span><strong>{securityStatus?.integrations?.database || "sqlite_local"}</strong></li>
              <li className="py-2.5 flex justify-between"><span>Razorpay Live</span><strong>{securityStatus?.integrations?.razorpay_live ? "Connected" : "Test Mode"}</strong></li>
              <li className="py-2.5 flex justify-between"><span>Shiprocket Live</span><strong>{securityStatus?.integrations?.shiprocket_live ? "Connected" : "Simulated"}</strong></li>
              <li className="py-2.5 flex justify-between"><span>Instagram Graph API</span><strong>{securityStatus?.integrations?.instagram_api_live ? "Live" : "Preview / Embeds"}</strong></li>
            </ul>
            <div className="pt-4 border-t border-[#f0ece5] space-y-2">
              <p className="text-[11px] text-[#756e67]">
                One-click cleanup removes seeded demo orders (<code>HOM-2026-1001..1006</code>), <code>@example.com</code> accounts, and demo analytics counters. All manually uploaded products, R2 images, real orders, and real users are preserved.
              </p>
              <button
                type="button"
                onClick={async () => {
                  if (!confirm("Remove all seeded demo orders, @example.com accounts, and demo analytics counters? Real products and real orders will NOT be touched.")) return;
                  try {
                    const res = await apiFetch<{ counts: Record<string, number> }>("/admin/maintenance/purge-demo-data", {
                      method: "POST",
                    });
                    const c = res.counts || {};
                    toast(`Cleaned: ${c.orders_deleted || 0} demo orders, ${c.users_deleted || 0} demo users, ${c.analytics_deleted || 0} analytics events.`);
                    loadAll();
                  } catch (err: any) {
                    toast(err.message || "Could not clean demo data.", "error");
                  }
                }}
                className="w-full h-10 rounded-full border border-rose-300 text-rose-700 text-xs uppercase tracking-wider hover:bg-rose-50 transition-colors"
              >
                Remove All Demo / Dummy Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 7: REVIEWS & ENQUIRIES ==================== */}
      {tab === "engagement" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#e8e2d8] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif-display text-2xl">Enquiries &amp; WhatsApp Leads</h2>
              <span className="text-xs text-[#756e67]">{newsletterCount} newsletter subscribers</span>
            </div>
            <div className="divide-y divide-[#f0ece5] text-xs max-h-[500px] overflow-y-auto">
              {enquiries.map((e) => (
                <div key={e.id} className="py-3 space-y-1">
                  <div className="flex justify-between gap-2">
                    <strong>{e.name} <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#f6f3ec] text-[#45151d] ml-1">{e.enquiry_type}</span></strong>
                    <select
                      value={e.status}
                      onChange={async (ev) => {
                        await apiFetch(`/admin/enquiries/${e.id}`, { method: "PUT", body: JSON.stringify({ status: ev.target.value }) });
                        loadAll();
                      }}
                      className="text-[10px] border rounded px-1.5 py-0.5 bg-white"
                    >
                      <option value="new">New</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                  <p className="text-[#756e67]">{e.contact}</p>
                  <p className="text-[#2c2724]">{e.message}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#e8e2d8] rounded-2xl p-6 space-y-4">
            <h2 className="font-serif-display text-2xl">Customer Reviews</h2>
            <div className="divide-y divide-[#f0ece5] text-xs max-h-[500px] overflow-y-auto">
              {reviews.map((r) => (
                <div key={r.id} className="py-3 flex justify-between gap-3">
                  <div>
                    <p><strong>{r.author_name}</strong> · {r.rating}★ on <em>{r.product_name}</em></p>
                    <p className="text-[#5e574f] mt-0.5">{r.comment}</p>
                  </div>
                  <button
                    onClick={async () => {
                      await apiFetch(`/admin/reviews/${r.id}`, { method: "PUT", body: JSON.stringify({ is_approved: !r.is_approved }) });
                      loadAll();
                    }}
                    className={`h-7 px-2.5 rounded-full text-[10px] border shrink-0 ${r.is_approved ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-stone-100 text-stone-600"}`}
                  >
                    {r.is_approved ? "Published" : "Hidden"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 8: LEGAL POLICIES CMS ==================== */}
      {tab === "policies" && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            {policies.map((p) => (
              <button
                key={p.id}
                onClick={() => setEditingPolicy(p)}
                className={`w-full p-4 rounded-xl border text-left text-sm ${
                  editingPolicy?.id === p.id ? "bg-[#45151d] text-white border-[#45151d]" : "bg-white border-[#e8e2d8]"
                }`}
              >
                <p className="font-medium">{p.title}</p>
                <p className={`text-[11px] ${editingPolicy?.id === p.id ? "text-white/70" : "text-[#756e67]"}`}>/policies/{p.slug}</p>
              </button>
            ))}
          </div>
          <div className="lg:col-span-8">
            {editingPolicy ? (
              <div className="bg-white border border-[#e8e2d8] rounded-2xl p-6 space-y-4">
                <input
                  value={editingPolicy.title}
                  onChange={(e) => setEditingPolicy({ ...editingPolicy, title: e.target.value })}
                  className="w-full h-11 px-4 rounded-lg border border-[#ddd5ca] text-sm font-medium"
                />
                <textarea
                  rows={14}
                  value={editingPolicy.content_markdown}
                  onChange={(e) => setEditingPolicy({ ...editingPolicy, content_markdown: e.target.value })}
                  className="w-full p-4 rounded-lg border border-[#ddd5ca] text-xs font-mono"
                />
                <button
                  onClick={async () => {
                    await apiFetch(`/admin/policies/${editingPolicy.slug}`, {
                      method: "PUT",
                      body: JSON.stringify(editingPolicy),
                    });
                    toast("Policy updated!");
                    loadAll();
                  }}
                  className="px-7 h-10 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-wider"
                >
                  Save Policy Page
                </button>
              </div>
            ) : (
              <div className="bg-[#f6f3ec] rounded-2xl p-12 text-center text-sm text-[#756e67]">
                Select a legal policy page on the left to edit.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL: ADD / EDIT PRODUCT ==================== */}
      {editingProduct && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
          <form onSubmit={saveProduct} className="bg-[#fbfaf7] rounded-2xl max-w-2xl w-full p-6 border border-[#e8e2d8] shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <h2 className="font-serif-display text-3xl">{editingProduct.id ? "Edit Product" : "Add Product"}</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <input required placeholder="Product Name" value={editingProduct.name} onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
              <input placeholder="SKU (auto if empty)" value={editingProduct.sku || ""} onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
              <select value={editingProduct.category_id} onChange={(e) => setEditingProduct({ ...editingProduct, category_id: Number(e.target.value) })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input placeholder="Collection Tag" value={editingProduct.collection_tag || ""} onChange={(e) => setEditingProduct({ ...editingProduct, collection_tag: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
              <input type="number" required placeholder="Price (₹)" value={editingProduct.base_price} onChange={(e) => setEditingProduct({ ...editingProduct, base_price: Number(e.target.value) })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
              <input type="number" placeholder="Compare At Price (₹)" value={editingProduct.compare_at_price || ""} onChange={(e) => setEditingProduct({ ...editingProduct, compare_at_price: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
            </div>
            <textarea rows={2} placeholder="Description" value={editingProduct.description || ""} onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })} className="w-full p-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
            <div className="grid sm:grid-cols-2 gap-3">
              <input placeholder="Fabric Details" value={editingProduct.fabric_details || ""} onChange={(e) => setEditingProduct({ ...editingProduct, fabric_details: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
              <input placeholder="Care Instructions" value={editingProduct.care_instructions || ""} onChange={(e) => setEditingProduct({ ...editingProduct, care_instructions: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
            </div>

            {/* Storefront Tags & Badges Editor (with live preview) */}
            <div className="border-t border-[#e8e2d8] pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-[#45151d]">
                  Storefront Tags &amp; Badges (e.g. NEW, BESTSELLER, -17%)
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {editingProduct.is_preorder && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#c79a52] text-white text-[9px] uppercase tracking-[1.1px]">
                      {contentForm?.badge_preorder_label || "Pre-Order"}
                    </span>
                  )}
                  {!editingProduct.is_preorder && editingProduct.is_new_arrival && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#79152a] text-white text-[9px] uppercase tracking-[1.1px]">
                      {contentForm?.badge_new_label || "New"}
                    </span>
                  )}
                  {editingProduct.is_bestseller && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#fbfaf7] border border-[#e8e2d8] text-[#45151d] text-[9px] uppercase tracking-[1.1px]">
                      {contentForm?.badge_bestseller_label || "Bestseller"}
                    </span>
                  )}
                  {editingProduct.show_discount_badge !== false && (() => {
                    const cmp = Number(editingProduct.compare_at_price || 0);
                    const bp = Number(editingProduct.base_price || 0);
                    const pct = cmp > bp && bp > 0 ? Math.round(((cmp - bp) / cmp) * 100) : 0;
                    const txt = (editingProduct.discount_badge_text || "").trim() || (pct > 0 ? (contentForm?.badge_discount_format || "-{pct}%").replace("{pct}", String(pct)) : "");
                    return txt ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#2c2724] text-white text-[9px] uppercase tracking-[0.8px]">
                        {txt}
                      </span>
                    ) : null;
                  })()}
                  {(editingProduct.custom_badges || []).filter(Boolean).map((tag: string) => (
                    <span key={tag} className="px-2.5 py-0.5 rounded-full bg-[#45151d] text-[#e7cda0] text-[9px] uppercase tracking-[0.8px]">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs">
                {["is_new_arrival", "is_bestseller", "is_featured", "is_preorder"].map((flag) => (
                  <label key={flag} className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={!!editingProduct[flag]} onChange={(e) => setEditingProduct({ ...editingProduct, [flag]: e.target.checked })} className="accent-[#79152a]" />
                    {statusLabel(flag.replace("is_", ""))}
                  </label>
                ))}
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingProduct.show_discount_badge !== false}
                    onChange={(e) => setEditingProduct({ ...editingProduct, show_discount_badge: e.target.checked })}
                    className="accent-[#79152a]"
                  />
                  Show Discount Tag
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  placeholder="Custom Promo/Discount Tag (e.g. 17% OFF, FESTIVE DEAL — blank = auto)"
                  value={editingProduct.discount_badge_text || ""}
                  onChange={(e) => setEditingProduct({ ...editingProduct, discount_badge_text: e.target.value })}
                  className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-xs"
                />
                <input
                  placeholder="Extra Custom Tags (comma-separated, e.g. Pure Silk, Handloom)"
                  value={Array.isArray(editingProduct.custom_badges) ? editingProduct.custom_badges.join(", ") : ""}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      custom_badges: e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-xs"
                />
              </div>
            </div>
            {editingProduct.is_preorder && (
              <div>
                <input placeholder="Est. Dispatch Date (e.g. 20 Jan 2027)" value={editingProduct.preorder_dispatch_date || ""} onChange={(e) => setEditingProduct({ ...editingProduct, preorder_dispatch_date: e.target.value })} className="w-full h-10 px-3 rounded-lg bg-amber-50 border border-amber-300 text-sm" />
              </div>
            )}

            {/* Size & Colour Variants Matrix Builder */}
            <div className="border-t border-[#e8e2d8] pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-[#45151d]">
                  Sizes, Colours &amp; Stock Matrix
                </span>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <datalist id="hom-color-presets">
                    {["Emerald Green", "Parrot Green", "Forest Green", "Teal Blue", "Peacock Blue", "Royal Blue", "Navy Blue", "Mustard Yellow", "Lime Yellow", "Maroon", "Wine", "Red", "Rani Pink", "Magenta", "Blush Pink", "Peach", "Coral", "Rust", "Lavender", "Ivory", "Cream", "Beige", "Brown", "Gold", "Black"].map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                  <input
                    list="hom-color-presets"
                    value={variantColor}
                    onChange={(e) => setVariantColor(e.target.value)}
                    placeholder="Exact colour name"
                    className="h-8 w-36 px-2 rounded border border-[#ddd5ca] bg-white"
                  />
                  <input
                    type="color"
                    value={variantHex}
                    onInput={(e) => {
                      const hex = (e.target as HTMLInputElement).value;
                      setVariantHex(hex);
                      setVariantColor(nearestColorName(hex));
                    }}
                    onChange={(e) => {
                      const hex = e.target.value;
                      setVariantHex(hex);
                      setVariantColor(nearestColorName(hex));
                    }}
                    className="h-8 w-8 rounded border border-[#ddd5ca] cursor-pointer"
                    title="Pick exact colour shade — name updates automatically"
                  />
                  <input
                    type="number"
                    value={bulkStock}
                    onChange={(e) => setBulkStock(e.target.value)}
                    placeholder="Qty"
                    className="h-8 w-14 px-2 rounded border border-[#ddd5ca] bg-white"
                    title="Default stock for new/bulk sizes"
                  />
                  {(editingProduct.variants || []).length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const detected = nearestColorName(variantHex);
                        const raw = variantColor.trim();
                        const cname =
                          !raw || (raw.toLowerCase() === "wine" && detected !== "Wine" && detected !== "Maroon" && detected !== "Burgundy")
                            ? detected
                            : raw;
                        setVariantColor(cname);
                        const updated = (editingProduct.variants || []).map((v: any) => ({
                          ...v,
                          color: cname,
                          color_hex: variantHex,
                        }));
                        setEditingProduct({ ...editingProduct, variants: updated });
                        toast(`Applied "${cname}" to all ${updated.length} size rows`);
                      }}
                      className="h-8 px-2.5 rounded border border-[#45151d] text-[#45151d] text-[10px] uppercase tracking-wider hover:bg-[#45151d] hover:text-white transition-colors"
                    >
                      Apply to all rows
                    </button>
                  )}
                </div>
              </div>

              {/* Quick size toggle chips */}
              <div className="flex flex-wrap gap-1.5">
                {["XS", "S", "M", "L", "XL", "XXL", "3XL", "Free Size"].map((sz) => {
                  const currentVars = editingProduct.variants || [];
                  const exists = currentVars.some((v: any) => v.size === sz && v.color === variantColor);
                  return (
                    <button
                      type="button"
                      key={sz}
                      onClick={() => {
                        const next = exists
                          ? currentVars.filter((v: any) => !(v.size === sz && v.color === variantColor))
                          : [...currentVars, { size: sz, color: variantColor, color_hex: variantHex, stock_qty: Number(bulkStock) || 10, price_override: null }];
                        setEditingProduct({ ...editingProduct, variants: next });
                      }}
                      className={`px-3 py-1 rounded-full text-[11px] border transition-colors ${
                        exists ? "bg-[#45151d] text-white border-[#45151d]" : "bg-white border-[#ddd5ca] text-[#514943]"
                      }`}
                    >
                      {exists ? "✓ " : "+ "}{sz}
                    </button>
                  );
                })}
                <div className="flex items-center gap-1">
                  <input
                    value={customSizeInput}
                    onChange={(e) => setCustomSizeInput(e.target.value)}
                    placeholder="Custom size"
                    className="h-7 w-24 px-2 rounded-full border border-[#ddd5ca] bg-white text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const cs = customSizeInput.trim();
                      if (!cs) return;
                      setEditingProduct({
                        ...editingProduct,
                        variants: [
                          ...(editingProduct.variants || []),
                          { size: cs, color: variantColor, color_hex: variantHex, stock_qty: Number(bulkStock) || 10, price_override: null },
                        ],
                      });
                      setCustomSizeInput("");
                    }}
                    className="px-2.5 h-7 rounded-full border border-[#45151d] text-[10px]"
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Editable Variants Table */}
              {(editingProduct.variants || []).length > 0 && (
                <div className="overflow-x-auto bg-white border border-[#e8e2d8] rounded-xl">
                  <table className="w-full text-[11px] text-left">
                    <thead className="bg-[#f6f3ec] text-[9px] uppercase tracking-wider text-[#756e67]">
                      <tr>
                        <th className="p-2">Size</th>
                        <th className="p-2">Colour</th>
                        <th className="p-2">Stock</th>
                        <th className="p-2">Price Override ₹</th>
                        <th className="p-2"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f0ece5]">
                      {(editingProduct.variants || []).map((v: any, idx: number) => (
                        <tr key={idx}>
                          <td className="p-2 font-semibold">{v.size}</td>
                          <td className="p-2">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="color"
                                value={v.color_hex || "#79152a"}
                                onInput={(e) => {
                                  const hex = (e.target as HTMLInputElement).value;
                                  const copy = [...editingProduct.variants];
                                  copy[idx] = { ...copy[idx], color_hex: hex, color: nearestColorName(hex) };
                                  setEditingProduct({ ...editingProduct, variants: copy });
                                }}
                                onChange={(e) => {
                                  const hex = e.target.value;
                                  const copy = [...editingProduct.variants];
                                  copy[idx] = { ...copy[idx], color_hex: hex, color: nearestColorName(hex) };
                                  setEditingProduct({ ...editingProduct, variants: copy });
                                }}
                                title="Pick colour — name updates automatically"
                                className="h-6 w-6 rounded border border-[#ddd5ca] cursor-pointer shrink-0"
                              />
                              <input
                                value={v.color || ""}
                                onChange={(e) => {
                                  const copy = [...editingProduct.variants];
                                  copy[idx] = { ...copy[idx], color: e.target.value };
                                  setEditingProduct({ ...editingProduct, variants: copy });
                                }}
                                className="w-24 h-7 px-2 rounded border border-[#ddd5ca]"
                              />
                            </div>
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min={0}
                              value={v.stock_qty}
                              onChange={(e) => {
                                const copy = [...editingProduct.variants];
                                copy[idx] = { ...copy[idx], stock_qty: Number(e.target.value) };
                                setEditingProduct({ ...editingProduct, variants: copy });
                              }}
                              className="w-16 h-7 px-2 rounded border border-[#ddd5ca]"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              placeholder="Base"
                              value={v.price_override ?? ""}
                              onChange={(e) => {
                                const copy = [...editingProduct.variants];
                                copy[idx] = { ...copy[idx], price_override: e.target.value ? Number(e.target.value) : null };
                                setEditingProduct({ ...editingProduct, variants: copy });
                              }}
                              className="w-20 h-7 px-2 rounded border border-[#ddd5ca]"
                            />
                          </td>
                          <td className="p-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingProduct({
                                  ...editingProduct,
                                  variants: editingProduct.variants.filter((_: any, i: number) => i !== idx),
                                })
                              }
                              className="text-rose-700"
                            >
                              ×
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Media Upload */}
            <div className="border-t border-[#e8e2d8] pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-wider text-[#756e67]">Images &amp; Videos</span>
                <label className="cursor-pointer px-3 py-1.5 rounded-full border border-[#45151d] text-[10px] uppercase flex items-center gap-1">
                  <Upload size={12} /> Upload Media
                  <input type="file" accept="image/*,video/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUploadFile(e.target.files[0])} />
                </label>
              </div>
              <div className="flex flex-wrap gap-3">
                {(editingProduct.media || []).map((m: any, i: number) => {
                  const prodColors = Array.from(
                    new Set((editingProduct.variants || []).map((v: any) => (v.color || "").trim()).filter(Boolean))
                  ) as string[];
                  return (
                    <div key={i} className="w-24 space-y-1">
                      <div className="relative w-24 h-28 rounded-lg overflow-hidden border border-[#ddd5ca]">
                        {m.type === "video" ? <div className="w-full h-full bg-black text-white text-[9px] flex items-center justify-center">VIDEO</div> : <img src={m.url} alt="" className="w-full h-full object-cover" />}
                        <button type="button" onClick={() => setEditingProduct({ ...editingProduct, media: editingProduct.media.filter((_: any, idx: number) => idx !== i) })} className="absolute top-0.5 right-0.5 bg-black/70 text-white w-4 h-4 rounded-full text-[10px] flex items-center justify-center">×</button>
                      </div>
                      <input
                        list={`hom-media-colors-${editingProduct.id || "new"}`}
                        value={m.color || ""}
                        placeholder="All colours"
                        onChange={(e) => {
                          const nextMedia = [...(editingProduct.media || [])];
                          nextMedia[i] = { ...nextMedia[i], color: e.target.value || null };
                          setEditingProduct({ ...editingProduct, media: nextMedia });
                        }}
                        title="Pick or type exact colour for this image"
                        className="w-full h-6 px-1.5 rounded border border-[#ddd5ca] bg-white text-[9px]"
                      />
                      {i === 0 && (
                        <datalist id={`hom-media-colors-${editingProduct.id || "new"}`}>
                          {Array.from(
                            new Set([
                              ...prodColors,
                              "Emerald Green", "Parrot Green", "Forest Green", "Teal Blue",
                              "Peacock Blue", "Royal Blue", "Navy Blue", "Mustard Yellow",
                              "Maroon", "Wine", "Red", "Rani Pink", "Magenta", "Peach",
                              "Ivory", "Cream", "Beige", "Brown", "Gold", "Black",
                            ])
                          ).map((cn) => (
                            <option key={cn} value={cn} />
                          ))}
                        </datalist>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingProduct(null)} className="px-5 h-10 rounded-full border border-[#ddd5ca] text-xs">Cancel</button>
              <button type="submit" className="px-7 h-10 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-wider">Save Product</button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: LOG WHATSAPP ORDER (VARIANT-AWARE) ==================== */}
      {waModalOpen && (() => {
        const selectedProd = products.find((p) => String(p.id) === waForm.product_id);
        const prodVariants = selectedProd?.variants || [];
        return (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/50">
            <form onSubmit={createWaOrder} className="bg-[#fbfaf7] rounded-2xl max-w-lg w-full p-6 border border-[#e8e2d8] shadow-2xl space-y-3">
              <h2 className="font-serif-display text-3xl text-[#247a5a]">Log WhatsApp Order</h2>
              <p className="text-xs text-[#756e67]">Generates a sequential Order ID, deducts inventory SKU stock &amp; prepares a WhatsApp confirmation link.</p>
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Customer Name" value={waForm.customer_name} onChange={(e) => setWaForm({ ...waForm, customer_name: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
                <input required placeholder="WhatsApp Phone" value={waForm.phone} onChange={(e) => setWaForm({ ...waForm, phone: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
              </div>
              <input type="email" placeholder="Customer Email (optional, sends confirmation)" value={waForm.email} onChange={(e) => setWaForm({ ...waForm, email: e.target.value })} className="w-full h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
              <select
                value={waForm.product_id}
                onChange={(e) => {
                  const prod = products.find((p) => String(p.id) === e.target.value);
                  const firstVar = prod?.variants?.[0];
                  setWaForm({
                    ...waForm,
                    product_id: e.target.value,
                    variant_id: firstVar ? String(firstVar.id) : "",
                    size: firstVar?.size || "M",
                    color: firstVar?.color || "Default",
                    unit_price: prod ? String(prod.base_price) : "",
                    is_preorder: !!prod?.is_preorder,
                  });
                }}
                className="w-full h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm"
              >
                <option value="">Select Product...</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({formatINR(p.base_price)})</option>)}
              </select>
              {prodVariants.length > 0 && (
                <select
                  value={waForm.variant_id}
                  onChange={(e) => {
                    const v = prodVariants.find((vr) => String(vr.id) === e.target.value);
                    setWaForm({
                      ...waForm,
                      variant_id: e.target.value,
                      size: v?.size || waForm.size,
                      color: v?.color || waForm.color,
                      unit_price: v ? String(v.effective_price) : waForm.unit_price,
                    });
                  }}
                  className="w-full h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm"
                >
                  {prodVariants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.color} · {v.size} ({v.sku}) — Stock: {v.stock_qty}
                    </option>
                  ))}
                </select>
              )}
              <div className="grid grid-cols-3 gap-2">
                <input type="number" min={1} placeholder="Qty" value={waForm.quantity} onChange={(e) => setWaForm({ ...waForm, quantity: Number(e.target.value) || 1 })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
                <input type="number" placeholder="Price ₹" value={waForm.unit_price} onChange={(e) => setWaForm({ ...waForm, unit_price: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
                <input type="number" placeholder="Paid ₹" value={waForm.amount_paid} onChange={(e) => setWaForm({ ...waForm, amount_paid: e.target.value })} className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
              </div>
              <textarea rows={2} placeholder="Order notes / address" value={waForm.notes} onChange={(e) => setWaForm({ ...waForm, notes: e.target.value })} className="w-full p-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setWaModalOpen(false)} className="px-5 h-10 rounded-full border border-[#ddd5ca] text-xs">Cancel</button>
                <button type="submit" className="px-7 h-10 rounded-full bg-[#247a5a] text-white text-xs uppercase tracking-wider">Create WA Order</button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* ==================== MODAL: NOTIFY CUSTOMER ==================== */}
      {notifyOrder && (
        <div className="fixed inset-0 z-[115] flex items-center justify-center p-4 bg-black/50">
          <div className="bg-[#fbfaf7] rounded-2xl max-w-lg w-full p-6 border border-[#e8e2d8] shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-serif-display text-3xl text-[#2c2724]">Send Order Update</h2>
                <p className="text-xs text-[#756e67]">{notifyOrder.order_number} · {notifyOrder.customer_name}</p>
              </div>
              <button onClick={() => setNotifyOrder(null)} className="text-xl text-[#756e67]">×</button>
            </div>
            <form onSubmit={sendOrderUpdate} className="space-y-3">
              <div className="flex gap-2">
                {(["both", "email", "whatsapp"] as const).map((ch) => (
                  <button
                    type="button"
                    key={ch}
                    onClick={() => setNotifyChannel(ch)}
                    className={`px-3.5 h-8 rounded-full text-[10px] uppercase tracking-wider border ${
                      notifyChannel === ch ? "bg-[#45151d] text-white border-[#45151d]" : "bg-white border-[#ddd5ca]"
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={notifyMessage}
                onChange={(e) => setNotifyMessage(e.target.value)}
                placeholder="Optional custom note (e.g. Blouse stitching completed, dispatching tomorrow via Blue Dart)..."
                className="w-full p-3 rounded-lg bg-white border border-[#ddd5ca] text-sm"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setNotifyOrder(null)} className="px-4 h-9 rounded-full border border-[#ddd5ca] text-xs">Close</button>
                <button type="submit" className="px-6 h-9 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Send size={12} /> Send Update
                </button>
              </div>
            </form>
            <div className="border-t border-[#e8e2d8] pt-3 space-y-2">
              <h3 className="text-[10px] uppercase tracking-wider text-[#756e67]">Notification History ({notifyLogs.length})</h3>
              {notifyLogs.length === 0 ? (
                <p className="text-xs text-[#9a8f84]">No updates logged for this order yet.</p>
              ) : (
                notifyLogs.map((log) => (
                  <div key={log.id} className="bg-white border border-[#e8e2d8] rounded-xl p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold uppercase text-[10px] text-[#79152a]">{log.channel} · {log.status}</span>
                      <span className="text-[10px] text-[#9a8f84]">{formatDate(log.created_at)}</span>
                    </div>
                    <p className="text-[#5e574f] whitespace-pre-line">{log.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: EDIT CATEGORY ==================== */}
      {editingCategory && (
        <div className="fixed inset-0 z-[115] flex items-center justify-center p-4 bg-black/50">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch(`/admin/categories/${editingCategory.id}`, {
                  method: "PUT",
                  body: JSON.stringify(editingCategory),
                });
                toast("Category updated!");
                setEditingCategory(null);
                loadAll();
              } catch (err: any) {
                toast(err.message, "error");
              }
            }}
            className="bg-[#fbfaf7] rounded-2xl max-w-md w-full p-6 border border-[#e8e2d8] shadow-2xl space-y-3"
          >
            <h2 className="font-serif-display text-3xl">Edit Category</h2>
            <input required value={editingCategory.name} onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })} placeholder="Name" className="w-full h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
            <textarea rows={2} value={editingCategory.description || ""} onChange={(e) => setEditingCategory({ ...editingCategory, description: e.target.value })} placeholder="Description" className="w-full p-3 rounded-lg bg-white border border-[#ddd5ca] text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input value={editingCategory.image_url || ""} onChange={(e) => setEditingCategory({ ...editingCategory, image_url: e.target.value })} placeholder="Image URL" className="h-10 px-3 rounded-lg bg-white border border-[#ddd5ca] text-xs" />
              <input type="color" value={editingCategory.accent_color || "#79152a"} onChange={(e) => setEditingCategory({ ...editingCategory, accent_color: e.target.value })} className="h-10 w-full rounded-lg border border-[#ddd5ca] cursor-pointer" />
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={editingCategory.is_active} onChange={(e) => setEditingCategory({ ...editingCategory, is_active: e.target.checked })} className="accent-[#79152a]" />
              Visible on storefront
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingCategory(null)} className="px-5 h-9 rounded-full border border-[#ddd5ca] text-xs">Cancel</button>
              <button type="submit" className="px-6 h-9 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-wider">Save</button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: PRINTABLE PACKING SLIP / INVOICE ==================== */}
      {invoiceOrder && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-8 border border-[#e8e2d8] shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto print:shadow-none print:border-0">
            <div className="flex items-start justify-between border-b border-[#e8e2d8] pb-4">
              <div>
                <h2 className="font-serif-display text-3xl text-[#45151d]">House of Midhuna</h2>
                <p className="text-[11px] text-[#756e67]">Order Packing Slip / Tax Summary</p>
              </div>
              <div className="text-right text-xs">
                <p className="font-mono font-bold text-[#2c2724]">{invoiceOrder.order_number}</p>
                <p className="text-[#756e67]">{formatDate(invoiceOrder.created_at)}</p>
                <p className="text-[10px] uppercase tracking-wider text-[#79152a]">{invoiceOrder.source}</p>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#756e67] mb-1">Ship To</p>
                <p className="font-semibold">{invoiceOrder.customer_name}</p>
                <p>{invoiceOrder.shipping_address?.line1}</p>
                {invoiceOrder.shipping_address?.line2 && <p>{invoiceOrder.shipping_address.line2}</p>}
                <p>{invoiceOrder.shipping_address?.city}, {invoiceOrder.shipping_address?.state} — {invoiceOrder.shipping_address?.pincode}</p>
                <p>{invoiceOrder.guest_phone}</p>
              </div>
              <div className="sm:text-right">
                <p className="text-[10px] uppercase tracking-wider text-[#756e67] mb-1">Payment &amp; Dispatch</p>
                <p>Status: <strong>{statusLabel(invoiceOrder.status)}</strong></p>
                <p>Payment: {statusLabel(invoiceOrder.payment_status)}</p>
                {invoiceOrder.courier_name && <p>Courier: {invoiceOrder.courier_name}</p>}
                {invoiceOrder.awb_number && <p>AWB: {invoiceOrder.awb_number}</p>}
              </div>
            </div>
            <table className="w-full text-xs text-left border-t border-b border-[#e8e2d8]">
              <thead className="bg-[#f6f3ec] text-[10px] uppercase text-[#756e67]">
                <tr>
                  <th className="p-2.5">Item</th>
                  <th className="p-2.5">SKU / Variant</th>
                  <th className="p-2.5 text-right">Qty</th>
                  <th className="p-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0ece5]">
                {invoiceOrder.items.map((item) => (
                  <tr key={item.id}>
                    <td className="p-2.5 font-medium">{item.product_name}</td>
                    <td className="p-2.5 text-[#756e67]">{item.sku} · {item.size} · {item.color}</td>
                    <td className="p-2.5 text-right">{item.quantity}</td>
                    <td className="p-2.5 text-right">{formatINR(item.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-end text-xs">
              <div className="w-60 space-y-1">
                <div className="flex justify-between"><span>Subtotal</span><span>{formatINR(invoiceOrder.subtotal)}</span></div>
                {invoiceOrder.discount_amount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>−{formatINR(invoiceOrder.discount_amount)}</span></div>}
                <div className="flex justify-between"><span>Shipping</span><span>{formatINR(invoiceOrder.shipping_charge)}</span></div>
                <div className="flex justify-between font-bold text-sm border-t border-[#e8e2d8] pt-1"><span>Total</span><span>{formatINR(invoiceOrder.total_amount)}</span></div>
                <div className="flex justify-between text-emerald-700"><span>Paid</span><span>{formatINR(invoiceOrder.amount_paid)}</span></div>
                {invoiceOrder.balance_due > 0 && <div className="flex justify-between text-amber-800 font-semibold"><span>Balance Due</span><span>{formatINR(invoiceOrder.balance_due)}</span></div>}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 print:hidden">
              <button onClick={() => setInvoiceOrder(null)} className="px-5 h-9 rounded-full border border-[#ddd5ca] text-xs">Close</button>
              <button onClick={() => window.print()} className="px-6 h-9 rounded-full bg-[#45151d] text-white text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Printer size={13} /> Print Slip
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
