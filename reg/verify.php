<?php
/**
 * 認證連結落地頁：驗簽解密 → 建立 / 開通會員 → 寄出歡迎信
 */
declare(strict_types=1);

require __DIR__ . '/lib.php';

/** 一句中文、一句英文的雙語段落（英文緊接下一行、小字灰階） */
function bi(string $zh, string $en): string
{
    return '<p>' . $zh . '<span class="en">' . $en . '</span></p>';
}

function page(string $title, string $bodyHtml, int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    $css = SITE_PORTAL . '/assets/style.css?v=20261210a';
    echo '<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width,initial-scale=1">'
        . '<title>' . esc($title) . ' · 澳門神召會會員系統 Macau AOG Member System</title>'
        . '<link rel="stylesheet" href="' . esc($css) . '">'
        . '<style>.en{display:block;color:#5b6570;font-size:14px;margin-top:2px;font-weight:400}</style>'
        . '</head><body>'
        . '<main class="wrap" style="max-width:640px;margin:0 auto;padding:40px 20px">'
        . '<div class="card" style="background:#fff;border-radius:12px;box-shadow:0 1px 2px rgba(1,24,53,.06),0 8px 24px rgba(1,24,53,.06);padding:32px">'
        . '<h1 style="font-weight:500;margin:0 0 16px">' . esc($title) . '</h1>'
        . $bodyHtml
        . '<p style="margin-top:28px;color:#5b6570;font-size:14px">澳門神召會會員系統 · Macau Assembly of God Member System</p>'
        . '</div></main></body></html>';
    exit;
}

$t = (string) ($_GET['t'] ?? '');
if ($t === '' || strlen($t) > 1200) {
    page('連結無效 · Invalid link', bi('此認證連結不完整，請回到註冊頁重新提交，或電郵教會辦公室查詢。',
            'This verification link is incomplete. Please register again, or email the church office for help.')
        . '<p><a href="' . esc(SITE_PORTAL . '/register.html') . '">重新提交註冊 / Register again</a></p>', 400);
}

try {
    $d = jwt_parse($t);
} catch (RuntimeException $e) {
    $zh = match ($e->getMessage()) {
        'token_expired' => '認證連結已超過 48 小時有效期，請重新提交註冊。',
        default         => '認證連結無效或已被修改，請重新提交註冊。',
    };
    $en = match ($e->getMessage()) {
        'token_expired' => 'This link has expired after 48 hours. Please register again.',
        default         => 'This link is invalid or has been altered. Please register again.',
    };
    page('連結已失效 · Link expired', bi(esc($zh), $en)
        . '<p><a href="' . esc(SITE_PORTAL . '/register.html') . '">重新提交註冊 / Register again</a></p>', 400);
}

