"""Notification dispatchers for Twilio (SMS) and SendGrid (email).

Both providers are optional — if credentials aren't configured the send
functions log the message and return False so the rest of the app keeps
working in development.
"""
import os
import logging

log = logging.getLogger(__name__)


def _env(key):
    value = os.getenv(key)
    return value if value else None


def send_sms(to_number, body):
    sid = _env("TWILIO_ACCOUNT_SID")
    token = _env("TWILIO_AUTH_TOKEN")
    from_number = _env("TWILIO_FROM_NUMBER")
    if not (sid and token and from_number and to_number):
        log.info("[SMS skipped - not configured] to=%s body=%s", to_number, body)
        return False
    try:
        from twilio.rest import Client
        client = Client(sid, token)
        client.messages.create(to=to_number, from_=from_number, body=body)
        return True
    except Exception as e:
        log.warning("Twilio send failed: %s", e)
        return False


def send_email(to_email, subject, body):
    api_key = _env("SENDGRID_API_KEY")
    from_email = _env("SENDGRID_FROM_EMAIL")
    if not (api_key and from_email and to_email):
        log.info(
            "[Email skipped - not configured] to=%s subject=%s body=%s",
            to_email, subject, body,
        )
        return False
    try:
        from sendgrid import SendGridAPIClient
        from sendgrid.helpers.mail import Mail
        message = Mail(
            from_email=from_email,
            to_emails=to_email,
            subject=subject,
            plain_text_content=body,
        )
        SendGridAPIClient(api_key).send(message)
        return True
    except Exception as e:
        log.warning("SendGrid send failed: %s", e)
        return False


def notify_user(user, subject, body):
    """Dispatch a notification via the user's preferred channel."""
    channel = (user.notification_channel or "email").lower()
    if channel == "sms" and user.phone:
        return send_sms(user.phone, f"{subject}: {body}")
    return send_email(user.email, subject, body)
