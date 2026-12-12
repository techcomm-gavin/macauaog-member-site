<?php
/**
 * 自助註冊共用函式庫
 * - 設定檔放在 public_html 之外（git 不追蹤，公開 repo 亦不會洩露）
 * - 認證連結：AES-256-GCM 對稱加密 + JWT(HS256) 簽名，URL 不含任何明文個資
 */
declare(strict_types=1);

const PB_API        = 'https://member.macauaog.org';
const SITE_PORTAL   = 'https://member.macauaog.org/portal';
const TOKEN_TTL     = 172800;          // 認證連結 48 小時
const RATE_WINDOW   = 600;             // 同一 IP 10 分鐘
const RATE_MAX      = 5;               // 最多 5 次提交
const AES_AAD       = 'aog-register-v1';

/** 設定檔候選位置：優先 public_html 根（git 部署範圍外），其次本目錄 */
function config_paths(): array
{
    return [
        dirname(__DIR__, 2) . '/.reg-config.php',
        __DIR__ . '/.reg-config.php',
    ];
}

function cfg(): array
{
    static $c = null;
    if ($c !== null) {
        return $c;
    }
    foreach (config_paths() as $p) {
        if (is_file($p)) {
            $c = require $p;
            if (!is_array($c)) {
                throw new RuntimeException('config_invalid');
            }
            return $c;
        }
    }
    throw new RuntimeException('config_missing');
}

/* ---------------- 編碼工具 ---------------- */

function b64u(string $s): string
{
    return rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
}

function b64u_decode(string $s): string
{
    $pad = strlen($s) % 4;
    if ($pad) {
        $s .= str_repeat('=', 4 - $pad);
    }
    $raw = base64_decode(strtr($s, '-_', '+/'), true);
    if ($raw === false) {
        throw new RuntimeException('b64_invalid');
    }
    return $raw;
}

/* ---------------- AES-256-GCM ---------------- */

function aes_encrypt(string $plain): string
{
    $key  = hex2bin((string) cfg()['aes_key']);
    $nonce = random_bytes(12);
    $tag   = '';
    $ct    = openssl_encrypt($plain, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $nonce, $tag, AES_AAD, 16);
    if ($ct === false) {
        throw new RuntimeException('encrypt_failed');
    }
    return b64u($nonce . $tag . $ct);
}

function aes_decrypt(string $blob): string
{
    $raw = b64u_decode($blob);
    if (strlen($raw) < 29) {
        throw new RuntimeException('payload_invalid');
    }
    $key   = hex2bin((string) cfg()['aes_key']);
    $nonce = substr($raw, 0, 12);
    $tag   = substr($raw, 12, 16);
    $ct    = substr($raw, 28);
    $plain = openssl_decrypt($ct, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $nonce, $tag, AES_AAD);
    if ($plain === false) {
        throw new RuntimeException('decrypt_failed');
    }
    return $plain;
}

/* ---------------- JWT HS256（payload 全加密） ---------------- */

/** @return array{0:string,1:string,2:int} [token, jti, exp] */
function jwt_issue(array $data, int $ttl = TOKEN_TTL): array
{
    $now = time();
    $jti = bin2hex(random_bytes(16));       // 32 hex
    $exp = $now + $ttl;
    $inner = $data + ['jti' => $jti, 'iat' => $now, 'exp' => $exp];

    $head    = b64u(json_encode(['alg' => 'HS256', 'typ' => 'JWT'], JSON_UNESCAPED_SLASHES));
    $payload = b64u(json_encode(['d' => aes_encrypt(json_encode($inner, JSON_UNESCAPED_UNICODE)), 'exp' => $exp], JSON_UNESCAPED_SLASHES));
    $sig     = b64u(hash_hmac('sha256', $head . '.' . $payload, hex2bin((string) cfg()['jwt_secret']), true));

    return [$head . '.' . $payload . '.' . $sig, $jti, $exp];
}

function jwt_parse(string $token): array
{
    $parts = explode('.', $token);
    if (count($parts) !== 3) {
        throw new RuntimeException('token_malformed');
    }
    [$head, $payload, $sig] = $parts;
    $expect = b64u(hash_hmac('sha256', $head . '.' . $payload, hex2bin((string) cfg()['jwt_secret']), true));
    if (!hash_equals($expect, $sig)) {
        throw new RuntimeException('signature_invalid');
    }
    $pj = json_decode(b64u_decode($payload), true);
    if (!is_array($pj) || !isset($pj['d'], $pj['exp'])) {
        throw new RuntimeException('payload_invalid');
    }
    if ((int) $pj['exp'] < time()) {
        throw new RuntimeException('token_expired');
    }
    $data = json_decode(aes_decrypt((string) $pj['d']), true);
    if (!is_array($data)) {
        throw new RuntimeException('payload_invalid');
    }
    return $data;
}

