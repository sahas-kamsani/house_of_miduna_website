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


def _delhivery_base_url() -> str:
    env = (current_app.config.get("DELHIVERY_ENV") or "production").strip().lower()
    if env in ("staging", "sandbox", "test"):
        return "https://staging-express.delhivery.com"
    return "https://track.delhivery.com"


def _delhivery_headers() -> dict[str, str] | None:
    token = (current_app.config.get("DELHIVERY_API_TOKEN") or "").strip()
    if not token:
        return None
    return {
        "Authorization": f"Token {token}",
        "Accept": "application/json",
    }


def delhivery_tracking_url(awb: str) -> str:
    clean = str(awb or "").strip()
    return f"https://www.delhivery.com/track/package/{clean}" if clean else ""


def map_delhivery_status(raw_status: str) -> str | None:
    """Maps Delhivery shipment status strings to internal order lifecycle statuses."""
    s = (raw_status or "").strip().lower()
    if not s:
        return None
    if "delivered" in s and "not" not in s and "undelivered" not in s:
        return "delivered"
    if any(k in s for k in ("rto", "returned")):
        return "refunded"
    if any(k in s for k in ("in transit", "dispatched", "out for delivery", "pending", "picked")):
        return "dispatched"
    if "manifest" in s:
        return "processing"
    return None


def track_delhivery_shipment(awb: str | None = None, ref_id: str | None = None) -> dict | None:
    """Fetches live tracking & chronological scan history from Delhivery."""
    headers = _delhivery_headers()
    if not headers:
        return None
    clean_awb = (awb or "").strip()
    clean_ref = (ref_id or "").strip()
    if not clean_awb and not clean_ref:
        return None

    params = {"waybill": clean_awb} if clean_awb else {"ref_ids": clean_ref}
    try:
        res = requests.get(
            f"{_delhivery_base_url()}/api/v1/packages/json/",
            params=params,
            headers=headers,
            timeout=8,
        )
        if not res.ok:
            current_app.logger.warning(
                "Delhivery tracking HTTP %s for %s: %s",
                res.status_code,
                clean_awb or clean_ref,
                res.text[:200],
            )
            return None
        payload = res.json() if res.content else {}
        shipments = payload.get("ShipmentData") or []
        if not shipments:
            return None
        shipment = (shipments[0] or {}).get("Shipment") or {}
        if not shipment:
            return None

        status_obj = shipment.get("Status") or {}
        raw_status = status_obj.get("Status") or ""
        scans_raw = shipment.get("Scans") or []
        scans = []
        for entry in scans_raw:
            detail = (entry or {}).get("ScanDetail") or {}
            if not detail:
                continue
            scans.append(
                {
                    "status": detail.get("Scan") or detail.get("StatusType") or "",
                    "location": detail.get("ScannedLocation") or "",
                    "instructions": detail.get("Instructions") or "",
                    "timestamp": detail.get("ScanDateTime") or "",
                }
            )
        # Most recent scan first
        scans.reverse()

        resolved_awb = str(shipment.get("AWB") or clean_awb).strip()
        return {
            "provider": "delhivery",
            "awb": resolved_awb,
            "tracking_url": delhivery_tracking_url(resolved_awb),
            "current_status": raw_status,
            "mapped_order_status": map_delhivery_status(raw_status),
            "location": status_obj.get("StatusLocation") or "",
            "instructions": status_obj.get("Instructions") or "",
            "status_time": status_obj.get("StatusDateTime") or "",
            "expected_delivery": shipment.get("ExpectedDeliveryDate") or shipment.get("PromisedDeliveryDate") or "",
            "origin": shipment.get("Origin") or "",
            "destination": shipment.get("Destination") or "",
            "scans": scans,
        }
    except Exception as exc:
        current_app.logger.warning(
            "Delhivery tracking failed for %s: %s", clean_awb or clean_ref, exc
        )
        return None


def _check_delhivery_pincode(clean: str, subtotal: float, free_threshold: float, base_cod_fee: float, cod: bool):
    headers = _delhivery_headers()
    if not headers:
        return None
    try:
        res = requests.get(
            f"{_delhivery_base_url()}/c/api/pin-codes/json/",
            params={"filter_codes": clean},
            headers=headers,
            timeout=6,
        )
        if not res.ok:
            return None
        codes = (res.json() or {}).get("delivery_codes") or []
        if not codes:
            return {
                "serviceable": False,
                "pincode": clean,
                "message": "Sorry, Delhivery does not currently deliver to this PIN code.",
                "mode": "delhivery_live",
            }
        postal = (codes[0] or {}).get("postal_code") or {}
        if str(postal.get("remarks") or "").strip().lower() == "embargo":
            return {
                "serviceable": False,
                "pincode": clean,
                "message": "Delivery is temporarily restricted (embargo) for this PIN code.",
                "mode": "delhivery_live",
            }
        zone_name, base_fee, _, _ = ZONE_MAP.get(clean[0], ("India Standard Zone", 99, 7, 10))
        shipping_charge = 0 if subtotal >= free_threshold else base_fee
        city = (postal.get("city") or "").strip()
        state = (postal.get("state_code") or "").strip()
        cod_ok = str(postal.get("cod") or "").upper() == "Y"
        return {
            "serviceable": True,
            "pincode": clean,
            "zone": f"{city}, {state}".strip(", ") or zone_name,
            "courier_name": "Delhivery",
            "cod_available": cod_ok,
            "shipping_charge": shipping_charge,
            "cod_fee": base_cod_fee if (cod and cod_ok) else 0,
            "free_shipping_threshold": free_threshold,
            "eta_min_days": 7,
            "eta_max_days": 10,
            "estimated_delivery": f"7–10 days ({city or zone_name.split('(')[0].strip()})",
            "mode": "delhivery_live",
        }
    except Exception as exc:
        current_app.logger.warning("Delhivery pincode check failed for %s: %s", clean, exc)
        return None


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

    # Try live Delhivery PIN-code serviceability when token is configured
    delhivery_result = _check_delhivery_pincode(clean, subtotal, free_threshold, base_cod_fee, cod)
    if delhivery_result is not None:
        return delhivery_result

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
