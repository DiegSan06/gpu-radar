"""Live GPU & 750W PSU Deal Radar v3 — Custom URL/Search Manager, Store Trust DB, Cloud Sync."""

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
import subprocess
import threading
import time
import urllib.error
import urllib.request
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urljoin, urlparse

from bs4 import BeautifulSoup

BASE_DIR = Path(__file__).resolve().parent
STORES_PATH = BASE_DIR / "stores.json"
ALERTS_PATH = BASE_DIR / "alerts.json"
TELEGRAM_PATH = BASE_DIR / "telegram.json"
CRON_LOCAL_PATH = BASE_DIR / "cron_local.json"
DB_PATH = BASE_DIR / "prices.db"
CLOUD_STATE_PATH = BASE_DIR / "data" / "cloud_state.json"
STATIC_DIR = BASE_DIR / "static"
APP_VERSION = "v5.2"
SPAIN_VAT_RATE = 0.21
EU_MIN_SAVINGS_ALERT_EUR = 35.0
ARCHIVE_AFTER_OOS_HOURS = 72.0
ARCHIVED_REPROBE_HOURS = 24.0
MS_REWARDS_LOL_SKU = "000413000067"
MS_REWARDS_LOL_URL = "https://rewards.bing.com/redeem/sku/000413000067"
REWARDS_ALERT_KEY = "__rewards_lol_rp__"
GITHUB_REPO_SLUG = "DiegSan06/gpu-radar"
GITHUB_WORKFLOW_FILE = "radar_24_7.yml"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
    "Upgrade-Insecure-Requests": "1",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Sec-Fetch-User": "?1",
}

_DB_LOCK = threading.Lock()
_CATALOG_LOCK = threading.Lock()

# Physical & electrical compatibility limits for the user's exact PC build
PC_COMPAT_PROFILE: dict[str, Any] = {
    "case": "Nox Hummer MC 2.0",
    "max_gpu_length_mm": 355,   # 380 mm oficiales menos ~25 mm de margen por ventilador frontal
    "hard_case_limit_mm": 380,
    "max_gpu_width_mm": 145,    # Phantom Spirit 120 EVO (157 mm) toca el lateral -> dejar margen para cable PCIe
    "max_psu_rec_watts": 750,   # Pensado para fuente 750W 80+ Gold ATX 3.1
    "ideal_budget_eur": 350.0,  # Presupuesto ideal objetivo para la GPU
    "max_budget_eur": 400.0,    # Techo máximo absoluto (solo si el salto merece mucho la pena)
    "motherboard": "ASUS TUF Gaming B550M-Plus (mATX · PCIe 4.0 x16)",
    "cpu": "AMD Ryzen 7 5700X",
    "cooler": "Thermalright Phantom Spirit 120 EVO",
    "blocked_keywords": [
        "waterforce",
        "waterblock",
        "liquid",
        "hydro copper",
        "frostbite",
        "bloque de agua",
        "egpu",
        "externa",
        "external",
        "mxm",
        "rtx 4090",
        "rtx 5090",
        "rtx 5080",
        "rx 7900 xtx",
        "komplettsystem",
        "aufrüstkit",
        "upgrade-kit",
        "gaming-pc",
        "ryzen ",
        "core i5",
        "core i7",
        "core i9",
        "core ultra",
        "notebook",
        "laptop",
        "computador",
    ],
}

# Official Spanish Hardware Store & Marketplace Trust Directory
TRUSTED_STORES_DB: list[dict[str, Any]] = [
    {
        "domain": "neobyte.es",
        "name": "Neobyte",
        "trust_tier": "direct",
        "type_label": "🟢 Tienda Oficial · 100% Venta Directa",
        "shipping_default": 5.89,
        "accent": "#00d4ff",
        "new_warranty": "3 años legales en España tramitados directo con Neobyte (tienda física en Barcelona).",
        "refurb_note": "Sus reacondicionados son unidades revisadas por ellos mismos con garantía oficial.",
        "warning": "Ninguno: NO tiene marketplace de vendedores externos. Todo lo vende y envía Neobyte.",
    },
    {
        "domain": "coolmod.com",
        "name": "Coolmod",
        "trust_tier": "direct",
        "type_label": "🟢 Tienda Oficial · 100% Venta Directa",
        "shipping_default": 3.94,
        "accent": "#a855f7",
        "new_warranty": "3 años legales en España gestionados directamente con Coolmod (Castellón).",
        "refurb_note": "Sección muy potente de GPUs reacondicionadas (devoluciones/exposición testadas con garantía).",
        "warning": "Ninguno: NO tiene marketplace externo. Solo vigila la fecha estimada de entrega de cada artículo.",
    },
    {
        "domain": "lifeinformatica.com",
        "name": "LIFE Informàtica",
        "trust_tier": "direct",
        "type_label": "🟢 Tienda Oficial · 100% Venta Directa",
        "shipping_default": 6.50,
        "accent": "#f97316",
        "new_warranty": "3 años legales en España (tienda histórica en C/ Sepúlveda, Barcelona).",
        "refurb_note": "Venden unidades únicas reacondicionadas revisadas por su SAT propio.",
        "warning": "Sin marketplace externo. Evita pagar con PayPal allí porque aplica recargo (~3%); usa tarjeta o Bizum.",
    },
    {
        "domain": "ldlc.com",
        "name": "LDLC España",
        "trust_tier": "direct",
        "type_label": "🟢 Tienda Oficial · 100% Venta Directa",
        "shipping_default": 0.0,
        "accent": "#60a5fa",
        "new_warranty": "3 años de garantía (gigante francés muy fiable con web española y envío gratis ≥50€).",
        "refurb_note": "Su 'Rincón de oportunidades / Segunda mano' da 2 años de garantía revisada por sus técnicos.",
        "warning": "Asegúrate de comprar a LDLC directo (envío desde Francia en 48/72h por SEUR/Chronopost).",
    },
    {
        "domain": "pcbox.com",
        "name": "PCBox",
        "trust_tier": "direct",
        "type_label": "🟢 Tienda Oficial · Venta Directa + Tiendas en Madrid",
        "shipping_default": 0.0,
        "accent": "#22c55e",
        "new_warranty": "3 años legales en España y 4 tiendas físicas en Madrid capital para recoger o tramitar garantía.",
        "refurb_note": "Pocas unidades reacondicionadas, pero venta directa de SISTAC ILS S.L.",
        "warning": "NO tiene marketplace externo. Envío gratis a partir de 50 €.",
    },
    {
        "domain": "aussar.es",
        "name": "Aussar",
        "trust_tier": "direct",
        "type_label": "🟢 Tienda Oficial · 100% Venta Directa",
        "shipping_default": 5.95,
        "accent": "#14b8a6",
        "new_warranty": "3 años legales en España. Famosa por su excelente embalaje y atención postventa.",
        "refurb_note": "Ocasionalmente liquidan componentes testados en taller propio.",
        "warning": "Ninguno: venta 100% directa sin terceros.",
    },
    {
        "domain": "izarmicro.net",
        "name": "IzarMicro",
        "trust_tier": "direct",
        "type_label": "🟢 Tienda Oficial · 100% Venta Directa",
        "shipping_default": 6.90,
        "accent": "#38bdf8",
        "new_warranty": "3 años legales en España. Tienda veterana de máxima reputación en trato postventa.",
        "refurb_note": "Catálogo pequeño pero trato muy serio.",
        "warning": "Ninguno: venta 100% propia.",
    },
    {
        "domain": "dynos.es",
        "name": "Dynos",
        "trust_tier": "direct",
        "type_label": "🟢 Tienda Oficial · 100% Venta Directa",
        "shipping_default": 0.0,
        "accent": "#eab308",
        "new_warranty": "3 años legales en España y envío gratis desde 50 € en Península.",
        "refurb_note": "Su sección Outlet indica explícitamente cuándo un producto es abierto/reacondicionado.",
        "warning": "Sin vendedores externos.",
    },
    {
        "domain": "caseking.es",
        "name": "Caseking / Iberia",
        "trust_tier": "direct",
        "type_label": "🟢 Distribuidor Oficial Europeo · Venta Directa",
        "shipping_default": 5.99,
        "accent": "#ec4899",
        "new_warranty": "Distribuidor oficial europeo de marcas top (Sapphire, Lian Li, Thermalright, Phanteks).",
        "refurb_note": "Unidades B-Stock revisadas oficialmente.",
        "warning": "Sin marketplace externo.",
    },
    {
        "domain": "caseking.de",
        "name": "Caseking Alemania 🇩🇪",
        "trust_tier": "direct",
        "type_label": "🟢 Gigante Oficial Alemán · Envío Directo a España",
        "shipping_default": 11.99,
        "accent": "#ec4899",
        "new_warranty": "Garantía europea oficial (2 años tienda + hasta 3 años fabricante) con envío directo DHL/UPS a España.",
        "refurb_note": "B-Stock revisado en su sede central de Berlín.",
        "warning": "En el pago recalcula el IVA del 19% alemán al 21% español (el radar ya te lo suma automáticamente).",
    },
    {
        "domain": "alternate.de",
        "name": "Alternate Alemania 🇩🇪",
        "trust_tier": "direct",
        "type_label": "🟢 Distribuidor Oficial Alemán · Venta Directa",
        "shipping_default": 14.90,
        "accent": "#ef4444",
        "new_warranty": "Uno de los mayores distribuidores de hardware de Europa central (Linden, Alemania).",
        "refurb_note": "Sección Outlet testada oficialmente.",
        "warning": "Sin vendedores externos. Revisa al tramitar si envía directo o deriva a Alternate.es.",
    },
    {
        "domain": "computeruniverse.net",
        "name": "Computeruniverse 🇩🇪",
        "trust_tier": "direct",
        "type_label": "🟢 Tienda Oficial Alemana · Exportación Directa UE",
        "shipping_default": 19.90,
        "accent": "#3b82f6",
        "new_warranty": "Garantía oficial europea y envíos directos habituales a España por DHL/UPS.",
        "refurb_note": "Unidades reacondicionadas marcadas como B-Ware.",
        "warning": "Sin marketplace externo; el envío internacional ronda 18-25 € (ya sumado en el radar).",
    },
    {
        "domain": "globaldata.pt",
        "name": "Globaldata Portugal 🇵🇹",
        "trust_tier": "direct",
        "type_label": "🟢 Tienda Oficial Portuguesa (Grupo Caseking) · Envío Ibérico",
        "shipping_default": 9.90,
        "accent": "#10b981",
        "new_warranty": "3 años de garantía legal en Portugal/UE y envío rápido a España en 24/72h.",
        "refurb_note": "Open-box revisado por su propio servicio técnico en Lisboa/Oporto.",
        "warning": "En Portugal el IVA es del 23%; al enviar a España baja al 21% (-1,6% a tu favor, ya calculado).",
    },
    {
        "domain": "pcdiga.com",
        "name": "PCDIGA Portugal 🇵🇹",
        "trust_tier": "direct",
        "type_label": "🟢 Tienda Líder en Portugal · Venta Directa",
        "shipping_default": 11.90,
        "accent": "#f97316",
        "new_warranty": "3 años de garantía legal europea; mayor tienda de informática de Portugal.",
        "refurb_note": "Reacondicionados propios testados.",
        "warning": "Venta directa sin terceros (verifica disponibilidad de envío ibérico en el carrito).",
    },
    {
        "domain": "geizhals.de",
        "name": "Geizhals Alemania 🇩🇪 (Comparador)",
        "trust_tier": "hybrid",
        "type_label": "🟡 Comparador Oficial #1 de Alemania · Revisar Tienda Destino",
        "shipping_default": 19.90,
        "accent": "#eab308",
        "new_warranty": "Muestra el precio más bajo entre decenas de tiendas alemanas verificadas.",
        "refurb_note": "Solo lista unidades nuevas salvo que busques B-Ware.",
        "warning": "Algunas tiendas baratas (como Mindfactory) no envían directo a España y requieren reenviador (~20 € vía Mailboxde, ya incluidos en el cálculo del radar).",
    },
    {
        "domain": "amazon.de",
        "name": "Amazon Alemania 🇩🇪",
        "trust_tier": "hybrid",
        "type_label": "🟡 Amazon Europeo · Seguro SI vende y envía Amazon",
        "shipping_default": 9.90,
        "accent": "#facc15",
        "new_warranty": "Postventa excelente con envío directo a España y etiqueta de devolución fácil.",
        "refurb_note": "Amazon Retourenkauf (Segunda Mano) muy fiable si envía Amazon.",
        "warning": "Compra SOLO si indica 'Verkauf und Versand durch Amazon' (descarta vendedores externos).",
    },
    {
        "domain": "pccomponentes.com",
        "name": "PcComponentes",
        "trust_tier": "hybrid",
        "type_label": "🟡 Tienda Híbrida · TIENE MARKETPLACE (Revisar vendedor)",
        "shipping_default": 0.0,
        "accent": "#fb923c",
        "new_warranty": "Excelente (3 años + devolución fácil y tienda en C/ Cavanilles, Madrid) SOLO si vende PcComponentes.",
        "refurb_note": "Muy recomendables en grado 'Como nuevo' (3 años garantía) o 'Seminuevo' (2 años) SI vende PcComponentes.",
        "warning": "¡OJO! Exige siempre que ponga 'Vendido y enviado por PcComponentes'. Descarta vendedores externos del Marketplace.",
    },
    {
        "domain": "amazon.es",
        "name": "Amazon España",
        "trust_tier": "hybrid",
        "type_label": "🟡 Tienda Híbrida · TIENE MARKETPLACE (Revisar vendedor)",
        "shipping_default": 0.0,
        "accent": "#facc15",
        "new_warranty": "La mejor postventa de España (3 años) SOLO cuando pone 'Vendido y enviado por Amazon'.",
        "refurb_note": "'Amazon Segunda Mano' (vendido por Amazon) es chollo frecuente, pero graba vídeo al abrir y pasa GPU-Z (anti-cambiazo).",
        "warning": "¡MUCHO CUIDADO! Descarta 'Amazon US', 'Amazon UK' y vendedores terceros (estafas/importación sin garantía española).",
    },
    {
        "domain": "mediamarkt.es",
        "name": "MediaMarkt",
        "trust_tier": "hybrid",
        "type_label": "🟡 Tienda Híbrida · TIENE MARKETPLACE (Muchos terceros)",
        "shipping_default": 0.0,
        "accent": "#ef4444",
        "new_warranty": "Fiable únicamente cuando pone 'Vendido y enviado por MediaMarkt'.",
        "refurb_note": "Aceptable solo en venta directa de MediaMarkt con recogida en tienda.",
        "warning": "El 90% de componentes de PC sueltos en su web son de vendedores externos del Marketplace (descartar).",
    },
    {
        "domain": "elcorteingles.es",
        "name": "El Corte Inglés",
        "trust_tier": "hybrid",
        "type_label": "🟡 Tienda Híbrida · Tiene vendedores externos (Plus)",
        "shipping_default": 5.90,
        "accent": "#10b981",
        "new_warranty": "Máxima garantía si pone 'Vendido por El Corte Inglés'.",
        "refurb_note": "Reacondicionados propios con garantía oficial.",
        "warning": "Revisa siempre que no ponga 'Vendido por [tercero]' debajo del botón de compra.",
    },
    {
        "domain": "carrefour.es",
        "name": "Carrefour Online",
        "trust_tier": "hybrid",
        "type_label": "🟡 Tienda Híbrida · Mayoría Marketplace en hardware",
        "shipping_default": 3.95,
        "accent": "#3b82f6",
        "new_warranty": "Solo comprar si indica explícitamente 'Vendido por Carrefour'.",
        "refurb_note": "Evitar reacondicionados de terceros en Carrefour.",
        "warning": "Casi todas las GPUs listadas en Carrefour.es son de tiendas externas de dudosa postventa.",
    },
    {
        "domain": "miravia.es",
        "name": "Miravia",
        "trust_tier": "avoid",
        "type_label": "🔴 Marketplace Puro · Alto Riesgo en GPUs",
        "shipping_default": 0.0,
        "accent": "#ef4444",
        "new_warranty": "Dependes de cada vendedor externo para tramitar los 3 años.",
        "refurb_note": "No comprar GPUs reacondicionadas aquí.",
        "warning": "Es un marketplace puro de terceros. Mucho riesgo de problemas de garantía en gráficas de 400 €.",
    },
    {
        "domain": "aliexpress.com",
        "name": "AliExpress",
        "trust_tier": "avoid",
        "type_label": "🔴 Marketplace Internacional · Evitar para GPUs",
        "shipping_default": 0.0,
        "accent": "#ef4444",
        "new_warranty": "Sin garantía real española de 3 años; alto riesgo de chips minados repintados.",
        "refurb_note": "Peligro extremo de gráficas recicladas de minería vendidas como nuevas.",
        "warning": "Descartar por completo para tarjetas gráficas y fuentes de alimentación.",
    },
    {
        "domain": "pixmania.com",
        "name": "Pixmania",
        "trust_tier": "avoid",
        "type_label": "🔴 Marketplace de Terceros (hoy ya no es tienda directa)",
        "shipping_default": 0.0,
        "accent": "#ef4444",
        "new_warranty": "Operado por vendedores externos europeos con postventa difícil.",
        "refurb_note": "Evitar.",
        "warning": "Aparece barato en Idealo, pero casi todo lo venden terceros extranjeros.",
    },
    {
        "domain": "wallapop.com",
        "name": "Wallapop / Segunda mano particular",
        "trust_tier": "avoid",
        "type_label": "🔴 Particulares · Sin Garantía Legal de 3 Años",
        "shipping_default": 5.0,
        "accent": "#ef4444",
        "new_warranty": "0 años de garantía de tienda (solo 48h de comprobación de Wallapop).",
        "refurb_note": "Con presupuesto limitado de estudiante, si una GPU de 350 € muere a los 3 meses pierdes todo el dinero.",
        "warning": "Mucho más seguro comprar un Reacondicionado Oficial en Coolmod/PcComponentes/LDLC con 2-3 años de garantía.",
    },
]


