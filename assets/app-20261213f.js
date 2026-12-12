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
  'admin.tab.members': ['會員', 'Members'],
  'admin.tab.events': ['活動', 'Events'],
  'admin.tab.devices': ['設備', 'Devices'],
  'admin.tab.sheet': ['出席表', 'Sheet'],
  'admin.tab.audit': ['稽核', 'Audit'],
  'admin.loading': ['載入中…', 'Loading…'],
  'admin.members.title': ['會員管理', 'Members'],
  'admin.members.lede': ['帳號由辦公室開設；登入一律使用電郵 OTP。', 'Accounts are created by the office; sign-in always uses an email OTP.'],
  'admin.members.search': ['搜尋姓名／電郵／會員編號', 'Search name / email / member no.'],
  'admin.members.new': ['新增會員', 'New member'],
  'admin.th.memberno': ['會員編號', 'Member no.'],
  'admin.th.name': ['姓名', 'Name'],
  'admin.th.email': ['電郵', 'Email'],
  'admin.th.role': ['角色', 'Role'],
  'admin.th.status': ['狀態', 'Status'],
  'admin.th.created': ['建立', 'Created'],
  'admin.events.title': ['活動管理 · 每週聚會', 'Gatherings · weekly series'],
  'admin.events.lede': ['活動以「每週重複系列」管理：只需設定開始時間、聚會時長與打卡提前時數，並勾選星期。同一系列的打卡會累積在同一活動下。', 'Gatherings are managed as weekly series: set the start time, duration, check-in lead time and weekdays. Check-ins of the same series accumulate under one gathering.'],
  'admin.events.new': ['新增活動', 'New gathering'],
  'admin.th.event': ['活動', 'Gathering'],
  'admin.th.location': ['聚會地點', 'Location'],
  'admin.th.weekly': ['每週', 'Weekly'],
  'admin.th.time': ['時間 · 時長', 'Time · duration'],
  'admin.th.window': ['打卡時段', 'Check-in window'],
  'admin.th.next': ['下一場', 'Next'],
  'admin.th.mapped': ['綁定設備', 'Mapped devices'],
  'admin.devices.title': ['設備管理 · 手機登記', 'Devices · phone registration'],
  'admin.devices.lede': ['登記手機時必須先選設備類型（BLE / NFC），再填識別碼；一台設備可同時映射到多個活動。', 'Choose the device type (BLE / NFC) first, then enter the identifier. One device can map to several gatherings.'],
  'admin.devices.new': ['登記設備', 'Register device'],
  'admin.devices.all': ['全部類型', 'All types'],
  'admin.devices.unmapped': ['未映射任何活動', 'Not mapped to any gathering'],
  'admin.th.label': ['標籤', 'Label'],
  'admin.th.type': ['類型', 'Type'],
  'admin.th.ident': ['識別碼', 'Identifier'],
  'admin.th.mappedev': ['綁定活動（可多個）', 'Mapped gatherings'],
  'admin.th.member': ['登記會員', 'Registered to'],
  'admin.th.platform': ['平台', 'Platform'],
  'admin.th.lastseen': ['最後回報', 'Last seen'],
  'admin.sheet.title': ['出席表', 'Attendance sheet'],
  'admin.sheet.lede': ['選擇活動後可列印，或於列印對話框選擇「另存為 PDF」。可逐筆刪除誤打卡記錄（會寫入稽核記錄）。', 'Pick a gathering to print, or choose “Save as PDF” in the print dialog. Wrong check-ins can be removed one by one (logged in the audit trail).'],
  'admin.sheet.orrange': ['或日期範圍', 'or date range'],
  'admin.sheet.from': ['起始日期', 'Start date'],
  'admin.sheet.to': ['結束日期', 'End date'],
  'admin.sheet.clear': ['清除範圍', 'Clear range'],
  'admin.sheet.verifiedonly': ['只顯示已核實', 'Verified only'],
  'admin.sheet.verifyall': ['一鍵核實 BLE/NFC', 'Verify all BLE/NFC'],
  'admin.sheet.print': ['列印', 'Print'],
  'admin.sheet.pdf': ['PDF 匯出', 'Export PDF'],
  'admin.sheet.excel': ['Excel 匯出', 'Export Excel'],
  'admin.sheet.empty': ['選擇活動以產生出席表。', 'Choose a gathering to build the attendance sheet.'],
  'admin.audit.title': ['稽核記錄', 'Audit log'],
  'admin.audit.lede': ['後台每一次新增、修改、刪除都會留下記錄。', 'Every create, update and delete in the admin is recorded.'],
  'admin.th.time': ['時間', 'Time'],
  'admin.th.actor': ['操作者', 'Actor'],
  'admin.th.action': ['動作', 'Action'],
  'admin.th.target': ['目標', 'Target'],
  'admin.th.detail': ['細節', 'Detail'],
  'page.title.admin': ['管理後台', 'Admin'],
  'page.title.privacy': ['私隱政策與個資聲明', 'Privacy & personal data'],
  'page.title.download': ['下載會員 App', 'Get the App'],

  /* --- added 20261212c: register / nav / misc --- */
  'common.register': ['註冊', 'Register'],
  'home.cta.register': ['立即註冊', 'Register now'],
  'login.noreg': ['未有帳號？立即註冊', 'No account yet? Register now'],
  'login.code.label': ['驗證碼', 'Verification code'],
  'login.digit': ['驗證碼第 %n 位', 'Code digit %n'],
  'home.addr': ['澳門東望洋街 15 號 E', '15-E Rua de Ferreira do Amaral, Macau'],
  'home.phone': ['電話', 'Tel'],
  'home.email': ['電郵', 'Email'],
  'brand.full': ['澳門神召會（加拿大神召會澳門）', 'Macau AOG — Canadian Assemblies of God, Macau'],
  'footer.privacy': ['私隱政策與個資聲明', 'Privacy policy & personal data notice'],
  'page.title.home': ['澳門神召會 · 會員打卡系統', 'Macau AOG · Member check-in'],
  'page.title.login': ['會員登入', 'Member sign in'],
  'page.title.register': ['會員註冊', 'Member registration'],
  'page.title.member': ['我的出席記錄', 'My attendance'],
  'page.title.admin': ['管理後台', 'Admin'],
  'login.sent.note': ['驗證碼已寄出，請檢查電郵。', 'Code sent — please check your email.'],
  'login.expire.hint': ['驗證碼 15 分鐘內有效。', 'The code is valid for 15 minutes.'],
  'login.noreg.link': [
    '未有帳號？<a href="/portal/register.html"><strong>立即註冊</strong></a>',
    'No account yet? <a href="/portal/register.html"><strong>Register now</strong></a>'
  ],
  'reg.title': ['會員註冊', 'Member registration'],
  'reg.lede': [
    '填寫姓名、電話、電郵即可提交。我們會寄出認證信到你的電郵，點擊信中的連結即完成註冊，可即時登入打卡。',
    'Enter your name, mobile and email. We send a verification email — open the link inside to finish registration, then sign in and check in right away.'
  ],
  'reg.name': ['姓名', 'Name'],
  'reg.phone': ['電話', 'Mobile'],
  'reg.phone.hint': ['澳門手機 8 位數字，可加 +853。', 'Macau mobile, 8 digits. Leading +853 optional.'],
  'reg.email': ['電郵', 'Email'],
  'reg.email.hint': [
    '認證信與日後登入驗證碼都會寄到這個電郵。',
    'The verification email and all future login codes go to this address.'
  ],
  'reg.agree.html': [
    '我已閱讀並同意 <a href="/privacy.html" target="_blank" rel="noopener">私隱政策</a>。',
    'I have read and agree to the <a href="/privacy.html" target="_blank" rel="noopener">privacy policy</a>.'
  ],
  'reg.submit': ['提交註冊', 'Submit registration'],
  'reg.have.html': [
    '已有帳號？<a href="/login.html">直接登入</a>。',
    'Already registered? <a href="/login.html">Sign in</a>.'
  ],
  'reg.done.hint': [
    '收不到？請檢查垃圾郵件夾，或稍後重新提交。',
    'Nothing received? Check your spam folder, or submit again later.'
  ],
  'reg.goto.login': ['前往登入', 'Go to sign in'],
  'common.optional': ['選填', 'Optional'],
};

