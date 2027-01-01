export const WHATSAPP_NUMBER = "919398062893";
export const INSTAGRAM_URL = "https://www.instagram.com/wardrobewins_3107/";
export const YOUTUBE_URL = "https://www.youtube.com/@Varshithagoud3107";
export const SUPPORT_EMAIL = "houseofmidhuna@gmail.com";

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

const NAMED_COLORS: Array<[string, [number, number, number]]> = [
  ["Wine", [121, 21, 42]],
  ["Maroon", [128, 0, 0]],
  ["Burgundy", [92, 18, 38]],
  ["Crimson", [190, 18, 60]],
  ["Red", [220, 38, 38]],
  ["Rust", [183, 65, 14]],
  ["Terracotta", [204, 102, 71]],
  ["Orange", [234, 88, 12]],
  ["Coral", [244, 114, 94]],
  ["Peach", [251, 188, 152]],
  ["Blush Pink", [244, 194, 194]],
  ["Rose Pink", [219, 112, 147]],
  ["Rani Pink", [219, 39, 119]],
  ["Magenta", [192, 38, 120]],
  ["Plum", [112, 26, 87]],
  ["Purple", [126, 34, 206]],
  ["Lilac", [192, 132, 252]],
  ["Lavender", [196, 181, 253]],
  ["Indigo", [55, 48, 163]],
  ["Navy Blue", [23, 37, 84]],
  ["Royal Blue", [30, 64, 175]],
  ["Peacock Blue", [0, 95, 115]],
  ["Teal", [13, 148, 136]],
  ["Turquoise", [45, 212, 191]],
  ["Sky Blue", [56, 189, 248]],
  ["Powder Blue", [186, 230, 253]],
  ["Mint Green", [52, 211, 153]],
  ["Sea Green", [16, 185, 129]],
  ["Emerald Green", [5, 150, 105]],
  ["Parrot Green", [101, 190, 40]],
  ["Lime Green", [132, 204, 22]],
  ["Forest Green", [20, 83, 45]],
  ["Bottle Green", [9, 47, 25]],
  ["Sage Green", [132, 169, 140]],
  ["Olive Green", [107, 112, 46]],
  ["Mustard Yellow", [202, 138, 4]],
  ["Gold", [212, 175, 55]],
  ["Yellow", [250, 204, 21]],
  ["Lemon Yellow", [254, 240, 138]],
  ["Champagne", [247, 231, 206]],
  ["Ivory", [255, 250, 240]],
  ["Cream", [245, 238, 220]],
  ["Beige", [216, 196, 168]],
  ["Brown", [120, 72, 42]],
  ["Chocolate", [74, 42, 24]],
  ["White", [255, 255, 255]],
  ["Silver", [192, 192, 192]],
  ["Grey", [128, 128, 128]],
  ["Charcoal", [55, 65, 81]],
  ["Black", [17, 17, 17]],
];

export function nearestColorName(hex: string): string {
  const clean = (hex || "").trim().replace("#", "");
  if (clean.length !== 6) return "Custom";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return "Custom";

  let bestName = "Custom";
  let bestDist = Infinity;
  for (const [name, [cr, cg, cb]] of NAMED_COLORS) {
    const dr = r - cr;
    const dg = g - cg;
    const db = b - cb;
    const dist = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
    if (dist < bestDist) {
      bestDist = dist;
      bestName = name;
    }
  }
  return bestName;
}
