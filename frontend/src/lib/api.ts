const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("hom_token");
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem("hom_token", token);
  else localStorage.removeItem("hom_token");
}

export function getSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  let sid = localStorage.getItem("hom_session_id");
  if (!sid) {
    sid = "hom-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem("hom_session_id", sid);
  }
  return sid;
}

export function getTrafficSource(): string {
  if (typeof window === "undefined") return "Direct";
  const saved = sessionStorage.getItem("hom_source");
  if (saved) return saved;
  const params = new URLSearchParams(window.location.search);
  const utm = params.get("utm_source");
  let source = "Direct";
  if (utm) source = utm;
  else if (document.referrer) {
    const ref = document.referrer.toLowerCase();
    if (ref.includes("instagram")) source = "Instagram";
    else if (ref.includes("whatsapp")) source = "WhatsApp";
    else if (ref.includes("youtube")) source = "YouTube";
    else if (ref.includes("google")) source = "Google Search";
    else source = "Referral";
  }
  sessionStorage.setItem("hom_source", source);
  return source;
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const method = (options.method || "GET").toUpperCase();
  if (method === "GET") {
    headers["Cache-Control"] = "no-cache";
    headers["Pragma"] = "no-cache";
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function trackEvent(
  event_type:
    | "page_view"
    | "product_view"
    | "category_view"
    | "add_to_cart"
    | "remove_from_cart"
    | "checkout_start"
    | "purchase"
    | "whatsapp_click"
    | "search",
  extra: {
    path?: string;
    product_id?: number;
    category_id?: number;
    metadata?: Record<string, unknown>;
  } = {}
) {
  if (typeof window === "undefined") return;
  const payload = {
    event_type,
    session_id: getSessionId(),
    path: extra.path || window.location.pathname,
    source: getTrafficSource(),
    product_id: extra.product_id,
    category_id: extra.category_id,
    metadata: extra.metadata,
  };
  fetch(`${API_BASE}/analytics/event`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {});
}