def classify_domain_trust(url_or_domain: str) -> dict[str, Any]:
    """Classify any URL or domain against our Spanish Hardware Store Trust DB."""
    raw = url_or_domain.strip().lower()
    if not raw:
        return {}
    if "://" in raw:
        host = urlparse(raw).netloc.lower()
    else:
        host = raw.split("/")[0].lower()
    host = host.removeprefix("www.")

    # Special check for amazon.com / amazon.co.uk
    if host in {"amazon.com", "amazon.co.uk"}:
        return {
            "domain": host,
            "name": f"Amazon Extranjero ({host})",
            "trust_tier": "avoid",
            "type_label": "🔴 Importación Fuera de la UE · Evitar",
            "shipping_default": 15.0,
            "accent": "#ef4444",
            "new_warranty": "Sin los 3 años de garantía legal española y con posibles trámites de aduanas.",
            "refurb_note": "Evitar.",
            "warning": "Usa únicamente Amazon.es y verifica que ponga 'Vendido y enviado por Amazon'.",
        }

    for entry in TRUSTED_STORES_DB:
        dom = entry["domain"]
        if host == dom or host.endswith("." + dom):
            return dict(entry)
        if dom.startswith("pixmania") and "pixmania" in host:
            return dict(entry)

    return {
        "domain": host,
        "name": host or "Tienda desconocida",
        "trust_tier": "unknown",
        "type_label": "⚪ Web No Verificada en Lista Blanca · Extrema Precaución",
        "shipping_default": None,
        "accent": "#94a3b8",
        "new_warranty": "Verifica en su Aviso Legal que tenga CIF español (Sociedad Limitada / S.A.) y dirección física real.",
        "refurb_note": "No compres reacondicionados en tiendas desconocidas.",
        "warning": "Desconfía si solo acepta transferencia bancaria, si es 80 € más barata que todas las demás o si tiene <4 estrellas en Trustpilot.",
    }


@dataclass
class StoreOffer:
    id: str
    group_id: str
    category: str
    store: str
    title: str
    condition: str
    url: str
    accent: str
    status: str
    price: float | None = None
    shipping: float | None = None
    currency: str = "EUR"
    availability: str = "unknown"
    source: str = "live"
    reason: str | None = None
    checked_at: str = ""
    previous_price: float | None = None
    delta: float | None = None
    min_price: float | None = None
    max_price: float | None = None
    alert_level: str = "none"
    trust_tier: str = "direct"
    trust_note: str = ""
    custom: bool = False
    gpu_length_mm: int | None = None
    gpu_width_mm: int | None = None
    gpu_psu_w: int | None = None
    compat_ok: bool = True
    compat_reason: str = ""
    region: str = "ES"
    country: str = "ES"
    local_vat: float = 0.21
    vat_adjusted_price: float | None = None
    landed_price: float | None = None
    requires_forwarder: bool = False
    vs_spain_diff: float | None = None
    avg_price_30d: float | None = None
    first_seen_at: str = ""
    is_historical_low: bool = False
    archived: bool = False
    discontinued_at: str = ""


def _apply_geo_and_landed_pricing(offer: StoreOffer, meta_hint: dict[str, Any] | None = None) -> None:
    """Resolve country, EU VAT adjustment to Spain's 21%, and final Madrid landed cost."""
    host = urlparse(offer.url).netloc.lower().removeprefix("www.")
    hint = meta_hint or {}

    country = str(hint.get("country") or "").upper()
    region = str(hint.get("region") or "").upper()
    req_fwd = bool(hint.get("requires_forwarder", False))

    if not country:
        if (
            host.endswith(".de")
            or host in {"computeruniverse.net", "geizhals.eu", "mindfactory.de", "caseking.de", "alternate.de"}
        ):
            country = "DE"
        elif host.endswith(".pt") or host in {"pcdiga.com", "globaldata.pt"}:
            country = "PT"
        else:
            country = offer.country if offer.country in {"DE", "PT"} else "ES"

    if not region:
        region = "EU" if country in {"DE", "PT"} else "ES"

    if "geizhals." in host or "mindfactory." in host:
        req_fwd = True

    vat_map = {"ES": 0.21, "DE": 0.19, "PT": 0.23}
    local_vat = vat_map.get(country, 0.21)

    offer.region = region
    offer.country = country
    offer.local_vat = local_vat
    offer.requires_forwarder = req_fwd

    if offer.shipping is None and region == "EU":
        if req_fwd:
            offer.shipping = 19.90
        elif country == "DE":
            offer.shipping = 12.90
        elif country == "PT":
            offer.shipping = 9.90

    if offer.price is not None:
        if abs(local_vat - SPAIN_VAT_RATE) < 1e-6:
            offer.vat_adjusted_price = round(float(offer.price), 2)
        else:
            offer.vat_adjusted_price = round(float(offer.price) * ((1.0 + SPAIN_VAT_RATE) / (1.0 + local_vat)), 2)
        offer.landed_price = round(offer.vat_adjusted_price + float(offer.shipping or 0.0), 2)
    else:
        offer.vat_adjusted_price = None
        offer.landed_price = None


def _offer_compare_key(o: StoreOffer, groups_by_id: dict[str, dict[str, Any]] | None = None) -> str:
    """Apples-to-apples key: same group + same exact model variant (9070 vs 9070 XT, 4070 vs 5070) + same condition."""
    if groups_by_id is None:
        groups_by_id = {g["id"]: g for g in load_catalog().get("groups", [])}
    grp = groups_by_id.get(o.group_id) or {}
    variant = ""
    for v in grp.get("perf_variants") or []:
        pat = v.get("pattern")
        if pat and re.search(pat, str(o.title or ""), re.IGNORECASE):
            variant = pat
            break
    cond = "R" if o.condition == "Reacondicionada" else "N"
    return f"{o.group_id}|{variant}|{cond}"


def _annotate_vs_spain(offers: list[StoreOffer]) -> dict[str, float]:
    """Best in-stock Spain landed price per exact model variant + condition; annotate EU offers with the difference."""
    groups_by_id = {g["id"]: g for g in load_catalog().get("groups", [])}
    best_es: dict[str, float] = {}
    for o in offers:
        if o.region == "ES" and o.price is not None and o.availability != "out_of_stock":
            es_total = o.landed_price if o.landed_price is not None else round(float(o.price) + float(o.shipping or 0.0), 2)
            key = _offer_compare_key(o, groups_by_id)
            prev = best_es.get(key)
            if prev is None or es_total < prev:
                best_es[key] = es_total

    for o in offers:
        key = _offer_compare_key(o, groups_by_id)
        if o.region == "EU" and o.landed_price is not None and key in best_es:
            o.vs_spain_diff = round(o.landed_price - best_es[key], 2)
        else:
            o.vs_spain_diff = None
    return best_es


def load_catalog() -> dict[str, Any]:
    with _CATALOG_LOCK:
        return json.loads(STORES_PATH.read_text(encoding="utf-8"))


def save_catalog(catalog: dict[str, Any]) -> None:
    with _CATALOG_LOCK:
        STORES_PATH.write_text(json.dumps(catalog, indent=2, ensure_ascii=False), encoding="utf-8")


def init_db() -> None:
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


def load_radar_settings() -> dict[str, Any]:
    defaults: dict[str, Any] = {"hide_psu": False, "watch_lol_rp": True}
    if not ALERTS_PATH.is_file():
        return defaults
    try:
        saved = json.loads(ALERTS_PATH.read_text(encoding="utf-8"))
        if isinstance(saved, dict) and isinstance(saved.get("_settings"), dict):
            s = saved["_settings"]
            return {
                "hide_psu": bool(s.get("hide_psu", False)),
                "watch_lol_rp": bool(s.get("watch_lol_rp", True)),
            }
    except (ValueError, TypeError, json.JSONDecodeError):
        pass
    return defaults


def save_radar_settings(updates: dict[str, Any]) -> dict[str, Any]:
    settings = load_radar_settings()
    if "hide_psu" in updates:
        settings["hide_psu"] = bool(updates["hide_psu"])
    if "watch_lol_rp" in updates:
        settings["watch_lol_rp"] = bool(updates["watch_lol_rp"])
    raw_doc: dict[str, Any] = dict(load_alerts())
    raw_doc["_settings"] = settings
    ALERTS_PATH.write_text(json.dumps(raw_doc, indent=2), encoding="utf-8")
    return settings


def save_alerts(updates: dict[str, dict[str, float]]) -> dict[str, dict[str, float]]:
    current = load_alerts()
    settings = load_radar_settings()
    for gid, vals in updates.items():
        if gid not in current or not isinstance(vals, dict):
            continue
        good = round(float(vals.get("good_below", current[gid]["good_below"])), 2)
        steal = round(float(vals.get("steal_below", current[gid]["steal_below"])), 2)
        if steal > good:
            steal = good
        current[gid] = {"good_below": good, "steal_below": steal}
    out_doc: dict[str, Any] = dict(current)
    out_doc["_settings"] = settings
    ALERTS_PATH.write_text(json.dumps(out_doc, indent=2), encoding="utf-8")
    return current


