export const WHATSAPP_NUMBER = "919398062893";
export const INSTAGRAM_URL = "https://www.instagram.com/wardrobewins_3107/";
export const YOUTUBE_URL = "https://www.youtube.com/@Varshithagoud3107";
export const SUPPORT_EMAIL = "varshitha@houseofmidhuna.com";

export function formatINR(amount: number | undefined | null): string {
  const safe = Number(amount || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatDate(iso?: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function buildWhatsAppLink(message: string): string {
  return `https://api.whatsapp.com/send?phone=${WHATSAPP_NUMBER}&text=${encodeURIComponent(message)}`;
}

export function statusLabel(status: string): string {
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function statusBadgeClass(status: string): string {
  switch (status) {
    case "delivered":
    case "paid":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "dispatched":
    case "confirmed":
      return "bg-sky-50 text-sky-800 border-sky-200";
    case "preorder_waiting":
    case "partial":
    case "processing":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "cancelled":
    case "refunded":
    case "partially_refunded":
      return "bg-rose-50 text-rose-800 border-rose-200";
    default:
      return "bg-stone-100 text-stone-700 border-stone-200";
  }
}
