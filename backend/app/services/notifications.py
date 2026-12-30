import smtplib
from email.message import EmailMessage
from flask import current_app
from app.extensions import db
from app.models import NotificationLog


def send_notification(
    channel: str,
    recipient: str,
    subject: str,
    body: str,
    related_order_number: str | None = None,
):
    status = "logged"
    if channel == "email" and current_app.config.get("SMTP_HOST") and recipient:
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = current_app.config["SMTP_FROM"]
            msg["To"] = recipient
            msg.set_content(body)
            with smtplib.SMTP(
                current_app.config["SMTP_HOST"], current_app.config["SMTP_PORT"], timeout=8
            ) as smtp:
                smtp.starttls()
                if current_app.config.get("SMTP_USER"):
                    smtp.login(
                        current_app.config["SMTP_USER"],
                        current_app.config["SMTP_PASSWORD"],
                    )
                smtp.send_message(msg)
            status = "sent"
        except Exception:
            status = "failed_logged"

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