def _load_telegram_raw() -> dict[str, Any]:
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
    cfg = _load_telegram_raw()
    token = cfg["bot_token"]
    masked = "••••••••" if token else ""
    is_conf = bool(token and cfg["chat_id"])
    return {
        "enabled": cfg["enabled"],
        "configured": is_conf,
        "masked_token": masked,
        "chat_id": "",
        "chat_label": "Privado" if is_conf else "",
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


def _mask_secret(val: str) -> str:
    s = str(val or "").strip()
    return "••••••••" if s else ""


def _load_cron_local() -> dict[str, Any]:
    default_cfg: dict[str, Any] = {
        "gh_token": "",
        "cjo_api_key": "",
        "job_id": None,
        "interval_min": 20,
        "enabled": False,
    }
    if not CRON_LOCAL_PATH.is_file():
        return default_cfg
    try:
        loaded = json.loads(CRON_LOCAL_PATH.read_text(encoding="utf-8"))
        if isinstance(loaded, dict):
            return {**default_cfg, **loaded}
    except Exception:
        pass
    return default_cfg


def _save_cron_local(cfg: dict[str, Any]) -> None:
    CRON_LOCAL_PATH.write_text(json.dumps(cfg, indent=2, ensure_ascii=False), encoding="utf-8")


def get_cron_public_status(cloud_mode: bool = False) -> dict[str, Any]:
    if cloud_mode:
        return {
            "configured": False,
            "enabled": False,
            "interval_min": 20,
            "job_id": None,
            "masked_gh": "",
            "masked_cjo": "",
        }
    cfg = _load_cron_local()
    gh = str(cfg.get("gh_token") or "").strip()
    cjo = str(cfg.get("cjo_api_key") or "").strip()
    jid = cfg.get("job_id")
    return {
        "configured": bool(gh and cjo and jid),
        "enabled": bool(cfg.get("enabled", False)),
        "interval_min": int(cfg.get("interval_min") or 20),
        "job_id": None,
        "masked_gh": _mask_secret(gh),
        "masked_cjo": _mask_secret(cjo),
    }


def trigger_cloud_workflow_now(gh_token: str = "", trigger_source: str = "manual_local") -> None:
    token = (gh_token or "").strip() or str(_load_cron_local().get("gh_token") or "").strip()
    if not token:
        raise ValueError("Falta el Token de GitHub para lanzar el escaneo en la nube.")
    url = f"https://api.github.com/repos/{GITHUB_REPO_SLUG}/actions/workflows/{GITHUB_WORKFLOW_FILE}/dispatches"
    body = json.dumps({"ref": "main", "inputs": {"trigger_source": trigger_source}}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        method="POST",
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "Content-Type": "application/json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "RadarSniperGPU/3.4",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            if resp.status not in (200, 201, 204):
                raise RuntimeError(f"GitHub devolvió HTTP {resp.status}")
    except urllib.error.HTTPError as exc:
        err_body = ""
        try:
            err_body = exc.read().decode("utf-8", errors="ignore")
        except Exception:
            pass
        if exc.code in (401, 403):
            raise RuntimeError(
                f"GitHub rechazó el Token (HTTP {exc.code}). Asegúrate de activar el permiso 'Actions: Read and write' solo para el repo {GITHUB_REPO_SLUG}."
            ) from exc
        if exc.code == 404:
            raise RuntimeError(
                f"No se encontró el workflow {GITHUB_WORKFLOW_FILE} (HTTP 404). Comprueba que el Token tiene acceso a {GITHUB_REPO_SLUG} y que v3.4 está subida a GitHub."
            ) from exc
        raise RuntimeError(f"Error de GitHub API (HTTP {exc.code}): {err_body[:160]}") from exc


def _cronjob_api_request(method: str, path: str, api_key: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    url = f"https://api.cron-job.org{path}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "RadarSniperGPU/3.4",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read().decode("utf-8", errors="ignore").strip()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        err_body = ""
        try:
            err_body = exc.read().decode("utf-8", errors="ignore")
        except Exception:
            pass
        if exc.code in (401, 403):
            raise RuntimeError("API Key de cron-job.org inválida o sin permisos (HTTP 401/403).") from exc
        raise RuntimeError(f"Error de cron-job.org (HTTP {exc.code}): {err_body[:160]}") from exc


def configure_external_cron(
    gh_token: str,
    cjo_api_key: str,
    interval_min: int = 20,
    enabled: bool = True,
    trigger_test: bool = True,
) -> dict[str, Any]:
    prev = _load_cron_local()
    final_gh = gh_token.strip() or str(prev.get("gh_token") or "").strip()
    final_cjo = cjo_api_key.strip() or str(prev.get("cjo_api_key") or "").strip()
    if not final_gh:
        raise ValueError("Introduce tu GitHub Token (con permiso Actions: Read and write).")
    if not final_cjo:
        raise ValueError("Introduce tu API Key gratuita de cron-job.org.")

    interval = interval_min if interval_min in (15, 20, 30) else 20
    minutes_map = {
        15: [4, 19, 34, 49],
        20: [4, 24, 44],
        30: [9, 39],
    }

    if trigger_test and enabled:
        trigger_cloud_workflow_now(final_gh, trigger_source="auto_cron")

    dispatch_url = f"https://api.github.com/repos/{GITHUB_REPO_SLUG}/actions/workflows/{GITHUB_WORKFLOW_FILE}/dispatches"
    job_obj = {
        "title": f"Radar Sniper GPU 24/7 ({GITHUB_REPO_SLUG})",
        "url": dispatch_url,
        "enabled": bool(enabled),
        "saveResponses": True,
        "requestMethod": 1,  # POST
        "extendedData": {
            "headers": {
                "Authorization": f"Bearer {final_gh}",
                "Accept": "application/vnd.github+json",
                "Content-Type": "application/json",
                "X-GitHub-Api-Version": "2022-11-28",
                "User-Agent": "RadarSniperGPU-CronJob/3.4",
            },
            "body": json.dumps({"ref": "main", "inputs": {"trigger_source": "auto_cron"}}),
        },
        "schedule": {
            "timezone": "Europe/Madrid",
            "expiresAt": 0,
            "hours": [-1],
            "mdays": [-1],
            "minutes": minutes_map[interval],
            "months": [-1],
            "wdays": [-1],
        },
    }

    existing_id = prev.get("job_id")
    list_res = _cronjob_api_request("GET", "/jobs", final_cjo)
    jobs_list = list_res.get("jobs", []) if isinstance(list_res, dict) else []
    found_id = None
    for j in jobs_list:
        if not isinstance(j, dict):
            continue
        if existing_id and j.get("jobId") == existing_id:
            found_id = existing_id
            break
        if str(j.get("url", "")) == dispatch_url:
            found_id = j.get("jobId")

    if found_id is not None:
        _cronjob_api_request("PATCH", f"/jobs/{found_id}", final_cjo, {"job": job_obj})
        job_id = found_id
    else:
        created = _cronjob_api_request("PUT", "/jobs", final_cjo, {"job": job_obj})
        job_id = created.get("jobId")

    _save_cron_local(
        {
            "gh_token": final_gh,
            "cjo_api_key": final_cjo,
            "job_id": job_id,
            "interval_min": interval,
            "enabled": bool(enabled),
        }
    )
    return get_cron_public_status(cloud_mode=False)


def compute_alert_level(offer: StoreOffer, alerts: dict[str, dict[str, float]]) -> str:
    if offer.price is None or offer.availability == "out_of_stock":
        return "none"
    if offer.category == "psu" and load_radar_settings().get("hide_psu", False):
        return "none"
    grp = alerts.get(offer.group_id)
    if not grp:
        return "none"
    eval_price = (
        offer.landed_price
        if (offer.region == "EU" and offer.landed_price is not None)
        else offer.price
    )
    if eval_price <= grp["steal_below"]:
        return "steal"
    if eval_price <= grp["good_below"]:
        return "good"
    return "none"


def _decorate_trust(offer: StoreOffer) -> None:
    info = classify_domain_trust(offer.url)
    offer.trust_tier = info.get("trust_tier", "unknown")
    offer.trust_note = info.get("type_label", "")


def _extract_alerted_entry(val: Any) -> tuple[str | None, float | None]:
    if isinstance(val, dict) and val.get("price") is not None:
        return str(val.get("level") or "good"), round(float(val["price"]), 2)
    if isinstance(val, (int, float)):
        return "good", round(float(val), 2)
    return None, None


def _fetch_remote_cloud_alerted() -> dict[str, Any]:
    """Fetch latest cloud radar-state alerted memory so local daemon never re-notifies cloud-alerted deals."""
    url = f"https://raw.githubusercontent.com/{GITHUB_REPO_SLUG}/radar-state/cloud_state.json?t={int(time.time())}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "RadarSniperGPU/4.1", "Cache-Control": "no-cache"},
    )
    try:
        with urllib.request.urlopen(req, timeout=3) as resp:
            data = json.loads(resp.read().decode("utf-8", errors="ignore"))
            if isinstance(data, dict) and isinstance(data.get("alerted"), dict):
                return dict(data["alerted"])
    except Exception:
        pass
    return {}


def _fetch_ms_rewards_sku_page(sku_id: str) -> tuple[str, list[dict[str, Any]]]:
    url = f"https://rewards.bing.com/redeem/sku/{sku_id}?mkt=es-ES&cc=ES"
    req = urllib.request.Request(
        url,
        headers={
            **HEADERS,
            "Accept-Language": "es-ES,es;q=0.9",
            "Cookie": "_EDGE_S=mkt=es-es&ui=es-es",
        },
    )
    with _get_host_semaphore(url):
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
    unesc = raw.replace('\\"', '"')
    m_country = re.search(r'"userCountry":"([^"]+)"', unesc)
    country = (m_country.group(1) if m_country else "ES").upper()
    m_items = re.search(r'"items":(\[\{.*?\}\]),"coupons"', unesc)
    if not m_items:
        return country, []
    try:
        items_raw = json.loads(m_items.group(1))
    except json.JSONDecodeError:
        return country, []
    return country, items_raw if isinstance(items_raw, list) else []


def check_ms_rewards_lol_rp() -> dict[str, Any]:
    """Check public Microsoft Rewards Spain SSR page for League of Legends RP restock (no login needed)."""
    checked_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    sku_used = MS_REWARDS_LOL_SKU
    try:
        country, items_raw = _fetch_ms_rewards_sku_page(sku_used)
        # Fallback: if Microsoft ever rotates the Spain LoL SKU ID, discover it from /redeem?mkt=es-ES&cc=ES
        if not items_raw:
            cat_url = "https://rewards.bing.com/redeem?mkt=es-ES&cc=ES"
            req_cat = urllib.request.Request(
                cat_url,
                headers={**HEADERS, "Accept-Language": "es-ES,es;q=0.9", "Cookie": "_EDGE_S=mkt=es-es&ui=es-es"},
            )
            with _get_host_semaphore(cat_url):
                with urllib.request.urlopen(req_cat, timeout=15) as resp_cat:
                    cat_txt = resp_cat.read().decode("utf-8", errors="replace").replace('\\"', '"')
            for m in re.finditer(r"/redeem/sku/([0-9]{10,14})", cat_txt):
                window = cat_txt[max(0, m.start() - 120) : min(len(cat_txt), m.end() + 500)].lower()
                if "league of legends" in window or "riot" in window:
                    sku_used = m.group(1)
                    country, items_raw = _fetch_ms_rewards_sku_page(sku_used)
                    if items_raw:
                        break
    except Exception as exc:
        return {
            "id": "ms-rewards-lol-rp",
            "sku": sku_used,
            "url": f"https://rewards.bing.com/redeem/sku/{sku_used}",
            "status": "error",
            "country": "ES",
            "in_stock": False,
            "title": "Tarjeta regalo de League of Legends: 575 RP",
            "denomination": "575 RP",
            "points": 6500,
            "denominations": [],
            "reason": f"{type(exc).__name__}: {exc}",
            "checked_at": checked_at,
        }

    if not items_raw:
        return {
            "id": "ms-rewards-lol-rp",
            "sku": sku_used,
            "url": f"https://rewards.bing.com/redeem/sku/{sku_used}",
            "status": "error",
            "country": country or "ES",
            "in_stock": False,
            "title": "Tarjeta regalo de League of Legends: 575 RP",
            "denomination": "575 RP",
            "points": 6500,
            "denominations": [],
            "reason": "Ficha no encontrada en el catálogo público de Microsoft Rewards ES",
            "checked_at": checked_at,
        }

    denoms: list[dict[str, Any]] = []
    for it in items_raw:
        if not isinstance(it, dict):
            continue
        dis = it.get("isDisabled")
        in_stock = not (dis is True or str(dis).lower() == "true")
        denoms.append(
            {
                "id": str(it.get("id") or sku_used),
                "title": str(it.get("fullTitle") or it.get("title") or "Tarjeta regalo de League of Legends"),
                "denomination": str(it.get("denominationTitle") or ""),
                "points": int(it["price"]) if isinstance(it.get("price"), (int, float)) else None,
                "in_stock": in_stock,
            }
        )

    primary = denoms[0]
    return {
        "id": "ms-rewards-lol-rp",
        "sku": sku_used,
        "url": f"https://rewards.bing.com/redeem/sku/{sku_used}",
        "status": "ok",
        "country": country or "ES",
        "in_stock": any(d["in_stock"] for d in denoms),
        "title": primary["title"],
        "denomination": primary["denomination"] or "575 RP",
        "points": primary["points"],
        "denominations": denoms,
        "checked_at": checked_at,
    }


def _evaluate_rewards_telegram_alert(
    rewards_data: dict[str, Any] | None,
    alerted: dict[str, Any],
) -> tuple[str | None, bool]:
    """Return (telegram_message_or_None, alerted_changed) for Microsoft Rewards LoL RP restocks."""
    if not rewards_data or not load_radar_settings().get("watch_lol_rp", True):
        return None, False
    if rewards_data.get("status") != "ok":
        # Never wipe memory on transient network errors
        return None, False

    if not rewards_data.get("in_stock"):
        if REWARDS_ALERT_KEY in alerted:
            del alerted[REWARDS_ALERT_KEY]
            return None, True
        return None, False

    avail_denoms = [d for d in rewards_data.get("denominations", []) if d.get("in_stock")]
    avail_ids = sorted(str(d.get("id") or rewards_data.get("sku")) for d in avail_denoms) or [
        str(rewards_data.get("sku") or MS_REWARDS_LOL_SKU)
    ]
    prev = alerted.get(REWARDS_ALERT_KEY)
    prev_ids = prev.get("skus", []) if isinstance(prev, dict) else []
    if prev and all(sid in prev_ids for sid in avail_ids):
        return None, False

    lines = [
        f"• 🇪🇸 {d.get('title') or 'Tarjeta regalo de League of Legends RP'} — {d.get('points') or '?'} ptos. (¡DISPONIBLE PARA CANJEAR!)"
        for d in (avail_denoms or [rewards_data])
    ]
    msg = (
        "🎮🚨 ¡STOCK REPUESTO EN MICROSOFT REWARDS! 🚨🎮\n\n"
        + "\n".join(lines)
        + f"\n  🔗 {rewards_data.get('url') or MS_REWARDS_LOL_URL}"
    )
    alerted[REWARDS_ALERT_KEY] = {
        "in_stock": True,
        "skus": sorted(set(prev_ids) | set(avail_ids)),
        "checked_at": rewards_data.get("checked_at", ""),
    }
    return msg, True


def _notify_telegram_if_triggered(
    offers: list[StoreOffer],
    external_alerted: dict[str, Any] | None = None,
    best_es_override: dict[str, float] | None = None,
    rewards_data: dict[str, Any] | None = None,
) -> dict[str, Any]:
    cfg = _load_telegram_raw()
    alerted: dict[str, Any] = (
        dict(external_alerted) if external_alerted is not None else dict(cfg.get("alerted", {}))
    )

    best_es = best_es_override if best_es_override is not None else _annotate_vs_spain(offers)
    alerts = load_alerts()
    groups_by_id = {g["id"]: g for g in load_catalog().get("groups", [])}

    steal_lines: list[str] = []
    good_lines: list[str] = []
    changed = False

    if external_alerted is None and os.environ.get("RADAR_SKIP_REMOTE_ALERTED") != "1":
        remote_alerted = _fetch_remote_cloud_alerted()
        if (
            REWARDS_ALERT_KEY in remote_alerted
            and isinstance(remote_alerted[REWARDS_ALERT_KEY], dict)
            and REWARDS_ALERT_KEY not in alerted
        ):
            alerted[REWARDS_ALERT_KEY] = dict(remote_alerted[REWARDS_ALERT_KEY])
            changed = True
        for oid, rval in remote_alerted.items():
            r_lvl, r_price = _extract_alerted_entry(rval)
            if r_price is None:
                continue
            l_lvl, l_price = _extract_alerted_entry(alerted.get(oid))
            if (
                l_price is None
                or r_price < l_price - 0.01
                or (abs(r_price - l_price) <= 0.01 and r_lvl == "steal" and l_lvl != "steal")
            ):
                alerted[oid] = {"level": r_lvl or "good", "price": r_price}
                changed = True

    flag_map = {"ES": "🇪🇸", "DE": "🇩🇪", "PT": "🇵🇹"}

    for offer in offers:
        _apply_geo_and_landed_pricing(offer)
        lvl = compute_alert_level(offer, alerts)
        offer.alert_level = lvl
        eval_price = (
            round(
                float(
                    offer.landed_price
                    if (offer.region == "EU" and offer.landed_price is not None)
                    else offer.price
                ),
                2,
            )
            if offer.price is not None
            else None
        )
        # Never wipe alerted memory on transient timeouts, blocks, cached snapshots, or stock flickers
        if (
            offer.status != "ok"
            or offer.price is None
            or eval_price is None
            or offer.source == "cached_local"
            or offer.availability == "out_of_stock"
        ):
            continue

        prev_lvl, prev_price = _extract_alerted_entry(alerted.get(offer.id))

        # Only clear alerted memory when a live, in-stock offer genuinely rises out of deal territory
        # AND its price actually changed (>= 0.50 EUR vs the notified price)
        if lvl == "none":
            if offer.id in alerted and (prev_price is None or abs(eval_price - prev_price) >= 0.50):
                del alerted[offer.id]
                changed = True
            continue

        # EU anti-spam rule: only mute a foreign deal when Spain ALSO has the same exact model
        # within your alert threshold (you already get that Spanish alert) and the saving is < 35 EUR.
        # If Spain is expensive (e.g. 800 EUR) or has no stock, the EU deal ALWAYS alerts.
        es_ref = best_es.get(_offer_compare_key(offer, groups_by_id)) if offer.region == "EU" else None
        savings_vs_es = round(es_ref - eval_price, 2) if es_ref is not None else None
        if offer.region == "EU" and es_ref is not None:
            es_good_below = float(alerts.get(offer.group_id, {}).get("good_below", 0.0))
            spain_also_cheap = es_ref <= es_good_below
            if spain_also_cheap and savings_vs_es < EU_MIN_SAVINGS_ALERT_EUR:
                continue

        same_price = prev_price is not None and abs(eval_price - prev_price) < 0.05
        if same_price:
            should_fire = False
        else:
            should_fire = (
                prev_price is None
                or (eval_price <= round(prev_price - 1.00, 2))
                or (lvl == "steal" and prev_lvl != "steal" and eval_price < round(prev_price - 0.05, 2))
            )
        if should_fire:
            grp = groups_by_id.get(offer.group_id, {})
            grp_name = grp.get("short_name", offer.group_id)
            targets = alerts.get(offer.group_id, {})
            flag = flag_map.get(offer.country, "🌍")
            cond_tag = " [REACONDICIONADA]" if offer.condition == "Reacondicionada" else ""
            mkt_warn = " ⚠️(Revisar vendedor)" if offer.trust_tier == "hybrid" else ""
            if offer.region == "EU":
                vat_diff = round((offer.vat_adjusted_price or offer.price) - offer.price, 2)
                vat_sign = "+" if vat_diff >= 0 else ""
                fwd_txt = " 📦(con ~20€ reenviador)" if offer.requires_forwarder else ""
                sav_txt = f" | 🔥 Ahorras {savings_vs_es:.0f}€ vs España" if savings_vs_es is not None else ""
                price_line = (
                    f"  💰 {eval_price:.2f} € PUESTO EN MADRID (Web: {offer.price:.2f}€ · {vat_sign}{vat_diff:.2f}€ IVA 21% · +{offer.shipping or 0:.2f}€ envío){fwd_txt}{sav_txt}\n"
                    f"  🎯 Umbral: ≤ {targets.get(lvl + '_below', 0):.0f} €"
                )
            else:
                ship_note = (
                    "envío gratis"
                    if offer.shipping == 0
                    else (f"+ {offer.shipping:.2f}€ envío" if offer.shipping else "envío s/d")
                )
                price_line = f"  💰 {offer.price:.2f} € ({ship_note}) | Umbral: ≤ {targets.get(lvl + '_below', 0):.0f} €"

            entry = (
                f"• {flag} [{grp_name}]{cond_tag} {offer.store}{mkt_warn} — {offer.title}\n"
                f"{price_line}\n"
                f"  🔗 {offer.url}"
            )
            if lvl == "steal":
                steal_lines.append(entry)
            else:
                good_lines.append(entry)

            alerted[offer.id] = {"level": lvl, "price": eval_price}
            changed = True

    rewards_msg, rw_changed = _evaluate_rewards_telegram_alert(rewards_data, alerted)
    if rw_changed:
        changed = True

    if changed and external_alerted is None:
        cfg["alerted"] = alerted
        _save_telegram_raw(cfg)

    if cfg["enabled"] and cfg["bot_token"] and cfg["chat_id"] and (steal_lines or good_lines or rewards_msg):
        blocks: list[str] = []
        if rewards_msg:
            blocks.append(rewards_msg)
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
    m_ldlc = re.search(r"(\d[\d\s\xa0]*)\s*€\s*(\d{2})\b", text)
    if m_ldlc:
        euros = re.sub(r"[\s\xa0]", "", m_ldlc.group(1))
        cents = m_ldlc.group(2)
        try:
            return round(float(f"{euros}.{cents}"), 2)
        except ValueError:
            pass
    m_num = re.search(r"\d{1,3}(?:[.\s\xa0]\d{3})+(?:,\d{1,2})|\d+(?:[.,]\d{1,2})", text)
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
    if any(
        x in lower
        for x in (
            "outofstock",
            "out of stock",
            "agotado",
            "sin stock",
            "soldout",
            "discontinued",
            "nicht verfügbar",
            "ausverkauft",
            "esgotado",
            "sem stock",
        )
    ):
        return "out_of_stock"
    if any(
        x in lower
        for x in (
            "instock",
            "in stock",
            "limitedavailability",
            "disponible",
            "en stock",
            "lagernd",
            "auf lager",
            "em stock",
        )
    ):
        return "in_stock"
    return "unknown"


def _verify_html_availability(soup: BeautifulSoup, url: str, current_avail: str) -> str:
    """Cross-check real buy buttons & stock banners (fixes stores like Coolmod whose JSON-LD says InStock on sold-out items)."""
    if current_avail == "out_of_stock":
        return "out_of_stock"

    host = urlparse(url).netloc.lower()

    # Collect visible button / CTA texts
    cta_texts = [
        el.get_text(" ", strip=True).lower()
        for el in soup.select("button, a.btn, input[type='submit'], [class*='add-to-cart'], [id*='add-to-cart'], [class*='buy']")
        if el.get_text(" ", strip=True) or el.get("value")
    ]
    has_buy_cta = any(
        any(k in t for k in ("añadir a la cesta", "añadir al carrito", "añadir al carro", "comprar ahora", "añadir"))
        and "no disponible" not in t
        and "agotado" not in t
        for t in cta_texts
    )

    # Collect explicit stock badge / status container texts
    stock_texts = [
        el.get_text(" ", strip=True).lower()
        for el in soup.select("[class*='stock'], [id*='stock'], [class*='avail'], [class*='disponib'], .product-unavailable, .out-of-stock")
        if el.get_text(" ", strip=True) and len(el.get_text(" ", strip=True)) < 140
    ]
    explicit_oos = any(
        any(
            phrase in t
            for phrase in (
                "no disponible",
                "sin stock",
                "agotado",
                "producto no disponible",
                "avísame cuando esté disponible",
                "descatalogado",
                "rupture de stock",
                "épuisé",
            )
        )
        and "en stock" not in t
        for t in stock_texts
    )

    # Geizhals single-SKU offer list check
    if "geizhals." in host:
        return "in_stock" if len(soup.select(".offer, [id^='offer__']")) > 0 else current_avail

    # Coolmod specifically emits InStock in JSON-LD even when sold out (no 'Añadir a la cesta' button + 'No disponible')
    if "coolmod.com" in host:
        if not has_buy_cta:
            return "out_of_stock"
        return "in_stock"

    # General cross-check across all other stores
    if explicit_oos and not has_buy_cta:
        return "out_of_stock"

    return current_avail


def _iter_json_ld_objects(node: Any):
    if isinstance(node, dict):
        yield node
        for val in node.values():
            yield from _iter_json_ld_objects(val)
    elif isinstance(node, list):
        for item in node:
            yield from _iter_json_ld_objects(item)


def _extract_from_json_ld(soup: BeautifulSoup) -> tuple[float | None, float | None, str, str]:
    """Return (price, shipping, availability, product_name) from Product JSON-LD."""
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
            pname = str(obj.get("name") or "").strip()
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
                return price, shipping, avail, pname
    return None, None, "unknown", ""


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


_HOST_SEMAPHORES_LOCK = threading.Lock()
_HOST_SEMAPHORES: dict[str, threading.Semaphore] = {}


def _get_host_semaphore(url: str) -> threading.Semaphore:
    host = urlparse(url).netloc.lower().removeprefix("www.") or "default"
    with _HOST_SEMAPHORES_LOCK:
        sem = _HOST_SEMAPHORES.get(host)
        if sem is None:
            sem = threading.Semaphore(3)
            _HOST_SEMAPHORES[host] = sem
        return sem


def _open_html(url: str, timeout: int = 15) -> str:
    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    opener.addheaders = list(HEADERS.items())
    with _get_host_semaphore(url):
        with opener.open(url, timeout=timeout) as resp:
            return resp.read().decode("utf-8", errors="replace")


def _extract_gpu_specs(text: str) -> tuple[int | None, int | None, int | None]:
    """Extract (length_mm, width_mm, recommended_psu_w) from product page text."""
    length_mm: int | None = None
    width_mm: int | None = None
    psu_w: int | None = None

    # 1) Full L x W x H mm triple (most reliable on Coolmod, Neobyte, PCBox, Dynos)
    triples = re.findall(
        r"\b([1234]\d{2}(?:[.,]\d+)?)\s*[x×]\s*([12]?\d{2}(?:[.,]\d+)?)\s*[x×]\s*(\d{2}(?:[.,]\d+)?)\s*mm\b",
        text,
        re.I,
    )
    if triples:
        # Pick the first plausible desktop GPU dimension triple (L: 160-440, W: 85-190, H: 25-95)
        for l_s, w_s, h_s in triples:
            l_v = float(l_s.replace(",", "."))
            w_v = float(w_s.replace(",", "."))
            h_v = float(h_s.replace(",", "."))
            if 160 <= l_v <= 440 and 85 <= w_v <= 190 and 25 <= h_v <= 95:
                length_mm = int(round(l_v))
                width_mm = int(round(w_v))
                break

    # 2) Explicit labeled length / width (LDLC, Coolmod, PCBox prose)
    if length_mm is None:
        m_len = re.search(
            r"(?:longitud|largo|length)\s*(?:de|:)?\s*([1234]\d{2}(?:[.,]\d+)?)\s*mm\b",
            text,
            re.I,
        )
        if m_len:
            l_v = float(m_len.group(1).replace(",", "."))
            if 160 <= l_v <= 440:
                length_mm = int(round(l_v))

    if width_mm is None:
        m_w = re.search(
            r"(?:anchura|ancho|altura|height|width)\s*(?:de|:)?\s*([12]?\d{2}(?:[.,]\d+)?)\s*mm\b",
            text,
            re.I,
        )
        if m_w:
            w_v = float(m_w.group(1).replace(",", "."))
            if 85 <= w_v <= 190:
                width_mm = int(round(w_v))

    # 3) Recommended PSU wattage (avoid matching PSU products or unrelated numbers)
    m_psu = re.search(
        r"(?:fuente\s+(?:de\s+alimentaci[oó]n\s+)?recomendada|alimentaci[oó]n\s+recomendada|recommended\s+psu|potencia\s+m[ií]nima\s+del\s+sistema)[^.]{0,35}\b(500|550|600|650|700|750|800|850|900|1000|1200)\s*w\b",
        text,
        re.I,
    )
    if m_psu:
        psu_w = int(m_psu.group(1))

    return length_mm, width_mm, psu_w


def check_gpu_compatibility(
    title: str,
    category: str,
    page_text: str = "",
) -> tuple[bool, int | None, int | None, int | None, str]:
    """Verify whether a GPU fits the user's Nox Hummer MC 2.0 + 750W PSU + B550M build."""
    if category != "gpu":
        return True, None, None, None, ""

    low_title = title.lower()
    for kw in PC_COMPAT_PROFILE["blocked_keywords"]:
        if kw in low_title:
            return (
                False,
                None,
                None,
                None,
                f"Incompatible con tu PC ({kw}: refrigeración líquida/gama fuera de fuente 750W)",
            )

    length_mm, width_mm, psu_w = _extract_gpu_specs(page_text) if page_text else (None, None, None)

    if length_mm is not None and length_mm > PC_COMPAT_PROFILE["max_gpu_length_mm"]:
        return (
            False,
            length_mm,
            width_mm,
            psu_w,
            f"Demasiado larga ({length_mm} mm > margen seguro {PC_COMPAT_PROFILE['max_gpu_length_mm']} mm en tu Nox Hummer MC 2.0)",
        )

    if width_mm is not None and width_mm > PC_COMPAT_PROFILE["max_gpu_width_mm"]:
        return (
            False,
            length_mm,
            width_mm,
            psu_w,
            f"Demasiado ancha ({width_mm} mm > {PC_COMPAT_PROFILE['max_gpu_width_mm']} mm; chocaría el cable con el panel lateral)",
        )

    if psu_w is not None and psu_w > PC_COMPAT_PROFILE["max_psu_rec_watts"]:
        return (
            False,
            length_mm,
            width_mm,
            psu_w,
            f"Requiere fuente recomendada de {psu_w}W (supera tu objetivo de {PC_COMPAT_PROFILE['max_psu_rec_watts']}W)",
        )

    return True, length_mm, width_mm, psu_w, ""


def fetch_store(store: dict[str, Any]) -> StoreOffer:
    """Fetch and parse a single configured store product URL."""
    checked_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    default_ship = store.get("shipping_default")
    default_ship_val = round(float(default_ship), 2) if default_ship is not None else None
    is_custom = bool(store.get("custom", False))

    base_offer = StoreOffer(
        id=store["id"],
        group_id=store["group_id"],
        category=store["category"],
        store=store["store"],
        title=store["title"],
        condition=store["condition"],
        url=store["url"],
        accent=store.get("accent", "#38bdf8"),
        status="error",
        shipping=default_ship_val,
        checked_at=checked_at,
        custom=is_custom,
    )
    _decorate_trust(base_offer)
    _apply_geo_and_landed_pricing(base_offer, store)

    try:
        raw = _open_html(store["url"], timeout=15)
    except urllib.error.HTTPError as exc:
        if exc.code in (404, 410):
            base_offer.status = "discontinued"
            base_offer.availability = "out_of_stock"
            base_offer.reason = f"Producto retirado por la tienda (HTTP {exc.code})"
            return base_offer
        base_offer.status = "blocked" if exc.code in (403, 429, 503) else "error"
        base_offer.reason = (
            f"Protección anti-bot (HTTP {exc.code}) — explorar en 1 clic o fijar precio"
            if base_offer.status == "blocked"
            else f"HTTP {exc.code} {exc.reason}"
        )
        return base_offer
    except Exception as exc:
        base_offer.reason = f"{type(exc).__name__}: {exc}"
        return base_offer

    soup = BeautifulSoup(raw, "html.parser")
    page_title = soup.title.string.strip() if soup.title and soup.title.string else ""
    block_reason = _detect_bot_block(page_title, raw)
    if block_reason:
        base_offer.status = "blocked"
        base_offer.reason = block_reason
        return base_offer

    price, shipping, avail, ld_name = _extract_from_json_ld(soup)
    if price is None:
        price, meta_avail = _extract_from_meta(soup)
        if avail == "unknown":
            avail = meta_avail
    if price is None:
        price = _extract_from_selectors(soup)

    avail = _verify_html_availability(soup, store["url"], avail)

    if shipping is None:
        shipping = default_ship_val

    if store["title"].startswith("Enlace personalizado") and (ld_name or page_title):
        clean_title = (ld_name or page_title.split("|")[0].split("-")[0]).strip()[:72]
        if clean_title:
            base_offer.title = clean_title

    # Physical & electrical compatibility verification for user's PC build
    page_plain = soup.get_text(" ", strip=True)
    ok_compat, len_mm, wid_mm, psu_w, compat_reason = check_gpu_compatibility(
        base_offer.title, base_offer.category, page_plain
    )
    base_offer.gpu_length_mm = len_mm
    base_offer.gpu_width_mm = wid_mm
    base_offer.gpu_psu_w = psu_w
    base_offer.compat_ok = ok_compat
    base_offer.compat_reason = compat_reason

    if price is None:
        if avail == "out_of_stock" and "descatalogado" in page_plain.lower()[:12000]:
            base_offer.status = "discontinued"
            base_offer.availability = "out_of_stock"
            base_offer.reason = "Producto descatalogado"
            return base_offer
        base_offer.status = "blocked"
        base_offer.shipping = shipping
        base_offer.reason = "Catálogo / listado general — abrir en navegador o fijar precio"
        return base_offer

    if avail == "out_of_stock" and "descatalogado" in page_plain.lower()[:12000]:
        base_offer.status = "discontinued"
        base_offer.price = price
        base_offer.shipping = shipping
        base_offer.availability = "out_of_stock"
        base_offer.source = "live"
        base_offer.reason = "Producto descatalogado"
        _apply_geo_and_landed_pricing(base_offer, store)
        return base_offer

    base_offer.status = "ok"
    base_offer.price = price
    base_offer.shipping = shipping
    base_offer.availability = avail
    base_offer.source = "live"
    _apply_geo_and_landed_pricing(base_offer, store)
    return base_offer


def _match_group(title: str, groups: list[dict[str, Any]]) -> dict[str, Any] | None:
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


def scan_refurb_or_search_feed(
    feed: dict[str, Any],
    groups: list[dict[str, Any]],
    existing_urls: set[str],
) -> list[StoreOffer]:
    """Universal scanner for refurbished pages, EU category listings, Geizhals, AND user-added search URLs."""
    checked_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    found: list[StoreOffer] = []
    is_geizhals = "geizhals." in feed["url"].lower()
    if is_geizhals:
        time.sleep(0.75)
    try:
        raw = _open_html(feed["url"], timeout=15)
    except Exception:
        return found

    soup = BeautifulSoup(raw, "html.parser")
    groups_by_id = {g["id"]: g for g in groups}
    forced_group_id = feed.get("target_group", "auto")
    kw_filter = str(feed.get("keyword_filter", "")).strip().lower()
    feed_cond = feed.get("condition", "Reacondicionada")
    is_custom = bool(feed.get("custom", False))

    # Collect (name, href, optional_inline_price, card_is_oos)
    candidates: list[tuple[str, str, float | None, bool]] = []

    def _card_looks_oos(card_text: str) -> bool:
        lt = card_text.lower()
        return any(k in lt for k in ("sin stock", "agotado", "no disponible", "rupture", "épuisé"))

    # 1) LDLC search/category items
    for li in soup.select("li.pdt-item"):
        a = li.select_one("h3.title-3 a")
        p = li.select_one(".price")
        if a and a.get("href"):
            name = a.get_text(" ", strip=True)
            if feed_cond == "Reacondicionada" and not is_custom:
                if "segunda mano" not in name.lower() and "reacond" not in name.lower():
                    continue
            href = urljoin(feed["url"], a["href"])
            val = _parse_float(p.get_text(" ", strip=True) if p else None)
            candidates.append((name, href, val, _card_looks_oos(li.get_text(" ", strip=True))))

    # 2) PrestaShop items (Neobyte, etc.)
    for art in soup.select("article.product-miniature"):
        a = art.select_one(".product-title a, h3 a, h2 a")
        p = art.select_one(".price")
        if a and a.get("href"):
            name = a.get_text(" ", strip=True)
            href = urljoin(feed["url"], a["href"])
            val = _parse_float(p.get_text(" ", strip=True) if p else None)
            candidates.append((name, href, val, _card_looks_oos(art.get_text(" ", strip=True))))

    # 3) WooCommerce items (LIFE Informàtica, etc.)
    for li in soup.select("li.product"):
        link = li.select_one("a[href*='/tienda/'], a.woocommerce-LoopProduct-link")
        h2 = li.select_one(".woocommerce-loop-product__title, h2")
        p = li.select_one("ins .amount, .price .amount, .price")
        if link and link.get("href"):
            name = h2.get_text(" ", strip=True) if h2 else li.get_text(" ", strip=True)[:90]
            href = urljoin(feed["url"], link["href"])
            val = _parse_float(p.get_text(" ", strip=True) if p else None)
            candidates.append((name, href, val, _card_looks_oos(li.get_text(" ", strip=True))))

    # 4) schema.org/ItemList (Coolmod, PCBox, Dynos, etc.)
    for sc in soup.find_all("script", type="application/ld+json"):
        txt = (sc.string or "").strip()
        if '"ItemList"' not in txt:
            continue
        try:
            parsed = json.loads(txt)
        except json.JSONDecodeError:
            continue
        for obj in _iter_json_ld_objects(parsed):
            if obj.get("@type") != "ItemList":
                continue
            for el in obj.get("itemListElement", []):
                if not isinstance(el, dict):
                    continue
                item_node = el.get("item") if isinstance(el.get("item"), dict) else el
                name = str(item_node.get("name") or "").strip()
                href = str(item_node.get("url") or "").strip()
                if name and href:
                    inline_offer = item_node.get("offers", {})
                    if isinstance(inline_offer, list) and inline_offer:
                        inline_offer = inline_offer[0]
                    val = _parse_float(inline_offer.get("price")) if isinstance(inline_offer, dict) else None
                    avail_raw = str(inline_offer.get("availability", "")) if isinstance(inline_offer, dict) else ""
                    candidates.append((name, urljoin(feed["url"], href), val, _normalize_availability(avail_raw) == "out_of_stock"))

    # 5) Geizhals.de comparator listings (exact SKUs only — skip multi-VRAM -v*.html variant groups)
    if is_geizhals:
        for art in soup.select("article.galleryview__item, .listview__item"):
            a = art.select_one("a.galleryview__name-link, a.listview__name-link")
            p = art.select_one("a.galleryview__price-link, .listview__price-link")
            if a and a.get("href") and p:
                clean_href = urljoin(feed["url"], a["href"].split("#")[0])
                if re.search(r"-v\d+\.html$", clean_href):
                    continue
                name = a.get_text(" ", strip=True)
                val = _parse_float(p.get_text(" ", strip=True))
                candidates.append((name, clean_href, val, False))

    # Sort candidates so cheapest in-stock offers per tier are picked first
    candidates.sort(key=lambda c: (1 if c[3] else 0, c[2] if c[2] is not None else 999999.0))
    max_per_group = int(feed.get("max_per_group", 10))
    group_counts: dict[str, int] = {}

    default_ship = feed.get("shipping_default")
    ship_val = round(float(default_ship), 2) if default_ship is not None else None

    matched_without_price: list[tuple[str, str, dict[str, Any]]] = []

    for name, href, val, card_oos in candidates:
        if href in existing_urls:
            continue
        if kw_filter and kw_filter not in name.lower():
            continue
        grp = (
            groups_by_id.get(forced_group_id)
            if forced_group_id and forced_group_id != "auto"
            else _match_group(name, groups)
        )
        if not grp:
            continue
        if group_counts.get(grp["id"], 0) >= max_per_group:
            continue
        # Early title-level compatibility filter before even fetching sub-pages
        title_ok, _, _, _, _ = check_gpu_compatibility(name, grp["category"])
        if not title_ok:
            continue
        existing_urls.add(href)
        min_valid = 140.0 if grp["category"] == "gpu" else 35.0
        if val is not None and val >= min_valid:
            group_counts[grp["id"]] = group_counts.get(grp["id"], 0) + 1
            short_hash = hashlib.sha1(href.encode("utf-8")).hexdigest()[:8]
            off = StoreOffer(
                id=f"dyn-{short_hash}",
                group_id=grp["id"],
                category=grp["category"],
                store=feed["store"],
                title=name[:72],
                condition=feed_cond,
                url=href,
                accent=feed.get("accent", "#e879f9"),
                status="ok",
                price=val,
                shipping=0.0 if (feed["store"].startswith("LDLC") and val >= 50) else ship_val,
                availability="out_of_stock" if card_oos else "in_stock",
                source="refurb_scan",
                checked_at=checked_at,
                custom=is_custom,
            )
            _decorate_trust(off)
            _apply_geo_and_landed_pricing(off, feed)
            found.append(off)
        elif val is None and len(matched_without_price) < 6:
            group_counts[grp["id"]] = group_counts.get(grp["id"], 0) + 1
            matched_without_price.append((name, href, grp))

    # Follow up to 6 matched ItemList URLs (like Coolmod Reacondicionados) to read exact JSON-LD price & stock!
    if matched_without_price:
        def _fetch_sub(item_tuple: tuple[str, str, dict[str, Any]]) -> StoreOffer | None:
            nm, u, grp = item_tuple
            short_hash = hashlib.sha1(u.encode("utf-8")).hexdigest()[:8]
            sub = fetch_store(
                {
                    "id": f"dyn-{short_hash}",
                    "group_id": grp["id"],
                    "category": grp["category"],
                    "store": feed["store"],
                    "title": nm[:72],
                    "condition": feed_cond,
                    "url": u,
                    "shipping_default": ship_val,
                    "accent": feed.get("accent", "#a855f7"),
                    "custom": is_custom,
                    "region": feed.get("region", ""),
                    "country": feed.get("country", ""),
                    "requires_forwarder": feed.get("requires_forwarder", False),
                }
            )
            if sub.status == "ok" and sub.price is not None:
                sub.source = "refurb_scan"
                return sub
            return None

        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as sub_pool:
            for res in sub_pool.map(_fetch_sub, matched_without_price):
                if res is not None:
                    found.append(res)

    return found


def add_custom_tracker_entry(
    url: str,
    entry_type: str,
    group_id: str,
    condition: str = "Nueva",
    title: str = "",
    keyword_filter: str = "",
) -> dict[str, Any]:
    """Add a user-supplied product URL or search/category URL to stores.json and fetch immediately."""
    clean_url = url.strip()
    if not clean_url.startswith(("http://", "https://")):
        raise ValueError("La URL debe empezar por https:// o http://")

    catalog = load_catalog()
    groups = {g["id"]: g for g in catalog.get("groups", [])}
    if entry_type == "product" and group_id not in groups:
        raise ValueError("Selecciona un modelo/gama válido para asociar sus alertas")

    trust = classify_domain_trust(clean_url)
    store_name = trust.get("name") or urlparse(clean_url).netloc.removeprefix("www.")
    ship_default = trust.get("shipping_default")
    accent = trust.get("accent", "#38bdf8")
    short_hash = hashlib.sha1(clean_url.encode("utf-8")).hexdigest()[:8]

    if entry_type == "search":
        new_feed = {
            "id": f"custom-feed-{short_hash}",
            "store": f"{store_name}" + (" Reacond." if condition == "Reacondicionada" else ""),
            "kind": "auto",
            "condition": condition,
            "target_group": group_id if group_id in groups else "auto",
            "keyword_filter": keyword_filter.strip(),
            "url": clean_url,
            "shipping_default": ship_default,
            "accent": accent,
            "custom": True,
            "title": title.strip() or f"Búsqueda en {store_name}",
        }
        feeds = [f for f in catalog.get("refurb_feeds", []) if f["url"] != clean_url]
        feeds.insert(0, new_feed)
        catalog["refurb_feeds"] = feeds
        save_catalog(catalog)
    else:
        grp = groups[group_id]
        new_store = {
            "id": f"custom-{short_hash}",
            "group_id": group_id,
            "category": grp["category"],
            "store": store_name,
            "title": title.strip() or f"Enlace personalizado ({grp['short_name']})",
            "condition": condition,
            "url": clean_url,
            "shipping_default": ship_default,
            "accent": accent,
            "custom": True,
        }
        # Pre-check compatibility BEFORE adding to stores.json!
        if grp["category"] == "gpu":
            probe = fetch_store(new_store)
            if not probe.compat_ok:
                raise ValueError(f"❌ Gráfica NO añadida — incompatible con tu PC: {probe.compat_reason}")
            if probe.title and not title.strip():
                new_store["title"] = probe.title

        stores = [s for s in catalog.get("stores", []) if s["url"] != clean_url]
        stores.insert(0, new_store)
        catalog["stores"] = stores
        save_catalog(catalog)

    return refresh_all_prices()


def remove_tracker_entry(entry_id: str) -> bool:
    """Remove a product link or search feed from stores.json (and purge from SQLite)."""
    catalog = load_catalog()
    before_s = len(catalog.get("stores", []))
    before_f = len(catalog.get("refurb_feeds", []))
    catalog["stores"] = [s for s in catalog.get("stores", []) if s["id"] != entry_id]
    catalog["refurb_feeds"] = [f for f in catalog.get("refurb_feeds", []) if f["id"] != entry_id]
    removed = (len(catalog["stores"]) < before_s) or (len(catalog["refurb_feeds"]) < before_f)
    if removed:
        save_catalog(catalog)
        if DB_PATH.is_file():
            with _DB_LOCK, sqlite3.connect(DB_PATH) as conn:
                conn.execute("DELETE FROM offers_history WHERE store_id = ?", (entry_id,))
                conn.commit()
    return removed


def _parse_iso_utc(ts: str | None) -> datetime | None:
    if not ts:
        return None
    try:
        dt = datetime.fromisoformat(str(ts).strip().replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except Exception:
        return None


def _age_hours(ts: str | None, now_utc: datetime | None = None) -> float:
    dt = _parse_iso_utc(ts)
    if dt is None:
        return 999999.0
    ref = now_utc or datetime.now(timezone.utc)
    return max(0.0, (ref - dt).total_seconds() / 3600.0)


def _compress_keepa_points(
    raw_pts: list[dict[str, Any]],
    category: str = "gpu",
    max_points: int = 500,
) -> list[dict[str, Any]]:
    """Keepa-style lossless change-point compression + daily heartbeats for multi-year history."""
    min_valid = 140.0 if category == "gpu" else 35.0
    by_ts: dict[str, dict[str, Any]] = {}
    for pt in raw_pts or []:
        if not isinstance(pt, dict):
            continue
        ts = str(pt.get("checked_at") or "").strip()
        if not ts:
            continue
        raw_p = pt.get("price")
        price_val: float | None = None
        if raw_p is not None:
            try:
                pf = round(float(raw_p), 2)
            except (TypeError, ValueError):
                continue
            if pf >= PLACEHOLDER_PRICE_EUR or pf < min_valid:
                continue
            price_val = pf
        raw_avail = pt.get("avail") or pt.get("availability")
        avail_val = str(raw_avail).strip() if raw_avail else ""
        if price_val is None and avail_val not in {"out_of_stock", "discontinued"}:
            continue
        by_ts[ts] = {
            "price": price_val,
            "avail": avail_val,
            "source": str(pt.get("source") or "live"),
            "checked_at": ts,
        }

    norm = sorted(by_ts.values(), key=lambda x: x["checked_at"])
    # Fill legacy points missing 'avail' from their chronological predecessor (prevents fake OOS/in_stock flips)
    last_known_avail = "in_stock"
    for item in norm:
        if item["avail"]:
            last_known_avail = item["avail"]
        else:
            item["avail"] = last_known_avail
    n = len(norm)
    if n <= 2:
        return norm

    must_keep: set[int] = {0, n - 1}
    for i in range(1, n):
        p_cur, p_prev = norm[i]["price"], norm[i - 1]["price"]
        a_cur, a_prev = norm[i]["avail"], norm[i - 1]["avail"]
        price_changed = (p_cur is None) != (p_prev is None) or (
            p_cur is not None and p_prev is not None and abs(p_cur - p_prev) >= 0.01
        )
        if price_changed or a_cur != a_prev:
            must_keep.add(i - 1)
            must_keep.add(i)

    heartbeat_keep: set[int] = set()
    seen_days: set[str] = {norm[idx]["checked_at"][:10] for idx in must_keep}
    for i in range(1, n - 1):
        if i in must_keep:
            continue
        day = norm[i]["checked_at"][:10]
        if day not in seen_days:
            seen_days.add(day)
            heartbeat_keep.add(i)

    combined = sorted(must_keep | heartbeat_keep)
    if len(combined) > max_points:
        # Drop oldest daily heartbeats first before ever touching change points
        hb_oldest = sorted(heartbeat_keep)
        drop_n = len(combined) - max_points
        dropped = set(hb_oldest[:drop_n])
        combined = [idx for idx in combined if idx not in dropped]
    if len(combined) > max_points:
        # Keep index 0 (first_seen) plus the newest (max_points - 1) points
        combined = [combined[0]] + combined[-(max_points - 1) :]

    return [norm[idx] for idx in combined]


def _compute_history_stats(
    pts: list[dict[str, Any]],
    current_price: float | None,
    current_avail: str,
) -> dict[str, Any]:
    valid_pairs: list[tuple[datetime | None, float]] = []
    for p in pts or []:
        if not isinstance(p, dict) or p.get("price") is None:
            continue
        try:
            pv = round(float(p["price"]), 2)
        except (TypeError, ValueError):
            continue
        valid_pairs.append((_parse_iso_utc(p.get("checked_at")), pv))

    if not valid_pairs:
        if current_price is not None:
            cp = round(float(current_price), 2)
            return {
                "min_price": cp,
                "max_price": cp,
                "avg_price_30d": cp,
                "first_seen_at": "",
                "is_historical_low": False,
            }
        return {
            "min_price": None,
            "max_price": None,
            "avg_price_30d": None,
            "first_seen_at": "",
            "is_historical_low": False,
        }

    prices = [v for _, v in valid_pairs]
    min_p = round(min(prices), 2)
    max_p = round(max(prices), 2)
    first_seen = str(pts[0].get("checked_at") or "") if pts else ""

    latest_dt = max((dt for dt, _ in valid_pairs if dt is not None), default=None)
    if latest_dt is not None:
        cutoff_sec = 30.0 * 86400.0
        recent_vals = [v for dt, v in valid_pairs if dt is None or (latest_dt - dt).total_seconds() <= cutoff_sec]
    else:
        recent_vals = prices
    avg_30d = round(sum(recent_vals) / len(recent_vals), 2) if recent_vals else None

    is_low = bool(
        current_price is not None
        and current_avail != "out_of_stock"
        and max_p >= min_p + 0.50
        and float(current_price) <= min_p + 0.01
    )
    return {
        "min_price": min_p,
        "max_price": max_p,
        "avg_price_30d": avg_30d,
        "first_seen_at": first_seen,
        "is_historical_low": is_low,
    }


def _apply_history_stats_to_offer(offer: StoreOffer, pts: list[dict[str, Any]]) -> None:
    stats = _compute_history_stats(pts, offer.price, offer.availability)
    offer.min_price = stats["min_price"]
    offer.max_price = stats["max_price"]
    offer.avg_price_30d = stats["avg_price_30d"]
    offer.first_seen_at = stats["first_seen_at"]
    offer.is_historical_low = stats["is_historical_low"]


def _update_cloud_state_from_local(offers: list[StoreOffer]) -> dict[str, Any]:
    """Merge live local offers (including stores that block US datacenter IPs) into cloud_state.json."""
    CLOUD_STATE_PATH.parent.mkdir(parents=True, exist_ok=True)
    state = _load_state_dict(CLOUD_STATE_PATH)

    for o in offers:
        if o.status == "ok" and o.price is not None:
            state["last_offers"][o.id] = asdict(o)
            pts = list(state["history"].get(o.id, []))
            if not pts or pts[-1].get("checked_at") != o.checked_at:
                pts.append(
                    {
                        "price": o.price,
                        "avail": o.availability,
                        "source": o.source,
                        "checked_at": o.checked_at,
                    }
                )
                state["history"][o.id] = _compress_keepa_points(pts, category=o.category)

    CLOUD_STATE_PATH.write_text(json.dumps(state, indent=2, ensure_ascii=False), encoding="utf-8")
    return state


def sync_changes_to_github() -> dict[str, Any]:
    """Push latest local prices (including Coolmod/PcComp/Reacond.), stores.json, and alerts.json to GitHub."""
    res_remote = subprocess.run(
        ["git", "remote", "get-url", "origin"],
        cwd=BASE_DIR,
        capture_output=True,
        text=True,
    )
    if res_remote.returncode != 0 or not res_remote.stdout.strip():
        raise RuntimeError(
            "Aún no has vinculado tu repositorio de GitHub. Ejecuta primero subir_a_github.bat una sola vez."
        )

    # 1) Save current local live snapshot into cloud_state.json & docs/ before syncing
    payload = get_dashboard_payload()
    live_objs = [StoreOffer(**{k: v for k, v in o.items() if k in StoreOffer.__dataclass_fields__}) for o in payload["offers"]]
    _update_cloud_state_from_local(live_objs)
    export_static_site(BASE_DIR / "docs", payload)

    # 2) Pull remote cloud updates first cleanly, then re-apply our fresh local snapshot on top
    subprocess.run(["git", "fetch", "origin", "main"], cwd=BASE_DIR, capture_output=True)
    subprocess.run(["git", "add", "stores.json", "alerts.json", "data/cloud_state.json", "docs/"], cwd=BASE_DIR, check=False)

    diff_res = subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=BASE_DIR)
    if diff_res.returncode != 0:
        commit_res = subprocess.run(
            ["git", "commit", "-m", "chore(local-sync): actualizar precios locales, enlaces y umbrales"],
            cwd=BASE_DIR,
            capture_output=True,
            text=True,
        )
        if commit_res.returncode != 0:
            raise RuntimeError(f"Error al guardar commit local: {commit_res.stderr.strip()}")
    else:
        # Force an empty trigger commit if user clicked Sync manually to force a cloud Actions refresh
        subprocess.run(
            ["git", "commit", "--allow-empty", "-m", "chore(local-sync): forzar actualizacion en la nube"],
            cwd=BASE_DIR,
            capture_output=True,
        )

    pull_res = subprocess.run(
        ["git", "pull", "--rebase", "--autostash", "-X", "theirs", "origin", "main"],
        cwd=BASE_DIR,
        capture_output=True,
        text=True,
    )
    if pull_res.returncode != 0:
        subprocess.run(["git", "rebase", "--abort"], cwd=BASE_DIR, capture_output=True)
        raise RuntimeError(
            f"Error al sincronizar cambios remotos: {pull_res.stderr.strip() or pull_res.stdout.strip()}"
        )

    push_res = subprocess.run(
        ["git", "push", "origin", "HEAD:main"],
        cwd=BASE_DIR,
        capture_output=True,
        text=True,
    )
    if push_res.returncode != 0:
        raise RuntimeError(f"Error al subir a GitHub: {push_res.stderr.strip() or push_res.stdout.strip()}")

    sha_res = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=BASE_DIR, capture_output=True, text=True)
    sha = sha_res.stdout.strip()
    return {
        "ok": True,
        "commit": sha,
        "remote": res_remote.stdout.strip(),
        "message": f"☁️ ¡Subido a GitHub ({sha})! GitHub Pages se actualizará en ~45 segundos.",
    }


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
        custom=bool(store.get("custom", False)),
    )
    _decorate_trust(offer)
    _save_snapshot([offer])
    _notify_telegram_if_triggered([offer])
    return offer


