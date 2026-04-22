"""API routes for the Crypto Converter & Alert App."""
import os
import re
import secrets
from datetime import datetime, timedelta, timezone

from flask import Blueprint, request, jsonify, current_app
from flask_cors import CORS
from flask_jwt_extended import (
    create_access_token,
    jwt_required,
    get_jwt_identity,
)
from sqlalchemy import select

from api.models import db, User, Alert, Conversion, PasswordResetToken
from api.utils import APIException
from api.services import coingecko, notifications

api = Blueprint("api", __name__)
CORS(api)

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PASSWORD_MIN_LEN = 6


def _get_bcrypt():
    bcrypt = current_app.extensions.get("bcrypt")
    if bcrypt is None:
        raise APIException("Server misconfigured: bcrypt not initialized", 500)
    return bcrypt


def _current_user():
    user_id = get_jwt_identity()
    if user_id is None:
        raise APIException("Not authenticated", 401)
    user = db.session.get(User, int(user_id))
    if user is None or not user.is_active:
        raise APIException("User not found or inactive", 401)
    return user


def _json():
    return request.get_json(silent=True) or {}


# Health / sanity
@api.route("/hello", methods=["GET"])
def handle_hello():
    return jsonify({"message": "Crypto Converter & Alert API is running"}), 200


# ---- Auth --------------------------------------------------------------
@api.route("/signup", methods=["POST"])
def signup():
    body = _json()
    email = (body.get("email") or "").strip().lower()
    password = body.get("password") or ""
    phone = (body.get("phone") or "").strip() or None
    channel = (body.get("notification_channel") or "email").lower()

    if not EMAIL_RE.match(email):
        raise APIException("Invalid email", 400)
    if len(password) < PASSWORD_MIN_LEN:
        raise APIException(
            f"Password must be at least {PASSWORD_MIN_LEN} characters", 400
        )
    if channel not in ("email", "sms"):
        raise APIException("notification_channel must be 'email' or 'sms'", 400)
    if channel == "sms" and not phone:
        raise APIException("phone is required when notification_channel is 'sms'", 400)

    if db.session.scalar(select(User).where(User.email == email)):
        raise APIException("Email already registered", 409)

    bcrypt = _get_bcrypt()
    user = User(
        email=email,
        password_hash=bcrypt.generate_password_hash(password).decode("utf-8"),
        phone=phone,
        notification_channel=channel,
        is_active=True,
    )
    db.session.add(user)
    db.session.commit()

    token = create_access_token(identity=str(user.id))
    return jsonify({"token": token, "user": user.serialize()}), 201


@api.route("/login", methods=["POST"])
def login():
    body = _json()
    email = (body.get("email") or "").strip().lower()
    password = body.get("password") or ""
    user = db.session.scalar(select(User).where(User.email == email))
    bcrypt = _get_bcrypt()
    if user is None or not bcrypt.check_password_hash(user.password_hash, password):
        raise APIException("Invalid credentials", 401)
    if not user.is_active:
        raise APIException("Account is inactive", 403)
    token = create_access_token(identity=str(user.id))
    return jsonify({"token": token, "user": user.serialize()}), 200


@api.route("/me", methods=["GET"])
@jwt_required()
def me():
    return jsonify(_current_user().serialize()), 200


@api.route("/me", methods=["PUT"])
@jwt_required()
def update_me():
    user = _current_user()
    body = _json()
    phone = body.get("phone")
    channel = body.get("notification_channel")
    if phone is not None:
        user.phone = phone.strip() or None
    if channel is not None:
        channel = channel.lower()
        if channel not in ("email", "sms"):
            raise APIException("notification_channel must be 'email' or 'sms'", 400)
        if channel == "sms" and not user.phone:
            raise APIException("phone is required before enabling SMS", 400)
        user.notification_channel = channel
    db.session.commit()
    return jsonify(user.serialize()), 200


