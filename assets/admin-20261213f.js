// 管理後台邏輯
import {
  pb, t, bi, lang, initLangSwitch, initHeader, requireAuth, currentUser, isAdmin,
  esc, fmtDate, toLocalInput, toast, openModal, audit, localizeDom, dataLabel, reopenModal,
  seriesSpec, seriesNext, seriesWindow, weekdayLabel, hoursText, fmtHM, moDateKey,
  WEEKDAY_ABBR, WEEKDAY_FULL, weekdayFullLabel, seriesOccurrenceOnDateKey, fmtDateKey,
} from './app-20261213f.js';

const me = requireAuth('admin');
initLangSwitch();
initHeader();

/* 後台文案語言層：任何 innerHTML 變更後，把中英並列收斂成目前語言 */
function paintLocale() {
  try { localizeDom(document.body); } catch (e) { console.error('[l10n]', e); }
}
let paintQueued = false;
function queuePaint() {
  if (paintQueued) return;
  paintQueued = true;
  requestAnimationFrame(() => {
    paintQueued = false;
    paintLocale();
  });
}
new MutationObserver(queuePaint).observe(document.body, { childList: true, subtree: true, characterData: true });
window.addEventListener('langchange', () => {
  // 語言切換後重繪當前頁籤，避免只做 DOM 文字替換留下舊語言
  // 已開啟的彈窗（新增／編輯會員、活動、設備、QR）也要按新語言重繪，並保留已輸入內容
  if (modal && modal.open) {
    try { reopenModal(modal); } catch (e) { console.error('[modal langchange]', e); }
  }
  const tk = state.tab;
  paintLocale();
  if (tk === 'members') loadMembers();
  else if (tk === 'events') loadEvents();
  else if (tk === 'devices') loadDevices();
  else if (tk === 'audit') loadAudit();
  else if (tk === 'sheet') {
    paintEventOptions();
    loadSheet();
  }
});
queuePaint();

const modal = document.querySelector('#modal');
const state = {
  members: [],
  events: [],
  devices: [],
  checkins: [],
  tab: 'members',
};

/* ---------------- tabs ---------------- */
const railBtns = [...document.querySelectorAll('.rail button')];
const panels = [...document.querySelectorAll('[data-panel]')];
function showTab(name) {
  state.tab = name;
  railBtns.forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  panels.forEach((p) => p.classList.toggle('hidden', p.dataset.panel !== name));
  if (name === 'members') loadMembers();
  if (name === 'events') loadEvents();
  if (name === 'devices') loadDevices();
  if (name === 'sheet') initSheet();
  if (name === 'audit') loadAudit();
}
railBtns.forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

/* ---------------- members ---------------- */
// 會員狀態顯示：停權 > 待驗證 > 正常
// 待驗證 = status 仍為 pending，或電郵尚未驗證（verified=false）
function statusChip(m) {
  if (m.status === 'suspended') return `<span class="chip off">${esc(bi('停權','Suspended'))}</span>`;
  // QR 會員（無電郵）沒有電郵驗證流程，狀態由 qr_state 決定
  if (m.auth_method === 'qr_password') {
    if (m.qr_state === 'revoked') return `<span class="chip off">${esc(bi('QR 已撤銷','QR revoked'))}</span>`;
    const at = m.qr_used_at || m.app_session_started_at || '';
    if (at) return `<span class="chip open">${esc(bi('QR 已登入','QR signed in'))} ${esc(fmtShort(at))}</span>`;
    return `<span class="chip">${esc(bi('待掃碼','QR pending'))}</span>`;
  }
  if (m.status === 'pending' || !m.verified) return `<span class="chip">${esc(bi('待驗證','Pending'))}</span>`;
  return `<span class="chip open">${esc(bi('正常','Active'))}</span>`;
}

// 驗證完成（verified=true）後把 status 由 pending 收斂為 active
async function promoteVerified(members) {
  const todo = members.filter((m) => m.status === 'pending' && m.verified && m.auth_method !== 'qr_password');
  for (const m of todo) {
    try { await pb.collection('members').update(m.id, { status: 'active' }); } catch {}
  }
  return todo.length;
}

// 新增會員後寄出「歡迎 + 驗證」電郵。
// PocketBase 對已驗證或不存在的電郵一律回 204（防枚舉），因此這裡只判斷 HTTP 是否成功；
// 對方點信件連結 → /verify.html?token=… 完成驗證，或首次 OTP 登入成功同樣視為完成驗證。
async function sendVerificationMail(email) {
  try {
    const res = await fetch('/api/collections/members/request-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function loadMembers() {
  const kw = (document.querySelector('#member-search').value || '').trim();
  const filter = kw ? `name ~ "${kw.replace(/"/g, '')}" || email ~ "${kw.replace(/"/g, '')}" || member_no ~ "${kw.replace(/"/g, '')}"` : '';
  const tb = document.querySelector('#member-rows');
  tb.innerHTML = `<tr><td colspan="8" class="muted">${esc(t('common.loading'))}</td></tr>`;
  try {
    const res = await pb.collection('members').getList(1, 200, { sort: 'name', filter });
    // 已完成電郵驗證但仍標記 pending 的會員 → 收斂為 active 後重讀一次
    if (await promoteVerified(res.items)) {
      const again = await pb.collection('members').getList(1, 200, { sort: 'name', filter });
      res.items = again.items;
    }
    state.members = res.items;
    tb.innerHTML = res.items.length ? res.items.map((m) => `
      <tr>
        <td class="mono">${esc(m.member_no || '—')}</td>
        <td>${esc(m.name)}</td>
        <td class="mono">${esc(m.email)}</td>
        <td>
          ${m.is_admin ? `<span class="chip open">${esc(bi('管理員','Admin'))}</span>` : ''}
          ${m.can_manage_device ? `<span class="chip">${esc(bi('可管設備','Device manager'))}</span>` : ''}
          ${!m.is_admin && !m.can_manage_device ? `<span class="chip off">${esc(bi('會員','Member'))}</span>` : ''}
        </td>
        <td>${statusChip(m)}</td>
        <td>${qrCell(m)}</td>
        <td class="small muted">${esc(fmtDate(m.created, false))}</td>
        <td><div class="row-actions">
          <button class="btn secondary small" data-edit="${m.id}">${esc(bi('編輯','Edit'))}</button>
          ${(m.auth_method === 'qr_password' || m.auth_method === 'qr_otp') && m.qr_state === 'pending'
            ? `<button class="btn small" data-qr="${m.id}">${esc(bi('顯示 QR','Show QR'))}</button>`
            : `<button class="btn secondary small" data-qr="${m.id}">${esc(bi('顯示 QR','Show QR'))}</button>`}
          ${m.qr_state === 'pending' ? `<button class="btn secondary small" data-qrrevoke="${m.id}">${esc(bi('撤銷','Revoke'))}</button>` : ''}
          ${m.id === me.id ? '' : `<button class="btn secondary small" data-del="${m.id}">${esc(bi('刪除','Delete'))}</button>`}
        </div></td>
      </tr>`).join('') : `<tr><td colspan="8" class="muted">${esc(t('common.empty'))}</td></tr>`;
    tb.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => memberForm(b.dataset.edit)));
    tb.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => deleteMember(b.dataset.del)));
    tb.querySelectorAll('[data-qr]').forEach((b) => b.addEventListener('click', () => issueQr(b.dataset.qr)));
    tb.querySelectorAll('[data-qrrevoke]').forEach((b) => b.addEventListener('click', () => revokeQr(b.dataset.qrrevoke)));
  } catch (e) {
    tb.innerHTML = `<tr><td colspan="8" class="err">${esc(e.message)}</td></tr>`;
  }
}
document.querySelector('#member-search').addEventListener('input', debounce(loadMembers, 320));
document.querySelector('#member-new').addEventListener('click', () => memberForm(null));

