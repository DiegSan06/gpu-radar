"""Live GPU & 750W PSU Deal Radar — Hybrid Local (SQLite) + Cloud (GitHub Actions/Pages) Engine."""

from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import http.cookiejar
import json
import os
import re
import shutil
import sqlite3
import threading
import urllib.error
import urllib.request
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

from bs4 import BeautifulSoup

BASE_DIR = Path(__file__).resolve().parent
STORES_PATH = BASE_DIR / "stores.json"
ALERTS_PATH = BASE_DIR / "alerts.json"
TELEGRAM_PATH = BASE_DIR / "telegram.json"
DB_PATH = BASE_DIR / "prices.db"
CLOUD_STATE_PATH = BASE_DIR / "data" / "cloud_state.json"
STATIC_DIR = BASE_DIR / "static"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
}

_DB_LOCK = threading.Lock()


@dataclass
class StoreOffer:
    id: str
    group_id: str
    category: str  # "gpu" | "psu"
    store: str
    title: str
    condition: str  # "Nueva" | "Reacondicionada"
    url: str
    accent: str
    status: str  # "ok", "blocked", "error"
    price: float | None = None
    shipping: float | None = None
    currency: str = "EUR"
    availability: str = "unknown"  # "in_stock", "out_of_stock", "unknown"
    source: str = "live"  # "live", "manual", "refurb_scan"
    reason: str | None = None
    checked_at: str = ""
    previous_price: float | None = None
    delta: float | None = None
    min_price: float | None = None
    max_price: float | None = None
    alert_level: str = "none"  # "none", "good", "steal"


def load_catalog() -> dict[str, Any]:
    """Load groups, stores, and refurb_feeds from stores.json."""
    return json.loads(STORES_PATH.read_text(encoding="utf-8"))


def init_db() -> None:
    """Initialize SQLite tables for GPU & PSU price snapshots (purging legacy CPU table)."""
    with _DB_LOCK, sqlite3.connect(DB_PATH) as conn:
        conn.execute("DROP TABLE IF EXISTS price_history")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS offers_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                store_id TEXT NOT NULL,
                group_id TEXT NOT NULL,
                category TEXT NOT NULL,
                store TEXT NOT NULL,
                title TEXT NOT NULL,
                condition TEXT NOT NULL,
                url TEXT NOT NULL,
                accent TEXT NOT NULL,
                status TEXT NOT NULL,
                price REAL,
                shipping REAL,
                availability TEXT,
                source TEXT NOT NULL DEFAULT 'live',
                reason TEXT,
                checked_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_offers_store_time ON offers_history (store_id, checked_at)"
        )
        conn.commit()


def load_alerts() -> dict[str, dict[str, float]]:
    """Load per-group {good_below, steal_below} thresholds, merging group defaults."""
    catalog = load_catalog()
    defaults = {
        g["id"]: {
            "good_below": round(float(g["good_below"]), 2),
            "steal_below": round(float(g["steal_below"]), 2),
        }
        for g in catalog.get("groups", [])
    }
    if not ALERTS_PATH.is_file():
        ALERTS_PATH.write_text(json.dumps(defaults, indent=2), encoding="utf-8")
        return defaults
    try:
        saved = json.loads(ALERTS_PATH.read_text(encoding="utf-8"))
        merged: dict[str, dict[str, float]] = {}
        for gid, dvals in defaults.items():
            raw = saved.get(gid, {}) if isinstance(saved, dict) else {}
            good = round(float(raw.get("good_below", dvals["good_below"])), 2)
            steal = round(float(raw.get("steal_below", dvals["steal_below"])), 2)
            if steal > good:
                steal = good
            merged[gid] = {"good_below": good, "steal_below": steal}
        return merged
    except (ValueError, TypeError, json.JSONDecodeError):
        return defaults


def save_alerts(updates: dict[str, dict[str, float]]) -> dict[str, dict[str, float]]:
    """Update one or more group alert thresholds and persist to alerts.json."""
    current = load_alerts()
    for gid, vals in updates.items():
        if gid not in current or not isinstance(vals, dict):
            continue
        good = round(float(vals.get("good_below", current[gid]["good_below"])), 2)
        steal = round(float(vals.get("steal_below", current[gid]["steal_below"])), 2)
        if steal > good:
            steal = good
        current[gid] = {"good_below": good, "steal_below": steal}
    ALERTS_PATH.write_text(json.dumps(current, indent=2), encoding="utf-8")
    return current