def _enrich_with_stats(offers: list[StoreOffer]) -> list[StoreOffer]:
    alerts = load_alerts()
    with _DB_LOCK, sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        for offer in offers:
            _decorate_trust(offer)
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


PLACEHOLDER_PRICE_EUR = 5000.0


def _drop_placeholder_prices(offers: list[StoreOffer]) -> list[StoreOffer]:
    """Discard fake 'sin precio' markers (9999 EUR), financing quotes (<140 EUR GPU), or prebuilt PCs."""
    cleaned: list[StoreOffer] = []
    for o in offers:
        if o.category == "gpu":
            ok_title, _, _, _, reason = check_gpu_compatibility(o.title, o.category)
            if not ok_title:
                o.compat_ok = False
                o.compat_reason = reason
                if o.id.startswith("dyn-"):
                    continue
        if o.price is not None and (o.price >= PLACEHOLDER_PRICE_EUR or (o.category == "gpu" and o.price < 140.0)):
            if o.id.startswith("dyn-"):
                continue
            o.price = None
            o.status = "blocked"
            o.availability = "unknown"
            o.reason = "La tienda muestra un precio marcador (sin precio real) — abrir manualmente"
        cleaned.append(o)
    return cleaned


def _partition_compatible(offers: list[StoreOffer]) -> tuple[list[StoreOffer], list[dict[str, str]]]:
    """Exclude GPUs that don't physically/electrically fit the user's PC build."""
    compatible: list[StoreOffer] = []
    rejected: list[dict[str, str]] = []
    for o in _drop_placeholder_prices(offers):
        if not o.compat_ok:
            rejected.append({"store": o.store, "title": o.title, "reason": o.compat_reason})
            continue
        compatible.append(o)
    return compatible, rejected