function memberForm(id) {
  const m = id ? state.members.find((x) => x.id === id) : null;
  const html = `
    <div class="field"><label>${esc(bi('會員編號', 'Member no.'))}</label><input id="f-mno" type="text" value="${esc(m?.member_no || '')}" placeholder="${esc(bi('例：A-0123','e.g. A-0123'))}"></div>
    <div class="field"><label>${esc(bi('姓名', 'Name'))}</label><input id="f-name" type="text" value="${esc(m?.name || '')}"></div>
    <div class="field"><label>${esc(bi('電郵', 'Email'))}</label>
      <input id="f-email" type="email" value="${esc(m?.auth_method === 'qr_password' ? '' : (m?.email || ''))}"
        ${m ? 'disabled' : ''}
        placeholder="${m?.auth_method === 'qr_password' ? bi('（無電郵 · 以 QR 掃碼註冊）','(no email — enrolled by QR)') : ''}">
      ${m
        ? (m.auth_method === 'qr_password'
            ? `<span class="hint">${esc(bi('此會員沒有電郵，以 QR 掃碼註冊；電郵為系統佔位值，不影響登入。','This member has no email and enrolled by QR; the email is a system placeholder and does not affect sign-in.'))}</span>`
            : `<span class="hint">${esc(bi('電郵不可更改；如需更換請新開帳號。','Email cannot be changed; create a new account if needed.'))}</span>`)
        : `<span class="hint">${esc(bi('新增後會寄出「歡迎 + 驗證」電郵到這個電郵。','A welcome and verification email will be sent to this address after creation.'))}</span>`}
    </div>
    ${m ? '' : `<label class="row" style="gap:10px;margin:-4px 0 10px"><input type="checkbox" id="f-noemail" style="width:auto;min-height:auto">
      <span>${esc(bi('無電郵（用 QR code 掃碼註冊／認證）', 'No email — enrol by QR scan'))}</span></label>
    <div class="hint" id="f-noemail-hint" style="display:none;margin:-6px 0 10px">
      ${esc(bi('系統會自動分配一個佔位電郵（@noemail.invalid），不寄任何郵件；建立後立即顯示 QR code，「姓名」仍為必填。','A placeholder email (@noemail.invalid) will be assigned and no mail will be sent; the QR code appears right after creation. Name is still required.'))}
    </div>`}
    <div class="field"><label>${esc(bi('狀態', 'Status'))}</label>
      <select id="f-status">
        <option value="pending" ${m?.status === 'pending' || !m ? 'selected' : ''}>${esc(bi('待驗證','Pending'))}</option>
        <option value="active" ${m?.status === 'active' ? 'selected' : ''}>${esc(bi('正常','Active'))}</option>
        <option value="suspended" ${m?.status === 'suspended' ? 'selected' : ''}>${esc(bi('停權','Suspended'))}</option>
      </select>
      <span class="hint">${esc(bi('新增預設「待驗證」：對方點電郵驗證連結，或首次以 OTP 登入成功，即自動轉為「正常」。','New members start as Pending; they become Active after clicking the email link or signing in with an OTP for the first time.'))}</span>
    </div>
    <label class="row" style="gap:10px"><input type="checkbox" id="f-admin" style="width:auto;min-height:auto" ${m?.is_admin ? 'checked' : ''}>
      <span>${esc(bi('管理員（可管理整個系統）', 'Admin — full system access'))}</span></label>
    <label class="row" style="gap:10px"><input type="checkbox" id="f-devmg" style="width:auto;min-height:auto" ${m?.can_manage_device ? 'checked' : ''}>
      <span>${esc(bi('可管理設備', 'Can manage devices'))}</span></label>
    <div class="field"><label>${esc(bi('備註', 'Note'))}</label><textarea id="f-note">${esc(m?.note || '')}</textarea></div>`;

  const dlg = openModal(modal, {
    title: m ? bi('編輯會員','Edit member') : bi('新增會員','New member'),
    bodyHtml: html,
    onOk: async () => {
      const payload = {
        member_no: modal.querySelector('#f-mno').value.trim(),
        name: modal.querySelector('#f-name').value.trim(),
        status: modal.querySelector('#f-status').value,
        is_admin: modal.querySelector('#f-admin').checked,
        can_manage_device: modal.querySelector('#f-devmg').checked,
        note: modal.querySelector('#f-note').value.trim(),
      };
      if (!payload.name) { toast(bi('請輸入姓名','Enter a name'), true); return false; }
      try {
        if (m) {
          await pb.collection('members').update(m.id, payload);
          await audit('update', 'members', m.id, { name: payload.name });
          toast(t('common.saved'));
        } else {
          const noEmail = !!modal.querySelector('#f-noemail')?.checked;
          if (noEmail) {
            // 無電郵會員：佔位電郵 + 一次性密碼（QR 內容即為此密碼）
            // 狀態直接 active：沒有電郵驗證流程，掃碼登入即完成認證
            const qrEmail = `qr-${hex(8)}@noemail.invalid`;
            const pwd = randomPassword();
            const created = await pb.collection('members').create({
              email: qrEmail, emailVisibility: true,
              password: pwd, passwordConfirm: pwd,
              // 固定 QR 憑據：建立時寫入一次，之後任何簽發／撤銷都不再改動密碼
              qr_secret: pwd,
              ...payload,
              status: 'active',
              auth_method: 'qr_password',
              qr_state: 'pending',
              qr_issued_at: new Date().toISOString(),
              qr_issued_by: (pb.authStore.model?.email || '').slice(0, 120),
            });
            await audit('create', 'members', created.id, { email: qrEmail, auth_method: 'qr_password' });
            toast(bi('已新增無電郵會員，正在顯示 QR code','Member without email created — showing QR code'));
            loadMembers();
            // 一律用本機已知的 qrEmail 生成 QR，不依賴 create 回傳值（emailVisibility
            // 若被遮掉，created.email 會是空字串，QR 內容就會壞掉）
            const qrMember = { ...created, email: (created && created.email) || qrEmail };
            setTimeout(() => { showQrModal(qrMember, pwd); }, 260);
            return true;
          }
          const email = modal.querySelector('#f-email').value.trim().toLowerCase();
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast(bi('電郵格式不正確','Invalid email format'), true); return false; }
          // 同一組隨機密碼必須同時用於 password 與 passwordConfirm，
          // 否則 PocketBase 會回 400 "Failed to create record."（密碼不一致）
          const pwd = randomPassword();
          // 不可帶 verified: true —— 非 superuser 建立 auth 記錄時 PocketBase 會回
          // 400 {"data":{"verified":{"code":"validation_values_mismatch"}}}；
          // 會員一律以電郵 OTP 登入，verified 保持 false 不影響登入。
          const created = await pb.collection('members').create({
            email, emailVisibility: true,
            password: pwd, passwordConfirm: pwd,
            ...payload,
            auth_method: 'email_otp',
            qr_state: 'none',
          });
          await audit('create', 'members', created.id, { email });
          // 新增後寄出歡迎 + 驗證電郵；狀態維持 pending，等對方完成驗證或首次 OTP 登入
          const mailed = await sendVerificationMail(email);
          toast(mailed
            ? bi('已新增會員（待驗證），歡迎及驗證電郵已寄出','Member created (Pending) — welcome and verification email sent')
            : bi('已新增會員（待驗證），但驗證電郵未寄出，請對方直接以電郵 OTP 登入','Member created (Pending) but the verification email was not sent; ask them to sign in with an email OTP instead'));
        }
        loadMembers();
        return true;
      } catch (e) {
        // 顯示 PocketBase 欄位級驗證細節，避免只看到 "Failed to create record."
        const data = e && e.response && e.response.data;
        const detail = data && typeof data === 'object'
          ? Object.entries(data).map(([k, v]) => `${k}: ${(v && (v.message || v.code)) || v}`).join('; ')
          : '';
        toast(detail ? `${e.message} (${detail})` : e.message, true);
        return false;
      }
    },
  });
  // 「無電郵」勾選 → 停用電郵輸入並顯示說明
  const neBox = dlg.querySelector('#f-noemail');
  if (neBox) {
    neBox.addEventListener('change', () => {
      const hint = dlg.querySelector('#f-noemail-hint');
      const em = dlg.querySelector('#f-email');
      if (hint) hint.style.display = neBox.checked ? 'block' : 'none';
      if (em) {
        em.disabled = neBox.checked;
        if (neBox.checked) { em.value = ''; em.placeholder = bi('（系統自動分配佔位電郵）','(placeholder email assigned automatically)'); }
        else { em.placeholder = ''; }
      }
    });
  }
}

/* ---------------- QR 註冊 / 登入 ---------------- */
// QR 內容格式 v2（無密碼）：maog://qr/v2/<urlencoded(email)>
// 掃碼後系統向該電郵發送一次性 6 位驗證碼，會員輸碼即登入；全程不涉及密碼。
// 舊版 v1（<email>/<固定憑據>）App 仍可掃，走原密碼登入路線。
const QR_PREFIX = 'maog://qr/v2/';

function hex(n) {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('');
}

// 注意：PocketBase 對 emailVisibility=false 的記錄會隱藏 email 欄位（連管理員列表也一樣），
// 所以無電郵會員一律以 emailVisibility=true 建立／補寫，QR 才拿得到 identity。
function qrPayload(email, secret) {
  const e = (email || '').trim();
  if (!e) throw new Error(bi('此會員記錄取不到帳號電郵，無法生成 QR；請按「生成 QR」重新簽發','Cannot read this member account email, so no QR can be generated; press Generate QR to reissue'));
  // 無電郵會員用的是 @noemail.invalid 佔位地址，收不到信，OTP 流程走不通，
  // 只能沿用舊版 v1 固定憑據 QR（掃碼即以憑據作為密碼登入）。
  if (/@noemail\.invalid$/i.test(e)) {
    const s = (secret || '').trim();
    if (!s) throw new Error(bi('此無電郵會員尚未簽發 QR 憑據，請返回列表按「顯示 QR」重新簽發','This member has no QR credential yet; go back to the list and press Show QR to reissue'));
    return 'maog://qr/v1/' + encodeURIComponent(e) + '/' + s;
  }
  return QR_PREFIX + encodeURIComponent(e);
}

function isNoEmail(member) {
  return /@noemail\.invalid$/i.test(((member && member.email) || '').trim());
}

function qrCell(m) {
  if (m.auth_method !== 'qr_otp' && m.auth_method !== 'qr_password') return `<span class="chip off">${esc(bi('電郵 OTP','Email OTP'))}</span>`;
  if (m.qr_state === 'used') return `<span class="chip open">${esc(bi('已掃碼','Scanned'))}</span><div class="small muted">${esc(fmtDate(m.qr_used_at, false))}</div>`;
  if (m.qr_state === 'revoked') return `<span class="chip off">${esc(bi('已撤銷','Revoked'))}</span>`;
  return `<span class="chip">${esc(bi('未掃碼','Not scanned'))}</span>`;
}

// 用本機 qrcode 庫產生 SVG，不經任何外部服務（避免 token 外洩）
let qrLibLoading = null;
function ensureQrLib() {
  if (typeof qrcode === 'function') return Promise.resolve();
  if (!qrLibLoading) {
    qrLibLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '/assets/qrcode.js?v=20261212b';
      s.onload = () => (typeof qrcode === 'function'
        ? resolve()
        : reject(new Error(bi('QR 元件載入後仍不可用（assets/qrcode.js）','QR component loaded but still unavailable (assets/qrcode.js)'))));
      s.onerror = () => reject(new Error(bi('QR 元件載入失敗（assets/qrcode.js），請重新整理頁面再試','Failed to load the QR component (assets/qrcode.js); reload the page and try again')));
      document.head.appendChild(s);
    });
  }
  return qrLibLoading;
}