def _load_telegram_raw() -> dict[str, Any]:
    """Load Telegram config from env vars (GitHub Actions) or local telegram.json."""
    env_token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    env_chat = os.environ.get("TELEGRAM_CHAT_ID", "").strip()

    file_data: dict[str, Any] = {}
    if TELEGRAM_PATH.is_file():
        try:
            file_data = json.loads(TELEGRAM_PATH.read_text(encoding="utf-8"))
        except (ValueError, TypeError, json.JSONDecodeError):
            file_data = {}

    token = env_token or str(file_data.get("bot_token", "")).strip()
    chat_id = env_chat or str(file_data.get("chat_id", "")).strip()
    enabled_default = True if (env_token and env_chat) else bool(file_data.get("enabled", False))
    if "TELEGRAM_ENABLED" in os.environ:
        enabled_default = os.environ["TELEGRAM_ENABLED"].strip().lower() not in {"0", "false", "no"}

    return {
        "enabled": enabled_default,
        "bot_token": token,
        "chat_id": chat_id,
        "chat_label": str(file_data.get("chat_label", chat_id or "Cloud")),
        "alerted": dict(file_data.get("alerted", {})),
        "from_env": bool(env_token and env_chat),
    }


def _save_telegram_raw(data: dict[str, Any]) -> None:
    """Save local telegram.json (skipped if running purely from env secrets without local file)."""
    if data.get("from_env") and not TELEGRAM_PATH.is_file():
        return
    clean = {
        "enabled": bool(data.get("enabled", False)),
        "bot_token": str(data.get("bot_token", "")),
        "chat_id": str(data.get("chat_id", "")),
        "chat_label": str(data.get("chat_label", "")),
        "alerted": dict(data.get("alerted", {})),
    }
    TELEGRAM_PATH.write_text(json.dumps(clean, indent=2), encoding="utf-8")


def get_telegram_public_status() -> dict[str, Any]:
    """Return non-sensitive Telegram status for the UI."""
    cfg = _load_telegram_raw()
    token = cfg["bot_token"]
    masked = f"{token[:6]}...{token[-4:]}" if len(token) > 12 else ("••••" if token else "")
    return {
        "enabled": cfg["enabled"],
        "configured": bool(token and cfg["chat_id"]),
        "masked_token": masked,
        "chat_id": cfg["chat_id"],
        "chat_label": cfg["chat_label"],
    }


