#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Локальный сервер лид-квиза «Колоннада».

Что делает:
  1. Раздаёт папку quiz/ как сайт — http://127.0.0.1:8787
  2. Принимает лиды (POST /api/lead*) и дописывает их в базу:
       - leads/leads.csv   — для Excel (UTF-8 BOM, русские тексты)
       - leads/leads.jsonl — «сырые» данные, по одной заявке на строку
  3. Печатает каждое обращение в консоль с оценкой теплоты лида.

Запуск:  python lead_server.py
Остановка: Ctrl+C
"""

import csv
import io
import json
import sys
from datetime import datetime
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse

BASE = Path(__file__).resolve().parent
QUIZ_DIR = BASE / "quiz"
LEADS_DIR = BASE / "leads"
CSV_PATH = LEADS_DIR / "leads.csv"
JSONL_PATH = LEADS_DIR / "leads.jsonl"
PORT = 8787

CSV_FIELDS = [
    "timestamp", "name", "phone", "email",
    "profile", "format", "model", "budget", "timeline",
    "criteria", "dream", "materials",
    "heat_score", "heat_category",
    "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
    "page", "answers_json",
]

# Человеческие подписи значений (для CSV, чтобы читать было удобно)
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

HEAT_ICONS = {"горячий": "🔥", "тёплый": "🌤", "изучающий": "❄"}


def human(value, labels):
    return labels.get(value, value or "")


def human_list(pipe_value, labels):
    items = [x for x in (pipe_value or "").split("|") if x]
    return "; ".join(labels.get(x, x) for x in items)


def save_lead(data):
    """Дописывает лид в CSV и JSONL, печатает уведомление. Возвращает строку CSV."""
    LEADS_DIR.mkdir(exist_ok=True)
    now = datetime.now()
    answers = data.get("answers") or {}
    utm = data.get("utm") or {}

    row = {
        "timestamp": now.strftime("%Y-%m-%d %H:%M:%S"),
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
        "utm_source": utm.get("utm_source", ""),
        "utm_medium": utm.get("utm_medium", ""),
        "utm_campaign": utm.get("utm_campaign", ""),
        "utm_content": utm.get("utm_content", ""),
        "utm_term": utm.get("utm_term", ""),
        "page": data.get("page", ""),
        "answers_json": json.dumps(answers, ensure_ascii=False),
    }

    with io.open(JSONL_PATH, "a", encoding="utf-8") as f:
        f.write(json.dumps({"payload": data, "saved": row["timestamp"]}, ensure_ascii=False) + "\n")

    is_new = not CSV_PATH.exists()
    with io.open(CSV_PATH, "a", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_FIELDS)
        if is_new:
            writer.writeheader()
        writer.writerow(row)

    icon = HEAT_ICONS.get(row["heat_category"], "•")
    name = row["name"] or "—"
    print(f"\n{'=' * 62}")
    print(f"  {icon} НОВЫЙ ЛИД [{row['heat_category'].upper()} · {row['heat_score']} балл(ов)]  {row['timestamp']}")
    print(f"  {name} · {row['phone']} · {row['email']}")
    print(f"  Профиль: {row['profile']} · Формат: {row['format']}")
    print(f"  Бюджет: {row['budget']} · Срок: {row['timeline']}")
    print(f"  Хочет: {row['materials'] or '—'}")
    print(f"  Сохранено: {CSV_PATH.name} + {JSONL_PATH.name}")
    print(f"{'=' * 62}\n")
    return row


class QuizHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(QUIZ_DIR), **kwargs)

    def do_OPTIONS(self):  # на случай запросов с другого источника
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_POST(self):
        if not urlparse(self.path).path.startswith("/api/lead"):
            self.send_error(404)
            return
        try:
            length = int(self.headers.get("Content-Length", 0))
            raw = self.rfile.read(length).decode("utf-8")
            data = json.loads(raw)
            lead = save_lead(data)
        except Exception as exc:  # повреждённый запрос не роняет сервер
            print(f"  ! Ошибка обработки лида: {exc}")
            self.send_response(400)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(b'{"ok": false}')
            return
        body = json.dumps({"ok": True, "saved": lead["timestamp"]}, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):  # тихий режим: без служебных строк в консоли
        pass


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
    except Exception:
        pass
    server = HTTPServer(("127.0.0.1", PORT), QuizHandler)
    print("=" * 62)
    print("  Квиз «Колоннада» — локальный сервер лидов")
    print(f"  Страница квиза:  http://127.0.0.1:{PORT}/")
    print(f"  База лидов:      {LEADS_DIR}\\leads.csv (Excel) + .jsonl")
    print("  Остановка: Ctrl+C")
    print("=" * 62)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nСервер остановлен.")


if __name__ == "__main__":
    main()