// 固定像素輸出：不使用 scalable，避免部分瀏覽器把 100% 寬的 SVG 算成 0 寬而顯示空白
function qrSvgNow(text, cellSize) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: cellSize || 6, margin: 4 });
}

async function qrSvg(text, cellSize) {
  await ensureQrLib();
  return qrSvgNow(text, cellSize);
}

// 時間顯示：QR 最近掃碼登入
function fmtShort(iso) {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const p = (x) => String(x).padStart(2, '0');
    return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  } catch (_) { return ''; }
}
function fmtFull(iso) {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const p = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  } catch (_) { return ''; }
}

// QR 彈窗開著時輪詢：會員一掃碼登入，後台即時見到（不改密碼、不改 QR）
function watchQrLogin(id) {
  let notified = false;
  const timer = setInterval(async () => {
    const el = document.getElementById('qr-live');
    if (!el || !document.body.contains(el)) { clearInterval(timer); return; }
    try {
      const rec = await pb.collection('members').getOne(id);
      const at = rec.qr_used_at || rec.app_session_started_at || '';
      if (at) {
        el.style.background = '#ecfdf5';
        el.style.color = '#065f46';
        el.innerHTML = `&#10003; ${esc(bi('已掃碼登入：','Signed in by QR at '))}<b>${esc(fmtFull(at))}</b>`;
        if (!rec.qr_used_at) el.innerHTML += `<span class="small muted"> ${esc(bi('（舊版 App 未回寫掃碼時間，以 App session 為準）','(older app versions do not record the scan time; the app session time is used)'))}</span>`;
        if (!notified) { notified = true; toast(bi('會員已掃碼登入','Member signed in by QR')); loadMembers(); }
      } else if (rec.qr_state === 'revoked') {
        el.style.background = '#fef2f2';
        el.style.color = '#991b1b';
        el.innerHTML = bi('此 QR 已撤銷，掃碼會被 App 拒絕','This QR has been revoked; the app will reject it');
      } else {
        el.style.background = '#f4f4f5';
        el.style.color = '';
        el.innerHTML = bi('尚未掃碼（等待會員掃描…）','Not scanned yet (waiting for the member…)');
      }
    } catch (_) {}
  }, 5000);
}

// 把 QR 圖畫進彈窗；語言切換令彈窗重繪後可重複呼叫
async function drawQr(host, payload) {
  const box = host.querySelector('#qr-box');
  if (!box) { toast(bi('找不到 QR 顯示區（#qr-box），請重新整理頁面','QR area (#qr-box) not found; please reload the page'), true); return; }
  box.innerHTML = `<div class="small muted" style="padding:24px 12px">${esc(bi('正在生成 QR code…','Generating QR code…'))}</div>`;
  try {
    const svgText = await qrSvg(payload, 6);
    box.innerHTML = svgText;
    const svg = box.querySelector('svg');
    if (svg) {
      svg.style.display = 'block';
      svg.style.margin = '0 auto';
      svg.style.height = 'auto';
      svg.style.maxWidth = '100%';
    }
  } catch (e) {
    box.innerHTML = `<div class="err" style="max-width:240px">${esc(e.message)}</div>`;
    console.error('[QR]', e);
  }
}

async function showQrModal(member, secret) {
  let payload;
  try {
    payload = qrPayload(member.email, secret || member.qr_secret || '');
  } catch (e) {
    toast(pbErr(e), true);
    return;
  }
  const hintHtml = isNoEmail(member)
    ? `${esc(bi('1. 請對方在 App 登入頁按「掃碼註冊 / 登入」，掃描上面 QR code。','1. Ask the member to tap “Scan to register / sign in” in the app and scan the QR code above.'))}<br>
       ${esc(bi('2. 此會員沒有電郵，無法收驗證碼，QR 沿用固定憑據登入。','2. This member has no email and cannot receive a code, so the QR uses a fixed credential.'))}<br>
       ${esc(bi('3. 可重複使用；如需停用請按「撤銷」，之後按「顯示 QR」即可恢復。','3. It is reusable; to disable it press Revoke, and press Show QR to restore it later.'))}`
    : `${esc(bi('1. 請對方在 App 登入頁按「掃碼註冊 / 登入」，掃描上面 QR code。','1. Ask the member to tap “Scan to register / sign in” in the app and scan the QR code above.'))}<br>
       ${esc(bi('2. 掃碼後系統會向該會員的登記電郵發送一次性 6 位驗證碼，會員輸碼即完成登入。','2. After scanning, a one-time 6-digit code is emailed to the registered address; entering it completes sign-in.'))}<br>
       ${esc(bi('3. 整個流程不使用密碼，也不會要求設定或更改密碼。','3. No password is used or required anywhere in this flow.'))}<br>
       ${esc(bi('4. 此 QR 可重複使用；如需停用，請按「撤銷」，之後按「顯示 QR」即可恢復。','4. It is reusable; to disable it press Revoke, and press Show QR to restore it later.'))}
${esc(bi('請確保會員的 App 已更新到支援此流程的版本（掃碼後會出現驗證碼輸入框）。','Make sure the member’s app is updated to a version that supports this flow (a code field appears after scanning).'))}`;
  const body = `
    <div style="text-align:center">
      <div style="font-weight:600;margin-bottom:2px">${esc(member.name)}</div>
      <div class="small muted" style="margin-bottom:10px">${esc(member.member_no || bi('（未設會員編號）','(no member no.)'))}</div>
      <div id="qr-box" style="background:#fff;padding:8px;border-radius:10px;display:inline-block"></div>
      <div class="hint" style="margin-top:12px;text-align:left">${hintHtml}</div>
      <div id="qr-live" class="small" style="margin-top:10px;padding:8px;border-radius:8px;background:#f4f4f5">${esc(bi('尚未掃碼（等待會員掃描…）','Not scanned yet (waiting for the member…)'))}</div>
      <div class="small muted" style="margin-top:8px">${esc(bi('登記電郵：','Registered email: '))}${esc(member.email || bi('（讀取中，請重新整理）','(loading, please reload)'))}</div>
    </div>`;
  openModal(modal, {
    title: bi('QR code 掃碼註冊','QR code sign-in'),
    okText: t('common.close') || bi('關閉','Close'),
    bodyHtml: body,
    onOk: () => true,
    // 語言切換重繪彈窗後，重新畫出 QR 圖
    after: (host) => { if (host.__qrPayload) drawQr(host, host.__qrPayload); },
  });
  modal.__qrPayload = payload;
  await drawQr(modal, payload);
  watchQrLogin(member.id);
}

// PocketBase 錯誤 → 顯示欄位級原因（否則只會見到「Failed to update record.」）
function pbErr(e) {
  const d = e && e.response && e.response.data;
  if (d && typeof d === 'object') {
    const parts = Object.entries(d)
      .map(([k, v]) => `${k}: ${(v && v.message) || ''}`.trim())
      .filter((x) => !x.endsWith(':'));
    if (parts.length) return `${(e && e.message) || bi('操作失敗','Operation failed')}（${parts.join(bi('；','; '))}）`;
  }
  return (e && e.message) || bi('操作失敗','Operation failed');
}

// 顯示 / 重新簽發 QR：QR 只帶登記電郵，登入靠一次性 6 位驗證碼，全程不設密碼
// 例外：無電郵會員（@noemail.invalid）收不到驗證碼，只能沿用 v1 固定憑據 QR
async function issueQr(id) {
  let m = state.members.find((x) => x.id === id);
  if (!m) return;

  // PocketBase 對 emailVisibility=false 的記錄會遮掉 email（連管理員列表亦然），
  // 先補寫 emailVisibility=true 再重讀，避免被誤判成「沒有登記電郵」。
  if (!(m.email || '').trim()) {
    try {
      await pb.collection('members').update(id, { emailVisibility: true });
    } catch (_) {}
    try { m = { ...m, ...(await pb.collection('members').getOne(id)) }; } catch (_) {}
  }
  if (!(m.email || '').trim()) {
    toast(bi('此會員記錄取不到帳號電郵（可能被 PocketBase 隱藏），請重新整理頁面後再試','Cannot read this member account email (it may be hidden by PocketBase); reload the page and try again'), true);
    return;
  }

  const noEmail = isNoEmail(m);

  // 無電郵會員且沒有固定憑據 → 現場簽發一條新的（只影響 QR 掃碼登入）
  if (noEmail && !(m.qr_secret || '').trim()) {
    const ok = confirm(
      `${esc(bi('「'+m.name+'」是無電郵會員（'+(m.email||'')+'），目前沒有 QR 憑據，掃碼登入用不了。', m.name + ' is a member without email (' + (m.email||'') + ') and has no QR credential yet, so QR sign-in does not work.'))}\n\n` +
      `${esc(bi('要為他簽發一條新的 QR 憑據嗎？','Issue a new QR credential now?'))}\n` +
      `${esc(bi('· 憑據只用於 QR 掃碼登入（掃碼時以這條憑據作為登入憑證），不改動姓名、狀態等其他資料；','· The credential is only used for QR sign-in; name, status and other data stay unchanged.'))}\n` +
      `${esc(bi('· 舊 QR（如有）會即時失效，請把新產生的 QR 重新派發給本人。','· Any old QR is invalidated immediately; hand the new QR to the member.'))}`
    );
    if (!ok) return;
    const secret = hex(16);
    try {
      const created = await pb.collection('members').update(id, {
        emailVisibility: true,
        qr_secret: secret,
        // v1 QR 掃碼就是以這條憑據當密碼登入，兩者必須一致
        password: secret,
        passwordConfirm: secret,
        auth_method: 'qr_password',
        qr_state: 'pending',
        qr_issued_at: new Date().toISOString(),
        qr_used_at: '',
        qr_issued_by: (pb.authStore.model?.email || '').slice(0, 120),
      });
      await audit('update', 'members', id, { qr: 'issue', reason: 'no-email reissue' });
      const merged = { ...m, ...(created && typeof created === 'object' ? created : {}) };
      await showQrModal({ ...merged, email: merged.email || m.email }, secret);
      loadMembers();
    } catch (e) { toast(pbErr(e), true); }
    return;
  }

  try {
    // 有電郵 → QR 只帶電郵，掃碼後系統寄一次性驗證碼（auth_method = qr_otp）
    // 無電郵 → 沿用 v1 固定憑據（auth_method = qr_password）
    const patch = {
      emailVisibility: true,
      auth_method: noEmail ? 'qr_password' : 'qr_otp',
      qr_state: 'pending',
      qr_issued_at: new Date().toISOString(),
      qr_used_at: '',
      qr_issued_by: (pb.authStore.model?.email || '').slice(0, 120),
    };
    // 不寫 password / qr_secret：已簽發過的憑據不會被覆蓋，QR 流程本身也不需要密碼
    const upd = await pb.collection('members').update(id, patch);
    await audit('update', 'members', id, { qr: 'issue', password_changed: false });
    const merged = { ...m, ...(upd && typeof upd === 'object' ? upd : {}) };
    await showQrModal({ ...merged, email: merged.email || m.email }, m.qr_secret || '');
    loadMembers();
  } catch (e) { toast(pbErr(e), true); }
}

