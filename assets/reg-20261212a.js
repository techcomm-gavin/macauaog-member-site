/* 自助註冊頁 — 表單驗證與送出 */
(function () {
  'use strict';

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

  function showErr(key, msg) {
    var el = errs[key];
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.classList.remove('hidden');
    } else {
      el.textContent = '';
      el.classList.add('hidden');
    }
  }

  function setStatus(msg) {
    if (!statusEl) return;
    if (msg) {
      statusEl.textContent = msg;
      statusEl.classList.remove('hidden');
    } else {
      statusEl.textContent = '';
      statusEl.classList.add('hidden');
    }
  }

  function normPhone(v) {
    var d = (v || '').replace(/[^0-9+]/g, '');
    return d.replace(/^\+?853/, '');
  }

  function validate() {
    var ok = true;
    var name = (els.name.value || '').trim().replace(/\s+/g, ' ');
    var phone = normPhone(els.phone.value);
    var email = (els.email.value || '').trim().toLowerCase();

    if (name.length < 2 || name.length > 40) {
      showErr('name', '請輸入有效姓名（2-40 字）');
      ok = false;
    } else {
      showErr('name', '');
    }

    if (!/^[6-9][0-9]{7}$/.test(phone)) {
      showErr('phone', '請輸入有效的澳門手機號碼（8 位數字）');
      ok = false;
    } else {
      showErr('phone', '');
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      showErr('email', '請輸入有效電郵地址');
      ok = false;
    } else {
      showErr('email', '');
    }

    if (!els.agree.checked) {
      setStatus('請先勾選同意私隱政策。');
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
    btn.textContent = '提交中… / Sending…';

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
        return r.json().catch(function () { return { ok: false, message: '系統回應異常，請稍後再試' }; });
      })
      .then(function (j) {
        if (j && j.ok) {
          form.classList.add('hidden');
          doneNote.innerHTML =
            '認證信已寄到 <b>' + (j.email || '') + '</b>。<br>' +
            '請點擊信中的「完成註冊」連結，註冊即時生效，可立即登入打卡。連結 48 小時內有效、只可使用一次。' +
            (j.resend ? '<br><span class="muted">（此電郵先前已提交，我們已重新寄出認證信。）</span>' : '');
          done.classList.remove('hidden');
          return;
        }
        var msg = (j && j.message) || '提交失敗，請稍後再試';
        if (j && j.error === 'already_member') {
          setStatus(msg + ' — 可改為直接登入或重設密碼。');
        } else {
          setStatus(msg);
        }
        btn.disabled = false;
        btn.textContent = label;
      })
      .catch(function () {
        setStatus('網絡連線異常，請稍後再試。');
        btn.disabled = false;
        btn.textContent = label;
      });
  });
})();
