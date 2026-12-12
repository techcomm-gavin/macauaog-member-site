<?php
/**
 * 自助註冊：接收表單 → 建立待驗證記錄 → 寄出認證信（內含表單資料與一次性認證連結）
 * 認證連結內容為 AES-256-GCM 密文 + JWT 簽名，URL 不含個資明文。
 */
declare(strict_types=1);

require __DIR__ . '/lib.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    json_out(405, ['ok' => false, 'error' => 'method_not_allowed']);
}

try {
    $in = request_body();

    $name  = norm_name((string) ($in['name'] ?? ''));
    $phone = norm_phone((string) ($in['phone'] ?? ''));
    $email = norm_email((string) ($in['email'] ?? ''));
    $agree = !empty($in['agree']);

    if (!valid_name($name)) {
        json_out(422, ['ok' => false, 'error' => 'bad_name', 'message' => '請輸入有效姓名（2-40 字）']);
    }
    if (!valid_phone($phone)) {
        json_out(422, ['ok' => false, 'error' => 'bad_phone', 'message' => '請輸入有效的澳門手機號碼（8 位數字）']);
    }
    if (!valid_email($email)) {
        json_out(422, ['ok' => false, 'error' => 'bad_email', 'message' => '請輸入有效電郵地址']);
    }
    if (!$agree) {
        json_out(422, ['ok' => false, 'error' => 'need_agree', 'message' => '請先閱讀並同意私隱政策']);
    }

    $admin = pb_admin();
    $ip    = client_ip();

    // 同一 IP 短時間內的限制
    // created 系統欄位在本版 PB 不支援 filter，改用 exp（= 提交時間 + TOKEN_TTL）反推提交時刻
    $rf = urlencode('ip="' . $ip . '" && exp >= "' . gmdate('Y-m-d H:i:s', time() + TOKEN_TTL - RATE_WINDOW) . '.000Z"');
    $rl = pb_http('GET', '/api/collections/registrations/records?perPage=1&filter=' . $rf, null, $admin);
    if (($rl['code'] ?? 0) === 200 && (int) ($rl['data']['totalItems'] ?? 0) >= RATE_MAX) {
        json_out(429, ['ok' => false, 'error' => 'rate_limited', 'message' => '提交次數過多，請稍後再試']);
    }

    // 是否已是會員
    $mf = urlencode('email="' . $email . '"');
    $mr = pb_http('GET', '/api/collections/members/records?perPage=1&filter=' . $mf, null, $admin);
    $member = (($mr['code'] ?? 0) === 200 && !empty($mr['data']['items'][0])) ? $mr['data']['items'][0] : null;
    if ($member !== null) {
        $status = (string) ($member['status'] ?? 'pending');
        if ($status === 'suspended') {
            json_out(403, ['ok' => false, 'error' => 'suspended', 'message' => '此帳號已停用，請聯絡教會辦公室']);
        }
        if ($status === 'active' && !empty($member['verified'])) {
            json_out(409, ['ok' => false, 'error' => 'already_member', 'message' => '此電郵已是會員，請直接登入']);
        }
    }

    // 簽發一次性認證 token（AES-256-GCM + JWT HS256）
    [$token, $jti, $exp] = jwt_issue(['n' => $name, 'p' => $phone, 'e' => $email]);

    // 寄信用的輔助記錄（email 為 identity）
    $mf2 = urlencode('email="' . $email . '"');
    $rm  = pb_http('GET', '/api/collections/reg_mails/records?perPage=1&filter=' . $mf2, null, $admin);
    $mailRec = (($rm['code'] ?? 0) === 200 && !empty($rm['data']['items'][0])) ? $rm['data']['items'][0] : null;

    if ($mailRec !== null) {
        $rr = pb_http('PATCH', '/api/collections/reg_mails/records/' . $mailRec['id'], [
            'name'      => $name,
            'phone'     => $phone,
            'reg_token' => $token,
            'verified'  => false,
            'note'      => '自助註冊 ' . now_iso(),
        ], $admin);
    } else {
        $pw = bin2hex(random_bytes(16)) . 'Aa1!';
        $rr = pb_http('POST', '/api/collections/reg_mails/records', [
            'email'             => $email,
            'password'          => $pw,
            'passwordConfirm'   => $pw,
            'name'              => $name,
            'phone'             => $phone,
            'reg_token'         => $token,
            'verified'          => false,
            'note'              => '自助註冊 ' . now_iso(),
        ], $admin);
    }
    if (!in_array(($rr['code'] ?? 0), [200, 201], true)) {
        error_log('reg_mails write failed: ' . json_encode($rr, JSON_UNESCAPED_UNICODE));
        json_out(500, ['ok' => false, 'error' => 'mail_record_failed', 'message' => '系統暫時無法處理，請稍後再試']);
    }

    // 寄出認證信（沿用 PocketBase 已設定的 SMTP）
    $sv = pb_http('POST', '/api/collections/reg_mails/request-verification', ['email' => $email], $admin);
    if (!in_array(($sv['code'] ?? 0), [200, 204], true)) {
        error_log('send verification failed: ' . json_encode($sv, JSON_UNESCAPED_UNICODE));
        json_out(502, ['ok' => false, 'error' => 'mail_send_failed', 'message' => '認證信寄送失敗，請稍後再試或聯絡教會辦公室']);
    }

    // 待驗證紀錄
    $ua = substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 280);
    pb_http('POST', '/api/collections/registrations/records', [
        'name'      => $name,
        'phone'     => $phone,
        'email'     => $email,
        'state'     => 'pending',
        'jti'       => $jti,
        'exp'       => gmdate('Y-m-d\TH:i:s\Z', $exp),
        'ip'        => $ip,
        'ua'        => $ua,
        'attempts'  => 0,
        'note'      => $member !== null ? '重新寄出認證信' : '首次提交',
    ], $admin);

    json_out(200, [
        'ok'      => true,
        'email'   => $email,
        'resend'  => $member !== null,
        'expires' => $exp,
    ]);
} catch (RuntimeException $e) {
    error_log('register submit: ' . $e->getMessage());
    json_out(500, ['ok' => false, 'error' => 'server_error', 'message' => '系統暫時無法處理，請稍後再試']);
}
