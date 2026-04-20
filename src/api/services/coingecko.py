"""Thin wrapper around the public CoinGecko API.

Docs: https://www.coingecko.com/en/api/documentation

Only a handful of endpoints are used:
  - /coins/markets         -> list of coins with market data (used for the coin picker)
  - /simple/price          -> quick price lookups (conversions and alert polling)
  - /coins/{id}/market_chart -> historical price data (used for the charts page)
"""
import time
import logging
import requests

log = logging.getLogger(__name__)

BASE_URL = "https://api.coingecko.com/api/v3"
DEFAULT_TIMEOUT = 10

# Very small in-memory cache so we don't hammer CoinGecko and hit their
# public rate limit. CoinGecko is fine for small personal projects.
_CACHE = {}
_CACHE_TTL_SECONDS = 60


def _cache_get(key):
    entry = _CACHE.get(key)
    if entry is None:
        return None
    value, expires_at = entry
    if time.time() > expires_at:
        _CACHE.pop(key, None)
        return None
    return value


def _cache_set(key, value, ttl=_CACHE_TTL_SECONDS):
    _CACHE[key] = (value, time.time() + ttl)


def _get(path, params=None, cache_ttl=_CACHE_TTL_SECONDS):
    cache_key = f"{path}?{sorted((params or {}).items())}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached
    try:
        resp = requests.get(
            f"{BASE_URL}{path}", params=params, timeout=DEFAULT_TIMEOUT
        )
        resp.raise_for_status()
        data = resp.json()
        _cache_set(cache_key, data, cache_ttl)
        return data
    except requests.RequestException as e:
        log.warning("CoinGecko request failed: %s", e)
        return None


def list_markets(vs_currency="usd", per_page=50, page=1):
    """Return the top coins by market cap with market data."""
    data = _get(
        "/coins/markets",
        params={
            "vs_currency": vs_currency,
            "order": "market_cap_desc",
            "per_page": per_page,
            "page": page,
            "sparkline": "false",
        },
    )
    return data or []


def get_price(coin_id, vs_currency="usd"):
    """Return a single price for a coin in a target currency, or None."""
    data = _get(
        "/simple/price",
        params={"ids": coin_id, "vs_currencies": vs_currency},
        cache_ttl=30,
    )
    if not data:
        return None
    return data.get(coin_id, {}).get(vs_currency)


def get_prices(coin_ids, vs_currency="usd"):
    """Return a dict of {coin_id: price} for the given ids."""
    if not coin_ids:
        return {}
    ids_param = ",".join(sorted(set(coin_ids)))
    data = _get(
        "/simple/price",
        params={"ids": ids_param, "vs_currencies": vs_currency},
        cache_ttl=30,
    )
    if not data:
        return {}
    return {cid: data.get(cid, {}).get(vs_currency) for cid in coin_ids}


def get_market_chart(coin_id, vs_currency="usd", days=7):
    """Return historical price/volume data for a coin over `days` days."""
    data = _get(
        f"/coins/{coin_id}/market_chart",
        params={"vs_currency": vs_currency, "days": days},
        cache_ttl=120,
    )
    if not data:
        return {"prices": [], "market_caps": [], "total_volumes": []}
    return data
