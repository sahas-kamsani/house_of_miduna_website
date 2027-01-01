import json
import smtplib
import urllib.error
import urllib.request
from email.message import EmailMessage
from flask import current_app
from app.extensions import db
from app.models import NotificationLog


def _send_via_resend(api_key: str, sender: str, recipient: str, subject: str, body: str) -> None:
    payload = json.dumps(
        {
            "from": sender,
            "to": [recipient],
            "subject": subject,
            "text": body,
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        "https://api.resend.com/emails",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "HouseOfMidhuna/1.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            if resp.status < 200 or resp.status >= 300:
                raise RuntimeError(f"Resend returned HTTP {resp.status}")
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:300]
        raise RuntimeError(f"Resend HTTP {exc.code}: {detail}") from exc


def send_notification(
    channel: str,
    recipient: str,
    subject: str,
    body: str,
    related_order_number: str | None = None,
):
    status = "logged"
    if channel == "email":
        resend_key = (current_app.config.get("RESEND_API_KEY") or "").strip()
        host = (current_app.config.get("SMTP_HOST") or "").strip()
        port = int(current_app.config.get("SMTP_PORT") or 587)
        if not recipient:
            current_app.logger.warning("Email skipped because recipient is empty (subject=%s).", subject)
        elif resend_key:
            sender = (
                (current_app.config.get("RESEND_FROM") or "").strip()
                or current_app.config.get("SMTP_FROM")
                or "House of Midhuna <onboarding@resend.dev>"
            )
            try:
                _send_via_resend(resend_key, sender, recipient, subject, body)
                status = "sent"
                current_app.logger.warning(
                    "Email sent via Resend to %s (from=%s, subject=%s)",
                    recipient,
                    sender,
                    subject,
                )
            except Exception as exc:
                status = "failed_logged"
                current_app.logger.exception(
                    "Resend send failed for %s (from=%s): %s",
                    recipient,
                    sender,
                    exc,
                )
        elif not host:
            current_app.logger.warning(
                "Neither RESEND_API_KEY nor SMTP_HOST is configured; email to %s (subject=%s) was logged only.",
                recipient,
                subject,
            )
        else:
            try:
                msg = EmailMessage()
                msg["Subject"] = subject
                msg["From"] = current_app.config["SMTP_FROM"]
                msg["To"] = recipient
                msg.set_content(body)
                if port == 465:
                    with smtplib.SMTP_SSL(host, port, timeout=10) as smtp:
                        if current_app.config.get("SMTP_USER"):
                            smtp.login(
                                current_app.config["SMTP_USER"],
                                current_app.config["SMTP_PASSWORD"],
                            )
                        smtp.send_message(msg)
                else:
                    with smtplib.SMTP(host, port, timeout=10) as smtp:
                        smtp.starttls()
                        if current_app.config.get("SMTP_USER"):
                            smtp.login(
                                current_app.config["SMTP_USER"],
                                current_app.config["SMTP_PASSWORD"],
                            )
                        smtp.send_message(msg)
                status = "sent"
                current_app.logger.warning(
                    "Email sent to %s (host=%s, port=%s, subject=%s)",
                    recipient,
                    host,
                    port,
                    subject,
                )
            except Exception as exc:
                status = "failed_logged"
                current_app.logger.exception(
                    "SMTP send failed for %s (host=%s, port=%s): %s",
                    recipient,
                    host,
                    port,
                    exc,
                )

    entry = NotificationLog(
        channel=channel,
        recipient=recipient or "n/a",
        subject=subject,
        body=body,
        related_order_number=related_order_number,
        status=status,
    )
    db.session.add(entry)
    db.session.commit()
    return entry
