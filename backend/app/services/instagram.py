import re
import time
import requests
from flask import current_app
from app.models import InstagramPost

# 15-minute in-memory cache so we don't hit Meta API rate limits
_CACHE = {"timestamp": 0.0, "items": [], "error": None}
_CACHE_TTL_SECONDS = 900

_URL_RE = re.compile(
    r"https?://(?:www\.|m\.)?(?:instagram\.com|instagr\.am)/(?:[A-Za-z0-9._]+/)?(?:share/)?(reel|reels|p|tv)/([A-Za-z0-9_-]+)",
    re.IGNORECASE,
)


def parse_instagram_url(url: str):
    """Validates an Instagram Reel/Post/TV/Share URL and returns normalized metadata."""
    raw = (url or "").strip()
    if raw and not raw.startswith(("http://", "https://")):
        raw = "https://" + raw
    match = _URL_RE.search(raw)
    if not match:
        return None
    kind_raw, shortcode = match.group(1).lower(), match.group(2)
    if kind_raw in ("reel", "reels"):
        media_type = "reel"
        permalink = f"https://www.instagram.com/reel/{shortcode}/"
        embed_url = f"https://www.instagram.com/reel/{shortcode}/embed/"
    elif kind_raw == "tv":
        media_type = "video"
        permalink = f"https://www.instagram.com/tv/{shortcode}/"
        embed_url = f"https://www.instagram.com/tv/{shortcode}/embed/"
    else:
        media_type = "image"
        permalink = f"https://www.instagram.com/p/{shortcode}/"
        embed_url = f"https://www.instagram.com/p/{shortcode}/embed/"

    return {
        "shortcode": shortcode,
        "media_type": media_type,
        "permalink": permalink,
        "embed_url": embed_url,
    }


def fetch_instagram_graph_media(force: bool = False, limit: int = 12):
    """Fetches media & videos via Official Instagram API (Business/Creator token required)."""
    token = current_app.config.get("INSTAGRAM_ACCESS_TOKEN", "").strip()
    if not token:
        return [], "INSTAGRAM_ACCESS_TOKEN not configured."

    now = time.time()
    if not force and _CACHE["items"] and (now - _CACHE["timestamp"] < _CACHE_TTL_SECONDS):
        return _CACHE["items"], None

    version = current_app.config.get("INSTAGRAM_API_VERSION", "v21.0")
    user_id = current_app.config.get("INSTAGRAM_USER_ID", "me")
    endpoint = f"https://graph.instagram.com/{version}/{user_id}/media"
    params = {
        "fields": "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,media_product_type",
        "limit": limit,
        "access_token": token,
    }
    try:
        res = requests.get(endpoint, params=params, timeout=10)
        payload = res.json()
        if not res.ok or "error" in payload:
            msg = payload.get("error", {}).get("message", f"Instagram API HTTP {res.status_code}")
            _CACHE["error"] = msg
            return [], msg

        items = []
        for row in payload.get("data", []):
            raw_type = (row.get("media_type") or "IMAGE").upper()
            product_type = (row.get("media_product_type") or "").upper()
            is_video = raw_type == "VIDEO" or product_type == "REELS"
            media_url = row.get("media_url") or ""
            thumb = row.get("thumbnail_url") or (media_url if not is_video else "")
            permalink = row.get("permalink") or current_app.config["INSTAGRAM_URL"]
            parsed = parse_instagram_url(permalink)

            items.append(
                {
                    "id": str(row.get("id")),
                    "shortcode": parsed["shortcode"] if parsed else str(row.get("id")),
                    "media_type": "reel" if product_type == "REELS" else ("video" if is_video else "image"),
                    "is_video": is_video,
                    "video_url": media_url if is_video else None,
                    "image_url": thumb or "/images/saree-kanjeevaram.jpg",
                    "thumbnail_url": thumb or None,
                    "caption": row.get("caption") or "",
                    "permalink": permalink,
                    "embed_url": parsed["embed_url"] if parsed else None,
                    "timestamp": row.get("timestamp"),
                    "source": "graph_api",
                }
            )
        _CACHE["timestamp"] = now
        _CACHE["items"] = items
        _CACHE["error"] = None
        return items, None
    except Exception as exc:
        _CACHE["error"] = str(exc)
        return [], str(exc)