def refresh_all_prices() -> dict[str, Any]:
    init_db()
    catalog = load_catalog()
    stores = catalog.get("stores", [])
    groups = catalog.get("groups", [])
    feeds = catalog.get("refurb_feeds", [])

    with concurrent.futures.ThreadPoolExecutor(max_workers=min(12, max(4, len(stores)))) as pool:
        raw_offers = list(pool.map(fetch_store, stores))

    existing_urls = {s["url"] for s in stores}
    for feed in feeds:
        raw_offers.extend(scan_refurb_or_search_feed(feed, groups, existing_urls))

    offers, rejected = _partition_compatible(raw_offers)
    _save_snapshot(offers)
    rewards_data = check_ms_rewards_lol_rp()
    if rewards_data.get("status") == "ok":
        try:
            st_loc = _load_state_dict(CLOUD_STATE_PATH)
            st_loc["rewards_watch"] = rewards_data
            CLOUD_STATE_PATH.write_text(json.dumps(st_loc, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
        except Exception:
            pass
    _notify_telegram_if_triggered(offers, rewards_data=rewards_data)
    return get_dashboard_payload(
        preloaded_offers=offers,
        rejected_incompatible=rejected,
        rewards_override=rewards_data,
    )


def get_dashboard_payload(
    preloaded_offers: list[StoreOffer] | None = None,
    cloud_mode: bool = False,
    history_override: dict[str, list[dict[str, Any]]] | None = None,
    rejected_incompatible: list[dict[str, str]] | None = None,
    archived_override: list[dict[str, Any]] | None = None,
    rewards_override: dict[str, Any] | None = None,
) -> dict[str, Any]:
    if not cloud_mode:
        init_db()
    catalog = load_catalog()
    stores = catalog.get("stores", [])
    groups = catalog.get("groups", [])
    feeds = catalog.get("refurb_feeds", [])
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
                            custom=bool(s.get("custom", False)),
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
                            custom=bool(s.get("custom", False)),
                        )
                    )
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
                if not latest_batch_ts or dr["checked_at"][:15] >= latest_batch_ts[:15]:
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

    offers = _drop_placeholder_prices(offers)
    stores_by_id = {s["id"]: s for s in stores}
    for o in offers:
        _apply_geo_and_landed_pricing(o, stores_by_id.get(o.id))

    if not cloud_mode:
        offers = _enrich_with_stats(offers)
        for o in offers:
            _apply_geo_and_landed_pricing(o, stores_by_id.get(o.id))
            o.alert_level = compute_alert_level(o, alerts)
    else:
        for o in offers:
            _decorate_trust(o)
            o.alert_level = compute_alert_level(o, alerts)

    _annotate_vs_spain(offers)

    groups_map = {g["id"]: g for g in groups}

    def _gpu_perf_gain_pct(o: StoreOffer) -> float | None:
        grp = groups_map.get(o.group_id)
        if not grp or grp.get("category") != "gpu":
            return None
        title = str(o.title or "")
        for variant in grp.get("perf_variants") or []:
            pat = variant.get("pattern")
            if pat and re.search(pat, title, re.IGNORECASE):
                return float(variant["perf_pct"])
        if grp.get("perf_pct") is not None:
            return float(grp["perf_pct"])
        m = re.search(r"\+(\d+)\s*%", str(grp.get("perf_gain") or ""))
        return float(m.group(1)) if m else None

    def _offer_sort_metric(o: StoreOffer) -> float:
        eff = (
            float(o.landed_price)
            if o.landed_price is not None
            else (float(o.price or 0.0) + float(o.shipping or 0.0))
        )
        if o.category == "gpu":
            gain = _gpu_perf_gain_pct(o)
            if gain and gain > 0 and eff > 0:
                ideal_max = float(PC_COMPAT_PROFILE.get("ideal_budget_eur", 350.0))
                budget_max = float(PC_COMPAT_PROFILE.get("max_budget_eur", 400.0))
                raw_cpf = eff / gain
                pocket = (max(eff, 100.0) / 300.0) ** 0.25
                if eff <= ideal_max:
                    budget_pen = 1.0
                elif eff <= budget_max:
                    budget_pen = 1.0 + 0.12 * ((eff - ideal_max) / max(budget_max - ideal_max, 1.0))
                else:
                    budget_pen = 1.12 + 1.8 * (((eff - budget_max) / budget_max) ** 1.3)
                return raw_cpf * pocket * budget_pen
        return eff

    def _sort_key(o: StoreOffer) -> tuple[int, float, float]:
        if o.price is None:
            return (2, 999999.0, 999999.0)
        metric = _offer_sort_metric(o)
        eff_tie = o.landed_price if o.landed_price is not None else o.price
        if o.availability == "out_of_stock":
            return (1, metric, eff_tie)
        return (0, metric, eff_tie)

    offers.sort(key=_sort_key)

    archived_objs: list[StoreOffer] = []
    active_ids = {o.id for o in offers}

    if history_override is not None:
        history_series = history_override
        if archived_override:
            for ad in archived_override:
                if not isinstance(ad, dict):
                    continue
                aid = str(ad.get("id") or "")
                if not aid or aid in active_ids:
                    continue
                valid_fields = {k: v for k, v in ad.items() if k in StoreOffer.__dataclass_fields__}
                if not valid_fields.get("id") or not valid_fields.get("url"):
                    continue
                ao = StoreOffer(**valid_fields)
                ao.archived = True
                ao.availability = "out_of_stock"
                if not ao.discontinued_at:
                    ao.discontinued_at = ao.checked_at
                _decorate_trust(ao)
                _apply_geo_and_landed_pricing(ao, stores_by_id.get(ao.id))
                _apply_history_stats_to_offer(ao, history_series.get(ao.id, []))
                archived_objs.append(ao)
    else:
        history_series = {}
        cloud_local_state = _load_state_dict(CLOUD_STATE_PATH)
        archived_map: dict[str, dict[str, Any]] = {}
        for aid, ad in cloud_local_state.get("archived_offers", {}).items():
            if isinstance(ad, dict) and aid not in active_ids:
                archived_map[aid] = dict(ad)

        now_utc = datetime.now(timezone.utc)
        with _DB_LOCK, sqlite3.connect(DB_PATH) as conn:
            conn.row_factory = sqlite3.Row
            for o in offers:
                hist_rows = conn.execute(
                    """
                    SELECT price, availability, source, checked_at
                    FROM offers_history
                    WHERE store_id = ? AND (price IS NOT NULL OR availability = 'out_of_stock')
                    ORDER BY id ASC
                    """,
                    (o.id,),
                ).fetchall()
                raw_pts = [
                    {
                        "price": round(float(r["price"]), 2) if r["price"] is not None else None,
                        "avail": r["availability"] or "in_stock",
                        "source": r["source"] or "live",
                        "checked_at": r["checked_at"],
                    }
                    for r in hist_rows
                ]
                compressed = _compress_keepa_points(raw_pts, category=o.category)
                if compressed:
                    history_series[o.id] = compressed

            # Also reconstruct discontinued/archived dynamic offers (>72h unseen) from SQLite
            old_dyn_rows = conn.execute(
                """
                SELECT store_id, group_id, category, store, title, condition, url, accent,
                       status, price, shipping, availability, source, reason, checked_at
                FROM offers_history
                WHERE store_id LIKE 'dyn-%' AND price IS NOT NULL
                  AND id IN (SELECT MAX(id) FROM offers_history WHERE store_id LIKE 'dyn-%' AND price IS NOT NULL GROUP BY store_id)
                """
            ).fetchall()
            for dr in old_dyn_rows:
                did = str(dr["store_id"])
                if did in active_ids or did in archived_map:
                    continue
                if _age_hours(dr["checked_at"], now_utc) < ARCHIVE_AFTER_OOS_HOURS:
                    continue
                cat_d = str(dr["category"] or "gpu")
                p_val = float(dr["price"])
                if p_val >= PLACEHOLDER_PRICE_EUR or (cat_d == "gpu" and p_val < 140.0):
                    continue
                ok_t, _, _, _, _ = check_gpu_compatibility(str(dr["title"] or ""), cat_d)
                if not ok_t:
                    continue
                archived_map[did] = {
                    "id": did,
                    "group_id": dr["group_id"],
                    "category": cat_d,
                    "store": dr["store"],
                    "title": dr["title"],
                    "condition": dr["condition"],
                    "url": dr["url"],
                    "accent": dr["accent"],
                    "status": "discontinued",
                    "price": round(p_val, 2),
                    "shipping": dr["shipping"],
                    "availability": "out_of_stock",
                    "source": "archived",
                    "reason": "Retirada o agotada (>3 días sin stock)",
                    "checked_at": dr["checked_at"],
                    "archived": True,
                    "discontinued_at": dr["checked_at"],
                }

            for aid, ad in archived_map.items():
                valid_fields = {k: v for k, v in ad.items() if k in StoreOffer.__dataclass_fields__}
                if not valid_fields.get("id") or not valid_fields.get("url"):
                    continue
                ao = StoreOffer(**valid_fields)
                ao.archived = True
                ao.availability = "out_of_stock"
                if not ao.discontinued_at:
                    ao.discontinued_at = ao.checked_at
                _decorate_trust(ao)
                _apply_geo_and_landed_pricing(ao, stores_by_id.get(ao.id))

                ah_rows = conn.execute(
                    """
                    SELECT price, availability, source, checked_at
                    FROM offers_history
                    WHERE store_id = ? AND (price IS NOT NULL OR availability = 'out_of_stock')
                    ORDER BY id ASC
                    """,
                    (aid,),
                ).fetchall()
                raw_a = [
                    {
                        "price": round(float(r["price"]), 2) if r["price"] is not None else None,
                        "avail": r["availability"] or "in_stock",
                        "source": r["source"] or "live",
                        "checked_at": r["checked_at"],
                    }
                    for r in ah_rows
                ]
                if not raw_a and aid in cloud_local_state.get("history", {}):
                    raw_a = list(cloud_local_state["history"][aid])
                if ao.discontinued_at and raw_a and raw_a[-1].get("avail") != "discontinued":
                    raw_a.append(
                        {
                            "price": ao.price,
                            "avail": "discontinued",
                            "source": "archived",
                            "checked_at": ao.discontinued_at,
                        }
                    )
                comp_a = _compress_keepa_points(raw_a, category=ao.category)
                if comp_a:
                    history_series[aid] = comp_a
                _apply_history_stats_to_offer(ao, comp_a)
                archived_objs.append(ao)

    for o in offers:
        if o.id in history_series:
            _apply_history_stats_to_offer(o, history_series[o.id])

    archived_objs.sort(key=lambda x: str(x.discontinued_at or x.checked_at), reverse=True)

    latest_ts = max((o.checked_at for o in offers if o.checked_at), default="")
    in_stock_gpus = [o for o in offers if o.region == "ES" and o.category == "gpu" and o.price is not None and o.availability != "out_of_stock"]
    in_stock_eu_gpus = [o for o in offers if o.region == "EU" and o.category == "gpu" and o.price is not None and o.availability != "out_of_stock"]
    in_stock_psus = [o for o in offers if o.region == "ES" and o.category == "psu" and o.price is not None and o.availability != "out_of_stock"]
    reacond_offers = [o for o in offers if o.region == "ES" and o.condition == "Reacondicionada" and o.price is not None and o.availability != "out_of_stock"]
    eu_savings_candidates = [o for o in in_stock_eu_gpus if o.vs_spain_diff is not None and o.vs_spain_diff < 0]
    best_eu_saver = min(eu_savings_candidates, key=lambda x: float(x.vs_spain_diff)) if eu_savings_candidates else None

    has_git_remote = False
    if not cloud_mode:
        r = subprocess.run(["git", "remote", "get-url", "origin"], cwd=BASE_DIR, capture_output=True, text=True)
        has_git_remote = r.returncode == 0 and bool(r.stdout.strip())

    git_sha = ""
    try:
        sha_r = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=BASE_DIR, capture_output=True, text=True)
        if sha_r.returncode == 0:
            git_sha = sha_r.stdout.strip()
    except Exception:
        git_sha = ""

    raw_ev = os.environ.get("GITHUB_EVENT_NAME", "cloud" if cloud_mode else "local")
    raw_src = os.environ.get("TRIGGER_SOURCE", "").strip()
    if raw_ev == "workflow_dispatch" and raw_src == "auto_cron":
        trigger_val = "auto_cron"
    elif raw_ev == "workflow_dispatch" and raw_src == "manual_local":
        trigger_val = "manual_local"
    else:
        trigger_val = raw_ev

    rejected_list = rejected_incompatible or []
    summary = {
        "best_gpu": asdict(in_stock_gpus[0]) if in_stock_gpus else None,
        "best_eu_gpu": asdict(in_stock_eu_gpus[0]) if in_stock_eu_gpus else None,
        "best_eu_saver": asdict(best_eu_saver) if best_eu_saver else None,
        "best_psu": asdict(in_stock_psus[0]) if in_stock_psus else None,
        "best_reacond": asdict(reacond_offers[0]) if reacond_offers else None,
        "active_steals": sum(1 for o in offers if o.alert_level == "steal"),
        "active_goods": sum(1 for o in offers if o.alert_level == "good"),
        "live_count": sum(1 for o in offers if o.status == "ok"),
        "blocked_count": sum(1 for o in offers if o.status == "blocked"),
        "total_count": len(offers),
        "filtered_incompatible_count": len(rejected_list),
        "filtered_incompatible": rejected_list[:10],
        "last_updated": latest_ts,
        "trigger": trigger_val,
        "git_remote_ready": has_git_remote,
    }

    radar_settings = load_radar_settings()
    rw_data = (
        dict(rewards_override)
        if isinstance(rewards_override, dict) and rewards_override
        else dict(_load_state_dict(CLOUD_STATE_PATH).get("rewards_watch", {}))
    )
    if not rw_data:
        rw_data = {
            "id": "ms-rewards-lol-rp",
            "sku": MS_REWARDS_LOL_SKU,
            "url": MS_REWARDS_LOL_URL,
            "status": "pending",
            "country": "ES",
            "in_stock": False,
            "title": "Tarjeta regalo de League of Legends: 575 RP",
            "denomination": "575 RP",
            "points": 6500,
            "denominations": [],
            "checked_at": "",
        }
    rw_data["enabled"] = bool(radar_settings.get("watch_lol_rp", True))

    return {
        "version": APP_VERSION,
        "git_commit": git_sha,
        "mode": "cloud" if cloud_mode else "local",
        "pc_profile": PC_COMPAT_PROFILE,
        "groups": groups,
        "feeds": feeds,
        "trusted_stores": TRUSTED_STORES_DB,
        "alerts": alerts,
        "settings": radar_settings,
        "rewards_watch": rw_data,
        "telegram": get_telegram_public_status(),
        "cron_external": get_cron_public_status(cloud_mode=cloud_mode),
        "summary": summary,
        "offers": [asdict(o) for o in offers],
        "archived_offers": [asdict(a) for a in archived_objs],
        "history": history_series,
    }