export function lang() {
  // 使用者按過語言切換 → 以其選擇為準；否則跟隨瀏覽器語言自動判斷。
  try {
    const saved = localStorage.getItem('aog.lang');
    if (saved === 'tc' || saved === 'en') return saved;
  } catch { /* ignore */ }
  const list = (navigator.languages && navigator.languages.length)
    ? navigator.languages
    : [navigator.language || ''];
  for (const l of list) {
    const tag = String(l || '').toLowerCase();
    if (!tag) continue;
    if (tag.startsWith('zh')) return 'tc';
    if (tag.startsWith('en')) return 'en';
  }
  return 'tc';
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
/* 即時雙語：JS 內動態文案用 bi('中文','English')，語言切換後自動以當前語言輸出。 */
export function bi(zh, en) {
  return lang() === 'en' ? en : zh;
}
/* 資料層雙語：後台輸入的活動名稱／地點／說明常寫成「中文 English」並列。
   dataLabel() 按當前語言只取其中一種，避免資料本身造成中英混雜。 */
export function dataLabel(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return s;
  if (!/[\u4e00-\u9fff]/.test(s)) return s;
  // 找出最後一個中文字之後的尾段
  let idx = -1;
  for (let i = s.length - 1; i >= 0; i -= 1) {
    if (/[\u4e00-\u9fff]/.test(s[i])) { idx = i; break; }
  }
  const head = idx >= 0 ? s.slice(0, idx + 1).trim() : '';
  const tail = idx >= 0 ? s.slice(idx + 1).trim().replace(/^[\s·・,，/|\-–—:：]+/, '') : '';
  // 尾段必須像英文（含 2 個以上字母、且不含全角標點），才視為「中英並列」
  const tailOk = /[A-Za-z]{2,}/.test(tail) && !/[\u3000-\u303f\uff00-\uffef]/.test(tail);
  if (lang() === 'en') {
    if (tailOk) return tail;
    const t2 = applyPhrases(s);
    return /[\u4e00-\u9fff]/.test(t2) ? s : t2;
  }
  return tailOk && head ? head : s;
}

export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    const v = t(k);
    if (v) el.textContent = v;
  });
  // 內含連結或粗體的句子用 HTML 版本
  root.querySelectorAll('[data-i18n-html]').forEach((el) => {
    const k = el.getAttribute('data-i18n-html');
    const v = t(k);
    if (v) el.innerHTML = v;
  });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => {
    el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
  });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
  });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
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
  // 導覽登入／登出：語言切換時整段重繪，避免出現「中文頁面仍寫登入、英文頁面仍寫 Sign in」的殘留。
  const renderAuth = () => {
    const cu = currentUser();
    if (adminLink) adminLink.classList.toggle('hidden', !isAdmin());
    if (!authSlot) return;
    if (cu) {
      authSlot.innerHTML = `<a href="/member.html" class="${location.pathname.endsWith('member.html') ? 'active' : ''}">${esc(t('nav.mine'))}</a>`
        + `<a href="/admin.html" class="${location.pathname.endsWith('admin.html') ? 'active' : ''} ${isAdmin() ? '' : 'hidden'}" data-nav-admin>${esc(t('nav.admin'))}</a>`
        + `<button class="linklike" type="button" data-logout>${esc(t('nav.signout'))}</button>`;
      const lo = authSlot.querySelector('[data-logout]');
      if (lo) lo.addEventListener('click', logout);
    } else {
      authSlot.innerHTML = `<a href="/login.html?next=${encodeURIComponent(location.pathname + location.search)}">${esc(t('nav.signin'))}</a>`;
    }
  };
  renderAuth();
  window.addEventListener('langchange', renderAuth);
}

