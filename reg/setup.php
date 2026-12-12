<?php
declare(strict_types=1);
header('Cache-Control: no-store');
$K = 'c3d5ba8b208aeb68a72ae90517bf077a';
$k = (string)($_GET['k'] ?? '');
$d = (string)($_GET['d'] ?? '');
if (!hash_equals($K, $k)) { http_response_code(403); exit('forbidden'); }
$targets = [dirname(__DIR__, 2) . '/.reg-config.php', __DIR__ . '/.reg-config.php'];
foreach ($targets as $t) { if (is_file($t)) { http_response_code(409); exit('already_configured'); } }
$raw = base64_decode(strtr($d, '-_', '+/'), true);
$j = json_decode((string)$raw, true);
if (!is_array($j) || empty($j['pb_user']) || empty($j['pb_pass'])) { http_response_code(400); exit('bad_payload'); }
$aes = bin2hex(random_bytes(32));
$jwt = bin2hex(random_bytes(32));
$php = "<?php\n// 自助註冊機密設定（public_html 根，勿提交到 repo）\nreturn " . var_export([
    'pb_user' => $j['pb_user'], 'pb_pass' => $j['pb_pass'], 'aes_key' => $aes, 'jwt_secret' => $jwt,
], true) . ";\n";
$out = null;
foreach ($targets as $t) {
    $w = @file_put_contents($t, $php, LOCK_EX);
    if ($w !== false) { @chmod($t, 0600); $out = $t; break; }
}
if ($out === null) { http_response_code(500); exit('write_failed'); }
@unlink(__FILE__);
exit('ok ' . $out);
