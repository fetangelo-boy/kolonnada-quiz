/* Loskcar MVP — vanilla JS
   Все данные о ценах — из brief/extracted-prices.md (скриншоты Яндекс Карт).
   TODO: после ответа заказчика заменить на цены по классам авто. */
(function () {
  'use strict';

  /* ---------- Данные ---------- */
  var PRICES = [
    { name: 'Химчистка салона', what: 'Профессиональная и безопасная чистка всех поверхностей салона', price: '15 000 ₽' },
    { name: 'Полировка кузова', what: 'Поэтапная очистка кузова от загрязнений (битум и др.) и полировка', price: '15 000 ₽' },
    { name: 'Нанесение защитных составов', what: 'Защитные составы на любые элементы автомобиля', price: '7 000 ₽' },
    { name: 'Оклейка защитной плёнкой', what: 'Оклейка премиальной полиуретановой плёнкой', price: '5 000 ₽' },
    { name: 'Тонировка стёкол', what: 'Тонировочная и атермальная плёнка', price: '9 000 ₽' },
    { name: 'Шумоизоляция автомобиля', what: 'Полная либо частичная шумоизоляция', price: '20 000 ₽' },
    { name: 'Перешив/ремонт руля', what: 'Перешив любого руля (составной, с подогревом)', price: '15 000 ₽' },
    { name: 'Полировка фар', what: 'Уточняйте по телефону', price: null },
    { name: 'Химчистка потолка', what: 'Уточняйте по телефону', price: null },
    { name: 'Ремонт царапин', what: 'Уточняйте по телефону', price: null },
    { name: 'Антихром', what: 'Уточняйте по телефону', price: null },
    { name: 'Ремонт кожи', what: 'Уточняйте по телефону', price: null },
    { name: 'Полировка стекла', what: 'Уточняйте по телефону', price: null },
    { name: 'Обслуживание дисков', what: 'Уточняйте по телефону', price: null },
    { name: 'Шумоизоляция арок', what: 'Уточняйте по телефону', price: null },
    { name: 'Антигравийная плёнка', what: 'Уточняйте по телефону', price: null },
    { name: 'Удаление вмятин без покраски', what: 'Уточняйте по телефону', price: null },
    { name: 'Предпродажная подготовка', what: 'Уточняйте по телефону', price: null },
    { name: 'Озонирование', what: 'Уточняйте по телефону', price: null }
  ];
  // Названия услуг из карточек, которых нет в прайсе как отдельной строки
  var EXTRA_SERVICES = ['Полировка кузова и фар'];
  var SERVICE_NAMES = PRICES.map(function (p) { return p.name; }).concat(EXTRA_SERVICES, ['Другое / не знаю']);

  function priceOf(name) {
    for (var i = 0; i < PRICES.length; i++) if (PRICES[i].name === name) return PRICES[i].price;
    if (name === 'Полировка кузова и фар') return '15 000 ₽ (кузов)';
    return null;
  }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(t) { var d = document.createElement('div'); d.textContent = t; return d.innerHTML; }

  /* ---------- Меню ---------- */
  var burger = $('#burger'), nav = $('#nav');
  burger.addEventListener('click', function () {
    var open = burger.getAttribute('aria-expanded') === 'true';
    burger.setAttribute('aria-expanded', String(!open));
    nav.classList.toggle('is-open', !open);
  });
  $$('#nav a').forEach(function (a) {
    a.addEventListener('click', function () { burger.setAttribute('aria-expanded', 'false'); nav.classList.remove('is-open'); });
  });

  /* ---------- Первый экран: световой потолок, подсветка у курсора, параллакс ---------- */
  var fineMouse = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function motionOK() { return fineMouse.matches && !reduceMotion.matches; }

  (function hero() {
    var heroEl = $('#hero'), photo = $('#hero-photo'), base = $('#hex-base'), glow = $('#hex-glow');
    if (!heroEl || !base || !glow) return;

    // 1) Рисуем соты. Каждая ячейка — отдельная «лампа» с собственной задержкой включения.
    var r = 64, w = r * 2, h = Math.sqrt(3) * r, ns = 'http://www.w3.org/2000/svg';
    var g = $('g', base), all = '', ox = 1600 * 0.72, oy = 1000 * 0.4;
    for (var col = -1; col * w * 0.75 < 1700; col++) {
      for (var row = -1; row * h < 1100; row++) {
        var cx = col * w * 0.75, cy = row * h + (col % 2 ? h / 2 : 0), d = '';
        for (var k = 0; k < 6; k++) {
          var a = Math.PI / 180 * (60 * k);
          d += (k ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a)).toFixed(1);
        }
        d += 'Z'; all += d;
        var p = document.createElementNS(ns, 'path');
        p.setAttribute('d', d);
        // Волна включения расходится от фото машины
        var dist = Math.hypot(cx - ox, cy - oy);
        p.style.setProperty('--d', (dist * 0.0011 + Math.random() * 0.18).toFixed(2) + 's');
        g.appendChild(p);
      }
    }
    $('path', glow).setAttribute('d', all);
    requestAnimationFrame(function () { base.classList.add('is-lit'); });

    // 2) Подсветка сот вокруг курсора + лёгкий сдвиг фото
    var cur = { x: 0, y: 0 }, tgt = { x: 0, y: 0 }, raf = 0;
    function home() {
      var hr = heroEl.getBoundingClientRect(), pr = photo.getBoundingClientRect();
      return { x: pr.left - hr.left + pr.width / 2, y: pr.top - hr.top + pr.height / 2 };
    }
    function paint() {
      heroEl.style.setProperty('--mx', cur.x.toFixed(1) + 'px');
      heroEl.style.setProperty('--my', cur.y.toFixed(1) + 'px');
      if (motionOK()) {
        photo.style.setProperty('--px', (-(cur.x / heroEl.clientWidth - 0.5) * 14).toFixed(1) + 'px');
        photo.style.setProperty('--py', (-(cur.y / heroEl.clientHeight - 0.5) * 10).toFixed(1) + 'px');
      }
    }
    function loop() {
      cur.x += (tgt.x - cur.x) * 0.14; cur.y += (tgt.y - cur.y) * 0.14;
      paint();
      raf = (Math.abs(tgt.x - cur.x) + Math.abs(tgt.y - cur.y) > 0.5) ? requestAnimationFrame(loop) : 0;
    }
    function go() { if (!raf) raf = requestAnimationFrame(loop); }
    function toHome() {
      tgt = home();
      if (motionOK()) go(); else { cur = { x: tgt.x, y: tgt.y }; paint(); photo.style.removeProperty('--px'); photo.style.removeProperty('--py'); }
    }
    heroEl.addEventListener('pointermove', function (e) {
      if (!motionOK() || e.pointerType === 'touch') return;
      var hr = heroEl.getBoundingClientRect();
      tgt = { x: e.clientX - hr.left, y: e.clientY - hr.top }; go();
    });
    heroEl.addEventListener('pointerleave', toHome);
    window.addEventListener('resize', toHome);
    reduceMotion.addEventListener && reduceMotion.addEventListener('change', toHome);
    cur = home(); tgt = cur; paint();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(toHome);
  })();

  /* ---------- Лёгкий наклон блоков за курсором ---------- */
  (function tilt() {
    var els = $$('[data-tilt]');
    function reset(el) { el.classList.remove('is-tilting'); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); }
    els.forEach(function (el) {
      var max = parseFloat(el.dataset.tilt) || 4;
      el.addEventListener('pointermove', function (e) {
        if (!motionOK() || e.pointerType === 'touch') return;
        var r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.classList.add('is-tilting');
        el.style.setProperty('--ry', ((px - 0.5) * 2 * max).toFixed(2) + 'deg');
        el.style.setProperty('--rx', (-(py - 0.5) * 2 * max).toFixed(2) + 'deg');
        el.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      });
      el.addEventListener('pointerleave', function () { reset(el); });
    });
    // Если пользователь включил «уменьшение движения» прямо на открытой странице — сразу всё останавливаем
    if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', function () { if (reduceMotion.matches) els.forEach(reset); });
  })();

  /* ---------- Прайс ---------- */
  var rows = $('#price-rows');
  if (rows) {
    rows.innerHTML = PRICES.map(function (p) {
      return '<div class="price-row" role="row"><span role="cell">' + esc(p.name) + '</span><span role="cell">' + esc(p.what) +
        '</span><span role="cell">' + (p.price ? esc(p.price) : '<span class="ask">Цена по запросу</span>') + '</span></div>';
    }).join('');
  }

  /* ---------- Выбор услуги из кнопок «Записаться» ---------- */
  var serviceSel = $('#f-service');
  SERVICE_NAMES.forEach(function (n) { var o = document.createElement('option'); o.textContent = n; serviceSel.appendChild(o); });
  function preselect(name) {
    if (!name) return;
    if (SERVICE_NAMES.indexOf(name) === -1) { var o = document.createElement('option'); o.textContent = name; serviceSel.appendChild(o); SERVICE_NAMES.push(name); }
    serviceSel.value = name;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-service]');
    if (a && a.dataset.service) preselect(a.dataset.service);
  });

  /* ---------- Галерея: просмотр с листанием ---------- */
  var lb = $('#lightbox'), items = $$('.gallery__item'), lbIndex = 0;
  if (lb && typeof lb.showModal === 'function' && items.length) {
    var lbImg = $('.lightbox__fig img', lb), lbCount = $('#lb-count');
    var show = function (i) {
      lbIndex = (i + items.length) % items.length;
      var b = items[lbIndex];
      lbImg.src = b.dataset.full; lbImg.alt = $('img', b).alt;
      lbCount.textContent = (lbIndex + 1) + ' из ' + items.length;
      // Заранее подгружаем соседние фото, чтобы листание было мгновенным
      [lbIndex + 1, lbIndex - 1].forEach(function (n) { new Image().src = items[(n + items.length) % items.length].dataset.full; });
    };
    items.forEach(function (b, i) { b.addEventListener('click', function () { show(i); lb.showModal(); }); });
    $('#lb-prev').addEventListener('click', function () { show(lbIndex - 1); });
    $('#lb-next').addEventListener('click', function () { show(lbIndex + 1); });
    $('.lightbox__close', lb).addEventListener('click', function () { lb.close(); });
    lb.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); show(lbIndex + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); show(lbIndex - 1); }
    });
    // Клик по тёмному фону закрывает окно
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.tagName === 'FIGURE' || e.target.tagName === 'FIGCAPTION') lb.close(); });
    // Свайп пальцем на телефоне
    var sx = null;
    lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 50) show(lbIndex + (dx < 0 ? 1 : -1));
    });
  }

  /* ---------- Яндекс.Карта (грузим, когда блок рядом) ---------- */
  var map = $('#map');
  function loadMap() {
    if (!map || map.dataset.loaded) return;
    map.dataset.loaded = '1';
    var f = document.createElement('iframe');
    f.src = map.dataset.src; f.title = 'Loskcar на Яндекс Картах'; f.loading = 'lazy'; f.allowFullscreen = true;
    map.appendChild(f);
  }
  if ('IntersectionObserver' in window && map) {
    new IntersectionObserver(function (en, ob) { if (en[0].isIntersecting) { loadMap(); ob.disconnect(); } }, { rootMargin: '1600px' }).observe(map);
  } else { loadMap(); }

  /* ---------- Закреплённая кнопка записи на телефоне ---------- */
  (function stickyCta() {
    var bar = $('#sticky-cta'), heroEl = $('#hero'), formEl = $('#booking');
    if (!bar || !heroEl || !formEl || !('IntersectionObserver' in window)) return;
    var heroOut = false, formIn = false;
    function upd() { var on = heroOut && !formIn; bar.classList.toggle('is-visible', on); document.body.classList.toggle('has-sticky', on); }
    new IntersectionObserver(function (en) { heroOut = !en[0].isIntersecting; upd(); }).observe(heroEl);
    new IntersectionObserver(function (en) { formIn = en[0].isIntersecting; upd(); }).observe(formEl);
  })();

  /* ---------- Телефон: маска и проверка ---------- */
  var phone = $('#f-phone');
  function digits(v) {
    var d = (v || '').replace(/\D/g, '');
    if (d.length && d[0] === '8') d = '7' + d.slice(1);
    if (d.length && d[0] === '9') d = '7' + d;
    // Человек начал набирать «8…» после автоподставленного «+7 (» — убираем лишнюю восьмёрку
    if (d.length > 1 && d[0] === '7' && d[1] === '8') d = '7' + d.slice(2);
    return d.slice(0, 11);
  }
  function formatPhone(d) {
    if (!d) return '';
    var s = '+7';
    if (d.length > 1) s += ' (' + d.slice(1, 4);
    if (d.length >= 4) s += ')';
    if (d.length > 4) s += ' ' + d.slice(4, 7);
    if (d.length > 7) s += '-' + d.slice(7, 9);
    if (d.length > 9) s += '-' + d.slice(9, 11);
    return s;
  }
  function phoneValid(v) { var d = digits(v); return d.length === 11 && d[0] === '7' && d[1] === '9'; }
  phone.addEventListener('input', function () { phone.value = formatPhone(digits(phone.value)); });
  phone.addEventListener('focus', function () { if (!phone.value) phone.value = '+7 ('; });
  phone.addEventListener('blur', function () { if (digits(phone.value).length <= 1) phone.value = ''; });

  /* ---------- Хранилище заявок (CSV) ---------- */
  var LS_KEY = 'loskcar_leads';
  var CSV_HEAD = ['Дата и время', 'Источник', 'Имя', 'Телефон', 'Марка и модель', 'Класс авто', 'Услуга', 'Комментарий', 'Статус', 'Ссылка на диалог'];
  function readLeads() { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch (e) { return []; } }
  function writeLeads(list) { try { localStorage.setItem(LS_KEY, JSON.stringify(list)); } catch (e) { /* приватный режим */ } }
  function nowStr() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function csvCell(v) { v = String(v == null ? '' : v); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCSV(list) {
    // Разделитель «;» и BOM — чтобы русский Excel открыл файл без «кракозябр»
    var lines = [CSV_HEAD.join(';')].concat(list.map(function (l) {
      return [l.datetime, l.source, l.name, l.phone, l.car, l.carClass, l.service, l.comment, l.status, l.link].map(csvCell).join(';');
    }));
    return '﻿' + lines.join('\r\n');
  }
  function downloadCSV() {
    var blob = new Blob([toCSV(readLeads())], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'loskcar-leads.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }
  function saveLead(lead) {
    var list = readLeads(); list.push(lead); writeLeads(list);
    if (location.protocol === 'file:') return Promise.resolve(false);
    // Netlify Forms: заявка уходит на «/» в формате формы и появляется во вкладке Forms панели Netlify.
    var body = new URLSearchParams({
      'form-name': 'loskcar-lead', name: lead.name, phone: lead.phone, service: lead.service,
      car: lead.car, carClass: lead.carClass, comment: lead.comment, website: ''
    }).toString();
    return fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
      .then(function (r) {
        if (r.ok) return true;
        // запасной вариант для обычного хостинга с PHP (см. integrations/php-backup)
        return fetch('api/save-lead.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lead) })
          .then(function (r2) { return r2.ok; });
      }).catch(function () { return false; });
  }

  /* ---------- Форма ---------- */
  var form = $('#lead-form');
  function setErr(id, msg) {
    var el = $('#e-' + id); if (el) el.textContent = msg || '';
    var f = el && el.closest('.field'); if (f) f.classList.toggle('has-error', !!msg);
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = {
      name: form.elements['name'].value.trim(), phone: phone.value.trim(), service: serviceSel.value,
      car: form.elements['car'].value.trim(), carClass: form.elements['carClass'].value, comment: form.elements['comment'].value.trim()
    };
    var ok = true;
    setErr('name', v.name.length < 2 ? 'Напишите, как к вам обращаться' : ''); if (v.name.length < 2) ok = false;
    var pv = phoneValid(v.phone);
    setErr('phone', pv ? '' : 'Введите мобильный номер полностью: +7 (9XX) XXX-XX-XX'); if (!pv) ok = false;
    setErr('service', v.service ? '' : 'Выберите услугу или «Другое / не знаю»'); if (!v.service) ok = false;
    setErr('car', v.car.length < 2 ? 'Укажите марку и модель, например Toyota Camry' : ''); if (v.car.length < 2) ok = false;
    setErr('class', v.carClass ? '' : 'Выберите класс или «Не знаю — подскажите»'); if (!v.carClass) ok = false;
    var c = $('#f-consent').checked;
    setErr('consent', c ? '' : 'Нужно согласие на обработку данных, чтобы мы могли перезвонить'); if (!c) ok = false;
    if (!ok) { var first = form.querySelector('.has-error input, .has-error select') || $('#f-consent'); first.focus(); return; }
    if (form.elements['website'].value) return; // бот заполнил скрытое поле

    var lead = {
      datetime: nowStr(), source: 'Сайт', name: v.name, phone: formatPhone(digits(v.phone)),
      car: v.car, carClass: v.carClass, service: v.service, comment: v.comment, status: 'Новая', link: ''
    };
    var btn = form.querySelector('[type="submit"]'); btn.disabled = true; btn.textContent = 'Отправляем…';
    saveLead(lead).then(function () {
      form.reset(); phone.value = '';
      btn.disabled = false; btn.textContent = 'Записаться на услугу';
      var okBox = $('#form-ok'); okBox.hidden = false; okBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      updateAdmin();
    });
  });

  /* ---------- Панель заявок (#leads) ---------- */
  var admin = $('#leads-admin');
  function updateAdmin() { $('#leads-count').textContent = readLeads().length; }
  function checkHash() { if (location.hash === '#leads') { admin.hidden = false; updateAdmin(); } }
  window.addEventListener('hashchange', checkHash); checkHash();
  $('#leads-download').addEventListener('click', downloadCSV);
  $('#leads-clear').addEventListener('click', function () { writeLeads([]); updateAdmin(); });
  $('#leads-close').addEventListener('click', function () { admin.hidden = true; history.replaceState(null, '', location.pathname); });

  /* ---------- Помощник Loskcar (заготовка, без ИИ) ---------- */
  var fab = $('#assistant-fab'), box = $('#assistant'), log = $('#assistant-log'), quick = $('#assistant-quick');
  var started = false, state = { service: null };
  function say(text, who, html) {
    var m = document.createElement('div'); m.className = 'msg msg--' + (who || 'bot');
    if (html) m.innerHTML = text; else m.textContent = text;
    log.appendChild(m); log.scrollTop = log.scrollHeight;
  }
  function buttons(list) {
    quick.innerHTML = '';
    list.forEach(function (b) {
      var el = document.createElement('button'); el.type = 'button'; el.textContent = b.label;
      el.addEventListener('click', function () { say(b.label, 'me'); b.run(); });
      quick.appendChild(el);
    });
  }
  function mainMenu() {
    buttons([
      { label: 'Выбрать услугу', run: chooseService },
      { label: 'Рассчитать стоимость', run: estimate },
      { label: 'Записаться', run: book }
    ]);
  }
  function chooseService() {
    say('Что хотите сделать с автомобилем?');
    var top = ['Химчистка салона', 'Полировка кузова', 'Оклейка защитной плёнкой', 'Нанесение защитных составов', 'Тонировка стёкол', 'Предпродажная подготовка'];
    buttons(top.map(function (n) { return { label: n, run: function () { pick(n); } }; }).concat([{ label: 'Другая услуга', run: function () { pick('Другое / не знаю'); } }]));
  }
  function pick(name) {
    state.service = name;
    var p = priceOf(name);
    if (p) say(name + ' — базовая цена ' + p + '. Итог зависит от класса и состояния авто, точную сумму назовём после осмотра.');
    else say(name === 'Другое / не знаю' ? 'Опишите задачу в заявке — подскажем, что подойдёт.' : name + ' — цена по запросу, уточним по вашему автомобилю.');
    say('Запишись и наслаждайся блестящим результатом!');
    buttons([{ label: 'Записаться', run: book }, { label: 'Другая услуга', run: chooseService }]);
  }
  function estimate() {
    say('Базовые цены по данным Яндекс Карт: химчистка салона и полировка кузова — 15 000 ₽, защитные составы — 7 000 ₽, защитная плёнка — 5 000 ₽, тонировка — 9 000 ₽. Для точного расчёта укажите в заявке марку, модель и класс авто.');
    buttons([{ label: 'Выбрать услугу', run: chooseService }, { label: 'Записаться', run: book }]);
  }
  function book() {
    if (state.service) preselect(state.service);
    say('Открываю форму записи. Мы перезвоним, уточним детали и согласуем время.');
    setTimeout(function () {
      if (window.innerWidth < 640) closeChat();
      document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
    }, 500);
    mainMenu();
  }
  function openChat() {
    box.hidden = false; document.body.classList.add('chat-open'); fab.setAttribute('aria-expanded', 'true');
    if (!started) { started = true; say('Здравствуйте! Подскажу по услугам, стоимости и помогу записаться'); mainMenu(); }
    setTimeout(function () { $('#assistant-text').focus({ preventScroll: true }); }, 50);
  }
  function closeChat() { box.hidden = true; document.body.classList.remove('chat-open'); fab.setAttribute('aria-expanded', 'false'); fab.focus({ preventScroll: true }); }
  log.addEventListener('click', function (e) { if (e.target.closest('[data-close-chat]') && window.innerWidth < 640) closeChat(); });
  fab.addEventListener('click', openChat);
  $('#assistant-min').addEventListener('click', closeChat);
  $$('[data-open-assistant]').forEach(function (b) { b.addEventListener('click', openChat); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden) closeChat(); });
  $('#assistant-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var t = $('#assistant-text'), q = t.value.trim(); if (!q) return;
    say(q, 'me'); t.value = '';
    // TODO: здесь будет запрос к ИИ-сервису через серверный обработчик (токены — не в коде сайта)
    var low = q.toLowerCase(), hit = null;
    PRICES.forEach(function (p) { var key = p.name.toLowerCase().split(' ')[0].slice(0, 6); if (!hit && low.indexOf(key) !== -1) hit = p.name; });
    if (hit) { pick(hit); return; }
    say('Пока я отвечаю только на кнопки ниже. Чтобы уточнить детали и стоимость, оставьте заявку в <a href="#booking" data-close-chat>форме на сайте</a> — мы свяжемся с вами.', 'bot', true);
    mainMenu();
  });
})();

/* ---------- Кнопка «Наверх» ---------- */
(function () {
  var b = document.getElementById('to-top'); if (!b) return;
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var ticking = false;
  function update() {
    ticking = false;
    var on = window.scrollY > 350;
    b.classList.toggle('is-visible', on);
    b.tabIndex = on ? 0 : -1;
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  b.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: rm.matches ? 'auto' : 'smooth' });
    var brand = document.querySelector('.brand, header a');
    if (brand) brand.focus({ preventScroll: true });
  });
  update();
})();