// 撤銷 QR：只標記狀態，絕不改動密碼（App 掃碼後會檢查 qr_state 並拒絕登入）
async function revokeQr(id) {
  const m = state.members.find((x) => x.id === id);
  if (!m || !confirm(`${esc(bi('確定撤銷「'+m.name+'」的 QR？','Revoke the QR for ' + m.name + '?'))}\n${esc(bi('撤銷後此 QR 不能再掃碼登入（重新顯示 QR 即可恢復），不會影響會員的其他登入方式。','This QR can no longer be used to sign in (press Show QR to restore it). Other sign-in methods are unaffected.'))}`)) return;
  try {
    await pb.collection('members').update(id, {
      qr_state: 'revoked',
      qr_issued_at: '',
    });
    await audit('update', 'members', id, { qr: 'revoke', password_changed: false });
    toast(bi('已撤銷 QR','QR revoked'));
    loadMembers();
  } catch (e) { toast(pbErr(e), true); }
}

async function deleteMember(id) {
  const m = state.members.find((x) => x.id === id);
  if (!confirm(`${t('common.confirmDelete')}\n${m?.name || ''} ${m?.email || ''}`)) return;
  try {
    await pb.collection('members').delete(id);
    await audit('delete', 'members', id, { email: m?.email });
    toast(t('common.deleted'));
    loadMembers();
  } catch (e) { toast(pbErr(e), true); }
}

/* ---------------- events ---------------- */
async function loadEvents() {
  const tb = document.querySelector('#event-rows');
  tb.innerHTML = `<tr><td colspan="9" class="muted">${esc(t('common.loading'))}</td></tr>`;
  try {
    const [events, devices] = await Promise.all([
      pb.collection('events').getFullList({ sort: 'title' }),
      pb.collection('devices').getFullList({ sort: '-created' }),
    ]);
    state.events = events;
    state.devices = devices;
    const now = Date.now();
    tb.innerHTML = events.length ? events.map((ev) => {
      // many-to-many: 三邊任一命中即視為已綁定（devices.event / devices.events / events.devices）
      const mapped = devices.filter((d) => d.event === ev.id
        || (Array.isArray(d.events) && d.events.includes(ev.id))
        || (Array.isArray(ev.devices) && ev.devices.includes(d.id)));
      const spec = seriesSpec(ev);
      const next = seriesNext(ev, now);
      const live = seriesWindow(ev, now);
      const timeTxt = spec.hh == null
        ? `<span class="muted">${esc(bi('未設定','Not set'))}</span>`
        : `${esc(spec.startTime)} – ${esc(fmtHM(next ? next.end : null))}<br><span class="muted">${esc(hoursText(spec.durationMinutes))}</span>`;
      const nextTxt = next
        ? `${esc(fmtDateKey(next.dateKey))}<br><span class="muted">${esc(fmtHM(next.start))}</span>`
        : '<span class="muted">—</span>';
      return `<tr>
        <td><strong>${esc(dataLabel(ev.title))}</strong><br><span class="small muted">${esc(dataLabel((ev.description || '').slice(0, 50)))}</span></td>
        <td>${esc(ev.location_name ? dataLabel(ev.location_name) : '—')}</td>
        <td class="small"><strong>${esc(weekdayLabel(ev))}</strong></td>
        <td class="small">${timeTxt}</td>
        <td class="small">${esc(bi('提前', 'Lead'))} ${esc(hoursText(spec.leadMinutes))}<br><span class="muted">${esc(fmtHM((next ? next.open : null)))} ${esc(bi('開始', 'open'))}</span></td>
        <td class="small">${nextTxt}${live ? `<br><span class="chip open">${esc(bi('打卡中','Checking in'))}</span>` : ''}</td>
        <td class="small">${mapped.length
          ? mapped.map((d) => `<span class="chip ${esc(d.device_type)}">${esc(d.device_type.toUpperCase())} · ${esc(d.label)}</span>`).join(' ')
          : `<span class="chip off">${esc(bi('未映射','Not mapped'))}</span>`}</td>
        <td>${ev.is_active ? `<span class="chip open">${esc(bi('啟用','Enabled'))}</span>` : `<span class="chip off">${esc(bi('停用','Disabled'))}</span>`}</td>
        <td><div class="row-actions">
          <button class="btn secondary small" data-edit="${ev.id}">${esc(bi('編輯','Edit'))}</button>
          <button class="btn secondary small" data-del="${ev.id}">${esc(bi('刪除','Delete'))}</button>
        </div></td>
      </tr>`;
    }).join('') : `<tr><td colspan="9" class="muted">${esc(t('common.empty'))}</td></tr>`;
    tb.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => eventForm(b.dataset.edit)));
    tb.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => deleteEvent(b.dataset.del)));
  } catch (e) {
    tb.innerHTML = `<tr><td colspan="9" class="err">${esc(e.message)}</td></tr>`;
  }
}
document.querySelector('#event-new').addEventListener('click', () => eventForm(null));

