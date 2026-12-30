from urllib.parse import quote
from flask import current_app


def build_whatsapp_url(message: str, phone: str | None = None) -> str:
    number = (phone or current_app.config.get("WHATSAPP_NUMBER", "919398062893")).lstrip("+").replace(" ", "")
    return f"https://api.whatsapp.com/send?phone={number}&text={quote(message)}"


def build_product_order_message(
    product_name: str,
    sku: str,
    price: float,
    size: str | None = None,
    color: str | None = None,
    is_preorder: bool = False,
    dispatch_date: str | None = None,
    product_url: str | None = None,
) -> str:
    lines = [
        "Hi House of Midhuna,",
        f"I would like to {'pre-order' if is_preorder else 'order / enquire about'}:",
        f"• Product: {product_name} ({sku})",
        f"• Price: ₹{int(round(price)):,}",
    ]
    if size:
        lines.append(f"• Size: {size}")
    if color:
        lines.append(f"• Colour: {color}")
    if is_preorder and dispatch_date:
        lines.append(f"• Est. Dispatch: {dispatch_date}")
    if product_url:
        lines.append(f"• Link: {product_url}")
    lines.append("Please confirm availability and delivery timeline. Thank you!")
    return "\n".join(lines)