/* ---------------- weekly series helpers ----------------
   Events are weekly recurring series: start_time (HH:MM, Macau local),
   duration_minutes, checkin_lead_minutes and weekdays ([0=Sun..6=Sat]).
   澳門固定 UTC+8，全部計算以澳門時間為準。 */
export const MO_OFFSET_MS = 8 * 60 * 60 * 1000;
export const WEEKDAY_ABBR = ['S', 'M', 'T', 'W', 'Th', 'F', 'Sa'];
const WEEKDAY_TC = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
const WEEKDAY_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/* 舊介面沿用的常數（中英並列），保留避免其他頁面壞掉；新程式請用 weekdayFullLabel()。 */
export const WEEKDAY_FULL = WEEKDAY_TC.map((zh, i) => `${zh} ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i]}`);
export function weekdayFullLabel(i) {
  const n = Number(i);
  if (!(n >= 0 && n <= 6)) return '—';
  return bi(WEEKDAY_TC[n], WEEKDAY_EN[n]);
}
export function weekdayShortLabel(i) {
  const n = Number(i);
  if (!(n >= 0 && n <= 6)) return '—';
  return bi(WEEKDAY_TC[n], WEEKDAY_EN[n].slice(0, 3));
}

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
  if (!s.weekdays.length) return '—';
  return s.weekdays.map((i) => {
    const n = Number(i);
    if (!(n >= 0 && n <= 6)) return '—';
    return bi(WEEKDAY_TC[n], WEEKDAY_EN[n].slice(0, 3));
  }).join(' ');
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
export const modalOpts = new WeakMap();
export function captureModalValues(host) {
  const vals = {};
  host.querySelectorAll('input,select,textarea').forEach((el) => {
    if (!el.id) return;
    vals[el.id] = (el.type === 'checkbox' || el.type === 'radio') ? el.checked : el.value;
  });
  return vals;
}
export function restoreModalValues(host, vals) {
  if (!vals) return;
  host.querySelectorAll('input,select,textarea').forEach((el) => {
    if (!el.id || !(el.id in vals)) return;
    if (el.type === 'checkbox' || el.type === 'radio') el.checked = !!vals[el.id];
    else el.value = vals[el.id];
  });
}
export function reopenModal(host) {
  const opts = modalOpts.get(host);
  if (!opts) return;
  const vals = captureModalValues(host);
  openModal(host, opts);
  restoreModalValues(host, vals);
  if (typeof opts.after === 'function') opts.after(host);
}
export function openModal(host, opts) {
  const { title, bodyHtml, okText, onOk, danger = false } = opts;
  modalOpts.set(host, opts);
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

/* ================= 後台（admin）動態文案語言層 =================
   後台頁面由大量 innerHTML 生成，且歷史上寫成「中文 + 英文」並列。
   這裡提供 localizeDom()：按目前語言把文字節點收斂成一種語言，
   - 中文模式：移除中英並列中的英文殘留（例如「停權 Suspended」→「停權」）
   - 英文模式：移除中文，並用 ADMIN_PHRASES 字典把純中文翻成英文
   原文保存在 WeakMap，切換語言時可完整還原。 */

export const ADMIN_PHRASES = {
  // 聚會名稱／地點（資料層常見中文寫法，英文態時用來翻譯）
  '澳門神召會（東望洋街15號E）': 'Macau AOG (15-E Rua de Ferreira do Amaral)',
  '澳門神召會（東望洋街 15 號 E）': 'Macau AOG (15-E Rua de Ferreira do Amaral)',
  '澳門神召會': 'Macau AOG',
  '東望洋街15號E': '15-E Rua de Ferreira do Amaral',
  '二樓禮堂': '2/F Auditorium',
  '每週主日崇拜聚會': 'Weekly Sunday worship gathering',
  '每週晨更禱告聚會': 'Weekly morning prayer gathering',
  'G12 門徒小組聚會': 'G12 disciple cell gathering',
  '青年牧區聚會': 'Youth district gathering',
  '兒童主日聚會': 'Children Sunday gathering',
  '主日崇拜': 'Sunday Worship',
  '兒童主日': 'Children Sunday',
  '晨更禱告會': 'Morning Prayer',
  '青年牧區': 'Joshua Youth',
  '門徒小組': 'disciple cell group',
  '停權': 'Suspended',
  '正常': 'Active',
  '待驗證': 'Pending',
  '待掃碼': 'QR pending',
  '已撤銷': 'Revoked',
  '未掃碼': 'Not scanned',
  '未映射': 'Not mapped',
  '打卡中': 'Check-in open',
  '啟用': 'Enabled',
  '停用': 'Disabled',
  '編輯': 'Edit',
  '刪除': 'Delete',
  '顯示 QR': 'Show QR',
  '撤銷': 'Revoke',
  '核實': 'Verify',
  '取消核實': 'Unverify',
  '已核實': 'Verified',
  '已取消核實': 'Unverified',
  '管理員': 'Admin',
  '可管設備': 'Device manager',
  '會員': 'Member',
  '編輯會員': 'Edit member',
  '新增會員': 'New member',
  '請輸入姓名': 'Enter a name',
  '會員編號': 'Member no.',
  '姓名': 'Name',
  '電郵': 'Email',
  '狀態': 'Status',
  '備註': 'Note',
  '管理員（可管理整個系統）': 'Admin — full system access',
  '可管理設備': 'Can manage devices',
  '此會員沒有電郵，以 QR 掃碼註冊；電郵為系統佔位值，不影響登入。':
    'This member has no email and registered by QR scan. The email shown is a system placeholder and does not affect sign-in.',
  '電郵不可更改；如需更換請新開帳號。': 'Email cannot be changed. Create a new account if you need a different one.',
  '新增後會寄出「歡迎 + 驗證」電郵到這個電郵。': 'A welcome + verification email will be sent to this address after creation.',
  '（無電郵 · 以 QR 掃碼註冊）': '(no email · registered by QR scan)',
  '（系統自動分配佔位電郵）': '(system assigns a placeholder email)',
  '新增預設「待驗證」：對方點電郵驗證連結，或首次以 OTP 登入成功，即自動轉為「正常」。':
    'New members start as Pending. They become Active after clicking the email verification link or signing in with an OTP for the first time.',
  '此會員記錄取不到帳號電郵，無法生成 QR；請按「生成 QR」重新簽發':
    'This member record has no usable email, so a QR cannot be generated. Use “Show QR” to reissue.',
  '此無電郵會員尚未簽發 QR 憑據，請返回列表按「顯示 QR」重新簽發':
    'This no-email member has no QR credential yet. Go back to the list and press “Show QR” to reissue.',
  'QR code 掃碼註冊': 'QR code sign-up',
  '關閉': 'Close',
  '找不到 QR 顯示區（#qr-box），請重新整理頁面': 'QR area (#qr-box) not found. Please reload the page.',
  '正在生成 QR code…': 'Generating QR code…',
  '操作失敗': 'Operation failed',
  '此會員記錄取不到帳號電郵（可能被 PocketBase 隱藏），請重新整理頁面後再試':
    'This member record has no readable email (possibly hidden by PocketBase). Reload the page and try again.',
  '已撤銷 QR': 'QR revoked',
  '未設定': 'Not set',
  '請先選擇設備類型 BLE / NFC': 'Choose a device type first: BLE or NFC',
  '請輸入識別碼': 'Enter the identifier',
  '請輸入標籤': 'Enter the label',
  '編輯設備': 'Edit device',
  '登記手機設備': 'Register a device',
  '尚未登記任何設備。請先到「設備」頁登記手機（BLE / NFC）。':
    'No devices registered yet. Register a phone (BLE / NFC) on the Devices page first.',
  '請選擇開始時間與至少一個星期，即可預覽下一場。':
    'Pick a start time and at least one weekday to preview the next occurrence.',
  '無法計算下一場，請檢查設定。': 'Cannot compute the next occurrence — please check the settings.',
  '編輯活動（每週 series）': 'Edit gathering (weekly series)',
  '新增活動（每週 series）': 'New gathering (weekly series)',
  '請填寫開始時間（HH:MM）並至少勾選一個星期':
    'Enter a start time (HH:MM) and tick at least one weekday',
  '請輸入活動名稱': 'Enter the gathering title',
  '請輸入聚會地點': 'Enter the gathering location',
  '尚未建立聚會。': 'No gatherings yet.',
  '未指定': 'Not specified',
  '選擇活動以產生出席表。': 'Choose a gathering to build the attendance sheet.',
  '請先選擇活動': 'Choose a gathering first',
  '沒有需要核實的 BLE / NFC 打卡': 'No BLE / NFC check-ins need verification',
  '（未知會員）': '(unknown member)',
  '已刪除打卡記錄': 'Check-in deleted',
  '未標記場次': 'Unlabelled session',
  '全部': 'All',
  '最早': 'From',
  '至今': 'to date',
  '澳門神召會 · 聚會出席表': 'Macau AOG · Gathering attendance sheet',
  '聚會地點': 'Location',
  '日期範圍': 'Date range',
  '場次': 'Session',
  '出席人數': 'Attendance',
  '列印時間': 'Printed',
  '未設定時間': 'Time not set',
  '下一場': 'Next',
  '打卡時段開放': 'Check-in open',
  '提前': 'Lead',
  '時長': 'Duration',
  '可打卡聚會': 'Mapped gatherings',
  '登記會員': 'Registered to member',
  '平台': 'Platform',
  '識別碼': 'Identifier',
  '標籤': 'Label',
  '設備類型': 'Device type',
  '活動名稱': 'Gathering title',
  '開始時間': 'Start time',
  '每週重複日': 'Repeat on',
  '設備映射': 'Device mapping',
  '說明': 'Description',
  '密鑰指紋': 'Key fingerprint',
  '選填': 'optional',
  '場次 Session': 'Session',
  '姓名 Name': 'Name',
  '電郵 Email': 'Email',
  '方式 Method': 'Method',
  '設備 Device': 'Device',
  '核實 Verified': 'Verified',
  '聚會時長（小時）': 'Duration (hours)', '打卡提前（小時）': 'Check-in lead (hours)', '聚會時長': 'Duration', '打卡提前': 'Check-in lead', '每週重複：只需設定開始時間、聚會時長與打卡提前時數。': 'Repeat: set the start time, duration and check-in lead once.', '可同時勾選多日，例如主日崇拜只勾 S。': 'You may tick more than one day; e.g. Sunday worship only ticks Sun.', '取消': 'Cancel', '儲存': 'Save', '儲存變更': 'Save changes', '確定': 'OK', '活動': 'Gatherings', '載入中…': 'Loading…', '沒有記錄': 'No records', '尚未有': 'None yet', '篩選': 'Filter', '搜尋': 'Search', '週日': 'Sunday', '週一': 'Monday', '週二': 'Tuesday', '週三': 'Wednesday', '週四': 'Thursday', '週五': 'Friday', '週六': 'Saturday', '操作 Actions': 'Actions',
};

const origText = new WeakMap();

function applyPhrases(text) {
  let out = text;
  const keys = Object.keys(ADMIN_PHRASES).sort((a, b) => b.length - a.length);
  for (const k of keys) {
    if (out.includes(k)) out = out.split(k).join(ADMIN_PHRASES[k]);
  }
  return out;
}

function pickText(raw) {
  const zh = /[\u4e00-\u9fff]/.test(raw);
  if (!zh) return raw;
  if (lang() === 'en') {
    const out = applyPhrases(raw);
    if (!/[\u4e00-\u9fff]/.test(out)) return out;
    // 仍有未翻譯中文：取「中文 English」中排在後面的英文段
    const m = out.match(/[A-Za-z][A-Za-z0-9 .,'’&/:+\-]{2,}\s*$/);
    if (m) {
      const head = out.slice(0, out.length - m[0].length).replace(/[\u4e00-\u9fff\u3000-\u303f，。、；：！？（）「」『』·…]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
      return (head + ' ' + m[0]).trim();
    }
    return raw;
  }
  // 中文模式：維持原文（避免誤刪 PDF / Excel / .xls / 門牌字母等合法英文）
  return raw;
}

export function localizeDom(root = document.body) {
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    const parent = node.parentElement;
    if (!parent) return;
    const tag = parent.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'INPUT') return;
    if (!origText.has(node)) origText.set(node, node.nodeValue);
    const raw = origText.get(node);
    if (!raw || !raw.trim()) return;
    const next = pickText(raw);
    if (next !== node.nodeValue) node.nodeValue = next;
  });
  // placeholder / title 也一起處理
  root.querySelectorAll('[placeholder],[title]').forEach((el) => {
    ['placeholder', 'title'].forEach((attr) => {
      const cur = el.getAttribute(attr);
      if (!cur || !/[\u4e00-\u9fff]/.test(cur)) return;
      const key = `__l10n_${attr}`;
      if (!el.dataset[key.replace(/[^a-z]/g, '')]) {
        el.dataset[key.replace(/[^a-z]/g, '')] = cur;
      }
      const raw = el.dataset[key.replace(/[^a-z]/g, '')];
      const next = pickText(raw);
      if (next !== cur) el.setAttribute(attr, next);
    });
  });
}