def _load_state_dict(path: Path | None) -> dict[str, Any]:
    empty: dict[str, Any] = {
        "history": {},
        "alerted": {},
        "last_offers": {},
        "oos_since": {},
        "archived_offers": {},
        "rewards_watch": {},
    }
    if path is None or not path.is_file():
        return empty
    try:
        loaded = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(loaded, dict):
            return {
                "history": dict(loaded.get("history", {})),
                "alerted": dict(loaded.get("alerted", {})),
                "last_offers": dict(loaded.get("last_offers", {})),
                "oos_since": dict(loaded.get("oos_since", {})),
                "archived_offers": dict(loaded.get("archived_offers", {})),
                "rewards_watch": dict(loaded.get("rewards_watch", {})) if isinstance(loaded.get("rewards_watch"), dict) else {},
            }
    except Exception:
        pass
    return empty


def _merge_cloud_states(base_state: dict[str, Any], extra_state: dict[str, Any]) -> dict[str, Any]:
    merged_last: dict[str, dict[str, Any]] = {}
    all_offer_ids = set(base_state.get("last_offers", {}).keys()) | set(extra_state.get("last_offers", {}).keys())
    for oid in all_offer_ids:
        a = base_state.get("last_offers", {}).get(oid)
        b = extra_state.get("last_offers", {}).get(oid)
        if isinstance(a, dict) and isinstance(b, dict):
            ts_a = str(a.get("checked_at", ""))
            ts_b = str(b.get("checked_at", ""))
            merged_last[oid] = b if ts_b >= ts_a else a
        elif isinstance(b, dict):
            merged_last[oid] = b
        elif isinstance(a, dict):
            merged_last[oid] = a

    merged_archived: dict[str, dict[str, Any]] = {}
    all_arch_ids = set(base_state.get("archived_offers", {}).keys()) | set(extra_state.get("archived_offers", {}).keys())
    for oid in all_arch_ids:
        a = base_state.get("archived_offers", {}).get(oid)
        b = extra_state.get("archived_offers", {}).get(oid)
        picked = None
        if isinstance(a, dict) and isinstance(b, dict):
            picked = b if str(b.get("discontinued_at", b.get("checked_at", ""))) >= str(a.get("discontinued_at", a.get("checked_at", ""))) else a
        elif isinstance(b, dict):
            picked = b
        elif isinstance(a, dict):
            picked = a
        if picked is not None:
            last_live = merged_last.get(oid)
            if (
                isinstance(last_live, dict)
                and last_live.get("availability") == "in_stock"
                and str(last_live.get("checked_at", "")) > str(picked.get("discontinued_at", picked.get("checked_at", "")))
            ):
                continue
            merged_archived[oid] = dict(picked)

    merged_history: dict[str, list[dict[str, Any]]] = {}
    all_hist_ids = set(base_state.get("history", {}).keys()) | set(extra_state.get("history", {}).keys())
    for oid in all_hist_ids:
        raw_combined: list[dict[str, Any]] = []
        for src in (base_state.get("history", {}).get(oid, []), extra_state.get("history", {}).get(oid, [])):
            if isinstance(src, list):
                raw_combined.extend(pt for pt in src if isinstance(pt, dict))
        meta = merged_last.get(oid) or merged_archived.get(oid) or {}
        cat_hint = str(meta.get("category") or ("psu" if "psu" in oid else "gpu"))
        compressed = _compress_keepa_points(raw_combined, category=cat_hint)
        if compressed:
            merged_history[oid] = compressed

    has_branch_state = bool(extra_state.get("history") or extra_state.get("last_offers") or extra_state.get("alerted"))
    merged_alerted: dict[str, Any] = (
        dict(extra_state.get("alerted", {}))
        if has_branch_state
        else dict(base_state.get("alerted", {}))
    )
    merged_oos: dict[str, str] = dict(base_state.get("oos_since", {}))
    merged_oos.update({str(k): str(v) for k, v in extra_state.get("oos_since", {}).items() if v})

    rw_a = base_state.get("rewards_watch") if isinstance(base_state.get("rewards_watch"), dict) else {}
    rw_b = extra_state.get("rewards_watch") if isinstance(extra_state.get("rewards_watch"), dict) else {}
    merged_rw = rw_b if str(rw_b.get("checked_at", "")) >= str(rw_a.get("checked_at", "")) else rw_a

    return {
        "history": merged_history,
        "alerted": merged_alerted,
        "last_offers": merged_last,
        "oos_since": merged_oos,
        "archived_offers": merged_archived,
        "rewards_watch": dict(merged_rw),
    }