/* ---------------- PocketBase HTTP ---------------- */

function pb_http(string $method, string $path, ?array $body = null, ?string $token = null): array
{
    $url      = PB_API . $path;
    $headers  = ['Content-Type: application/json', 'Accept: application/json'];
    $payload  = $body === null ? null : json_encode($body, JSON_UNESCAPED_UNICODE);
    if ($token !== null) {
        $headers[] = 'Authorization: ' . $token;
    }

    $raw  = false;
    $code = 0;

    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST  => $method,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER     => $headers,
            CURLOPT_TIMEOUT        => 25,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_SSL_VERIFYPEER => true,
        ]);
        if ($payload !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $payload);
        }
        $raw  = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err  = curl_error($ch);
        curl_close($ch);
        if ($raw === false) {
            throw new RuntimeException('pb_network:' . $err);
        }
    } else {
        $ctx = stream_context_create(['http' => [
            'method'        => $method,
            'header'        => implode("\r\n", $headers),
            'content'       => $payload ?? '',
            'timeout'       => 25,
            'ignore_errors' => true,
        ]]);
        $raw = @file_get_contents($url, false, $ctx);
        if ($raw === false) {
            throw new RuntimeException('pb_network');
        }
        $code = 200;
        if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) {
            $code = (int) $m[1];
        }
    }

    $data = $raw === '' ? null : json_decode($raw, true);
    return ['code' => $code, 'data' => $data, 'raw' => $raw];
}

/** 以一次性 service 帳號取得 admin token（快取 20 分鐘） */
function pb_admin(): string
{
    $cf   = cfg();
    $file = __DIR__ . '/.tokcache';
    if (is_file($file)) {
        $j = json_decode((string) @file_get_contents($file), true);
        if (is_array($j) && ($j['exp'] ?? 0) > time() && !empty($j['token'])) {
            return (string) $j['token'];
        }
    }
    $r = pb_http('POST', '/api/collections/_superusers/auth-with-password', [
        'identity' => $cf['pb_user'],
        'password' => $cf['pb_pass'],
    ]);
    if ($r['code'] !== 200 || empty($r['data']['token'])) {
        throw new RuntimeException('pb_auth_failed');
    }
    $tok = (string) $r['data']['token'];
    @file_put_contents($file, json_encode(['token' => $tok, 'exp' => time() + 1200]));
    @chmod($file, 0600);
    return $tok;
}

/* ---------------- 請求工具 ---------------- */

function client_ip(): string
{
    foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_X_FORWARDED_FOR', 'REMOTE_ADDR'] as $k) {
        if (!empty($_SERVER[$k])) {
            $ip = trim(explode(',', (string) $_SERVER[$k])[0]);
            if (filter_var($ip, FILTER_VALIDATE_IP)) {
                return $ip;
            }
        }
    }
    return '0.0.0.0';
}

function json_out(int $code, array $body): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

function request_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw !== '' && $raw !== false) {
        $j = json_decode($raw, true);
        if (is_array($j)) {
            return $j;
        }
    }
    return is_array($_POST) ? $_POST : [];
}

/* ---------------- 輸入驗證 ---------------- */

function norm_name(string $v): string
{
    return trim(preg_replace('/\s+/u', ' ', $v) ?? '');
}

function valid_name(string $v): bool
{
    $len = mb_strlen($v, 'UTF-8');
    return $len >= 2 && $len <= 40 && preg_match('/^[\p{L}\p{M}\s.\-]+$/u', $v) === 1;
}

function norm_phone(string $v): string
{
    $d = preg_replace('/[^0-9+]/', '', $v) ?? '';
    $d = preg_replace('/^\+?853/', '', $d) ?? $d;
    return $d;
}

function valid_phone(string $v): bool
{
    return preg_match('/^[6-9][0-9]{7}$/', $v) === 1;
}

function norm_email(string $v): string
{
    return strtolower(trim($v));
}

function valid_email(string $v): bool
{
    return strlen($v) <= 120 && filter_var($v, FILTER_VALIDATE_EMAIL) !== false;
}

function now_iso(): string
{
    return gmdate('Y-m-d H:i:s') . '.000Z';
}

function esc(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}