function eventForm(id) {
  const ev = id ? state.events.find((x) => x.id === id) : null;
  // many-to-many: 三邊任一命中即視為已綁定（devices.event / devices.events / events.devices）
  const mappedIds = new Set(state.devices
    .filter((d) => d.event === id
      || (Array.isArray(d.events) && d.events.includes(id))
      || (Array.isArray(ev?.devices) && ev.devices.includes(d.id)))
    .map((d) => d.id));
  const deviceList = state.devices.length
    ? state.devices.map((d) => `
      <label class="row small" style="gap:8px;align-items:flex-start;border-bottom:1px solid var(--grey-200);padding:6px 0">
        <input type="checkbox" class="f-dev" value="${d.id}" style="width:auto;min-height:auto;margin-top:3px" ${mappedIds.has(d.id) ? 'checked' : ''}>
        <span><span class="chip ${esc(d.device_type)}">${esc(d.device_type.toUpperCase())}</span> ${esc(d.label)}
          <span class="en mono">${esc(d.identifier)}</span></span>
      </label>`).join('')
    : `<p class="small muted" style="margin:0">${esc(bi('尚未登記任何設備。請先到「設備」頁登記手機（BLE / NFC）。','No devices registered yet. Register a phone (BLE / NFC) on the Devices tab first.'))}</p>`;

  const spec = ev ? seriesSpec(ev) : { startTime: '', durationMinutes: 120, leadMinutes: 120, weekdays: [] };
  const wdSet = new Set(spec.weekdays);
  const durHours = spec.durationMinutes / 60;
  const leadHours = spec.leadMinutes / 60;
  const wdBoxes = WEEKDAY_ABBR.map((ab, i) => `
    <label class="row" style="gap:6px;border:1px solid var(--grey-200);border-radius:10px;padding:8px 12px;cursor:pointer;white-space:nowrap">
      <input type="checkbox" class="f-wd" value="${i}" style="width:auto;min-height:auto" ${wdSet.has(i) ? 'checked' : ''}>
      <span><strong>${esc(ab)}</strong> <span class="small muted">${esc(weekdayFullLabel(i))}</span></span>
    </label>`).join('');

  const html = `
    <p class="small muted" style="margin:0">${esc(bi('每週重複：只需設定開始時間、聚會時長與打卡提前時數，並勾選星期。系統會按同一個每週系列累積打卡記錄，不需逐場建立活動。', 'Weekly series — set From Time, duration, check-in lead and weekdays. Occurrences are generated automatically.'))}</p>
    <div class="field"><label>${esc(bi('活動名稱', 'Event title'))}</label><input id="f-title" type="text" value="${esc(ev?.title || '')}"></div>
    <div class="field"><label>${esc(bi('聚會地點', 'Event location name'))}</label><input id="f-loc" type="text" value="${esc(ev?.location_name || '')}" placeholder="${esc(bi('例：二樓禮堂 / 2/F Auditorium','e.g. 2/F Auditorium'))}"></div>
    <div class="field"><label>${esc(bi('說明', 'Description'))}</label><textarea id="f-desc">${esc(ev?.description || '')}</textarea></div>
    <div class="field"><label>${esc(bi('每週重複日', 'Repeat on (multi-select)'))}</label>
      <div class="row" style="gap:8px;flex-wrap:wrap">${wdBoxes}</div>
      <span class="hint">${esc(bi('可同時勾選多日，例如主日崇拜只勾 S。', 'You may tick more than one day; e.g. Sunday worship only ticks Sun.'))}</span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px">
      <div class="field"><label>${esc(bi('開始時間', 'From Time'))}</label><input id="f-time" type="time" value="${esc(spec.startTime || '')}" step="300"></div>
      <div class="field"><label>${esc(bi('聚會時長（小時）', 'Duration (hours)'))}</label><input id="f-dur" type="number" min="0.25" max="24" step="0.25" value="${esc(String(durHours))}"></div>
      <div class="field"><label>${esc(bi('打卡提前（小時）', 'Check-in lead (hours)'))}</label><input id="f-lead" type="number" min="0" max="12" step="0.5" value="${esc(String(leadHours))}"></div>
    </div>
    <div class="card" style="background:var(--grey-50,#f7f7f7);padding:12px 14px" id="s-preview"></div>
    <label class="row" style="gap:10px"><input type="checkbox" id="f-active" style="width:auto;min-height:auto" ${ev ? (ev.is_active ? 'checked' : '') : 'checked'}>
      <span>${esc(bi('啟用', 'Active'))}</span></label>
    <div class="field"><label>${esc(bi('設備映射', 'Device mapping'))}</label>
      <div style="max-height:220px;overflow-y:auto">${deviceList}</div>
    </div>`;

  const readSeries = () => {
    const timeVal = (modal.querySelector('#f-time').value || '').trim();
    const durH = parseFloat(modal.querySelector('#f-dur').value);
    const leadH = parseFloat(modal.querySelector('#f-lead').value);
    const wds = [...modal.querySelectorAll('.f-wd:checked')].map((c) => Number(c.value)).sort((a, b) => a - b);
    return {
      timeVal,
      wds,
      durationMinutes: Number.isFinite(durH) && durH > 0 ? Math.round(durH * 60) : 0,
      leadMinutes: Number.isFinite(leadH) && leadH >= 0 ? Math.round(leadH * 60) : 120,
      valid: /^\d{2}:\d{2}$/.test(timeVal) && wds.length > 0 && Number.isFinite(durH) && durH > 0,
      draft: { start_time: timeVal, duration_minutes: Number.isFinite(durH) && durH > 0 ? Math.round(durH * 60) : 120, checkin_lead_minutes: Number.isFinite(leadH) && leadH >= 0 ? Math.round(leadH * 60) : 120, weekdays: wds },
    };
  };
  const paintPreview = () => {
    const host = modal.querySelector('#s-preview');
    if (!host) return;
    const s = readSeries();
    if (!s.valid) {
      host.innerHTML = `<span class="small muted">${esc(bi('請選擇開始時間與至少一個星期，即可預覽下一場。','Pick a start time and at least one weekday to preview the next session.'))}</span>`;
      return;
    }
    const next = seriesNext(s.draft, Date.now());
    host.innerHTML = next
      ? `<div class="small"><strong>${esc(bi('每週', 'Weekly'))} ${esc(s.wds.map((i) => weekdayLabel({ recurring_weekdays: [i] })).join(' '))} ${esc(s.timeVal)}</strong> · ${esc(bi('時長', 'Duration'))} ${esc(hoursText(s.durationMinutes))}<br>
         ${esc(bi('下一場','Next'))}${esc(bi('：',': '))}<strong class="num">${esc(fmtDateKey(next.dateKey))} ${esc(fmtHM(next.start))} – ${esc(fmtHM(next.end))}</strong><br>
         ${esc(bi('打卡','Check-in'))}${esc(bi('：',': '))}<span class="num">${esc(fmtHM(next.open))} – ${esc(fmtHM(next.close))}</span>${esc(bi('（提前 ','(lead ') + hoursText(s.leadMinutes) + bi('）',')'))}</div>`
      : `<span class="small err">${esc(bi('無法計算下一場，請檢查設定。','Cannot compute the next session; check the settings.'))}</span>`;
  };

  openModal(modal, {
    title: ev ? bi('編輯活動','Edit gathering') : bi('新增活動','New gathering'),
    bodyHtml: html,
    onOk: async () => {
      const s = readSeries();
      if (!s.valid) {
        toast(bi('請填寫開始時間（HH:MM）並至少勾選一個星期','Enter a start time (HH:MM) and tick at least one weekday'), true);
        return false;
      }
      const next = seriesNext(s.draft, Date.now());
      const iso = (ms) => new Date(ms).toISOString();
      const payload = {
        title: modal.querySelector('#f-title').value.trim(),
        location_name: modal.querySelector('#f-loc').value.trim(),
        description: modal.querySelector('#f-desc').value.trim(),
        start_time: s.timeVal,
        duration_minutes: s.durationMinutes,
        checkin_lead_minutes: s.leadMinutes,
        weekdays: s.wds,
        // 兼容舊 App：同時維護「下一場」的絕對時間
        starts_at: next ? iso(next.start) : '',
        ends_at: next ? iso(next.end) : '',
        checkin_open_at: next ? iso(next.open) : '',
        checkin_close_at: next ? iso(next.close) : '',
        is_active: modal.querySelector('#f-active').checked,
      };
      if (!payload.title) { toast(bi('請輸入活動名稱','Enter a gathering title'), true); return false; }
      if (!payload.location_name) { toast(bi('請輸入聚會地點','Enter a location'), true); return false; }
      try {
        const saved = ev
          ? await pb.collection('events').update(ev.id, payload)
          : await pb.collection('events').create({ ...payload, created_by: me.id });
        await audit(ev ? 'update' : 'create', 'events', saved.id, { title: payload.title });

        // device mapping sync — many-to-many（events.devices 為權威 + 反向維護 devices.events）
        const checked = new Set([...modal.querySelectorAll('.f-dev:checked')].map((c) => c.value));
        await pb.collection('events').update(saved.id, { devices: [...checked] });
        const jobs = [];
        state.devices.forEach((d) => {
          const cur = new Set([...(Array.isArray(d.events) ? d.events : []), ...(d.event ? [d.event] : [])]);
          if (checked.has(d.id)) cur.add(saved.id); else cur.delete(saved.id);
          const arr = [...cur];
          const legacy = (d.event && arr.includes(d.event)) ? d.event : (arr[0] || null);
          const prev = [...(Array.isArray(d.events) ? d.events : [])].sort();
          if (JSON.stringify(prev) !== JSON.stringify([...arr].sort()) || (d.event || null) !== legacy) {
            jobs.push(pb.collection('devices').update(d.id, { events: arr, event: legacy }));
          }
        });
        if (jobs.length) await Promise.all(jobs);
        toast(t('common.saved'));
        loadEvents();
        return true;
      } catch (e) {
        toast(pbErr(e), true);
        return false;
      }
    },
  });

  ['#f-time', '#f-dur', '#f-lead'].forEach((sel) => {
    const el = modal.querySelector(sel);
    if (el) el.addEventListener('input', paintPreview);
  });
  modal.querySelectorAll('.f-wd').forEach((c) => c.addEventListener('change', paintPreview));
  paintPreview();
}

async function deleteEvent(id) {
  const ev = state.events.find((x) => x.id === id);
  if (!confirm(`${t('common.confirmDelete')}\n${ev?.title || ''}`)) return;
  try {
    await pb.collection('events').delete(id);
    await audit('delete', 'events', id, { title: ev?.title });
    toast(t('common.deleted'));
    loadEvents();
  } catch (e) { toast(pbErr(e), true); }
}

/* ---------------- devices ---------------- */
async function loadDevices() {
  const tb = document.querySelector('#device-rows');
  const f = document.querySelector('#device-filter').value;
  tb.innerHTML = `<tr><td colspan="8" class="muted">${esc(t('common.loading'))}</td></tr>`;
  try {
    const [devices, events] = await Promise.all([
      pb.collection('devices').getFullList({ sort: '-created', expand: 'event,member,events' }),
      pb.collection('events').getFullList({ sort: '-starts_at' }),
    ]);
    state.devices = devices;
    state.events = events;
    let rows = devices;
    if (f === 'ble' || f === 'nfc') rows = devices.filter((d) => d.device_type === f);
    if (f === '__unmapped') rows = devices.filter((d) => !d.event && !(Array.isArray(d.events) && d.events.length));

    tb.innerHTML = rows.length ? rows.map((d) => `
      <tr>
        <td>${esc(d.label)}</td>
        <td><span class="chip ${esc(d.device_type)}">${esc((d.device_type || '').toUpperCase())}</span></td>
        <td class="mono">${esc(d.identifier)}</td>
        <td>${(() => {
          const ids = [...new Set([...(Array.isArray(d.events) ? d.events : []), ...(d.event ? [d.event] : [])])];
          const titles = ids.map((eid) => (d.expand?.events || []).find((e) => e.id === eid)?.title || state.events.find((e) => e.id === eid)?.title || eid);
          return titles.length
            ? titles.map((x) => `<span class="chip" style="margin:1px 2px">${esc(x)}</span>`).join('')
            : `<span class="chip off">${esc(bi('未映射','Not mapped'))}</span>`;
        })()}</td>
        <td class="small">${d.expand?.member ? esc(d.expand.member.name) : '<span class="muted">—</span>'}</td>
        <td class="small muted">${esc(d.platform || '—')}</td>
        <td class="small muted">${esc(fmtDate(d.last_seen_at))}</td>
        <td><div class="row-actions">
          <button class="btn secondary small" data-edit="${d.id}">${esc(bi('編輯','Edit'))}</button>
          <button class="btn secondary small" data-del="${d.id}">${esc(bi('刪除','Delete'))}</button>
        </div></td>
      </tr>`).join('') : `<tr><td colspan="8" class="muted">${esc(t('common.empty'))}</td></tr>`;

    tb.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => deviceForm(b.dataset.edit)));
    tb.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => deleteDevice(b.dataset.del)));
  } catch (e) {
    tb.innerHTML = `<tr><td colspan="8" class="err">${esc(e.message)}</td></tr>`;
  }
}
document.querySelector('#device-filter').addEventListener('change', loadDevices);
document.querySelector('#device-new').addEventListener('click', () => deviceForm(null));

