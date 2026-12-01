#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Сервис приёма лидов квиза «Колоннада» (сервер).

Слушает только 127.0.0.1:8787; nginx проксирует на него location
^/kolonnada/quiz/api/ . Каждый POST — это лид в JSON:
дописывается в CSV (для Excel) и JSONL (сырые данные), печатается в journald.

Хранилище: /var/lib/kolonnada-quiz-leads/  (вне docroot — недоступно по HTTP)
Запуск: systemd unit kolonnada-quiz-lead.service
"""

import csv
import io
import json
import sys
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

STORAGE = "/var/lib/kolonnada-quiz-leads"
CSV_PATH = STORAGE + "/leads.csv"
JSONL_PATH = STORAGE + "/leads.jsonl"
PORT = 8791

CSV_FIELDS = [
    "timestamp", "name", "phone", "email",
    "profile", "format", "model", "budget", "timeline",
    "criteria", "dream", "materials",
    "heat_score", "heat_category",
    "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
    "page", "answers_json",
]

PROFILE_LABELS = {
    "investor": "Инвестор", "operator": "Оператор", "franchisee": "Франчайзи",
    "entrepreneur": "Предприниматель", "consultant": "Консультант",
}
FORMAT_LABELS = {
    "hotel": "Гостиница/апарт", "medical": "Медицина/wellness", "office": "Офисы/БЦ",
    "retail": "Торговля/сервис", "education": "Образование/детский",
    "restaurant": "Ресторан/общепит", "unknown": "Не выбран",
}
MODEL_LABELS = {"single": "Единое пространство", "divide": "Разделить на блоки",
                "both": "Оба варианта", "undecided": "Не определился"}
BUDGET_LABELS = {"b1": "до 25 млн", "b2": "25–60 млн", "b3": "60–120 млн",
                 "b4": "120+ млн", "b5": "не определён"}
TIMELINE_LABELS = {"t1": "≤3 мес", "t2": "≤6 мес", "t3": "≤1 год", "t4": "изучает"}
DREAM_LABELS = {
    "d_hotel": "Номерной фонд", "d_medical": "Мед/wellness центр", "d_office": "Деловой центр",
    "d_retail": "Торгово-сервисный якорь", "d_education": "Семейный/образовательный",
    "d_mix": "Микс форматов",
}
MATERIAL_LABELS = {"m_pdf": "PDF-презентация", "m_check": "Чек-лист", "m_plans": "Планировки",
                   "m_visit": "Осмотр", "m_consult": "Консультация"}
CRITERIA_LABELS = {
    "c_location": "Локация", "c_zone": "Зонирование", "c_eng": "Инженерия",
    "c_legal": "Юридическая чистота", "c_deal": "Формат сделки", "c_econ": "Экономика",
}
HEAT_MARKS = {"горячий": "HOT", "тёплый": "WARM", "изучающий": "COLD"}


def human(value, labels):
    return labels.get(value, value or "")


def human_list(pipe_value, labels):
    items = [x for x in (pipe_value or "").split("|") if x]
    return "; ".join(labels.get(x, x) for x in items)


def save_lead(data):
    row = {
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "name": (data.get("name") or "").strip(),
        "phone": (data.get("phone") or "").strip(),
        "email": (data.get("email") or "").strip(),
        "profile": human(data.get("profile"), PROFILE_LABELS),
        "format": human(data.get("format"), FORMAT_LABELS),
        "model": human(data.get("model"), MODEL_LABELS),
        "budget": human(data.get("budget"), BUDGET_LABELS),
        "timeline": human(data.get("timeline"), TIMELINE_LABELS),
        "criteria": human_list(data.get("criteria"), CRITERIA_LABELS),
        "dream": human(data.get("dream"), DREAM_LABELS),
        "materials": human_list(data.get("materials"), MATERIAL_LABELS),
        "heat_score": data.get("heat_score", ""),
        "heat_category": data.get("heat_category", ""),
        "utm_source": (data.get("utm") or {}).get("utm_source", ""),
        "utm_medium": (data.get("utm") or {}).get("utm_medium", ""),
        "utm_campaign": (data.get("utm") or {}).get("utm_campaign", ""),
        "utm_content": (data.get("utm") or {}).get("utm_content", ""),
        "utm_term": (data.get("utm") or {}).get("utm_term", ""),
        "page": data.get("page", ""),
        "answers_json": json.dumps(data.get("answers") or {}, ensure_ascii=False),
    }
    with io.open(JSONL_PATH, "a", encoding="utf-8") as f:
        f.write(json.dumps({"payload": data, "saved": row["timestamp"]}, ensure_ascii=False) + "\n")
    is_new = not io.open(CSV_PATH, "a+b").read()
    with io.open(CSV_PATH, "a", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_FIELDS)
        if is_new:
            writer.writeheader()
        writer.writerow(row)
    mark = HEAT_MARKS.get(row["heat_category"], "?")
    print("LEAD %s [%s/%s] %s %s %s | %s | %s | %s" % (
        row["timestamp"], mark, row["heat_score"],
        row["name"] or "-", row["phone"], row["email"],
        row["profile"], row["format"], row["materials"] or "-"), flush=True)
    return row


class Handler(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        if self.path.startswith("/healthz"):
            body = b"ok"
            self.send_response(200)
            self.send_header("Content-Type", "text/plain")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_error(404)

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
            raw = self.rfile.read(length).decode("utf-8")
            data = json.loads(raw)
            lead = save_lead(data)
            body = json.dumps({"ok": True, "saved": lead["timestamp"]}, ensure_ascii=False).encode("utf-8")
            code = 200
        except Exception as exc:
            print("LEAD ERROR: %s" % exc, flush=True)
            body = b'{"ok": false}'
            code = 400
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        pass  # обращения логирует nginx; в journald пишем только лиды


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
    except Exception:
        pass
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print("kolonnada-quiz-lead: listening 127.0.0.1:%d, storage %s" % (PORT, STORAGE), flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
