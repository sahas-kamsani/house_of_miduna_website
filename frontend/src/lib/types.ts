export interface Category {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  image_url?: string | null;
  accent_color?: string;
  parent_id?: number | null;
  display_order: number;
  is_active: boolean;
  subcategories?: Category[];
}

export interface ProductMedia {
  url: string;
  type: "image" | "video";
  alt?: string;
  color?: string | null;
}

export interface ProductVariant {
  id: number;
  product_id: number;
  size: string;
  color: string;
  color_hex?: string;
  sku: string;
  price_override?: number | null;
  effective_price: number;
  stock_qty: number;
  low_stock_threshold?: number;
  is_active: boolean;
}

export interface InventoryItem {
  variant_id: number;
  product_id: number;
  product_name: string;
  product_slug: string;
  category_name: string;
  primary_image: string;
  sku: string;
  size: string;
  color: string;
  color_hex: string;
  stock_qty: number;
  low_stock_threshold: number;
  unit_price: number;
  stock_value: number;
  is_preorder: boolean;
  is_active: boolean;
  status: "in_stock" | "low_stock" | "out_of_stock" | "preorder";
}

export interface InventorySummary {
  total_skus: number;
  total_units: number;
  inventory_value: number;
  low_stock_skus: number;
  out_of_stock_skus: number;
  preorder_skus: number;
  default_threshold: number;
}

export interface StockMovement {
  id: number;
  product_id?: number | null;
  product_name?: string | null;
  variant_id?: number | null;
  size?: string | null;
  color?: string | null;
  order_id?: number | null;
  order_number?: string | null;
  sku?: string | null;
  delta: number;
  qty_before: number;
  qty_after: number;
  reason: string;
  note?: string | null;
  actor_email?: string | null;
  created_at?: string | null;
}

export interface NotificationEntry {
  id: number;
  channel: string;
  recipient: string;
  subject?: string | null;
  body: string;
  related_order_number?: string | null;
  status: string;
  created_at?: string | null;
}

export interface Review {
  id: number;
  product_id: number;
  product_name?: string;
  author_name: string;
  rating: number;
  title?: string | null;
  comment: string;
  is_verified_purchase: boolean;
  is_approved: boolean;
  created_at?: string;
}

export interface SizeChart {
  unit: string;
  rows: Array<{ size: string; bust: string; waist: string; hip: string; length: string }>;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string;
  category_id: number;
  category_name?: string;
  category_slug?: string;
  collection_tag?: string | null;
  base_price: number;
  compare_at_price?: number | null;
  delivery_days_min: number;
  delivery_days_max: number;
  is_active: boolean;
  is_new_arrival: boolean;
  is_bestseller: boolean;
  is_featured: boolean;
  is_preorder: boolean;
  preorder_dispatch_date?: string | null;
  preorder_advance_percent: number;
  show_discount_badge?: boolean;
  discount_badge_text?: string | null;
  custom_badges?: string[];
  primary_image: string;
  media: ProductMedia[];
  total_stock: number;
  in_stock: boolean;
  sizes: string[];
  colors: Array<{ name: string; hex: string }>;
  color_images?: Record<string, string>;
  avg_rating: number;
  review_count: number;
  description?: string;
  fabric_details?: string | null;
  care_instructions?: string | null;
  size_chart?: SizeChart | null;
  variants?: ProductVariant[];
  reviews?: Review[];
  related_products?: Product[];
  whatsapp_url?: string;
  created_at?: string;
}

export interface User {
  id: number;
  email: string;
  phone?: string | null;
  alternate_phone?: string | null;
  full_name: string;
  gender?: string | null;
  date_of_birth?: string | null;
  location?: string | null;
  preferred_size?: string | null;
  role: "customer" | "staff" | "admin" | "super_admin";
  is_active: boolean;
  created_at?: string;
}

export interface Address {
  id: number;
  label: string;
  full_name: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
}

export interface CartItem {
  key: string;
  product_id: number;
  variant_id?: number | null;
  slug: string;
  name: string;
  sku: string;
  image: string;
  unit_price: number;
  size?: string;
  color?: string;
  quantity: number;
  is_preorder: boolean;
  preorder_dispatch_date?: string | null;
  preorder_advance_percent: number;
  payment_mode: "full" | "advance";
}

export interface OrderItem {
  id: number;
  product_id?: number;
  product_name: string;
  sku?: string;
  size?: string;
  color?: string;
  image_url?: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  is_preorder: boolean;
  payment_mode: string;
}

export interface Order {
  id: number;
  order_number: string;
  source: "WEBSITE" | "WHATSAPP";
  customer_name: string;
  guest_email?: string | null;
  guest_phone?: string | null;
  shipping_address: Address;
  status: string;
  payment_method: string;
  payment_status: string;
  is_preorder: boolean;
  preorder_dispatch_date?: string | null;
  subtotal: number;
  discount_amount: number;
  coupon_code?: string | null;
  shipping_charge: number;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  razorpay_order_id?: string | null;
  razorpay_payment_id?: string | null;
  balance_payment_link?: string | null;
  refund_amount: number;
  refund_id?: string | null;
  refund_reason?: string | null;
  courier_name?: string | null;
  awb_number?: string | null;
  tracking_url?: string | null;
  estimated_delivery_text: string;
  notes?: string | null;
  inventory_deducted?: boolean;
  inventory_restored?: boolean;
  masked?: boolean;
  whatsapp_update_url?: string | null;
  status_history: Array<{ status: string; note: string; timestamp: string; actor?: string }>;
  items: OrderItem[];
  created_at: string;
}

export interface FaqItem {
  id: number;
  question: string;
  answer: string;
  category: string;
}

export interface PolicyPage {
  id: number;
  slug: string;
  title: string;
  content_markdown: string;
  updated_at?: string;
}

export interface Coupon {
  id: number;
  code: string;
  description?: string | null;
  discount_type: "percent" | "flat";
  value: number;
  min_order_amount: number;
  max_discount?: number | null;
  usage_limit?: number | null;
  used_count: number;
  applies_to_preorder: boolean;
  is_active: boolean;
  expires_at?: string | null;
}

export interface PincodeResult {
  serviceable: boolean;
  pincode: string;
  zone?: string;
  courier_name?: string;
  cod_available?: boolean;
  shipping_charge?: number;
  cod_fee?: number;
  free_shipping_threshold?: number;
  estimated_delivery?: string;
  message?: string;
}