function deviceForm(id) {
  const d = id ? state.devices.find((x) => x.id === id) : null;
  const dMapped = new Set([...(Array.isArray(d?.events) ? d.events : []), ...(d?.event ? [d.event] : [])]);
  const evChecks = state.events.length
    ? state.events.map((e) => `
      <label class="row small" style="gap:8px;align-items:flex-start;border-bottom:1px solid var(--grey-200);padding:6px 0">
        <input type="checkbox" class="f-dev-ev" value="${e.id}" style="width:auto;min-height:auto;margin-top:3px" ${dMapped.has(e.id) ? 'checked' : ''}>
        <span>${esc(dataLabel(e.title))}</span>
      </label>`).join('')
    : `<p class="small muted" style="margin:0">${esc(bi('尚未建立聚會。','No gatherings yet.'))}</p>`;
  const memOptions = [`<option value="">${esc(bi('— 未指定 —','— Not assigned —'))}</option>`]
    .concat(state.members.map((m) => `<option value="${m.id}" ${d?.member === m.id ? 'selected' : ''}>${esc(m.name)} (${esc(m.email)})</option>`)).join('');

  const html = `
    <p class="small muted" style="margin:0">${esc(bi('登記手機：先選設備類型，再填識別碼。', 'Register a phone: choose the device type first.'))}</p>
    <div class="field"><label>${esc(bi('設備類型', 'Device type (required)'))}</label>
      <div class="row" style="gap:10px">
        <label class="row" style="gap:8px;border:1px solid var(--grey-200);border-radius:10px;padding:10px 14px;cursor:pointer">
          <input type="radio" name="f-type" value="ble" style="width:auto;min-height:auto" ${d?.device_type !== 'nfc' ? 'checked' : ''}> ${esc(bi('BLE 藍牙','BLE'))}
        </label>
        <label class="row" style="gap:8px;border:1px solid var(--grey-200);border-radius:10px;padding:10px 14px;cursor:pointer">
          <input type="radio" name="f-type" value="nfc" style="width:auto;min-height:auto" ${d?.device_type === 'nfc' ? 'checked' : ''}> ${esc(bi('NFC 近場','NFC'))}
        </label>
      </div>
    </div>
    <div class="field"><label>${esc(bi('識別碼', 'Identifier'))}</label>
      <input id="f-ident" type="text" value="${esc(d?.identifier || '')}">
      <span class="hint" id="ident-hint">${esc(bi('BLE：手機藍牙裝置 UUID / App 產生之裝置 ID。NFC：標籤 UID。','BLE: phone Bluetooth UUID / device ID generated by the app. NFC: tag UID.'))}</span>
    </div>
    <div class="field"><label>${esc(bi('標籤', 'Label'))}</label><input id="f-label" type="text" value="${esc(d?.label || '')}" placeholder="${esc(bi('例：二樓禮堂 BLE 終端 / 手機 A','e.g. 2/F Auditorium BLE terminal / Phone A'))}"></div>
    <div class="field"><label>${esc(bi('密鑰指紋', 'Key fingerprint'))}</label><input id="f-fp" type="text" value="${esc(d?.key_fingerprint || '')}" placeholder="${esc(bi('選填','Optional'))}"></div>
    <div class="field"><label>${esc(bi('可打卡聚會', 'Mapped events (multiple)'))}</label>
      <div style="max-height:180px;overflow-y:auto;border:1px solid var(--grey-200);border-radius:10px;padding:4px 12px">${evChecks}</div>
      <span class="hint">${esc(bi('一台設備可同時綁定多個聚會（多對多）。第一項會作為舊版 App 的相容主聚會。','One device can be bound to several gatherings (many-to-many). The first one is the primary gathering used by older app versions.'))}</span>
    </div>
    <div class="field"><label>${esc(bi('登記會員', 'Registered to member'))}</label><select id="f-member">${memOptions}</select></div>
    <div class="field"><label>${esc(bi('平台', 'Platform'))}</label><input id="f-platform" type="text" value="${esc(d?.platform || '')}" placeholder="Android / iOS"></div>
    <label class="row" style="gap:10px"><input type="checkbox" id="f-enabled" style="width:auto;min-height:auto" ${d ? (d.is_enabled ? 'checked' : '') : 'checked'}>
      <span>${esc(bi('啟用', 'Enabled'))}</span></label>
    <div class="field"><label>${esc(bi('備註', 'Note'))}</label><textarea id="f-note2">${esc(d?.note || '')}</textarea></div>`;

  openModal(modal, {
    title: d ? bi('編輯設備','Edit device') : bi('登記手機設備','Register phone device'),
    bodyHtml: html,
    onOk: async () => {
      const type = modal.querySelector('input[name="f-type"]:checked')?.value || '';
      const ident = modal.querySelector('#f-ident').value.trim();
      const label = modal.querySelector('#f-label').value.trim();
      if (!type) { toast(bi('請先選擇設備類型 BLE / NFC','Choose a device type: BLE / NFC'), true); return false; }
      if (!ident) { toast(bi('請輸入識別碼','Enter the identifier'), true); return false; }
      if (!label) { toast(bi('請輸入標籤','Enter a label'), true); return false; }
      const pickedEvents = [...modal.querySelectorAll('.f-dev-ev:checked')].map((c) => c.value);
      const payload = {
        label,
        device_type: type,
        identifier: ident,
        key_fingerprint: modal.querySelector('#f-fp').value.trim(),
        events: pickedEvents,
        event: pickedEvents[0] || null,
        member: modal.querySelector('#f-member').value || null,
        platform: modal.querySelector('#f-platform').value.trim(),
        is_enabled: modal.querySelector('#f-enabled').checked,
        note: modal.querySelector('#f-note2').value.trim(),
      };
      try {
        const saved = d
          ? await pb.collection('devices').update(d.id, payload)
          : await pb.collection('devices').create(payload);
        await audit(d ? 'update' : 'create', 'devices', saved.id, { type, identifier: ident });
        // 反向同步 events.devices，確保雙向關係一致
        const evJobs = [];
        state.events.forEach((e) => {
          const cur = new Set(Array.isArray(e.devices) ? e.devices : []);
          const want = pickedEvents.includes(e.id);
          if (cur.has(saved.id) === want) return;
          if (want) cur.add(saved.id); else cur.delete(saved.id);
          evJobs.push(pb.collection('events').update(e.id, { devices: [...cur] }));
        });
        if (evJobs.length) await Promise.all(evJobs);
        toast(t('common.saved'));
        loadDevices();
        return true;
      } catch (e) {
        toast(pbErr(e), true);
        return false;
      }
    },
  });
}

async function deleteDevice(id) {
  const d = state.devices.find((x) => x.id === id);
  if (!confirm(`${t('common.confirmDelete')}\n${d?.label || ''} ${d?.identifier || ''}`)) return;
  try {
    await pb.collection('devices').delete(id);
    await audit('delete', 'devices', id, { identifier: d?.identifier });
    toast(t('common.deleted'));
    loadDevices();
  } catch (e) { toast(pbErr(e), true); }
}

/* ---------------- attendant sheet ---------------- */
let sheetReady = false;
let sheetCache = [];   // 當前 series 的全部 check-ins（含 member/device expand）

function sessionKeyOf(c) {
  if (c.session_date) return String(c.session_date).slice(0, 10);
  if (c.checkin_at) {
    const ms = new Date(c.checkin_at).getTime();
    if (!Number.isNaN(ms)) return moDateKey(ms);
  }
  return '';
}

function paintEventOptions(sel) {
  const el = sel || document.querySelector('#sheet-event');
  if (!el) return;
  const keep = el.value;
  el.innerHTML = state.events
    .map((ev) => `<option value="${ev.id}">${esc(dataLabel(ev.title))} · ${esc(bi('每週', 'Weekly'))} ${esc(weekdayLabel(ev))} ${esc(seriesSpec(ev).startTime || '')}</option>`)
    .join('');
  if (keep) el.value = keep;
}

async function initSheet() {
  const sel = document.querySelector('#sheet-event');
  const dateSel = document.querySelector('#sheet-date');
  if (!sheetReady) {
    try {
      state.events = await pb.collection('events').getFullList({ sort: 'title' });
      paintEventOptions(sel);
      sel.addEventListener('change', () => { fillSessions().then(loadSheet); });
      dateSel.addEventListener('change', () => {
        const from = document.querySelector('#sheet-from');
        const to = document.querySelector('#sheet-to');
        if (from) from.value = '';
        if (to) to.value = '';
        loadSheet();
      });
      ['#sheet-from', '#sheet-to'].forEach((q) => {
        const el = document.querySelector(q);
        if (el) el.addEventListener('change', () => {
          if (document.querySelector('#sheet-from').value || document.querySelector('#sheet-to').value) dateSel.value = '';
          loadSheet();
        });
      });
      const clearBtn = document.querySelector('#sheet-range-clear');
      if (clearBtn) clearBtn.addEventListener('click', () => {
        document.querySelector('#sheet-from').value = '';
        document.querySelector('#sheet-to').value = '';
        loadSheet();
      });
      document.querySelector('#sheet-verified-only').addEventListener('change', loadSheet);
      document.querySelector('#sheet-verify-all').addEventListener('click', verifyAllDeviceCheckins);
      document.querySelector('#sheet-host').addEventListener('click', onSheetClick);
      document.querySelector('#sheet-print').addEventListener('click', () => window.print());
      const pdfBtn = document.querySelector('#sheet-pdf');
      if (pdfBtn) pdfBtn.addEventListener('click', () => window.print());
      const xlsBtn = document.querySelector('#sheet-excel');
      if (xlsBtn) xlsBtn.addEventListener('click', exportSheetExcel);
      sheetReady = true;
    } catch (e) { toast(pbErr(e), true); }
  }
  if (state.events.length) { await fillSessions(); await loadSheet(); }
}

