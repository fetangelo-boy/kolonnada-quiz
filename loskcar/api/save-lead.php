<?php
// Loskcar MVP: принимает заявку с сайта и дописывает строку в data/leads.csv.
// Работает на любом хостинге с PHP 7.4+. Локально (открытие index.html двойным щелчком) не используется.
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); echo '{"ok":false}'; exit; }

$in = json_decode(file_get_contents('php://input'), true);
if (!is_array($in)) { http_response_code(400); echo '{"ok":false}'; exit; }

function clean($v, $max = 300) {
    $v = trim(strip_tags((string)($v ?? '')));
    $v = preg_replace('/[\r\n]+/', ' ', $v);
    if ($v !== '' && strpos('=+-@', $v[0]) !== false) $v = "'" . $v; // защита от формул в Excel
    return mb_substr($v, 0, $max);
}

$digits = preg_replace('/\D/', '', (string)($in['phone'] ?? ''));
if (strlen($digits) !== 11 || $digits[0] !== '7' || empty($in['name'])) { http_response_code(422); echo '{"ok":false}'; exit; }

$row = [
    date('d.m.Y H:i'), 'Сайт', clean($in['name'], 60), clean($in['phone'], 30), clean($in['car'], 80),
    clean($in['carClass'], 40), clean($in['service'], 80), clean($in['comment'], 500), 'Новая', ''
];

$dir = __DIR__ . '/../data';
if (!is_dir($dir)) mkdir($dir, 0750, true);
$file = $dir . '/leads.csv';
$new = !file_exists($file);
$fh = fopen($file, 'a');
if (!$fh) { http_response_code(500); echo '{"ok":false}'; exit; }
flock($fh, LOCK_EX);
if ($new) {
    fwrite($fh, "\xEF\xBB\xBF");
    fputcsv($fh, ['Дата и время','Источник','Имя','Телефон','Марка и модель','Класс авто','Услуга','Комментарий','Статус','Ссылка на диалог'], ';');
}
fputcsv($fh, $row, ';');
flock($fh, LOCK_UN);
fclose($fh);

// TODO (этап 2): здесь же отправлять уведомление владельцу в Telegram. Токен бота хранить только на сервере.
echo '{"ok":true}';