def get_combined_instagram_feed():
    handle = current_app.config["INSTAGRAM_HANDLE"]
    profile_url = current_app.config["INSTAGRAM_URL"]
    profile_embed_url = f"https://www.instagram.com/{handle}/embed"
    token_configured = bool(current_app.config.get("INSTAGRAM_ACCESS_TOKEN"))

    # 1. Official Graph API when token is configured
    if token_configured:
        api_items, err = fetch_instagram_graph_media(force=False, limit=12)
        if api_items:
            videos = [i for i in api_items if i.get("is_video")]
            return {
                "handle": f"@{handle}",
                "profile_url": profile_url,
                "profile_embed_url": profile_embed_url,
                "mode": "graph_api_live",
                "token_configured": True,
                "api_error": None,
                "videos": videos,
                "posts": api_items,
            }
    else:
        err = None

    # 2. Admin-saved real Instagram Reel/Post embeds
    saved_rows = (
        InstagramPost.query.filter_by(is_active=True)
        .order_by(InstagramPost.display_order.asc(), InstagramPost.created_at.desc())
        .all()
    )
    if saved_rows:
        saved = [r.to_dict() for r in saved_rows]
        videos = [i for i in saved if i.get("is_video")]
        return {
            "handle": f"@{handle}",
            "profile_url": profile_url,
            "profile_embed_url": profile_embed_url,
            "mode": "manual_embeds",
            "token_configured": token_configured,
            "api_error": err,
            "videos": videos,
            "posts": saved,
        }

    # 3. Curated preview fallback using real House of Midhuna photography
    preview = [
        {
            "id": "ig-1",
            "image_url": "/images/hom-red-lotus-front.jpg",
            "caption": "Vermilion Red Lotus Paithani-border pleated frock — festive heritage with effortless grace. #HouseOfMidhuna",
            "permalink": profile_url,
            "media_type": "image",
            "is_video": False,
            "likes": 482,
            "source": "preview",
        },
        {
            "id": "ig-2",
            "image_url": "/images/hom-forest-lotus-front.jpg",
            "caption": "Forest Green Lotus silk frock with woven peacock Paithani border.",
            "permalink": profile_url,
            "media_type": "image",
            "is_video": False,
            "likes": 529,
            "source": "preview",
        },
        {
            "id": "ig-3",
            "image_url": "/images/hom-lime-gather-front.jpg",
            "caption": "Sunlit Lime Yellow embroidered gathered midi dress — airy daily luxe.",
            "permalink": profile_url,
            "media_type": "image",
            "is_video": False,
            "likes": 367,
            "source": "preview",
        },
        {
            "id": "ig-4",
            "image_url": "/images/hom-leaf-gather-front.jpg",
            "caption": "Leaf Green floral-yoke pleated dress crafted for effortless comfort & poise.",
            "permalink": profile_url,
            "media_type": "image",
            "is_video": False,
            "likes": 614,
            "source": "preview",
        },
        {
            "id": "ig-5",
            "image_url": "/images/hom-red-lotus-back.jpg",
            "caption": "Tailored tie-back detailing & embroidered lotus motifs from behind.",
            "permalink": profile_url,
            "media_type": "image",
            "is_video": False,
            "likes": 318,
            "source": "preview",
        },
        {
            "id": "ig-6",
            "image_url": "/images/hom-forest-lotus-flare.jpg",
            "caption": "Graceful flare & artisanal border — Dress Your Confidence.",
            "permalink": profile_url,
            "media_type": "image",
            "is_video": False,
            "likes": 441,
            "source": "preview",
        },
    ]
    return {
        "handle": f"@{handle}",
        "profile_url": profile_url,
        "profile_embed_url": profile_embed_url,
        "mode": "curated_preview",
        "token_configured": token_configured,
        "api_error": err,
        "videos": [],
        "posts": preview,
    }