/* 場次清單：已發生的打卡場次 + 最近 8 週的排定場次 */
async function fillSessions() {
  const evId = document.querySelector('#sheet-event').value;
  const dateSel = document.querySelector('#sheet-date');
  const ev = state.events.find((x) => x.id === evId);
  dateSel.innerHTML = `<option value="">— ${esc(bi('選擇場次', 'Select session'))} —</option>`;
  if (!ev) return;
  try {
    sheetCache = await pb.collection('checkins').getFullList({
      filter: `event = "${evId}"`, sort: 'checkin_at', expand: 'member,device',
    });
  } catch (e) { sheetCache = []; }
  const keys = new Set(sheetCache.map(sessionKeyOf).filter(Boolean));
  const now = Date.now();
  for (let i = -56; i <= 14; i += 1) {
    const p = new Date(now + i * 86400000);
    const occ = seriesOccurrenceOnDateKey(ev, `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, '0')}-${String(p.getDate()).padStart(2, '0')}`);
    if (occ) keys.add(occ.dateKey);
  }
  const sorted = [...keys].filter(Boolean).sort().reverse();
  const counts = new Map();
  sheetCache.forEach((c) => { const k = sessionKeyOf(c); if (k) counts.set(k, (counts.get(k) || 0) + 1); });
  dateSel.innerHTML = sorted.length
    ? sorted.map((k) => `<option value="${esc(k)}">${esc(fmtDateKey(k))}${esc(bi('（','  ('))}${counts.get(k) || 0}${esc(bi(' 人）',' checked in)'))}</option>`).join('')
    : `<option value="">— ${bi('尚無場次', 'No sessions yet')} —</option>`;
  const next = seriesNext(ev, now);
  const preferred = next && keys.has(next.dateKey) ? next.dateKey : (sorted[0] || '');
  if (preferred) dateSel.value = preferred;
}

let sheetExport = null;   // 最近一次渲染的資料快照，供 Excel 匯出使用

function sheetRange() {
  const from = ((document.querySelector('#sheet-from') || {}).value || '').slice(0, 10);
  const to = ((document.querySelector('#sheet-to') || {}).value || '').slice(0, 10);
  return { from, to, active: !!(from || to) };
}

function inSheetRange(key, from, to) {
  if (!key) return false;
  if (from && key < from) return false;
  if (to && key > to) return false;
  return true;
}

function sheetTableHtml(rows, withSession) {
  return `
    <div class="table-wrap">
      <table>
        <thead><tr>${withSession ? `<th style="width:96px">${esc(bi('場次', 'Session'))}</th>` : ''}<th style="width:44px">#</th><th>${esc(bi('姓名', 'Name'))}</th><th>${esc(bi('電郵', 'Email'))}</th><th>${esc(bi('出席時間', 'Checked in'))}</th><th>${esc(bi('方式', 'Method'))}</th><th>${esc(bi('設備', 'Device'))}</th><th>${esc(bi('核實', 'Verified'))}</th><th class="no-print" style="width:88px">${esc(bi('操作', 'Actions'))}</th></tr></thead>
        <tbody>
          ${rows.length ? rows.map((c, i) => `
            <tr>
              ${withSession ? `<td class="small num">${esc(c.__session || '—')}</td>` : ''}
              <td class="num">${i + 1}</td>
              <td>${esc(c.expand?.member?.name || '—')}</td>
              <td class="mono">${esc(c.expand?.member?.email || '—')}</td>
              <td class="num small">${esc(fmtDate(c.checkin_at))}</td>
              <td class="small">${esc(c.method || '—')}</td>
              <td class="small">${esc(c.expand?.device?.label || '—')}</td>
              <td class="small">${c.verified ? '✔' : '—'}<button class="btn small no-print" type="button" data-verify="${esc(c.id)}" style="margin-left:6px">${c.verified ? esc(bi('取消核實','Unverify')) : esc(bi('核實','Verify'))}</button></td>
              <td class="small no-print"><button class="btn small danger" type="button" data-del-checkin="${esc(c.id)}">${esc(bi('刪除','Delete'))}</button></td>
            </tr>`).join('') : `<tr><td colspan="${withSession ? 9 : 8}" class="muted">${esc(t('common.empty'))}</td></tr>`}
        </tbody>
      </table>
    </div>`;
}

async function loadSheet() {
  const host = document.querySelector('#sheet-host');
  const evId = document.querySelector('#sheet-event').value;
  const dateSel = document.querySelector('#sheet-date');
  const dateKey = dateSel ? dateSel.value : '';
  const verifiedOnly = document.querySelector('#sheet-verified-only').checked;
  const { from, to, active: rangeMode } = sheetRange();
  const ev = state.events.find((x) => x.id === evId);
  if (!ev) { host.innerHTML = `<p class="muted">${esc(bi('選擇活動以產生出席表。','Choose a gathering to generate the attendance sheet.'))}</p>`; return; }
  host.innerHTML = `<p class="muted">${esc(t('common.loading'))}</p>`;
  try {
    if (!sheetCache.length) {
      sheetCache = await pb.collection('checkins').getFullList({
        filter: `event = "${evId}"`, sort: 'checkin_at', expand: 'member,device',
      });
    }
    let rows = sheetCache;
    if (rangeMode) rows = rows.filter((c) => inSheetRange(sessionKeyOf(c), from, to));
    else if (dateKey) rows = rows.filter((c) => sessionKeyOf(c) === dateKey);
    if (verifiedOnly) rows = rows.filter((c) => c.verified);
    rows = rows.slice().sort((a, b) => String(a.checkin_at || '').localeCompare(String(b.checkin_at || '')));

    /* 依場次分組（新到舊），範圍模式逐場次分段輸出 */
    const groups = [];
    const map = new Map();
    rows.forEach((c) => {
      const k = sessionKeyOf(c) || '—';
      if (!map.has(k)) { const g = { key: k, rows: [] }; map.set(k, g); groups.push(g); }
      map.get(k).rows.push(c);
    });
    groups.sort((a, b) => String(b.key).localeCompare(String(a.key)));

    const spec = seriesSpec(ev);
    const printedAt = fmtDate(new Date().toISOString());
    const rangeText = rangeMode
      ? `${from ? fmtDateKey(from) : bi('最早','Earliest')} – ${to ? fmtDateKey(to) : bi('至今','Today')}`
      : (dateKey ? fmtDateKey(dateKey) : bi('全部','All'));
    const key = rangeMode ? '' : dateKey;
    const occ = key ? seriesOccurrenceOnDateKey(ev, key) : null;
    const when = rangeMode
      ? rangeText
      : (occ
        ? `${fmtDateKey(dateKey)}　${fmtHM(occ.start)} – ${fmtHM(occ.end)}${bi('（打卡 ', ' (check-in from ')}${fmtHM(occ.open)}${bi(' 起）', ')')}`
        : `${fmtDateKey(dateKey) || '—'}　${esc(bi('每週', 'Weekly'))} ${weekdayLabel(ev)} ${spec.startTime || ''}${bi('（時長 ', ' (duration ')}${hoursText(spec.durationMinutes)}${bi('）',')')}`);

    const blocks = groups.map((g) => {
      const gOcc = g.key !== '—' ? seriesOccurrenceOnDateKey(ev, g.key) : null;
      const label = g.key === '—' ? bi('未標記場次', 'Unlabelled session')
        : `${fmtDateKey(g.key)}${gOcc ? `　${fmtHM(gOcc.start)} – ${fmtHM(gOcc.end)}` : ''}${bi('（','(')}${g.rows.length} ${bi('人', 'people')}${bi('）',')')}`;
      g.rows.forEach((c) => { c.__session = g.key === '—' ? '' : fmtDateKey(g.key); });
      return `
        <section class="sheet-block" style="margin-bottom:18px">
          <h3 style="margin:0 0 6px">${esc(label)}</h3>
          ${sheetTableHtml(g.rows, false)}
        </section>`;
    }).join('');

    host.innerHTML = `
      <div class="print-head">
        <h2 style="margin-bottom:4px">${esc(bi('澳門神召會 · 聚會出席表', 'Macau AOG — Gathering Attendance Sheet'))}</h2>
        <div class="small">${esc(bi('聚會出席表', 'Attendance Sheet'))}</div>
      </div>
      <div class="row between" style="margin-bottom:12px">
        <div>
          <h3 style="margin-bottom:2px">${esc(dataLabel(ev.title))}</h3>
          <div class="small muted">${esc(bi('聚會地點', 'Location'))}${esc(bi('：',': '))}${esc(ev.location_name ? dataLabel(ev.location_name) : '—')}</div>
          <div class="small muted">${esc(rangeMode ? bi('日期範圍', 'Date range') : bi('場次', 'Session'))}${esc(bi('：',': '))}${esc(when)}</div>
          ${rangeMode ? `<div class="small muted">${esc(bi('場次數', 'Sessions'))}${esc(bi('：',': '))}<strong class="num">${groups.length}</strong></div>` : ''}
        </div>
        <div class="small muted" style="text-align:right">
          ${esc(bi('出席人數', 'Attendance'))}${esc(bi('：',': '))}<strong class="num">${rows.length}</strong><br>
          ${esc(bi('列印時間', 'Printed'))}${esc(bi('：',': '))}${esc(printedAt)}
        </div>
      </div>
      ${rows.length ? blocks : `<p class="muted">${esc(t('common.empty'))}</p>`}
      <p class="small muted no-print" style="margin-top:12px">${esc(bi(
        bi('提示：「列印 / PDF」在列印對話框把目的地改為「另存為 PDF」即可得到 PDF 檔；「匯出 Excel」會下載 .xls，可直接用 Excel 開啟。','Tip: in the print dialog, change Destination to Save as PDF to get a PDF file. Export Excel downloads an .xls file that opens directly in Excel.'),
        'Tip: for “Print / PDF”, choose “Save as PDF” as the destination in the print dialog; “Export Excel” downloads an .xls file you can open directly in Excel.'))}</p>`;

    sheetExport = {
      eventTitle: dataLabel(ev.title), rangeMode, from, to, dateKey,
      rangeText: rangeText,
      groups: groups.map((g) => ({ key: g.key, rows: g.rows })),
      total: rows.length,
    };
  } catch (e) {
    sheetExport = null;
    host.innerHTML = `<p class="err">${esc(e.message)}</p>`;
  }
}

