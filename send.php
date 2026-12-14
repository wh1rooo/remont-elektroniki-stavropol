<?php
declare(strict_types=1);

/*
  Настройка доставки заявок.
  BOT_TOKEN — токен бота от @BotFather.
  CHAT_ID   — id получателя от @userinfobot (можно указать id группы).
  MAIL_TO   — резервный адрес почты, используется, если Telegram не настроен.
  Заполните нужные константы и загрузите файл рядом с index.html.
*/
const BOT_TOKEN = '';
const CHAT_ID   = '';
const MAIL_TO   = '';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function respond(int $code, array $payload): void
{
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function clean(string $value, int $limit): string
{
    $value = str_replace(["\r", "\n", "\0"], ' ', $value);
    $value = trim(preg_replace('/\s+/u', ' ', $value) ?? '');
    if (function_exists('mb_substr')) {
        return mb_substr($value, 0, $limit, 'UTF-8');
    }
    return substr($value, 0, $limit);
}

function sendTelegram(string $text): bool
{
    if (BOT_TOKEN === '' || CHAT_ID === '') {
        return false;
    }

    $url = 'https://api.telegram.org/bot' . BOT_TOKEN . '/sendMessage';
    $payload = [
        'chat_id' => CHAT_ID,
        'text' => $text,
        'parse_mode' => 'HTML',
        'disable_web_page_preview' => 'true',
    ];

    if (function_exists('curl_init')) {
        $curl = curl_init($url);
        curl_setopt_array($curl, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => http_build_query($payload),
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 10,
            CURLOPT_CONNECTTIMEOUT => 5,
        ]);
        $raw = curl_exec($curl);
        $status = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
        curl_close($curl);
        return $raw !== false && $status === 200;
    }

    $context = stream_context_create([
        'http' => [
            'method' => 'POST',
            'header' => "Content-Type: application/x-www-form-urlencoded\r\n",
            'content' => http_build_query($payload),
            'timeout' => 10,
        ],
    ]);
    $raw = @file_get_contents($url, false, $context);
    if ($raw === false) {
        return false;
    }
    $json = json_decode($raw, true);
    return is_array($json) && ($json['ok'] ?? false) === true;
}

function sendMail(string $text): bool
{
    if (MAIL_TO === '') {
        return false;
    }

    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    $host = preg_replace('/[^a-z0-9.\-]/i', '', $host) ?: 'localhost';
    $subject = '=?UTF-8?B?' . base64_encode('Новая заявка с сайта') . '?=';
    $headers = [
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'From: Сайт <noreply@' . $host . '>',
    ];

    return @mail(MAIL_TO, $subject, $text, implode("\r\n", $headers));
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    respond(405, ['ok' => false, 'error' => 'method_not_allowed']);
}

$raw = file_get_contents('php://input');
$data = json_decode($raw ?: '', true);
if (!is_array($data)) {
    $data = $_POST;
}

$name    = clean((string) ($data['name'] ?? ''), 80);
$phone   = clean((string) ($data['phone'] ?? ''), 40);
$problem = clean((string) ($data['problem'] ?? ''), 2000);
$honey   = (string) ($data['company'] ?? '');
$consent = (string) ($data['consent'] ?? '');
$elapsed = (int) ($data['elapsed'] ?? 0);
$page    = clean((string) ($data['page'] ?? ''), 300);

if ($honey !== '') {
    respond(200, ['ok' => true]);
}

$digits = preg_replace('/\D+/', '', $phone);
$length = strlen((string) $digits);
$valid = true;

if (function_exists('mb_strlen')) {
    if (mb_strlen($name, 'UTF-8') < 2) {
        $valid = false;
    }
    if (mb_strlen($problem, 'UTF-8') < 5) {
        $valid = false;
    }
} else {
    if (strlen($name) < 2 || strlen($problem) < 5) {
        $valid = false;
    }
}

if ($length < 10 || $length > 11) {
    $valid = false;
}
if ($elapsed > 0 && $elapsed < 2000) {
    $valid = false;
}
if ($consent !== 'да') {
    $valid = false;
}

if (!$valid) {
    respond(422, ['ok' => false, 'error' => 'validation']);
}

$escape = static function (string $value): string {
    return htmlspecialchars($value, ENT_QUOTES | ENT_HTML5, 'UTF-8');
};

$text = "<b>Новая заявка с сайта</b>\n"
    . "Имя: " . $escape($name) . "\n"
    . "Телефон: " . $escape($phone) . "\n"
    . "Проблема: " . $escape($problem) . "\n"
    . "Согласие: " . $escape($consent) . "\n"
    . "Страница: " . $escape($page) . "\n"
    . "Время: " . date('d.m.Y H:i');

$plain = strip_tags(str_replace('<br>', "\n", $text));
$sent = sendTelegram($text);
if (!$sent) {
    $sent = sendMail($plain);
}

if (!$sent) {
    error_log('Lead delivery failed: ' . $plain);
    respond(500, ['ok' => false, 'error' => 'delivery_failed']);
}

respond(200, ['ok' => true]);
