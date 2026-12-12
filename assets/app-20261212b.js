// 共用：PocketBase client、i18n、session、小工具
import PocketBase from './pocketbase.es.js?v=20261209a';

export const API_ORIGIN = 'https://member.macauaog.org';
export const PB_URL = API_ORIGIN;
export const pb = new PocketBase(PB_URL);
pb.autoCancellation(false);

/* ---------------- i18n ---------------- */
const DICT = {
  'nav.home': ['首頁', 'Home'],
  'nav.events': ['聚會', 'Events'],
  'nav.mine': ['我的出席', 'My attendance'],
  'nav.admin': ['管理後台', 'Admin'],
  'nav.signin': ['登入', 'Sign in'],
  'nav.signout': ['登出', 'Sign out'],
  'nav.privacy': ['私隱', 'Privacy'],
  'brand.name': ['澳門神召會', 'Macau AOG'],
  'brand.sub': ['會員打卡系統', 'Member check-in'],

  'home.tagline': ['敬拜讚美 • 列國禱告 • 信徒合一', 'Worship · Prayer for the nations · One body'],
  'home.title': ['門徒小組教會', 'A church of disciple groups'],
  'home.lede': [
    '歡迎回家。以登記電郵登入，即可查看你的出席記錄；聚會簽到請使用會員 App。',
    'Welcome home. Sign in with your registered email to review your attendance. Check-in at gatherings happens in the member App.'
  ],
  'home.cta.signin': ['會員登入', 'Member sign in'],
  'home.cta.app': ['下載會員 App', 'Get the App'],
  'home.gatherings': ['我們的聚會', 'Our gatherings'],
  'home.gatherings.lede': ['主日崇拜、兒童主日、青年牧區、晨更禱告與小組，都在同一屋簷下。', 'Sunday worship, children Sunday, youth, morning prayer and cell groups — all under one roof.'],
  'home.contact': ['聚會地點', 'Where we meet'],
  'home.today': ['今日聚會', "Today's gatherings"],

  'login.title': ['會員登入', 'Member sign in'],
  'login.lede': ['帳號由教會辦公室開設。輸入登記電郵，我們會寄出六位數驗證碼。', 'Accounts are created by the church office. Enter your registered email and we will send a six-digit code.'],
  'login.email': ['電郵', 'Email'],
  'login.send': ['發送驗證碼', 'Send code'],
  'login.code': ['驗證碼', 'Verification code'],
  'login.verify': ['登入', 'Sign in'],
  'login.resend': ['重新發送', 'Resend'],
  'login.change': ['更改電郵', 'Change email'],
  'login.asAdmin': ['以管理人員身份登入', 'Sign in as staff'],
  'login.asAdmin.hint': ['此選項只表示意圖，權限一律由後台角色決定。', 'This only states intent — permissions always come from the backend role.'],
  'login.sent': ['驗證碼已寄出，請檢查電郵。', 'Code sent — please check your email.'],
  'login.expire': ['驗證碼 15 分鐘內有效。', 'The code is valid for 15 minutes.'],

  'admin.title': ['管理後台', 'Admin'],
  'admin.tab.members': ['會員', 'Members'],
  'admin.tab.events': ['活動', 'Events'],
  'admin.tab.devices': ['設備', 'Devices'],
  'admin.tab.sheet': ['出席表', 'Attendant sheet'],
  'admin.tab.audit': ['稽核', 'Audit log'],

  'member.title': ['我的出席記錄', 'My attendance'],
  'member.lede': ['按聚會分類的出席記錄。', 'Attendance history grouped by gathering.'],

  'common.save': ['儲存', 'Save'],
  'common.cancel': ['取消', 'Cancel'],
  'common.delete': ['刪除', 'Delete'],
  'common.edit': ['編輯', 'Edit'],
  'common.new': ['新增', 'New'],
  'common.search': ['搜尋', 'Search'],
  'common.print': ['列印 / 另存 PDF', 'Print / Save as PDF'],
  'common.loading': ['載入中…', 'Loading…'],
  'common.empty': ['暫無記錄。', 'No records yet.'],
  'common.confirmDelete': ['確定刪除？此操作不可復原。', 'Delete permanently? This cannot be undone.'],
  'common.close': ['關閉', 'Close'],
  'common.error': ['發生錯誤', 'Something went wrong'],
  'common.saved': ['已儲存', 'Saved'],
  'common.deleted': ['已刪除', 'Deleted'],
};