/* Excel 匯出：以 HTML 表格產生 .xls（Excel / WPS / Numbers 均可開啟） */
function exportSheetExcel() {
  if (!sheetExport || !sheetExport.groups.length) { toast(bi('沒有可匯出的出席資料', 'No attendance data to export'), true); return; }
  const head = [bi('場次', 'Session'), '#', bi('姓名', 'Name'), bi('電郵', 'Email'), bi('出席時間', 'Checked in'), bi('方式', 'Method'), bi('設備', 'Device'), bi('核實', 'Verified')];
  const body = [];
  sheetExport.groups.slice().sort((a, b) => String(a.key).localeCompare(String(b.key))).forEach((g) => {
    g.rows.forEach((c, i) => {
      body.push([
        g.key === '—' ? '' : fmtDateKey(g.key),
        i + 1,
        c.expand?.member?.name || '',
        c.expand?.member?.email || '',
        fmtDate(c.checkin_at),
        c.method || '',
        c.expand?.device?.label || '',
        c.verified ? bi('是','Yes') : bi('否','No'),
      ]);
    });
  });
  const title = `${sheetExport.eventTitle}　${sheetExport.rangeText}　${bi('出席','Attendance')} ${sheetExport.total} ${bi('人','people')}`;
  const th = head.map((h) => `<th>${esc(h)}</th>`).join('');
  const trs = body.map((r) => `<tr>${r.map((v) => `<td>${esc(String(v))}</td>`).join('')}</tr>`).join('');
  const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8">`
    + `<style>table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 6px;font-size:11pt;mso-number-format:"\\@"}th{background:#eee;font-weight:bold}</style>`
    + `</head><body><table><caption style="text-align:left;font-weight:bold;font-size:12pt">${esc(title)}</caption>`
    + `<thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`;
  const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const safe = (s) => String(s || '').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60);
  const name = `attendant_${safe(sheetExport.eventTitle)}_${safe(sheetExport.from || 'start')}_${safe(sheetExport.to || 'today')}.xls`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  toast(bi(`已匯出 ${body.length} 筆出席記錄`, `Exported ${body.length} attendance records`));
}

/* 一鍵核實：把當前場次內 BLE / NFC 打卡標記為已核實（manual 打卡一律不動） */
async function verifyAllDeviceCheckins() {
  const evId = document.querySelector('#sheet-event').value;
  const dateKey = document.querySelector('#sheet-date').value;
  const { from, to, active: rangeMode } = sheetRange();
  if (!evId) { toast(bi('請先選擇活動','Choose a gathering first'), true); return; }
  const targets = sheetCache.filter((c) => {
    const k = sessionKeyOf(c);
    const inSel = rangeMode ? inSheetRange(k, from, to) : (!dateKey || k === dateKey);
    return inSel && !c.verified && (c.method === 'ble' || c.method === 'nfc');
  });
  if (!targets.length) { toast(bi('沒有需要核實的 BLE / NFC 打卡','No BLE / NFC check-ins need verification')); return; }
  if (!window.confirm(`${bi('確定把','Mark')} ${targets.length} ${bi('筆 BLE / NFC 打卡標記為已核實？','BLE / NFC check-ins as verified?')}`)) return;
  const btn = document.querySelector('#sheet-verify-all');
  btn.disabled = true;
  let ok = 0;
  for (const c of targets) {
    try {
      const upd = await pb.collection('checkins').update(c.id, { verified: true });
      Object.assign(c, upd);
      ok += 1;
      await audit('verify_checkin', 'checkins', c.id, { method: c.method, device: c.device, batch: true });
    } catch (e) { console.warn('verify failed', c.id, e); }
  }
  btn.disabled = false;
  toast(`${bi('已核實','Verified')} ${ok} / ${targets.length}`);
  await loadSheet();
}

/* 單筆核實 / 取消核實 */
async function toggleCheckinVerified(id) {
  const rec = sheetCache.find((c) => c.id === id);
  if (!rec) return;
  try {
    const upd = await pb.collection('checkins').update(id, { verified: !rec.verified });
    Object.assign(rec, upd);
    await audit('verify_checkin', 'checkins', id, { method: rec.method, device: rec.device, verified: upd.verified });
    toast(upd.verified ? bi('已核實','Verified') : bi('已取消核實','Verification removed'));
    await loadSheet();
  } catch (e) { toast(pbErr(e), true); }
}

/* 單筆刪除打卡記錄（僅管理員；刪除前二次確認，並寫入 audit log） */
async function deleteCheckin(id) {
  const rec = sheetCache.find((c) => c.id === id);
  const who = rec?.expand?.member?.name || rec?.expand?.member?.email || bi('（未知會員）','(unknown member)');
  const when = rec?.checkin_at ? fmtDate(rec.checkin_at) : '';
  const detail = [who, when, rec?.method ? `${bi('方式','Method')} ${rec.method}` : ''].filter(Boolean).join('　');
  if (!window.confirm(`${bi('確定刪除此筆打卡記錄？','Delete this check-in record?')}\n\n${detail}\n\n${bi('刪除後無法復原，該筆記錄會從出席表與出席人數中移除。','This cannot be undone; the record will be removed from the sheet and the attendance count.')}`)) return;
  const btn = document.querySelector(`[data-del-checkin="${id}"]`);
  if (btn) btn.disabled = true;
  try {
    await pb.collection('checkins').delete(id);
    await audit('delete_checkin', 'checkins', id, {
      member: rec?.member || '', member_name: rec?.expand?.member?.name || '',
      event: rec?.event || '', checkin_at: rec?.checkin_at || '', method: rec?.method || '', verified: !!rec?.verified,
    });
    sheetCache = sheetCache.filter((c) => c.id !== id);
    toast(bi('已刪除打卡記錄','Check-in deleted'));
    await fillSessions();
    await loadSheet();
  } catch (e) {
    if (btn) btn.disabled = false;
    toast(pbErr(e), true);
  }
}

function onSheetClick(ev) {
  const del = ev.target.closest('[data-del-checkin]');
  if (del) { deleteCheckin(del.getAttribute('data-del-checkin')); return; }
  const el = ev.target.closest('[data-verify]');
  if (el) toggleCheckinVerified(el.getAttribute('data-verify'));
}

/* ---------------- audit ---------------- */
async function loadAudit() {
  const tb = document.querySelector('#audit-rows');
  tb.innerHTML = `<tr><td colspan="5" class="muted">${esc(t('common.loading'))}</td></tr>`;
  try {
    const rows = await pb.collection('audit_logs').getList(1, 100, { sort: '-created', expand: 'actor' });
    tb.innerHTML = rows.items.length ? rows.items.map((a) => `
      <tr>
        <td class="small muted num">${esc(fmtDate(a.created))}</td>
        <td class="small">${esc(a.expand?.actor?.name || a.expand?.actor?.email || '—')}</td>
        <td><span class="chip">${esc(a.action)}</span></td>
        <td class="small">${esc(a.target_collection || '—')}<br><span class="mono muted">${esc(a.target_id || '')}</span></td>
        <td class="small mono">${esc(JSON.stringify(a.detail || {}).slice(0, 120))}</td>
      </tr>`).join('') : `<tr><td colspan="5" class="muted">${esc(t('common.empty'))}</td></tr>`;
  } catch (e) {
    tb.innerHTML = `<tr><td colspan="5" class="err">${esc(e.message)}</td></tr>`;
  }
}

/* ---------------- utils ---------------- */
function debounce(fn, ms) {
  let h;
  return (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); };
}
function randomPassword() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
  return Array.from(crypto.getRandomValues(new Uint32Array(28))).map((n) => abc[n % abc.length]).join('') + 'Aa1!';
}

// boot
showTab('members');
// events list also needed by devices/sheet forms
pb.collection('events').getFullList({ sort: '-starts_at' }).then((e) => { state.events = e; }).catch(() => {});
pb.collection('members').getList(1, 200, { sort: 'name' }).then((r) => { state.members = r.items; }).catch(() => {});
pb.collection('devices').getFullList({ expand: 'event,member,events' }).then((d) => { state.devices = d; }).catch(() => {});
