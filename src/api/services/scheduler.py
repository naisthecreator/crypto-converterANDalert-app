"""Background scheduler that polls CoinGecko and fires price alerts."""
import os
import logging
from datetime import datetime, timezone
from apscheduler.schedulers.background import BackgroundScheduler

from api.models import db, Alert
from api.services import coingecko, notifications

log = logging.getLogger(__name__)

_scheduler = None


def _group_by_currency(alerts):
    grouped = {}
    for alert in alerts:
        grouped.setdefault(alert.vs_currency, []).append(alert)
    return grouped


def check_alerts(app):
    """Run one pass over all active alerts and fire the ones that hit."""
    with app.app_context():
        active_alerts = Alert.query.filter_by(is_active=True).all()
        if not active_alerts:
            return

        for vs_currency, alerts in _group_by_currency(active_alerts).items():
            coin_ids = list({a.coin_id for a in alerts})
            prices = coingecko.get_prices(coin_ids, vs_currency=vs_currency)

            for alert in alerts:
                price = prices.get(alert.coin_id)
                if price is None:
                    continue
                alert.last_price = price

                triggered = (
                    (alert.direction == "above" and price >= alert.target_price)
                    or (alert.direction == "below" and price <= alert.target_price)
                )
                if not triggered:
                    continue

                alert.triggered_at = datetime.now(timezone.utc)
                alert.is_active = False

                subject = f"Price alert: {alert.coin_id.upper()} is {alert.direction} {alert.target_price} {alert.vs_currency.upper()}"
                body = (
                    f"Your alert for {alert.coin_id} has triggered. "
                    f"Current price: {price} {alert.vs_currency.upper()}."
                )
                try:
                    notifications.notify_user(alert.user, subject, body)
                except Exception as e:
                    log.warning("Notification failed for alert %s: %s", alert.id, e)

            db.session.commit()


def start_scheduler(app):
    """Start the background scheduler. Idempotent."""
    global _scheduler
    if os.getenv("ENABLE_SCHEDULER", "1") != "1":
        log.info("Scheduler disabled via ENABLE_SCHEDULER=0")
        return None
    if _scheduler is not None:
        return _scheduler

    interval = int(os.getenv("ALERT_CHECK_INTERVAL_MINUTES", "5"))
    _scheduler = BackgroundScheduler(daemon=True)
    _scheduler.add_job(
        lambda: check_alerts(app),
        "interval",
        minutes=interval,
        id="check_alerts",
        replace_existing=True,
        next_run_time=datetime.now(timezone.utc),
    )
    _scheduler.start()
    log.info("Alert scheduler started (every %s minutes)", interval)
    return _scheduler