try {
    $admin = pb_admin();
    $jti   = (string) ($d['jti'] ?? '');
    $name  = (string) ($d['n'] ?? '');
    $phone = (string) ($d['p'] ?? '');
    $email = (string) ($d['e'] ?? '');

    if ($jti === '' || $email === '') {
        throw new RuntimeException('payload_incomplete');
    }

    $rf = urlencode('jti="' . $jti . '"');
    $rr = pb_http('GET', '/api/collections/registrations/records?perPage=1&filter=' . $rf, null, $admin);
    $reg = (($rr['code'] ?? 0) === 200 && !empty($rr['data']['items'][0])) ? $rr['data']['items'][0] : null;
    if ($reg === null) {
        throw new RuntimeException('reg_not_found');
    }
    if ((string) $reg['state'] === 'verified') {
        page('已完成註冊 · Already registered', bi('你已完成註冊，可以即時登入打卡。',
                'Your registration is already complete — you can sign in and check in right away.')
            . '<p><a class="btn" href="' . esc(SITE_PORTAL . '/login.html') . '">前往登入 / Sign in</a></p>');
    }
    if ((string) $reg['state'] !== 'pending') {
        throw new RuntimeException('reg_closed');
    }

    // 建立或開通會員
    $mf = urlencode('email="' . $email . '"');
    $mr = pb_http('GET', '/api/collections/members/records?perPage=1&filter=' . $mf, null, $admin);
    $member = (($mr['code'] ?? 0) === 200 && !empty($mr['data']['items'][0])) ? $mr['data']['items'][0] : null;

    if ($member !== null) {
        if ((string) ($member['status'] ?? '') === 'suspended') {
            page('帳號已停用 · Account suspended', bi('此帳號已停用，請聯絡教會辦公室。',
                'This account is suspended. Please contact the church office.'), 403);
        }
        $up = pb_http('PATCH', '/api/collections/members/records/' . $member['id'], [
            'status'      => 'active',
            'verified'    => true,
            'name'        => $name !== '' ? $name : (string) ($member['name'] ?? ''),
            'phone'       => $phone !== '' ? $phone : (string) ($member['phone'] ?? ''),
            'auth_method' => $member['auth_method'] ?: 'email_otp',
        ], $admin);
    } else {
        $pw = bin2hex(random_bytes(16)) . 'Aa1!';   // 系統隨機密碼，不外露；會員用電郵 OTP 登入
        $up = pb_http('POST', '/api/collections/members/records', [
            'email'           => $email,
            'password'        => $pw,
            'passwordConfirm' => $pw,
            'name'            => $name,
            'phone'           => $phone,
            'status'          => 'active',
            'verified'        => true,
            'auth_method'     => 'email_otp',
            'note'            => '自助註冊，認證成功自動開通（' . now_iso() . '）',
        ], $admin);
    }

    if (!in_array(($up['code'] ?? 0), [200, 201], true)) {
        error_log('activate member failed: ' . json_encode($up, JSON_UNESCAPED_UNICODE));
        throw new RuntimeException('activate_failed');
    }
    $memberId = (string) (($up['data']['id'] ?? null) ?: ($member['id'] ?? ''));

    // 標記註冊紀錄 / 清空寄信憑據
    pb_http('PATCH', '/api/collections/registrations/records/' . $reg['id'], [
        'state'       => 'verified',
        'verified_at' => now_iso(),
        'member_id'   => $memberId,
        'note'        => '認證成功，已自動開通',
    ], $admin);

    $mf2 = urlencode('email="' . $email . '"');
    $rm  = pb_http('GET', '/api/collections/reg_mails/records?perPage=1&filter=' . $mf2, null, $admin);
    if (($rm['code'] ?? 0) === 200 && !empty($rm['data']['items'][0])) {
        pb_http('PATCH', '/api/collections/reg_mails/records/' . $rm['data']['items'][0]['id'], [
            'reg_token' => '',
            'verified'  => true,
            'note'      => '已驗證 ' . now_iso(),
        ], $admin);
    }

    // 歡迎信：以 welcome_mails 專用一次性記錄寄出，寄完即刪，不殘留任何資料
    try {
        $wmPass = bin2hex(random_bytes(24)) . 'Aa1!';
        $wm = pb_http('POST', '/api/collections/welcome_mails/records', [
            'email'           => $email,
            'name'            => $name,
            'password'        => $wmPass,
            'passwordConfirm' => $wmPass,
            'emailVisibility' => true,
        ], $admin);
        if (($wm['code'] ?? 0) === 200 && !empty($wm['data']['id'])) {
            pb_http('POST', '/api/collections/welcome_mails/request-verification', ['email' => $email], $admin);
            pb_http('DELETE', '/api/collections/welcome_mails/records/' . $wm['data']['id'], null, $admin);
        }
    } catch (Throwable $e) {
        error_log('welcome mail: ' . $e->getMessage());
    }

    page('註冊完成 · Registration complete',
        bi('多謝 ' . esc($name) . '，你的會員帳號已開通，可以即時登入打卡。',
           'Thank you ' . esc($name) . ', your member account is now active — you can sign in and check in right away.')
        . bi('登入方法：輸入電郵 <b>' . esc($email) . '</b>，系統會寄出 6 位驗證碼。',
             'How to sign in: enter your email and the system will send you a 6-digit code.')
        . bi('我們亦已寄出歡迎信到你的電郵。', 'We have also sent a welcome email to your inbox.')
        . '<p><a class="btn" href="' . esc(SITE_PORTAL . '/login.html') . '">立即登入 / Sign in now</a></p>'
        . '<p><a href="' . esc(SITE_PORTAL . '/download/') . '">下載手機 App / Download the mobile app</a></p>');
} catch (RuntimeException $e) {
    error_log('verify: ' . $e->getMessage());
    page('未能完成註冊 · Registration not completed', bi('系統暫時無法完成認證，請稍後再試或聯絡教會辦公室。',
            'We could not complete the verification right now. Please try again later or contact the church office.')
        . '<p><a href="' . esc(SITE_PORTAL . '/register.html') . '">重新提交註冊 / Register again</a></p>', 500);
}