export function lang() {
  return localStorage.getItem('aog.lang') || 'tc';
}
export function setLang(l) {
  localStorage.setItem('aog.lang', l);
  document.documentElement.lang = l === 'en' ? 'en' : 'zh-Hant';
  applyI18n();
  window.dispatchEvent(new Event('langchange'));
}
export function t(key) {
  const e = DICT[key];
  if (!e) return key;
  return lang() === 'en' ? e[1] : e[0];
}
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    const v = t(k);
    if (v) el.textContent = v;
  });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => {
    el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
  });
}
export function initLangSwitch() {
  document.documentElement.lang = lang() === 'en' ? 'en' : 'zh-Hant';
  applyI18n();
  const btn = document.querySelector('.lang-switch');
  if (btn) {
    const paint = () => { btn.textContent = lang() === 'en' ? '中文' : 'EN'; };
    paint();
    btn.addEventListener('click', () => { setLang(lang() === 'en' ? 'tc' : 'en'); paint(); });
    window.addEventListener('langchange', paint);
  }
}

/* ---------------- helpers ---------------- */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function fmtDate(v, withTime = true) {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  const opts = withTime
    ? { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }
    : { year: 'numeric', month: '2-digit', day: '2-digit' };
  return new Intl.DateTimeFormat('zh-Hant-MO', opts).format(d).replace(/\//g, '-');
}
export function toLocalInput(v) {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export function toast(msg, isErr = false) {
  let host = document.querySelector('.toast-host');
  if (!host) {
    host = document.createElement('div');
    host.className = 'toast-host';
    document.body.appendChild(host);
  }
  const el = document.createElement('div');
  el.className = 'toast' + (isErr ? ' err' : '');
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

/* ---------------- session ---------------- */
export function currentUser() {
  return pb.authStore.isValid ? pb.authStore.record : null;
}
export function isAdmin() {
  const u = currentUser();
  return !!(u && u.is_admin);
}
export function canManageDevice() {
  const u = currentUser();
  return !!(u && (u.is_admin || u.can_manage_device));
}
export function loginHref() {
  return '/login.html?next=' + encodeURIComponent(location.pathname);
}
export function requireAuth(scope = 'member') {
  const u = currentUser();
  if (!u) {
    location.replace('/login.html?next=' + encodeURIComponent(location.pathname + location.search));
    return null;
  }
  if (scope === 'admin' && !u.is_admin) {
    location.replace('/member.html');
    return null;
  }
  return u;
}
export function logout() {
  pb.authStore.clear();
  try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
  location.href = '/';
}

/* ---------- Session：單一裝置登入；到期日由後端 token 決定 ---------- */
/* 到期天數唔再由前端計：一律取 PocketBase 發出嘅 auth token exp（後台 collection
   authToken.duration 設定，現時 90 日）。有活動（開頁／打卡）即 authRefresh 換新 token，
   再把新 token 的 exp 寫回 *_session_expires_at 作記錄。
   第二部裝置登入會寫入新的 session ID，舊裝置下次核對時即被登出。 */
const SESSION_KEY = 'aog_web_session';
const SESSION_CHECK_MS = 60 * 1000;
let _sessionCheckedAt = 0;
let _sessionBusy = null;

export function sessionId() {
  try { return localStorage.getItem(SESSION_KEY) || ''; } catch { return ''; }
}

function setSessionId(v) {
  try {
    if (v) localStorage.setItem(SESSION_KEY, v); else localStorage.removeItem(SESSION_KEY);
  } catch { /* ignore */ }
}

function newSessionId() {
  const buf = new Uint8Array(16);
  (globalThis.crypto || {}).getRandomValues?.(buf);
  const hex = [...buf].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${Date.now().toString(16)}-${hex.slice(0, 8)}-${hex.slice(8, 16)}`;
}

function deviceLabel() {
  const ua = navigator.userAgent || '';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome'
    : /Safari\//.test(ua) ? 'Safari' : /Firefox\//.test(ua) ? 'Firefox' : 'Browser';
  const mobile = /Mobile|Android|iPhone|iPad/.test(ua) ? 'Mobile' : 'Desktop';
  return `${browser} · ${mobile} · web`;
}

/* 由後端 token 的 exp 取到期時間（後台 authToken.duration 決定，前端不再寫天數） */
function tokenExpISO(token) {
  try {
    const raw = String(token || '').split('.')[1];
    if (!raw) return '';
    const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)));
    if (!json || !json.exp) return '';
    return new Date(json.exp * 1000).toISOString();
  } catch { return ''; }
}

function expiresAt() {
  return tokenExpISO(pb.authStore.token);
}

function kickedOut() {
  setSessionId('');
  try { localStorage.setItem('aog_kicked', '1'); } catch { /* ignore */ }
  pb.authStore.clear();
  location.replace('/login.html?kicked=1');
}

/* 登入成功後建立新 session；失敗不阻塞登入 */
export async function startSession(record) {
  const rec = record || currentUser();
  if (!rec || !rec.id) return;
  const sid = newSessionId();
  try {
    const payload = {
      web_session_id: sid,
      web_session_device: deviceLabel(),
      web_session_started_at: new Date().toISOString(),
    };
    const exp = expiresAt();
    if (exp) payload.web_session_expires_at = exp;
    await pb.collection('members').update(rec.id, payload);
    setSessionId(sid);
  } catch { /* ignore */ }
}

/* 有活動：先 authRefresh 換新 token（有效期由後台 authToken.duration 決定），
   再把新 token 的 exp 寫回 *_session_expires_at */
export async function touchSession(rec) {
  const u = rec || currentUser();
  const sid = sessionId();
  if (!u || !u.id || !sid) return;
  try {
    await pb.collection('members').authRefresh();
  } catch { /* ignore */ }
  try {
    const exp = expiresAt();
    if (exp) await pb.collection('members').update(u.id, { web_session_expires_at: exp });
  } catch { /* ignore */ }
}

/* 核對本機 session 是否仍生效；被其他裝置登入則立即登出本機。
   節流：同一分鐘內只核對一次（force 可強制）。 */
export async function guardSession(force = false) {
  const u = currentUser();
  if (!u || !u.id) return false;
  if (_sessionBusy) return _sessionBusy;
  if (!force && Date.now() - _sessionCheckedAt < SESSION_CHECK_MS) return true;
  _sessionCheckedAt = Date.now();
  _sessionBusy = (async () => {
    let rec;
    try {
      rec = await pb.collection('members').getOne(u.id, { requestKey: null });
    } catch (e) {
      if (e && (e.status === 401 || e.status === 403)) { kickedOut(); return false; }
      return true;
    }
    const server = String(rec.web_session_id || '').trim();
    const mine = sessionId();
    if (!server) {
      // 舊資料／首次使用：由這部裝置接管
      if (mine) {
        try {
          const payload = {
            web_session_id: mine,
            web_session_started_at: new Date().toISOString(),
          };
          const exp = expiresAt();
          if (exp) payload.web_session_expires_at = exp;
          await pb.collection('members').update(u.id, payload);
        } catch { /* ignore */ }
      } else {
        await startSession(rec);
      }
      return true;
    }
    if (server !== mine) { kickedOut(); return false; }
    await touchSession(rec);
    return true;
  })().finally(() => { _sessionBusy = null; });
  return _sessionBusy;
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') guardSession(false);
  });
}

/* audit trail — admins only (server allows is_admin create) */
export async function audit(action, collection, targetId, detail) {
  const u = currentUser();
  if (!u || !u.is_admin) return;
  try {
    await pb.collection('audit_logs').create({
      actor: u.id, action, target_collection: collection, target_id: targetId || '',
      detail: detail || {},
    });
  } catch { /* non-blocking */ }
}

/* header wiring shared by all pages */
export function initHeader() {
  // 每次進頁先核對 session：若已被其他裝置登入，會被即時登出（非阻塞）。
  guardSession(false);
  const u = currentUser();
  // 已登入時，任何「登入」CTA（主視覺按鈕、頁腳連結）一律改指向會員專區，
  // 避免會員登入後仍被邀請再登入一次。
  document.querySelectorAll('[data-auth-cta]').forEach((el) => {
    if (!u) return;
    el.setAttribute('href', '/member.html');
    el.setAttribute('data-i18n', 'nav.mine');
    el.textContent = t('nav.mine');
  });
  // 未登入才顯示的 CTA（例如「立即註冊」）；已登入時隱藏，避免會員再看到註冊入口。
  document.querySelectorAll('[data-guest-cta]').forEach((el) => {
    if (u) el.classList.add('hidden');
  });
  const adminLink = document.querySelector('[data-nav-admin]');
  const authSlot = document.querySelector('[data-nav-auth]');
  if (adminLink) adminLink.classList.toggle('hidden', !isAdmin());
  if (!authSlot) return;
  if (u) {
    authSlot.innerHTML = `<a href="/member.html" class="${location.pathname.endsWith('member.html') ? 'active' : ''}">${esc(t('nav.mine'))}</a>`
      + `<a href="/admin.html" class="${location.pathname.endsWith('admin.html') ? 'active' : ''} ${isAdmin() ? '' : 'hidden'}" data-nav-admin>${esc(t('nav.admin'))}</a>`
      + `<button class="linklike" type="button" data-logout>${esc(t('nav.signout'))}</button>`;
    authSlot.querySelector('[data-logout]').addEventListener('click', logout);
  } else {
    authSlot.innerHTML = `<a href="/login.html">${esc(t('nav.signin'))}</a>`;
  }
  window.addEventListener('langchange', () => {
    const el = authSlot.querySelector('[data-logout]');
    if (el) el.textContent = t('nav.signout');
  });
}

/* ---------------- weekly series helpers ----------------
   Events are weekly recurring series: start_time (HH:MM, Macau local),
   duration_minutes, checkin_lead_minutes and weekdays ([0=Sun..6=Sat]).
   澳門固定 UTC+8，全部計算以澳門時間為準。 */
export const MO_OFFSET_MS = 8 * 60 * 60 * 1000;
export const WEEKDAY_ABBR = ['S', 'M', 'T', 'W', 'Th', 'F', 'Sa'];
export const WEEKDAY_FULL = ['週日 Sun', '週一 Mon', '週二 Tue', '週三 Wed', '週四 Thu', '週五 Fri', '週六 Sat'];

export function moParts(ts) {
  const d = new Date(ts + MO_OFFSET_MS);
  return { y: d.getUTCFullYear(), mo: d.getUTCMonth(), d: d.getUTCDate(), wd: d.getUTCDay() };
}
export function moDateKey(ts) {
  const p = moParts(ts);
  return `${p.y}-${String(p.mo + 1).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}
export function moTs(y, mo, d, hh = 0, mi = 0) {
  return Date.UTC(y, mo, d, hh, mi) - MO_OFFSET_MS;
}

export function seriesSpec(ev) {
  let hh = null, mm = 0;
  let st = String(ev?.start_time || '').trim();
  const m = /^(\d{1,2}):(\d{2})/.exec(st);
  if (m) { hh = Number(m[1]); mm = Number(m[2]); }
  else if (ev?.starts_at) {
    const t = new Date(ev.starts_at).getTime();
    if (!Number.isNaN(t)) {
      const p = new Date(t + MO_OFFSET_MS);
      hh = p.getUTCHours(); mm = p.getUTCMinutes();
      st = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }
  }
  const dur = Number(ev?.duration_minutes) > 0 ? Number(ev.duration_minutes) : 120;
  const lead = Number.isFinite(Number(ev?.checkin_lead_minutes)) && Number(ev.checkin_lead_minutes) >= 0
    ? Number(ev.checkin_lead_minutes) : 120;
  let wd = Array.isArray(ev?.weekdays) ? ev.weekdays.map(Number).filter((n) => n >= 0 && n <= 6) : [];
  if (!wd.length && ev?.starts_at) {
    const t = new Date(ev.starts_at).getTime();
    if (!Number.isNaN(t)) wd = [moParts(t).wd];
  }
  return { startTime: st, hh, mm, durationMinutes: dur, leadMinutes: lead, weekdays: [...new Set(wd)].sort((a, b) => a - b) };
}

/* 某澳門日期（YYYY-MM-DD）之場次；不符合星期則回 null */
export function seriesOccurrenceOnDateKey(ev, key) {
  const s = seriesSpec(ev);
  if (s.hh == null || !s.weekdays.length) return null;
  const mm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key));
  if (!mm) return null;
  const y = Number(mm[1]), mo = Number(mm[2]) - 1, d = Number(mm[3]);
  const wd = new Date(Date.UTC(y, mo, d)).getUTCDay();
  if (!s.weekdays.includes(wd)) return null;
  const start = moTs(y, mo, d, s.hh, s.mm);
  const end = start + s.durationMinutes * 60000;
  return { start, end, open: start - s.leadMinutes * 60000, close: end, dateKey: key, weekday: wd };
}

/* 由 ts 起找下一個（或正在進行中的）場次 */
export function seriesNext(ev, after = Date.now(), maxDays = 21) {
  const p = moParts(after);
  for (let i = 0; i < maxDays; i += 1) {
    const day = new Date(Date.UTC(p.y, p.mo, p.d + i));
    const key = `${day.getUTCFullYear()}-${String(day.getUTCMonth() + 1).padStart(2, '0')}-${String(day.getUTCDate()).padStart(2, '0')}`;
    const occ = seriesOccurrenceOnDateKey(ev, key);
    if (occ && occ.close >= after) return occ;
  }
  return null;
}

/* 現在是否正處於某場次的打卡窗（含跨午夜） */
export function seriesWindow(ev, at = Date.now()) {
  const s = seriesSpec(ev);
  const p = moParts(at);
  for (const delta of [-1, 0]) {
    const day = new Date(Date.UTC(p.y, p.mo, p.d + delta));
    const key = `${day.getUTCFullYear()}-${String(day.getUTCMonth() + 1).padStart(2, '0')}-${String(day.getUTCDate()).padStart(2, '0')}`;
    const occ = seriesOccurrenceOnDateKey(ev, key);
    if (occ && at >= occ.open && at <= occ.close) return occ;
  }
  return null;
}

export function weekdayLabel(ev) {
  const s = seriesSpec(ev);
  return s.weekdays.length ? s.weekdays.map((i) => WEEKDAY_ABBR[i]).join(' ') : '—';
}
export function hoursText(minutes) {
  const h = Number(minutes) / 60;
  if (!Number.isFinite(h)) return '—';
  return `${Number.isInteger(h) ? h : Number(h.toFixed(2))} h`;
}
export function fmtHM(ts) {
  if (!ts) return '—';
  const p = new Date(ts + MO_OFFSET_MS);
  return `${String(p.getUTCHours()).padStart(2, '0')}:${String(p.getUTCMinutes()).padStart(2, '0')}`;
}
export function fmtDateKey(key) {
  if (!key) return '—';
  return String(key).slice(0, 10).split('-').reverse().join('-');
}

/* simple modal helper */
export function openModal(host, { title, bodyHtml, okText, onOk, danger = false }) {
  host.innerHTML = `
    <div class="modal-head"><h3>${esc(title)}</h3></div>
    <div class="modal-body">${bodyHtml}</div>
    <div class="modal-foot">
      <button class="btn secondary" type="button" data-cancel>${esc(t('common.cancel'))}</button>
      <button class="btn ${danger ? 'danger' : ''}" type="button" data-ok>${esc(okText || t('common.save'))}</button>
    </div>`;
  const close = () => { if (host.open) host.close(); };
  host.querySelector('[data-cancel]').addEventListener('click', close);
  host.querySelector('[data-ok]').addEventListener('click', () => { const r = onOk?.(host); if (r !== false) close(); });
  host.showModal();
  return host;
}