def _telegram_api(bot_token: str, method: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    url = f"https://api.telegram.org/bot{bot_token}/{method}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {"Content-Type": "application/json"} if data is not None else {}
    req = urllib.request.Request(url, data=data, headers=headers, method="POST" if data else "GET")
    with urllib.request.urlopen(req, timeout=12) as resp:
        return json.loads(resp.read().decode("utf-8"))


def detect_telegram_chat(bot_token: str) -> tuple[str, str]:
    res = _telegram_api(bot_token, "getUpdates")
    if not res.get("ok"):
        raise RuntimeError(res.get("description") or "Telegram API error")
    for update in reversed(res.get("result", [])):
        msg = update.get("message") or update.get("edited_message") or {}
        chat = msg.get("chat") or {}
        if chat.get("id") is not None:
            label = chat.get("username") or chat.get("first_name") or str(chat["id"])
            return str(chat["id"]), str(label)
    raise RuntimeError("No se encontró chat. Abre tu bot en Telegram, pulsa /start y vuelve a intentarlo.")


def configure_telegram(bot_token: str, chat_id: str = "", enabled: bool = True) -> dict[str, Any]:
    existing = _load_telegram_raw()
    token = bot_token.strip() or existing["bot_token"]
    if not token:
        raise ValueError("Se requiere el Bot Token")

    resolved_chat_id = chat_id.strip() or existing["chat_id"]
    chat_label = existing["chat_label"]
    if not resolved_chat_id:
        resolved_chat_id, chat_label = detect_telegram_chat(token)

    updated = {
        "enabled": bool(enabled),
        "bot_token": token,
        "chat_id": resolved_chat_id,
        "chat_label": chat_label or resolved_chat_id,
        "alerted": existing.get("alerted", {}),
    }
    _save_telegram_raw(updated)
    return get_telegram_public_status()


def send_telegram_message(text: str) -> None:
    cfg = _load_telegram_raw()
    if not cfg["bot_token"] or not cfg["chat_id"]:
        raise RuntimeError("Telegram no está configurado todavía")
    res = _telegram_api(
        cfg["bot_token"],
        "sendMessage",
        {
            "chat_id": cfg["chat_id"],
            "text": text,
            "disable_web_page_preview": False,
        },
    )
    if not res.get("ok"):
        raise RuntimeError(res.get("description") or "Error enviando mensaje a Telegram")


def compute_alert_level(offer: StoreOffer, alerts: dict[str, dict[str, float]]) -> str:
    """Determine alert level ('steal', 'good', or 'none') for in-stock priced offers."""
    if offer.price is None or offer.availability == "out_of_stock":
        return "none"
    grp = alerts.get(offer.group_id)
    if not grp:
        return "none"
    if offer.price <= grp["steal_below"]:
        return "steal"
    if offer.price <= grp["good_below"]:
        return "good"
    return "none"


def _notify_telegram_if_triggered(
    offers: list[StoreOffer],
    external_alerted: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Send dual-level Telegram alerts (urgent STEAL vs normal GOOD) without spamming."""
    cfg = _load_telegram_raw()
    alerted: dict[str, Any] = (
        dict(external_alerted) if external_alerted is not None else dict(cfg.get("alerted", {}))
    )

    alerts = load_alerts()
    groups_by_id = {g["id"]: g for g in load_catalog().get("groups", [])}

    steal_lines: list[str] = []
    good_lines: list[str] = []
    changed = False

    for offer in offers:
        lvl = compute_alert_level(offer, alerts)
        offer.alert_level = lvl
        if lvl == "none" or offer.price is None:
            if offer.id in alerted:
                del alerted[offer.id]
                changed = True
            continue

        prev = alerted.get(offer.id)
        prev_lvl = prev.get("level") if isinstance(prev, dict) else ("good" if prev is not None else None)
        prev_price = float(prev.get("price")) if isinstance(prev, dict) and prev.get("price") is not None else (
            float(prev) if isinstance(prev, (int, float)) else None
        )

        # Trigger if never alerted, escalated from good -> steal, or dropped >= 1 EUR further
        should_fire = (
            prev_price is None
            or (lvl == "steal" and prev_lvl != "steal")
            or (offer.price < prev_price - 0.99)
        )
        if should_fire:
            grp = groups_by_id.get(offer.group_id, {})
            grp_name = grp.get("short_name", offer.group_id)
            targets = alerts.get(offer.group_id, {})
            ship_note = (
                "envío gratis"
                if offer.shipping == 0
                else (f"+ {offer.shipping:.2f}€ envío" if offer.shipping else "envío s/d")
            )
            cond_tag = " [REACONDICIONADA]" if offer.condition == "Reacondicionada" else ""
            entry = (
                f"• [{grp_name}]{cond_tag} {offer.store} — {offer.title}\n"
                f"  💰 {offer.price:.2f} € ({ship_note}) | Umbral: ≤ {targets.get(lvl + '_below', 0):.0f} €\n"
                f"  🔗 {offer.url}"
            )
            if lvl == "steal":
                steal_lines.append(entry)
            else:
                good_lines.append(entry)

            alerted[offer.id] = {"level": lvl, "price": offer.price}
            changed = True

    if changed and external_alerted is None:
        cfg["alerted"] = alerted
        _save_telegram_raw(cfg)

    if cfg["enabled"] and cfg["bot_token"] and cfg["chat_id"] and (steal_lines or good_lines):
        blocks: list[str] = []
        if steal_lines:
            blocks.append(
                "🚨🚨 CHOLLO HISTÓRICO · COMPRA INSTANTÁNEA 🚨🚨\n\n" + "\n\n".join(steal_lines)
            )
        if good_lines:
            blocks.append("👀 Buen precio detectado en tu Radar:\n\n" + "\n\n".join(good_lines))
        try:
            send_telegram_message("\n\n━━━━━━━━━━━━━━━━━━━━\n\n".join(blocks))
        except Exception:
            pass

    return alerted


def _parse_float(value: Any) -> float | None:
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return round(float(value), 2)
    text = str(value).strip()
    if not text:
        return None
    # Handle LDLC format like "107€ 95" or "1 097€ 95"
    m_ldlc = re.search(r"(\d[\d\s\xa0]*)\s*€\s*(\d{2})\b", text)
    if m_ldlc:
        euros = re.sub(r"[\s\xa0]", "", m_ldlc.group(1))
        cents = m_ldlc.group(2)
        try:
            return round(float(f"{euros}.{cents}"), 2)
        except ValueError:
            pass
    # Extract first plausible price token
    m_num = re.search(r"\d{1,3}(?:[.\s\xa0]\d{3})*(?:,\d{1,2})|\d+(?:\.\d{1,2})", text)
    cleaned = m_num.group(0) if m_num else re.sub(r"[^\d.,]", "", text)
    cleaned = re.sub(r"[\s\xa0]", "", cleaned)
    if not cleaned:
        return None
    if "," in cleaned and "." in cleaned:
        if cleaned.rfind(",") > cleaned.rfind("."):
            cleaned = cleaned.replace(".", "").replace(",", ".")
        else:
            cleaned = cleaned.replace(",", "")
    elif "," in cleaned:
        cleaned = cleaned.replace(",", ".")
    try:
        return round(float(cleaned), 2)
    except ValueError:
        return None


def _normalize_availability(raw: str | None) -> str:
    if not raw:
        return "unknown"
    lower = raw.lower()
    if any(x in lower for x in ("outofstock", "out of stock", "agotado", "sin stock", "soldout", "discontinued")):
        return "out_of_stock"
    if any(x in lower for x in ("instock", "in stock", "disponible", "en stock")):
        return "in_stock"
    return "unknown"


def _iter_json_ld_objects(node: Any):
    if isinstance(node, dict):
        yield node
        for val in node.values():
            yield from _iter_json_ld_objects(val)
    elif isinstance(node, list):
        for item in node:
            yield from _iter_json_ld_objects(item)


def _extract_from_json_ld(soup: BeautifulSoup) -> tuple[float | None, float | None, str]:
    for script in soup.find_all("script", type="application/ld+json"):
        raw = (script.string or script.get_text() or "").strip()
        if not raw:
            continue
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            continue
        for obj in _iter_json_ld_objects(parsed):
            obj_type = obj.get("@type")
            types = obj_type if isinstance(obj_type, list) else [obj_type]
            if "Product" not in types:
                continue
            offers = obj.get("offers")
            offer_list = offers if isinstance(offers, list) else ([offers] if isinstance(offers, dict) else [])
            for offer in offer_list:
                if not isinstance(offer, dict):
                    continue
                price = _parse_float(offer.get("price") or offer.get("lowPrice"))
                if price is None or price <= 1.0:
                    continue
                avail = _normalize_availability(str(offer.get("availability", "")))
                shipping = None
                ship_details = offer.get("shippingDetails")
                if isinstance(ship_details, list) and ship_details:
                    ship_details = ship_details[0]
                if isinstance(ship_details, dict):
                    ship_rate = ship_details.get("shippingRate")
                    if isinstance(ship_rate, dict):
                        shipping = _parse_float(ship_rate.get("value") or ship_rate.get("maxValue"))
                return price, shipping, avail
    return None, None, "unknown"


def _extract_from_meta(soup: BeautifulSoup) -> tuple[float | None, str]:
    price = None
    avail = "unknown"
    for meta in soup.find_all("meta"):
        key = (meta.get("property") or meta.get("name") or meta.get("itemprop") or "").lower()
        content = meta.get("content")
        if key in {"product:price:amount", "og:price:amount", "price"} and price is None:
            val = _parse_float(content)
            if val and val > 1.0:
                price = val
        elif "availability" in key and avail == "unknown":
            avail = _normalize_availability(content)
    return price, avail


def _extract_from_selectors(soup: BeautifulSoup) -> float | None:
    for selector in (".current-price", "p.price ins .amount", "p.price .amount", ".price", "[itemprop='price']"):
        el = soup.select_one(selector)
        if el:
            val = _parse_float(el.get("content") or el.get_text(" ", strip=True))
            if val and 30 <= val <= 3500:
                return val
    return None


def _detect_bot_block(title: str, html_text: str) -> str | None:
    lower_title = title.lower()
    lower_html = html_text[:8000].lower()
    if "just a moment" in lower_title or "cf-browser-verification" in lower_html or "cloudflare" in lower_title:
        return "Protección anti-bot (abrir enlace o fijar precio manual)"
    if "captcha" in lower_title or "validatecaptcha" in lower_html or "opfcaptcha" in lower_html:
        return "CAPTCHA requerido (abrir enlace)"
    return None


def _open_html(url: str, timeout: int = 15) -> str:
    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    opener.addheaders = list(HEADERS.items())
    with opener.open(url, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def fetch_store(store: dict[str, Any]) -> StoreOffer:
    """Fetch and parse a single configured store product URL."""
    checked_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    default_ship = store.get("shipping_default")
    default_ship_val = round(float(default_ship), 2) if default_ship is not None else None

    try:
        raw = _open_html(store["url"], timeout=15)
    except urllib.error.HTTPError as exc:
        status = "blocked" if exc.code in (403, 429, 503) else "error"
        reason = (
            f"Protección web (HTTP {exc.code}) — abrir manual"
            if status == "blocked"
            else f"HTTP {exc.code} {exc.reason}"
        )
        return StoreOffer(
            id=store["id"],
            group_id=store["group_id"],
            category=store["category"],
            store=store["store"],
            title=store["title"],
            condition=store["condition"],
            url=store["url"],
            accent=store["accent"],
            status=status,
            shipping=default_ship_val,
            reason=reason,
            checked_at=checked_at,
        )
    except Exception as exc:
        return StoreOffer(
            id=store["id"],
            group_id=store["group_id"],
            category=store["category"],
            store=store["store"],
            title=store["title"],
            condition=store["condition"],
            url=store["url"],
            accent=store["accent"],
            status="error",
            shipping=default_ship_val,
            reason=f"{type(exc).__name__}: {exc}",
            checked_at=checked_at,
        )

    soup = BeautifulSoup(raw, "html.parser")
    page_title = soup.title.string.strip() if soup.title and soup.title.string else ""
    block_reason = _detect_bot_block(page_title, raw)
    if block_reason:
        return StoreOffer(
            id=store["id"],
            group_id=store["group_id"],
            category=store["category"],
            store=store["store"],
            title=store["title"],
            condition=store["condition"],
            url=store["url"],
            accent=store["accent"],
            status="blocked",
            shipping=default_ship_val,
            reason=block_reason,
            checked_at=checked_at,
        )

    price, shipping, avail = _extract_from_json_ld(soup)
    if price is None:
        price, meta_avail = _extract_from_meta(soup)
        if avail == "unknown":
            avail = meta_avail
    if price is None:
        price = _extract_from_selectors(soup)

    if shipping is None:
        shipping = default_ship_val

    if price is None:
        # Category links like PcComponentes Reacondicionados act as manual-check portals
        return StoreOffer(
            id=store["id"],
            group_id=store["group_id"],
            category=store["category"],
            store=store["store"],
            title=store["title"],
            condition=store["condition"],
            url=store["url"],
            accent=store["accent"],
            status="blocked",
            shipping=shipping,
            reason="Listado general / revisar en navegador o fijar precio",
            checked_at=checked_at,
        )

    return StoreOffer(
        id=store["id"],
        group_id=store["group_id"],
        category=store["category"],
        store=store["store"],
        title=store["title"],
        condition=store["condition"],
        url=store["url"],
        accent=store["accent"],
        status="ok",
        price=price,
        shipping=shipping,
        availability=avail,
        source="live",
        checked_at=checked_at,
    )


def _match_group(title: str, groups: list[dict[str, Any]]) -> dict[str, Any] | None:
    """Match a dynamically discovered refurbished product title to one of our curated groups."""
    low = title.lower()
    for g in groups:
        excludes = g.get("match_exclude", [])
        if any(ex in low for ex in excludes):
            continue
        req_all = g.get("match_all")
        if req_all and all(tok in low for tok in req_all):
            return g
        any_sets = g.get("match_any_sets")
        if any_sets and any(all(tok in low for tok in s) for s in any_sets):
            return g
    return None


def scan_refurb_feed(feed: dict[str, Any], groups: list[dict[str, Any]], existing_urls: set[str]) -> list[StoreOffer]:
    """Scan an official refurbished / segunda mano listing page for matching GPUs or PSUs."""
    checked_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    found: list[StoreOffer] = []
    try:
        raw = _open_html(feed["url"], timeout=15)
    except Exception:
        return found

    soup = BeautifulSoup(raw, "html.parser")
    candidates: list[tuple[str, str, float | None]] = []

    kind = feed.get("kind", "")
    if kind == "ldlc_search":
        for li in soup.select("li.pdt-item"):
            a = li.select_one("h3.title-3 a")
            p = li.select_one(".price")
            if not a or not a.get("href"):
                continue
            name = a.get_text(" ", strip=True)
            if "segunda mano" not in name.lower() and "reacond" not in name.lower():
                continue
            href = urljoin("https://www.ldlc.com", a["href"])
            val = _parse_float(p.get_text(" ", strip=True) if p else None)
            candidates.append((name, href, val))
    elif kind == "prestashop_list":
        for art in soup.select("article.product-miniature"):
            a = art.select_one(".product-title a, h3 a, h2 a")
            p = art.select_one(".price")
            if not a or not a.get("href"):
                continue
            name = a.get_text(" ", strip=True)
            href = a["href"]
            val = _parse_float(p.get_text(" ", strip=True) if p else None)
            candidates.append((name, href, val))
    elif kind == "woo_list":
        for li in soup.select("li.product"):
            link = li.select_one("a[href*='/tienda/']")
            h2 = li.select_one(".woocommerce-loop-product__title, h2")
            p = li.select_one("ins .amount, .price .amount, .price")
            if not link or not link.get("href"):
                continue
            name = h2.get_text(" ", strip=True) if h2 else li.get_text(" ", strip=True)[:90]
            href = link["href"]
            val = _parse_float(p.get_text(" ", strip=True) if p else None)
            candidates.append((name, href, val))

    default_ship = feed.get("shipping_default")
    ship_val = round(float(default_ship), 2) if default_ship is not None else None

    for name, href, val in candidates:
        if href in existing_urls or val is None or val < 35.0:
            continue
        grp = _match_group(name, groups)
        if not grp:
            continue
        existing_urls.add(href)
        short_hash = hashlib.sha1(href.encode("utf-8")).hexdigest()[:8]
        found.append(
            StoreOffer(
                id=f"dyn-{short_hash}",
                group_id=grp["id"],
                category=grp["category"],
                store=feed["store"],
                title=name[:72],
                condition="Reacondicionada",
                url=href,
                accent=feed.get("accent", "#e879f9"),
                status="ok",
                price=val,
                shipping=ship_val if not (feed["store"].startswith("LDLC") and val >= 50) else 0.0,
                availability="in_stock",
                source="refurb_scan",
                checked_at=checked_at,
            )
        )
    return found


def _save_snapshot(offers: list[StoreOffer]) -> None:
    with _DB_LOCK, sqlite3.connect(DB_PATH) as conn:
        for o in offers:
            conn.execute(
                """
                INSERT INTO offers_history
                    (store_id, group_id, category, store, title, condition, url, accent,
                     status, price, shipping, availability, source, reason, checked_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    o.id,
                    o.group_id,
                    o.category,
                    o.store,
                    o.title,
                    o.condition,
                    o.url,
                    o.accent,
                    o.status,
                    o.price,
                    o.shipping,
                    o.availability,
                    o.source,
                    o.reason,
                    o.checked_at,
                ),
            )
        conn.commit()


def save_manual_price(store_id: str, price: float) -> StoreOffer | None:
    """Record a user-checked manual price (e.g., for PcComponentes Reacondicionados)."""
    init_db()
    catalog = load_catalog()
    stores = {s["id"]: s for s in catalog.get("stores", [])}
    store = stores.get(store_id)
    if not store:
        return None
    checked_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    ship = store.get("shipping_default")
    offer = StoreOffer(
        id=store["id"],
        group_id=store["group_id"],
        category=store["category"],
        store=store["store"],
        title=store["title"],
        condition=store["condition"],
        url=store["url"],
        accent=store["accent"],
        status="ok",
        price=round(float(price), 2),
        shipping=round(float(ship), 2) if ship is not None else 0.0,
        availability="in_stock",
        source="manual",
        reason="Precio fijado manualmente",
        checked_at=checked_at,
    )
    _save_snapshot([offer])
    _notify_telegram_if_triggered([offer])
    return offer


def _enrich_with_stats(offers: list[StoreOffer]) -> list[StoreOffer]:
    alerts = load_alerts()
    with _DB_LOCK, sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        for offer in offers:
            rows = conn.execute(
                """
                SELECT price, source, checked_at
                FROM offers_history
                WHERE store_id = ? AND price IS NOT NULL
                ORDER BY id DESC
                LIMIT 25
                """,
                (offer.id,),
            ).fetchall()

            if offer.status != "ok" and rows:
                latest_manual = next((r for r in rows if r["source"] == "manual"), None)
                if latest_manual is not None:
                    offer.price = round(float(latest_manual["price"]), 2)
                    offer.source = "manual"
                    offer.availability = "in_stock"
                    offer.checked_at = latest_manual["checked_at"]

            prices = [float(r["price"]) for r in rows if r["price"] is not None]
            if prices:
                offer.min_price = round(min(prices), 2)
                offer.max_price = round(max(prices), 2)
                distinct_prev = next((p for p in prices[1:] if offer.price is not None), None)
                if offer.price is not None and distinct_prev is not None:
                    offer.previous_price = round(distinct_prev, 2)
                    offer.delta = round(offer.price - offer.previous_price, 2)

            offer.alert_level = compute_alert_level(offer, alerts)
    return offers


def refresh_all_prices() -> dict[str, Any]:
    """Fetch all configured stores + dynamic refurbished feeds concurrently."""
    init_db()
    catalog = load_catalog()
    stores = catalog.get("stores", [])
    groups = catalog.get("groups", [])
    feeds = catalog.get("refurb_feeds", [])

    with concurrent.futures.ThreadPoolExecutor(max_workers=min(12, max(4, len(stores)))) as pool:
        offers = list(pool.map(fetch_store, stores))

    existing_urls = {s["url"] for s in stores}
    for feed in feeds:
        offers.extend(scan_refurb_feed(feed, groups, existing_urls))

    _save_snapshot(offers)
    _notify_telegram_if_triggered(offers)
    return get_dashboard_payload(preloaded_offers=offers)


def get_dashboard_payload(
    preloaded_offers: list[StoreOffer] | None = None,
    cloud_mode: bool = False,
    history_override: dict[str, list[dict[str, Any]]] | None = None,
) -> dict[str, Any]:
    """Build complete dashboard payload for both GPUs and 750W PSUs."""
    if not cloud_mode:
        init_db()
    catalog = load_catalog()
    stores = catalog.get("stores", [])
    groups = catalog.get("groups", [])
    alerts = load_alerts()

    if preloaded_offers is None:
        offers: list[StoreOffer] = []
        with _DB_LOCK, sqlite3.connect(DB_PATH) as conn:
            conn.row_factory = sqlite3.Row
            for s in stores:
                row = conn.execute(
                    """
                    SELECT status, price, shipping, availability, source, reason, checked_at
                    FROM offers_history
                    WHERE store_id = ?
                    ORDER BY id DESC
                    LIMIT 1
                    """,
                    (s["id"],),
                ).fetchone()
                if row:
                    offers.append(
                        StoreOffer(
                            id=s["id"],
                            group_id=s["group_id"],
                            category=s["category"],
                            store=s["store"],
                            title=s["title"],
                            condition=s["condition"],
                            url=s["url"],
                            accent=s["accent"],
                            status=row["status"],
                            price=row["price"],
                            shipping=row["shipping"],
                            availability=row["availability"] or "unknown",
                            source=row["source"] or "live",
                            reason=row["reason"],
                            checked_at=row["checked_at"],
                        )
                    )
                else:
                    offers.append(
                        StoreOffer(
                            id=s["id"],
                            group_id=s["group_id"],
                            category=s["category"],
                            store=s["store"],
                            title=s["title"],
                            condition=s["condition"],
                            url=s["url"],
                            accent=s["accent"],
                            status="error",
                            shipping=s.get("shipping_default"),
                            reason="Pendiente de primera consulta",
                            checked_at="",
                        )
                    )
            # Also surface recently scanned dynamic refurb items from the latest batch
            dyn_rows = conn.execute(
                """
                SELECT store_id, group_id, category, store, title, condition, url, accent,
                       status, price, shipping, availability, source, reason, checked_at
                FROM offers_history
                WHERE source = 'refurb_scan'
                  AND id IN (SELECT MAX(id) FROM offers_history WHERE source = 'refurb_scan' GROUP BY store_id)
                """
            ).fetchall()
            latest_batch_ts = max((o.checked_at for o in offers if o.checked_at), default="")
            for dr in dyn_rows:
                if not latest_batch_ts or dr["checked_at"] >= latest_batch_ts[:13]:
                    offers.append(
                        StoreOffer(
                            id=dr["store_id"],
                            group_id=dr["group_id"],
                            category=dr["category"],
                            store=dr["store"],
                            title=dr["title"],
                            condition=dr["condition"],
                            url=dr["url"],
                            accent=dr["accent"],
                            status=dr["status"],
                            price=dr["price"],
                            shipping=dr["shipping"],
                            availability=dr["availability"] or "in_stock",
                            source="refurb_scan",
                            reason=dr["reason"],
                            checked_at=dr["checked_at"],
                        )
                    )
    else:
        offers = preloaded_offers

    if not cloud_mode:
        offers = _enrich_with_stats(offers)

    # Sort: in-stock priced offers first ascending, then out-of-stock priced, then blocked/error
    def _sort_key(o: StoreOffer) -> tuple[int, float]:
        if o.price is None:
            return (2, 999999.0)
        if o.availability == "out_of_stock":
            return (1, o.price)
        return (0, o.price)

    offers.sort(key=_sort_key)

    if history_override is not None:
        history_series = history_override
    else:
        history_series = {}
        with _DB_LOCK, sqlite3.connect(DB_PATH) as conn:
            conn.row_factory = sqlite3.Row
            for o in offers:
                hist_rows = conn.execute(
                    """
                    SELECT price, source, checked_at
                    FROM offers_history
                    WHERE store_id = ? AND price IS NOT NULL
                    ORDER BY id DESC
                    LIMIT 30
                    """,
                    (o.id,),
                ).fetchall()
                if hist_rows:
                    history_series[o.id] = [
                        {
                            "price": round(float(r["price"]), 2),
                            "source": r["source"],
                            "checked_at": r["checked_at"],
                        }
                        for r in reversed(hist_rows)
                    ]

    latest_ts = max((o.checked_at for o in offers if o.checked_at), default="")
    in_stock_gpus = [o for o in offers if o.category == "gpu" and o.price is not None and o.availability != "out_of_stock"]
    in_stock_psus = [o for o in offers if o.category == "psu" and o.price is not None and o.availability != "out_of_stock"]
    reacond_offers = [o for o in offers if o.condition == "Reacondicionada" and o.price is not None and o.availability != "out_of_stock"]

    summary = {
        "best_gpu": asdict(in_stock_gpus[0]) if in_stock_gpus else None,
        "best_psu": asdict(in_stock_psus[0]) if in_stock_psus else None,
        "best_reacond": asdict(reacond_offers[0]) if reacond_offers else None,
        "active_steals": sum(1 for o in offers if o.alert_level == "steal"),
        "active_goods": sum(1 for o in offers if o.alert_level == "good"),
        "live_count": sum(1 for o in offers if o.status == "ok"),
        "blocked_count": sum(1 for o in offers if o.status == "blocked"),
        "total_count": len(offers),
        "last_updated": latest_ts,
    }

    return {
        "mode": "cloud" if cloud_mode else "local",
        "groups": groups,
        "alerts": alerts,
        "telegram": get_telegram_public_status(),
        "summary": summary,
        "offers": [asdict(o) for o in offers],
        "history": history_series,
    }


def run_cloud_cycle(docs_dir: Path) -> dict[str, Any]:
    """Serverless execution mode for GitHub Actions + GitHub Pages (zero cost, 24/7)."""
    CLOUD_STATE_PATH.parent.mkdir(parents=True, exist_ok=True)
    state: dict[str, Any] = {"history": {}, "alerted": {}}
    if CLOUD_STATE_PATH.is_file():
        try:
            state = json.loads(CLOUD_STATE_PATH.read_text(encoding="utf-8"))
        except Exception:
            state = {"history": {}, "alerted": {}}

    catalog = load_catalog()
    stores = catalog.get("stores", [])
    groups = catalog.get("groups", [])
    feeds = catalog.get("refurb_feeds", [])
    alerts = load_alerts()

    with concurrent.futures.ThreadPoolExecutor(max_workers=min(12, max(4, len(stores)))) as pool:
        offers = list(pool.map(fetch_store, stores))

    existing_urls = {s["url"] for s in stores}
    for feed in feeds:
        offers.extend(scan_refurb_feed(feed, groups, existing_urls))

    history: dict[str, list[dict[str, Any]]] = dict(state.get("history", {}))
    for offer in offers:
        pts = list(history.get(offer.id, []))
        if offer.price is not None:
            prev_price = pts[-1]["price"] if pts else None
            pts.append(
                {
                    "price": offer.price,
                    "source": offer.source,
                    "checked_at": offer.checked_at,
                }
            )
            pts = pts[-40:]
            history[offer.id] = pts
            all_vals = [float(p["price"]) for p in pts]
            offer.min_price = round(min(all_vals), 2)
            offer.max_price = round(max(all_vals), 2)
            if prev_price is not None:
                offer.previous_price = round(float(prev_price), 2)
                offer.delta = round(offer.price - offer.previous_price, 2)
        offer.alert_level = compute_alert_level(offer, alerts)

    updated_alerted = _notify_telegram_if_triggered(
        offers, external_alerted=state.get("alerted", {})
    )

    CLOUD_STATE_PATH.write_text(
        json.dumps({"history": history, "alerted": updated_alerted}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    payload = get_dashboard_payload(
        preloaded_offers=offers, cloud_mode=True, history_override=history
    )
    # Never expose even masked chat details publicly on GitHub Pages JSON
    payload["telegram"] = {
        "enabled": payload["telegram"]["enabled"],
        "configured": payload["telegram"]["configured"],
        "masked_token": "",
        "chat_id": "",
        "chat_label": "GitHub Actions 24/7" if payload["telegram"]["configured"] else "",
    }

    export_static_site(docs_dir, payload)
    return payload


def export_static_site(docs_dir: Path, payload: dict[str, Any]) -> None:
    """Build static GitHub Pages bundle in docs_dir with ./data/prices.json."""
    docs_dir.mkdir(parents=True, exist_ok=True)
    data_dir = docs_dir / "data"
    data_dir.mkdir(parents=True, exist_ok=True)

    for item in STATIC_DIR.iterdir():
        if item.is_file():
            text_Target = docs_dir / item.name
            if item.name == "index.html":
                html = item.read_text(encoding="utf-8")
                html = html.replace('href="/static/styles.css"', 'href="./styles.css"')
                html = html.replace('src="/static/app.js"', 'src="./app.js"')
                text_Target.write_text(html, encoding="utf-8")
            else:
                shutil.copy2(item, text_Target)

    (docs_dir / ".nojekyll").write_text("", encoding="utf-8")
    (data_dir / "prices.json").write_text(
        json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="GPU & 750W PSU Sniper Price Radar CLI")
    parser.add_argument(
        "--cloud-run",
        action="store_true",
        help="Run a single cloud fetch + Telegram check + export static site to --docs-dir",
    )
    parser.add_argument(
        "--docs-dir",
        default=str(BASE_DIR / "docs"),
        help="Target directory for static GitHub Pages bundle",
    )
    args = parser.parse_args()

    if args.cloud_run:
        payload = run_cloud_cycle(Path(args.docs_dir))
        print(
            f"[Cloud Run OK] Checked {payload['summary']['total_count']} offers "
            f"({payload['summary']['live_count']} live) at {payload['summary']['last_updated']}"
        )
    else:
        payload = refresh_all_prices()
        export_static_site(Path(args.docs_dir), payload)
        print(
            f"[Local Refresh OK] Checked {payload['summary']['total_count']} offers "
            f"({payload['summary']['live_count']} live)"
        )


if __name__ == "__main__":
    main()