def run_cloud_cycle(docs_dir: Path, state_file: Path | None = None) -> dict[str, Any]:
    CLOUD_STATE_PATH.parent.mkdir(parents=True, exist_ok=True)
    main_state = _load_state_dict(CLOUD_STATE_PATH)
    branch_state = _load_state_dict(state_file)
    state = _merge_cloud_states(main_state, branch_state)

    catalog = load_catalog()
    stores = catalog.get("stores", [])
    groups = catalog.get("groups", [])
    feeds = catalog.get("refurb_feeds", [])
    alerts = load_alerts()
    now_utc = datetime.now(timezone.utc)
    now_iso = now_utc.isoformat(timespec="seconds")

    history: dict[str, list[dict[str, Any]]] = dict(state.get("history", {}))
    oos_since: dict[str, str] = dict(state.get("oos_since", {}))
    archived_offers: dict[str, dict[str, Any]] = dict(state.get("archived_offers", {}))
    last_offers_cache: dict[str, dict[str, Any]] = {
        k: v
        for k, v in state.get("last_offers", {}).items()
        if isinstance(v, dict) and (v.get("price") is None or float(v["price"]) < PLACEHOLDER_PRICE_EUR)
    }

    # Skip polling archived static stores for 24h (stop wasting 20-min requests on dead/discontinued URLs)
    stores_to_fetch: list[dict[str, Any]] = []
    reprobed_ids: set[str] = set()
    for s in stores:
        sid = s["id"]
        arch = archived_offers.get(sid)
        if arch:
            last_probe = str(arch.get("last_probe_at") or arch.get("checked_at") or "")
            if _age_hours(last_probe, now_utc) < ARCHIVED_REPROBE_HOURS:
                continue
            reprobed_ids.add(sid)
        stores_to_fetch.append(s)

    fetched_static: list[StoreOffer] = []
    if stores_to_fetch:
        with concurrent.futures.ThreadPoolExecutor(max_workers=min(12, max(4, len(stores_to_fetch)))) as pool:
            fetched_static = list(pool.map(fetch_store, stores_to_fetch))

    def _archive_offer_record(oid: str, base_dict: dict[str, Any], disc_at: str, reason_txt: str) -> None:
        rec = dict(base_dict)
        rec["id"] = oid
        rec["archived"] = True
        rec["status"] = "discontinued"
        rec["availability"] = "out_of_stock"
        rec["discontinued_at"] = disc_at
        rec["last_probe_at"] = now_iso
        rec["reason"] = reason_txt
        archived_offers[oid] = rec
        pts_a = list(history.get(oid, []))
        last_p = rec.get("price")
        if last_p is None and pts_a:
            last_p = next((p.get("price") for p in reversed(pts_a) if p.get("price") is not None), None)
            if last_p is not None:
                rec["price"] = last_p
        if not pts_a or pts_a[-1].get("avail") != "discontinued":
            pts_a.append(
                {
                    "price": last_p,
                    "avail": "discontinued",
                    "source": "archived",
                    "checked_at": disc_at,
                }
            )
            history[oid] = _compress_keepa_points(pts_a, category=str(rec.get("category") or "gpu"))

    raw_offers: list[StoreOffer] = []
    for offer in fetched_static:
        if offer.id in reprobed_ids:
            if offer.status == "ok" and offer.price is not None and offer.availability != "out_of_stock":
                # Auto-reactivated!
                archived_offers.pop(offer.id, None)
                oos_since.pop(offer.id, None)
                raw_offers.append(offer)
            else:
                archived_offers[offer.id]["last_probe_at"] = now_iso
            continue

        if offer.status == "discontinued":
            disc_at = oos_since.get(offer.id) or offer.checked_at or now_iso
            base_meta = dict(last_offers_cache.get(offer.id) or asdict(offer))
            _archive_offer_record(offer.id, base_meta, disc_at, offer.reason or "Producto retirado (404/Descatalogado)")
            continue

        if offer.status == "ok" and offer.availability == "out_of_stock":
            first_oos = oos_since.setdefault(offer.id, offer.checked_at or now_iso)
            if _age_hours(first_oos, now_utc) >= ARCHIVE_AFTER_OOS_HOURS:
                base_meta = dict(last_offers_cache.get(offer.id) or asdict(offer))
                if offer.price is not None:
                    base_meta["price"] = offer.price
                _archive_offer_record(offer.id, base_meta, first_oos, "Agotada durante >3 días (archivada)")
                continue
        elif offer.status == "ok" and offer.price is not None and offer.availability != "out_of_stock":
            oos_since.pop(offer.id, None)
            archived_offers.pop(offer.id, None)

        # Preserve last verified local/live snapshot for stores that block US datacenter IPs (HTTP 403)
        if offer.status != "ok" and offer.id in last_offers_cache:
            cached = last_offers_cache[offer.id]
            if cached.get("price") is not None:
                offer.status = "ok"
                offer.price = round(float(cached["price"]), 2)
                offer.availability = str(cached.get("availability", "unknown"))
                offer.checked_at = str(cached.get("checked_at", offer.checked_at))
                offer.gpu_length_mm = cached.get("gpu_length_mm")
                offer.gpu_width_mm = cached.get("gpu_width_mm")
                offer.gpu_psu_w = cached.get("gpu_psu_w")
                offer.source = "cached_local"
                offer.reason = "Último dato local (tienda bloquea IP de nube)"
        raw_offers.append(offer)

    existing_urls = {s["url"] for s in stores}
    dyn_found: list[StoreOffer] = []
    for feed in feeds:
        dyn_found.extend(scan_refurb_or_search_feed(feed, groups, existing_urls))
    for dyn_o in dyn_found:
        if dyn_o.availability != "out_of_stock":
            oos_since.pop(dyn_o.id, None)
            archived_offers.pop(dyn_o.id, None)
        else:
            oos_since.setdefault(dyn_o.id, dyn_o.checked_at or now_iso)
    raw_offers.extend(dyn_found)

    # Dynamic feed offers missing from today's scan: keep up to 72h, then archive permanently with discontinued_at
    present_ids = {o.id for o in raw_offers}
    for cid, cached in list(last_offers_cache.items()):
        if not cid.startswith("dyn-") or cid in present_ids or cid in archived_offers:
            continue
        if cached.get("price") is None:
            continue
        first_oos = oos_since.setdefault(cid, str(cached.get("checked_at") or now_iso))
        age_h = _age_hours(first_oos, now_utc)
        if age_h < ARCHIVE_AFTER_OOS_HOURS:
            valid_fields = {k: v for k, v in cached.items() if k in StoreOffer.__dataclass_fields__}
            restored = StoreOffer(**valid_fields)
            restored.source = "cached_local"
            restored.reason = "Último dato verificado (sin stock o bloqueado desde IP nube)"
            _decorate_trust(restored)
            raw_offers.append(restored)
        else:
            cat_c = str(cached.get("category") or "gpu")
            p_c = float(cached["price"])
            ok_c, _, _, _, _ = check_gpu_compatibility(str(cached.get("title") or ""), cat_c)
            if ok_c and p_c < PLACEHOLDER_PRICE_EUR and (cat_c != "gpu" or p_c >= 140.0):
                _archive_offer_record(cid, cached, first_oos, "Dejó de aparecer en tienda (>3 días)")

    offers, rejected = _partition_compatible(raw_offers)
    stores_by_id = {s["id"]: s for s in stores}

    fresh_live_offers: list[StoreOffer] = []
    for offer in offers:
        _decorate_trust(offer)
        _apply_geo_and_landed_pricing(offer, stores_by_id.get(offer.id))
        pts = list(history.get(offer.id, []))
        if offer.price is not None:
            if offer.source != "cached_local":
                last_offers_cache[offer.id] = asdict(offer)
                fresh_live_offers.append(offer)
                prev_price = next((p["price"] for p in reversed(pts) if p.get("price") is not None), None)
                pts.append(
                    {
                        "price": offer.price,
                        "avail": offer.availability,
                        "source": offer.source,
                        "checked_at": offer.checked_at,
                    }
                )
                pts = _compress_keepa_points(pts, category=offer.category)
                history[offer.id] = pts
                if prev_price is not None:
                    offer.previous_price = round(float(prev_price), 2)
                    offer.delta = round(offer.price - offer.previous_price, 2)
            _apply_history_stats_to_offer(offer, pts)
        offer.alert_level = compute_alert_level(offer, alerts)

    best_es_cloud = _annotate_vs_spain(offers)

    rewards_data = check_ms_rewards_lol_rp()
    if rewards_data.get("status") != "ok" and isinstance(state.get("rewards_watch"), dict) and state["rewards_watch"].get("status") == "ok":
        # Preserve previous known metadata on transient error while passing live error to notifier so memory is not wiped
        rewards_for_ui = dict(state["rewards_watch"])
    else:
        rewards_for_ui = rewards_data

    # Only send Telegram alerts on freshly verified live offers (never duplicate-alert stale cached snapshots)
    updated_alerted = _notify_telegram_if_triggered(
        fresh_live_offers,
        external_alerted=state.get("alerted", {}),
        best_es_override=best_es_cloud,
        rewards_data=rewards_data,
    )

    state_json = json.dumps(
        {
            "history": history,
            "alerted": updated_alerted,
            "last_offers": last_offers_cache,
            "oos_since": oos_since,
            "archived_offers": archived_offers,
            "rewards_watch": rewards_for_ui,
        },
        separators=(",", ":"),
        ensure_ascii=False,
    )
    CLOUD_STATE_PATH.write_text(state_json, encoding="utf-8")
    if state_file is not None:
        state_file.parent.mkdir(parents=True, exist_ok=True)
        state_file.write_text(state_json, encoding="utf-8")

    payload = get_dashboard_payload(
        preloaded_offers=offers,
        cloud_mode=True,
        history_override=history,
        rejected_incompatible=rejected,
        archived_override=list(archived_offers.values()),
        rewards_override=rewards_for_ui,
    )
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
    docs_dir.mkdir(parents=True, exist_ok=True)
    data_dir = docs_dir / "data"
    data_dir.mkdir(parents=True, exist_ok=True)

    for item in STATIC_DIR.iterdir():
        if item.is_file():
            target = docs_dir / item.name
            if item.name == "index.html":
                html = item.read_text(encoding="utf-8")
                html = html.replace('href="/static/styles.css"', 'href="./styles.css"')
                html = html.replace('src="/static/app.js"', 'src="./app.js"')
                target.write_text(html, encoding="utf-8")
            else:
                shutil.copy2(item, target)

    (docs_dir / ".nojekyll").write_text("", encoding="utf-8")
    tg_orig = payload.get("telegram") or {}
    public_payload = dict(payload)
    public_payload["telegram"] = {
        "enabled": bool(tg_orig.get("enabled")),
        "configured": bool(tg_orig.get("configured")),
        "masked_token": "",
        "chat_id": "",
        "chat_label": "GitHub Actions 24/7" if tg_orig.get("configured") else "",
    }
    public_payload["cron_external"] = get_cron_public_status(cloud_mode=True)
    (data_dir / "prices.json").write_text(
        json.dumps(public_payload, indent=2, ensure_ascii=False), encoding="utf-8"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="GPU & 750W PSU Sniper Price Radar CLI v3")
    parser.add_argument("--cloud-run", action="store_true")
    parser.add_argument("--docs-dir", default=str(BASE_DIR / "docs"))
    parser.add_argument(
        "--state-file",
        default="",
        help="Optional external state JSON path for radar-state branch",
    )
    parser.add_argument(
        "--send-test",
        action="store_true",
        help="Send a test Telegram notification during cloud workflow_dispatch",
    )
    args = parser.parse_args()

    if args.cloud_run:
        ext_state = Path(args.state_file) if args.state_file else None
        payload = run_cloud_cycle(Path(args.docs_dir), state_file=ext_state)
        print(
            f"[Cloud Run OK] Checked {payload['summary']['total_count']} offers "
            f"({payload['summary']['live_count']} live) at {payload['summary']['last_updated']}"
        )
        if args.send_test or os.environ.get("SEND_TELEGRAM_TEST", "").strip().lower() == "true":
            send_telegram_message(
                f"✅ Prueba desde GitHub Actions ({APP_VERSION}) — Tus secretos privados funcionan 24/7!"
            )
            print("[Cloud Run OK] Test Telegram message sent.")
    else:
        payload = refresh_all_prices()
        export_static_site(Path(args.docs_dir), payload)
        print(
            f"[Local Refresh OK] Checked {payload['summary']['total_count']} offers "
            f"({payload['summary']['live_count']} live)"
        )


if __name__ == "__main__":
    main()
