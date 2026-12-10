"""Local HTTP server for the GPU & 750W PSU Deal Radar v3."""

from __future__ import annotations

import argparse
import json
import mimetypes
import os
import threading
import webbrowser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from tracker import (
    add_custom_tracker_entry,
    classify_domain_trust,
    configure_external_cron,
    configure_telegram,
    export_static_site,
    get_dashboard_payload,
    refresh_all_prices,
    remove_tracker_entry,
    save_alerts,
    save_manual_price,
    save_radar_settings,
    send_telegram_message,
    sync_changes_to_github,
    trigger_cloud_workflow_now,
)

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
DOCS_DIR = BASE_DIR / "docs"
_REFRESH_LOCK = threading.Lock()


class DashboardHandler(BaseHTTPRequestHandler):
    """Serve static frontend files and JSON price APIs."""

    server_version = "HardwareDealRadar/3.0"

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return

    def _read_json(self, max_bytes: int = 32768) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > max_bytes:
            raise ValueError("Cuerpo de petición vacío o demasiado grande")
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def _send_json(self, payload: dict, status: int = HTTPStatus.OK) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _serve_file(self, file_path: Path) -> None:
        try:
            resolved = file_path.resolve()
            resolved.relative_to(STATIC_DIR.resolve())
        except ValueError:
            self.send_error(HTTPStatus.FORBIDDEN)
            return

        if not resolved.is_file():
            self.send_error(HTTPStatus.NOT_FOUND)
            return

        content = resolved.read_bytes()
        mime_type, _ = mimetypes.guess_type(str(resolved))
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", f"{mime_type or 'application/octet-stream'}; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/":
            self._serve_file(STATIC_DIR / "index.html")
            return

        if path.startswith("/static/"):
            rel = path.removeprefix("/static/")
            self._serve_file(STATIC_DIR / rel)
            return

        if path in ("/styles.css", "/app.js"):
            self._serve_file(STATIC_DIR / path.lstrip("/"))
            return

        if path in ("/api/prices", "/data/prices.json"):
            qs = parse_qs(parsed.query)
            force_refresh = qs.get("refresh", ["0"])[0] == "1"
            payload = get_dashboard_payload()
            if force_refresh or not payload["summary"]["last_updated"]:
                with _REFRESH_LOCK:
                    payload = refresh_all_prices()
            self._send_json(payload)
            return

        if path == "/api/check-domain":
            qs = parse_qs(parsed.query)
            q = qs.get("q", [""])[0]
            self._send_json(classify_domain_trust(q))
            return

        if path == "/api/health":
            self._send_json({"ok": True})
            return

        self.send_error(HTTPStatus.NOT_FOUND)

    def do_POST(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)

        if parsed.path == "/api/refresh":
            with _REFRESH_LOCK:
                payload = refresh_all_prices()
                export_static_site(DOCS_DIR, payload)
            self._send_json(payload)
            return

        if parsed.path == "/api/stores/add":
            try:
                data = self._read_json()
                url = str(data.get("url", "")).strip()
                entry_type = str(data.get("entry_type", "product")).strip()
                group_id = str(data.get("group_id", "auto")).strip()
                condition = str(data.get("condition", "Nueva")).strip()
                title = str(data.get("title", "")).strip()
                keyword_filter = str(data.get("keyword_filter", "")).strip()
                with _REFRESH_LOCK:
                    payload = add_custom_tracker_entry(
                        url=url,
                        entry_type=entry_type,
                        group_id=group_id,
                        condition=condition,
                        title=title,
                        keyword_filter=keyword_filter,
                    )
                    export_static_site(DOCS_DIR, payload)
                self._send_json(payload)
            except Exception as exc:
                self._send_json({"error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
            return

        if parsed.path == "/api/stores/delete":
            try:
                data = self._read_json()
                entry_id = str(data.get("id", "")).strip()
                if not entry_id:
                    raise ValueError("Falta el identificador del enlace")
                removed = remove_tracker_entry(entry_id)
                if not removed:
                    self._send_json({"error": "No se encontró ese enlace en el catálogo"}, status=HTTPStatus.NOT_FOUND)
                    return
                payload = get_dashboard_payload()
                export_static_site(DOCS_DIR, payload)
                self._send_json(payload)
            except Exception as exc:
                self._send_json({"error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
            return

        if parsed.path == "/api/cloud/push":
            try:
                res = sync_changes_to_github()
                self._send_json(res)
            except Exception as exc:
                self._send_json({"error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
            return

        if parsed.path == "/api/manual-price":
            try:
                data = self._read_json()
                store_id = str(data.get("store_id", "")).strip()
                price = float(data.get("price"))
            except Exception:
                self._send_json({"error": "ID o precio numérico inválido"}, status=HTTPStatus.BAD_REQUEST)
                return

            if not (1.0 <= price <= 5000.0):
                self._send_json({"error": "El precio debe estar entre 1 y 5000 EUR"}, status=HTTPStatus.BAD_REQUEST)
                return

            offer = save_manual_price(store_id, price)
            if offer is None:
                self._send_json({"error": "Tienda desconocida"}, status=HTTPStatus.NOT_FOUND)
                return

            payload = get_dashboard_payload()
            export_static_site(DOCS_DIR, payload)
            self._send_json(payload)
            return

        if parsed.path == "/api/alerts":
            try:
                data = self._read_json()
                if "alerts" in data and isinstance(data["alerts"], dict):
                    updates = data["alerts"]
                elif "group_id" in data:
                    updates = {
                        str(data["group_id"]): {
                            "good_below": float(data["good_below"]),
                            "steal_below": float(data["steal_below"]),
                        }
                    }
                else:
                    raise ValueError("Formato no reconocido")
            except Exception:
                self._send_json({"error": "Umbrales numéricos inválidos"}, status=HTTPStatus.BAD_REQUEST)
                return

            save_alerts(updates)
            payload = get_dashboard_payload()
            export_static_site(DOCS_DIR, payload)
            self._send_json(payload)
            return

        if parsed.path == "/api/settings":
            try:
                data = self._read_json()
                updates: dict = {}
                if "hide_psu" in data:
                    updates["hide_psu"] = bool(data["hide_psu"])
                if "watch_lol_rp" in data:
                    updates["watch_lol_rp"] = bool(data["watch_lol_rp"])
                save_radar_settings(updates)
            except Exception as exc:
                self._send_json({"error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
                return
            payload = get_dashboard_payload()
            export_static_site(DOCS_DIR, payload)
            self._send_json(payload)
            return

        if parsed.path == "/api/telegram/config":
            try:
                data = self._read_json()
                bot_token = str(data.get("bot_token", "")).strip()
                chat_id = str(data.get("chat_id", "")).strip()
                enabled = bool(data.get("enabled", True))
                send_test = bool(data.get("send_test", False))
                configure_telegram(bot_token, chat_id, enabled=enabled)
                if send_test:
                    send_telegram_message(
                        "✅ Radar Sniper v3 conectado!\n"
                        "Vigilando GPUs (Nuevas + Reacondicionadas) y Fuentes 750W con alertas de doble nivel."
                    )
            except Exception as exc:
                self._send_json({"error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
                return

            self._send_json(get_dashboard_payload())
            return

        if parsed.path == "/api/telegram/test":
            try:
                send_telegram_message(
                    "🔔 Alerta de prueba — Tu Radar Sniper v3 de GPUs y Fuentes 750W está operativo!"
                )
            except Exception as exc:
                self._send_json({"error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
                return
            self._send_json({"ok": True})
            return

        if parsed.path == "/api/cron/setup":
            try:
                data = self._read_json()
                gh_token = str(data.get("gh_token", "")).strip()
                cjo_api_key = str(data.get("cjo_api_key", "")).strip()
                interval_min = int(data.get("interval_min", 20))
                enabled = bool(data.get("enabled", True))
                trigger_test = bool(data.get("trigger_test", True))
                configure_external_cron(
                    gh_token=gh_token,
                    cjo_api_key=cjo_api_key,
                    interval_min=interval_min,
                    enabled=enabled,
                    trigger_test=trigger_test,
                )
            except Exception as exc:
                self._send_json({"error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
                return
            self._send_json(get_dashboard_payload())
            return

        if parsed.path == "/api/cron/trigger":
            try:
                trigger_cloud_workflow_now(trigger_source="manual_local")
            except Exception as exc:
                self._send_json({"error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
                return
            self._send_json(
                {
                    "ok": True,
                    "message": "⚡ Escaneo en la nube disparado al instante. GitHub Pages se actualizará en ~45s.",
                }
            )
            return

        self.send_error(HTTPStatus.NOT_FOUND)


def _background_refresher(interval_seconds: int, stop_event: threading.Event) -> None:
    while not stop_event.wait(interval_seconds):
        try:
            with _REFRESH_LOCK:
                payload = refresh_all_prices()
                export_static_site(DOCS_DIR, payload)
        except Exception:
            pass


def _safe_refresh() -> None:
    with _REFRESH_LOCK:
        try:
            payload = refresh_all_prices()
            export_static_site(DOCS_DIR, payload)
        except Exception:
            pass


def main() -> None:
    parser = argparse.ArgumentParser(description="GPU & 750W PSU Live Deal Radar v3")
    parser.add_argument("--host", default=os.environ.get("HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8765")))
    parser.add_argument("--interval", type=int, default=900)
    parser.add_argument("--open", action="store_true")
    args = parser.parse_args()

    threading.Thread(target=_safe_refresh, daemon=True).start()

    stop_event = threading.Event()
    if args.interval > 0:
        threading.Thread(
            target=_background_refresher,
            args=(args.interval, stop_event),
            daemon=True,
        ).start()

    server = ThreadingHTTPServer((args.host, args.port), DashboardHandler)
    url = f"http://{args.host}:{args.port}"
    print(f"Radar de Chollos v3 activo en {url}")
    if args.open:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        stop_event.set()
        server.server_close()


if __name__ == "__main__":
    main()
