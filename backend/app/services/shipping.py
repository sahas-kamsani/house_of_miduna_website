import re
import requests
from flask import current_app

# First-digit zone mapping for realistic India PIN-code serviceability fallback
ZONE_MAP = {
    "1": ("North India (Delhi/NCR, Punjab, Haryana, JK)", 120, 12, 15),
    "2": ("North India (UP, Uttarakhand)", 120, 12, 15),
    "3": ("West India (Rajasthan, Gujarat)", 110, 11, 14),
    "4": ("West India (Maharashtra, Goa, MP)", 99, 10, 13),
    "5": ("South India (Telangana, AP, Karnataka)", 79, 10, 12),
    "6": ("South India (Tamil Nadu, Kerala)", 89, 10, 13),
    "7": ("East India (WB, Odisha, Assam, NE)", 130, 12, 15),
    "8": ("East India (Bihar, Jharkhand)", 130, 12, 15),
    "9": ("Army Postal Service / Special Zone", 149, 13, 15),
}

FREE_SHIPPING_THRESHOLD = 3999.0


def _shiprocket_token():
    email = current_app.config.get("SHIPROCKET_EMAIL")
    password = current_app.config.get("SHIPROCKET_PASSWORD")
    if not email or not password:
        return None
    try:
        res = requests.post(
            "https://apiv2.shiprocket.in/v1/external/auth/login",
            json={"email": email, "password": password},
            timeout=6,
        )
        if res.ok:
            return res.json().get("token")
    except Exception:
        return None
    return None


def _get_shipping_settings() -> tuple[float, float]:
    """Reads customizable free shipping threshold & COD fee from CMS settings."""
    try:
        from app.services.content import get_site_content

        cfg = get_site_content()
        threshold = float(cfg.get("free_shipping_threshold", FREE_SHIPPING_THRESHOLD))
        cod_fee = float(cfg.get("cod_fee", 49))
        return max(0.0, threshold), max(0.0, cod_fee)
    except Exception:
        return FREE_SHIPPING_THRESHOLD, 49.0


def check_pincode_serviceability(pincode: str, subtotal: float = 0, cod: bool = False):
    free_threshold, base_cod_fee = _get_shipping_settings()
    clean = re.sub(r"\D", "", str(pincode or ""))
    if len(clean) != 6 or clean.startswith("0"):
        return {
            "serviceable": False,
            "pincode": clean,
            "message": "Please enter a valid 6-digit Indian PIN code.",
        }

    # Try live Shiprocket API when credentials are configured
    token = _shiprocket_token()
    if token:
        try:
            pickup = current_app.config.get("PICKUP_PINCODE", "500033")
            res = requests.get(
                "https://apiv2.shiprocket.in/v1/external/courier/serviceability/",
                params={
                    "pickup_postcode": pickup,
                    "delivery_postcode": clean,
                    "cod": 1 if cod else 0,
                    "weight": 0.6,
                },
                headers={"Authorization": f"Bearer {token}"},
                timeout=6,
            )
            if res.ok:
                couriers = (
                    res.json().get("data", {}).get("available_courier_companies") or []
                )
                if couriers:
                    best = sorted(couriers, key=lambda c: c.get("rate", 9999))[0]
                    raw_rate = float(best.get("rate", 99))
                    shipping_charge = 0 if subtotal >= free_threshold else round(raw_rate)
                    return {
                        "serviceable": True,
                        "pincode": clean,
                        "zone": f"{best.get('city', '')}, {best.get('state', '')}".strip(", ") or "India",
                        "courier_name": best.get("courier_name", "Delhivery / Blue Dart"),
                        "cod_available": True,
                        "shipping_charge": shipping_charge,
                        "cod_fee": base_cod_fee if cod else 0,
                        "free_shipping_threshold": free_threshold,
                        "eta_min_days": 10,
                        "eta_max_days": 15,
                        "estimated_delivery": "7–10 business days",
                        "mode": "shiprocket_live",
                    }
        except Exception as exc:
            current_app.logger.warning("Shiprocket pincode check failed for %s: %s", clean, exc)

    # Realistic India serviceability fallback (demo/dev mode)
    zone_name, base_fee, eta_min, eta_max = ZONE_MAP.get(
        clean[0], ("India Standard Zone", 99, 10, 15)
    )
    shipping_charge = 0 if subtotal >= free_threshold else base_fee
    # Note: we consistently display 10-15 days window per brand promise
    return {
        "serviceable": True,
        "pincode": clean,
        "zone": zone_name,
        "courier_name": "Shiprocket (Delhivery / Blue Dart / Xpressbees)",
        "cod_available": not clean.startswith("9"),
        "shipping_charge": shipping_charge,
        "cod_fee": base_cod_fee if cod else 0,
        "free_shipping_threshold": free_threshold,
        "eta_min_days": 10,
        "eta_max_days": 15,
        "estimated_delivery": f"7–10 days ({zone_name.split('(')[0].strip()})",
        "mode": "simulated",
    }