# ---- Password reset ----------------------------------------------------
@api.route("/password-reset/request", methods=["POST"])
def request_password_reset():
    body = _json()
    email = (body.get("email") or "").strip().lower()
    user = db.session.scalar(select(User).where(User.email == email))
    # Always respond 200 so we don't leak which emails exist.
    if user is not None:
        token = secrets.token_urlsafe(32)
        entry = PasswordResetToken(
            user_id=user.id,
            token=token,
            expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
        )
        db.session.add(entry)
        db.session.commit()
        frontend_url = os.getenv("FRONTEND_URL", "http://localhost:3000")
        reset_link = f"{frontend_url}/reset-password?token={token}"
        notifications.send_email(
            user.email,
            "Reset your Crypto Alerts password",
            (
                "We received a request to reset your password. "
                f"Click the link below to choose a new one (valid for 1 hour):\n\n{reset_link}\n\n"
                "If you didn't request this, you can safely ignore this email."
            ),
        )
    return jsonify({"message": "If that email exists, a reset link has been sent."}), 200


@api.route("/password-reset/confirm", methods=["POST"])
def confirm_password_reset():
    body = _json()
    token = body.get("token") or ""
    new_password = body.get("password") or ""
    if len(new_password) < PASSWORD_MIN_LEN:
        raise APIException(
            f"Password must be at least {PASSWORD_MIN_LEN} characters", 400
        )
    entry = db.session.scalar(
        select(PasswordResetToken).where(PasswordResetToken.token == token)
    )
    if entry is None or entry.used:
        raise APIException("Invalid or already used token", 400)
    expires_at = entry.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > expires_at:
        raise APIException("Token has expired", 400)

    user = db.session.get(User, entry.user_id)
    if user is None:
        raise APIException("User not found", 404)
    bcrypt = _get_bcrypt()
    user.password_hash = bcrypt.generate_password_hash(new_password).decode("utf-8")
    entry.used = True
    db.session.commit()
    return jsonify({"message": "Password updated"}), 200


# ---- Coins / market data (proxy to CoinGecko) --------------------------
@api.route("/coins", methods=["GET"])
def list_coins():
    vs = request.args.get("vs_currency", "usd")
    per_page = int(request.args.get("per_page", 50))
    page = int(request.args.get("page", 1))
    return jsonify(coingecko.list_markets(vs_currency=vs, per_page=per_page, page=page)), 200


@api.route("/price", methods=["GET"])
def price():
    coin_id = request.args.get("coin_id")
    vs = request.args.get("vs_currency", "usd")
    if not coin_id:
        raise APIException("coin_id is required", 400)
    value = coingecko.get_price(coin_id, vs_currency=vs)
    if value is None:
        raise APIException("Price unavailable", 502)
    return jsonify({"coin_id": coin_id, "vs_currency": vs, "price": value}), 200


@api.route("/history/<coin_id>", methods=["GET"])
def history(coin_id):
    vs = request.args.get("vs_currency", "usd")
    days = int(request.args.get("days", 7))
    return jsonify(coingecko.get_market_chart(coin_id, vs_currency=vs, days=days)), 200


# ---- Converter (CRUD on conversion history) ----------------------------
@api.route("/convert", methods=["POST"])
@jwt_required()
def convert():
    user = _current_user()
    body = _json()
    from_coin = (body.get("from_coin") or "").strip().lower()
    to_currency = (body.get("to_currency") or "").strip().lower()
    try:
        amount = float(body.get("amount"))
    except (TypeError, ValueError):
        raise APIException("amount must be a number", 400)
    if amount <= 0:
        raise APIException("amount must be greater than 0", 400)
    if not from_coin or not to_currency:
        raise APIException("from_coin and to_currency are required", 400)

    rate = coingecko.get_price(from_coin, vs_currency=to_currency)
    if rate is None:
        raise APIException("Price unavailable for this pair", 502)
    result = amount * rate

    conversion = Conversion(
        user_id=user.id,
        from_coin=from_coin,
        to_currency=to_currency,
        amount=amount,
        rate=rate,
        result=result,
    )
    db.session.add(conversion)
    db.session.commit()
    return jsonify(conversion.serialize()), 201


@api.route("/conversions", methods=["GET"])
@jwt_required()
def list_conversions():
    user = _current_user()
    items = (
        Conversion.query
        .filter_by(user_id=user.id)
        .order_by(Conversion.created_at.desc())
        .limit(100)
        .all()
    )
    return jsonify([c.serialize() for c in items]), 200


