<?php
/**
 * 認證連結落地頁：驗簽解密 →（使用者按確認後）建立 / 開通會員 → 寄出歡迎信
 *
 * 安全設計：
 * - GET 連結只顯示確認頁，不產生任何副作用。企業郵件的安全掃描 / 預覽會自動
 *   抓取連結，若 GET 就開通帳號，等於掃描器替使用者完成了註冊。
 * - 真正的開通動作走 POST，且必須帶上簽名過的 token（無法由第三方構造），
 *   同時具備 CSRF 防護效果。
 * - 會員建立依靠 members.email 唯一性做併發互斥：只有真正建立成功的請求才發歡迎信。
 * - 關鍵寫入一律檢查回應碼，失敗不再靜默顯示「已完成」。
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
    header('Referrer-Policy: no-referrer');
    $css = SITE_PORTAL . '/assets/style.css?v=20261210a';
    echo '<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width,initial-scale=1">'
        . '<meta name="robots" content="noindex">'
        . '<title>' . esc($title) . ' · 澳門神召會會員系統 Macau AOG Member System</title>'
        . '<link rel="stylesheet" href="' . esc($css) . '">'
        . '<style>.en{display:block;color:#5b6570;font-size:14px;margin-top:2px;font-weight:400}'
        . 'form.confirm{margin:20px 0 0}form.confirm button{margin-top:8px}</style>'
        . '</head><body>'
        . '<main class="wrap" style="max-width:640px;margin:0 auto;padding:40px 20px">'
        . '<div class="card" style="background:#fff;border-radius:12px;box-shadow:0 1px 2px rgba(1,24,53,.06),0 8px 24px rgba(1,24,53,.06);padding:32px">'
        . '<h1 style="font-weight:500;margin:0 0 16px">' . esc($title) . '</h1>'
        . $bodyHtml
        . '<p style="margin-top:28px;color:#5b6570;font-size:14px">澳門神召會會員系統 · Macau Assembly of God Member System</p>'
        . '</div></main></body></html>';
    exit;
}

$method = (string) ($_SERVER['REQUEST_METHOD'] ?? 'GET');
if (!in_array($method, ['GET', 'POST'], true)) {
    header('Allow: GET, POST');
    page('請求無效 · Invalid request', bi('請由認證電郵中的連結進入。', 'Please open the link in your verification email.'), 405);
}

$t = (string) ($_POST['t'] ?? $_GET['t'] ?? '');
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

// 只有帶 token 且明確按過確認按鈕的 POST 才執行開通
$confirmed = $method === 'POST' && (string) ($_POST['action'] ?? '') === 'confirm';

try {
    $admin = pb_admin();
    $jti   = (string) ($d['jti'] ?? '');
    $name  = (string) ($d['n'] ?? '');
    $phone = (string) ($d['p'] ?? '');
    $email = (string) ($d['e'] ?? '');

    if ($jti === '' || $email === '') {
        throw new RuntimeException('payload_incomplete');
    }

    $rr = pb_http('GET', '/api/collections/registrations/records?perPage=1&filter=' . urlencode('jti="' . pb_filter_str($jti) . '"'), null, $admin);
    if (($rr['code'] ?? 0) !== 200) {
        throw new RuntimeException('pb_query_failed');
    }
    $reg = !empty($rr['data']['items'][0]) ? $rr['data']['items'][0] : null;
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

    // 尚未按確認：只呈現確認頁，不做任何寫入（郵件安全掃描抓取連結時不會誤開通）
    if (!$confirmed) {
        page('確認開通會員 · Confirm your registration',
            bi('多謝 ' . esc($name) . '，請按下方按鈕確認開通會員帳號。',
               'Thank you ' . esc($name) . '. Please press the button below to activate your member account.')
            . bi('這個步驟用來確認你本人開啟了連結。', 'This step confirms that you opened the link yourself.')
            . '<form class="confirm" method="post" action="' . esc(SITE_PORTAL . '/reg/verify.php') . '">'
            . '<input type="hidden" name="t" value="' . esc($t) . '">'
            . '<input type="hidden" name="action" value="confirm">'
            . '<button class="btn" type="submit">確認並開通 / Confirm and activate</button>'
            . '</form>');
    }

    // ---- 以下只有在使用者按下確認後才會執行 ----

    // 先嘗試建立會員：借用 members.email 唯一性做併發互斥。
    // 只有真正建立成功的那一個請求才算「新會員」，避免重複寄出歡迎信。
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
    $isNew = in_array(($up['code'] ?? 0), [200, 201], true);

    if ($isNew) {
        $memberId = (string) ($up['data']['id'] ?? '');
    } else {
        // 已存在（或另一個併發請求剛建立）：查回來再決定
        $mr = pb_http('GET', '/api/collections/members/records?perPage=1&filter='
            . urlencode('email="' . pb_filter_str($email) . '"'), null, $admin);
        if (($mr['code'] ?? 0) !== 200) {
            throw new RuntimeException('pb_query_failed');
        }
        $member = !empty($mr['data']['items'][0]) ? $mr['data']['items'][0] : null;
        if ($member === null) {
            error_log('verify create member failed: ' . json_encode($up, JSON_UNESCAPED_UNICODE));
            throw new RuntimeException('activate_failed');
        }
        if ((string) ($member['status'] ?? '') === 'suspended') {
            page('帳號已停用 · Account suspended', bi('此帳號已停用，請聯絡教會辦公室。',
                'This account is suspended. Please contact the church office.'), 403);
        }
        $up2 = pb_http('PATCH', '/api/collections/members/records/' . $member['id'], [
            'status'      => 'active',
            'verified'    => true,
            'name'        => $name !== '' ? $name : (string) ($member['name'] ?? ''),
            'phone'       => $phone !== '' ? $phone : (string) ($member['phone'] ?? ''),
            'auth_method' => (string) ($member['auth_method'] ?? '') !== '' ? $member['auth_method'] : 'email_otp',
        ], $admin);
        if (!in_array(($up2['code'] ?? 0), [200, 201], true)) {
            error_log('activate member failed: ' . json_encode($up2, JSON_UNESCAPED_UNICODE));
            throw new RuntimeException('activate_failed');
        }
        $memberId = (string) $member['id'];
    }

    // 標記註冊紀錄：失敗不再假裝成功
    $markOk = false;
    $mk = pb_http('PATCH', '/api/collections/registrations/records/' . $reg['id'], [
        'state'       => 'verified',
        'verified_at' => now_iso(),
        'member_id'   => $memberId,
        'note'        => '認證成功，已自動開通',
    ], $admin);
    if (($mk['code'] ?? 0) === 200) {
        $markOk = true;
    } else {
        error_log('reg mark verified failed: ' . json_encode($mk, JSON_UNESCAPED_UNICODE));
    }

    // 清空寄信憑據（token 一次性消費）：失敗只記錄，會員本身已開通
    $rm = pb_http('GET', '/api/collections/reg_mails/records?perPage=1&filter='
        . urlencode('email="' . pb_filter_str($email) . '"'), null, $admin);
    if (($rm['code'] ?? 0) === 200 && !empty($rm['data']['items'][0])) {
        $cl = pb_http('PATCH', '/api/collections/reg_mails/records/' . $rm['data']['items'][0]['id'], [
            'reg_token' => '',
            'verified'  => true,
            'note'      => '已驗證 ' . now_iso(),
        ], $admin);
        if (($cl['code'] ?? 0) !== 200) {
            error_log('reg_mails clear failed: ' . json_encode($cl, JSON_UNESCAPED_UNICODE));
        }
    }

    // 歡迎信：僅限本次真正新建的會員，且以一次性記錄寄出、寄完即刪
    if ($isNew) {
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
    }

    $notice = $markOk ? ''
        : bi('（提示：系統記錄同步異常，已通知辦公室跟進；你的帳號已可使用。）',
             '(Note: a record sync issue occurred and the office has been notified. Your account is usable.)');

    page('註冊完成 · Registration complete',
        bi('多謝 ' . esc($name) . '，你的會員帳號已開通，可以即時登入打卡。',
           'Thank you ' . esc($name) . ', your member account is now active — you can sign in and check in right away.')
        . bi('登入方法：輸入電郵 <b>' . esc($email) . '</b>，系統會寄出 6 位驗證碼。',
             'How to sign in: enter your email and the system will send you a 6-digit code.')
        . ($isNew ? bi('我們亦已寄出歡迎信到你的電郵。', 'We have also sent a welcome email to your inbox.') : '')
        . $notice
        . '<p><a class="btn" href="' . esc(SITE_PORTAL . '/login.html') . '">立即登入 / Sign in now</a></p>'
        . '<p><a href="' . esc(SITE_PORTAL . '/download/') . '">下載手機 App / Download the mobile app</a></p>');
} catch (RuntimeException $e) {
    error_log('verify: ' . $e->getMessage());
    page('未能完成註冊 · Registration not completed', bi('系統暫時無法完成認證，請稍後再試或聯絡教會辦公室。',
            'We could not complete the verification right now. Please try again later or contact the church office.')
        . '<p><a href="' . esc(SITE_PORTAL . '/register.html') . '">重新提交註冊 / Register again</a></p>', 500);
}
