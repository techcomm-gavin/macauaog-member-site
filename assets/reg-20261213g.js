/* 自助註冊頁 — 表單驗證與送出
   語言跟隨使用者選擇（aog.lang）／瀏覽器語言，所有提示訊息都用 bi() 輸出。 */
import { bi, initLangSwitch, initHeader } from '/assets/app-20261213f.js';

initLangSwitch();
initHeader();

(function () {
  'use strict';

  var lastEmail = '';
  var lastResend = false;

  var form = document.getElementById('reg-form');
  var done = document.getElementById('done');
  var doneNote = document.getElementById('done-note');
  var statusEl = document.getElementById('status');
  var btn = document.getElementById('submit-btn');
  if (!form) return;

  var els = {
    name: document.getElementById('name'),
    phone: document.getElementById('phone'),
    email: document.getElementById('email'),
    agree: document.getElementById('agree')
  };
  var errs = {
    name: document.getElementById('name-err'),
    phone: document.getElementById('phone-err'),
    email: document.getElementById('email-err')
  };

  var errPairs = {};

  function showErr(key, msg) {
    var el = errs[key];
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.classList.remove('hidden');
    } else {
      delete errPairs[key];
      el.textContent = '';
      el.classList.add('hidden');
    }
  }

  // 校驗錯誤帶中英對，切換語言時即時重繪
  function showErrBi(key, zh, en) {
    errPairs[key] = [zh, en];
    showErr(key, bi(zh, en));
  }

  var statusPair = null;

function setStatusPair(zh, en) {
  statusPair = [zh, en];
  setStatus(bi(zh, en));
}

function setStatus(msg) {
    if (!statusEl) return;
    if (msg) {
      statusEl.textContent = msg;
      statusEl.classList.remove('hidden');
    } else {
      statusPair = null;
    statusEl.textContent = '';
      statusEl.classList.add('hidden');
    }
  }

  function normPhone(v) {
    var d = (v || '').replace(/[^0-9+]/g, '');
    return d.replace(/^\+?853/, '');
  }

  function paintDone() {
    if (!doneNote) return;
    doneNote.innerHTML =
      bi('認證信已寄到', 'Verification email sent to') + ' <b>' + lastEmail + '</b>.<br>' +
      bi('請點擊信中的「完成註冊」連結，註冊即時生效，可立即登入打卡。連結 48 小時內有效、只可使用一次。',
         'Open the “Complete registration” link in that email — your account is active right away and you can sign in to check in. The link is valid for 48 hours and can be used once.') +
      (lastResend
        ? '<br><span class="muted">' + bi('（此電郵先前已提交，我們已重新寄出認證信。）', '(This email had been submitted before, so we sent a new verification email.)') + '</span>'
        : '');
  }

  // 切換語言時重繪已顯示的結果與按鈕文字，避免殘留另一種語言
  window.addEventListener('langchange', function () {
    if (statusPair) setStatus(bi(statusPair[0], statusPair[1]));
    paintDone();
    if (btn.disabled) btn.textContent = bi('提交中…', 'Sending…');
    Object.keys(errPairs).forEach(function (k) {
      var pair = errPairs[k];
      var el = errs[k];
      if (el && pair) el.textContent = bi(pair[0], pair[1]);
    });
  });

  function validate() {
    var ok = true;
    var name = (els.name.value || '').trim().replace(/\s+/g, ' ');
    var phone = normPhone(els.phone.value);
    var email = (els.email.value || '').trim().toLowerCase();

    if (name.length < 2 || name.length > 40) {
      showErrBi('name', '請輸入有效姓名（2-40 字）', 'Enter a valid name (2–40 characters)');
      ok = false;
    } else {
      showErr('name', '');
    }

    if (!/^[6-9][0-9]{7}$/.test(phone)) {
      showErrBi('phone', '請輸入有效的澳門手機號碼（8 位數字）', 'Enter a valid Macau mobile number (8 digits)');
      ok = false;
    } else {
      showErr('phone', '');
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      showErrBi('email', '請輸入有效電郵地址', 'Enter a valid email address');
      ok = false;
    } else {
      showErr('email', '');
    }

    if (!els.agree.checked) {
      setStatusPair('請先勾選同意私隱政策。', 'Please accept the privacy policy first.');
      ok = false;
    } else {
      setStatus('');
    }

    return ok ? { name: name, phone: phone, email: email } : null;
  }

  Object.keys(els).forEach(function (k) {
    if (els[k] && k !== 'agree') {
      els[k].addEventListener('input', function () {
        showErr(k, '');
        setStatus('');
      });
    }
  });

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    setStatus('');
    var v = validate();
    if (!v) return;

    btn.disabled = true;
    var label = btn.textContent;
    btn.textContent = bi('提交中…', 'Sending…');

    fetch('reg/submit.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: v.name,
        phone: v.phone,
        email: v.email,
        agree: true
      })
    })
      .then(function (r) {
        return r.json().catch(function () { return { ok: false, message: bi('系統回應異常，請稍後再試', 'Unexpected response, please try again later') }; });
      })
      .then(function (j) {
        if (j && j.ok) {
          form.classList.add('hidden');
          lastEmail = j.email || '';
          lastResend = !!j.resend;
          paintDone();
          done.classList.remove('hidden');
          return;
        }
        var msg = (j && j.message) || bi('提交失敗，請稍後再試', 'Submission failed, please try again later');
        if (j && j.error === 'already_member') {
          setStatus(msg + ' — ' + bi('可改為直接登入或重設密碼。', 'You may sign in or reset your password instead.'));
        } else {
          setStatus(msg);
        }
        btn.disabled = false;
        btn.textContent = label;
      })
      .catch(function () {
        setStatusPair('網絡連線異常，請稍後再試。', 'Network error, please try again later.');
        btn.disabled = false;
        btn.textContent = label;
      });
  });
})();
