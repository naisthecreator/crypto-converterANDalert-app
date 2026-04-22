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
        print("\n" + "=" * 60, flush=True)
        print("  [SMS NOTIFICATION]  (Twilio not configured — dev mode)", flush=True)
        print(f"  To:   {to_number}", flush=True)
        print(f"  Body: {body}", flush=True)
        print("=" * 60 + "\n", flush=True)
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
        print("\n" + "=" * 60, flush=True)
        print("  [EMAIL NOTIFICATION]  (SendGrid not configured — dev mode)", flush=True)
        print(f"  To:      {to_email}", flush=True)
        print(f"  Subject: {subject}", flush=True)
        print(f"  Body:    {body}", flush=True)
        print("=" * 60 + "\n", flush=True)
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