@api.route("/conversions/<int:conversion_id>", methods=["DELETE"])
@jwt_required()
def delete_conversion(conversion_id):
    user = _current_user()
    item = db.session.get(Conversion, conversion_id)
    if item is None or item.user_id != user.id:
        raise APIException("Conversion not found", 404)
    db.session.delete(item)
    db.session.commit()
    return jsonify({"message": "Conversion deleted"}), 200


# ---- Alerts CRUD -------------------------------------------------------
def _validate_alert_payload(body, partial=False):
    out = {}
    required = ["coin_id", "target_price", "direction"]
    if not partial:
        for key in required:
            if body.get(key) in (None, ""):
                raise APIException(f"{key} is required", 400)

    if "coin_id" in body and body["coin_id"] is not None:
        out["coin_id"] = str(body["coin_id"]).strip().lower()
    if "coin_symbol" in body and body["coin_symbol"] is not None:
        out["coin_symbol"] = str(body["coin_symbol"]).strip().upper()
    if "vs_currency" in body and body["vs_currency"] is not None:
        out["vs_currency"] = str(body["vs_currency"]).strip().lower()
    if "target_price" in body and body["target_price"] is not None:
        try:
            out["target_price"] = float(body["target_price"])
        except (TypeError, ValueError):
            raise APIException("target_price must be a number", 400)
        if out["target_price"] <= 0:
            raise APIException("target_price must be greater than 0", 400)
    if "direction" in body and body["direction"] is not None:
        direction = str(body["direction"]).strip().lower()
        if direction not in ("above", "below"):
            raise APIException("direction must be 'above' or 'below'", 400)
        out["direction"] = direction
    if "is_active" in body and body["is_active"] is not None:
        out["is_active"] = bool(body["is_active"])
    return out


@api.route("/alerts", methods=["GET"])
@jwt_required()
def list_alerts():
    user = _current_user()
    items = (
        Alert.query
        .filter_by(user_id=user.id)
        .order_by(Alert.created_at.desc())
        .all()
    )
    return jsonify([a.serialize() for a in items]), 200


@api.route("/alerts", methods=["POST"])
@jwt_required()
def create_alert():
    user = _current_user()
    data = _validate_alert_payload(_json())
    alert = Alert(
        user_id=user.id,
        coin_id=data["coin_id"],
        coin_symbol=data.get("coin_symbol"),
        vs_currency=data.get("vs_currency", "usd"),
        target_price=data["target_price"],
        direction=data["direction"],
        is_active=data.get("is_active", True),
    )
    db.session.add(alert)
    db.session.commit()
    return jsonify(alert.serialize()), 201


@api.route("/alerts/<int:alert_id>", methods=["GET"])
@jwt_required()
def get_alert(alert_id):
    user = _current_user()
    alert = db.session.get(Alert, alert_id)
    if alert is None or alert.user_id != user.id:
        raise APIException("Alert not found", 404)
    return jsonify(alert.serialize()), 200


@api.route("/alerts/<int:alert_id>", methods=["PUT"])
@jwt_required()
def update_alert(alert_id):
    user = _current_user()
    alert = db.session.get(Alert, alert_id)
    if alert is None or alert.user_id != user.id:
        raise APIException("Alert not found", 404)
    data = _validate_alert_payload(_json(), partial=True)
    for key, value in data.items():
        setattr(alert, key, value)
    db.session.commit()
    return jsonify(alert.serialize()), 200


@api.route("/alerts/<int:alert_id>", methods=["DELETE"])
@jwt_required()
def delete_alert(alert_id):
    user = _current_user()
    alert = db.session.get(Alert, alert_id)
    if alert is None or alert.user_id != user.id:
        raise APIException("Alert not found", 404)
    db.session.delete(alert)
    db.session.commit()
    return jsonify({"message": "Alert deleted"}), 200


@api.route("/alerts/<int:alert_id>/test", methods=["POST"])
@jwt_required()
def test_alert(alert_id):
    user = _current_user()
    alert = db.session.get(Alert, alert_id)
    if alert is None or alert.user_id != user.id:
        raise APIException("Alert not found", 404)
    subject = f"Price alert (TEST): {alert.coin_id.upper()} {alert.direction} {alert.target_price} {alert.vs_currency.upper()}"
    body = f"This is a test notification for your alert on {alert.coin_id}."
    notifications.notify_user(user, subject, body)
    return jsonify({"message": "Test notification sent"}), 200
