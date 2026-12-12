// 會員端：我的出席記錄（Event = 每週重複 series，同一 series 累積多次場次）
// 所有文案一律經 bi() / t() 輸出，語言切換後即時重繪。
import {
   dataLabel,pb, t, bi, lang, initLangSwitch, initHeader, requireAuth, esc, fmtDate,
  seriesSpec, seriesNext, weekdayLabel, hoursText, moDateKey, fmtHM, fmtDateKey,
  seriesOccurrenceOnDateKey,
} from './app-20261213f.js';

const me = requireAuth('member');
initLangSwitch();
initHeader();

const statsHost = document.querySelector('#stats');
const historyHost = document.querySelector('#history');
const meLine = document.querySelector('#me-line');

meLine.innerHTML = `<strong>${esc(me.name || '')}</strong> · <span class="mono">${esc(me.email || '')}</span>`;

let lastCheckins = [];
let lastEvents = [];
let loaded = false;

function methodLabel(m) {
  const map = {
    ble: bi('藍牙 BLE', 'BLE'),
    nfc: 'NFC',
    manual: bi('人手登記', 'Manual'),
    gps: bi('GPS（舊）', 'GPS (legacy)'),
  };
  return map[m] || (m || '—');
}

/* 該筆打卡屬於哪一場（澳門日期） */
function sessionKeyOf(c) {
  if (c.session_date) return String(c.session_date).slice(0, 10);
  const ms = c.checkin_at ? new Date(c.checkin_at).getTime() : NaN;
  return Number.isNaN(ms) ? '' : moDateKey(ms);
}

const WD_TC = ['日', '一', '二', '三', '四', '五', '六'];
const WD_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function sessionLabel(key) {
  if (!key) return '—';
  const d = new Date(`${key}T00:00:00Z`);
  const idx = Number.isNaN(d.getTime())
    ? -1
    : new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())).getUTCDay();
  const wd = idx >= 0 ? bi(`（週${WD_TC[idx]}）`, ` (${WD_EN[idx]})`) : '';
  return `${fmtDateKey(key)} ${wd}`;
}

/* 近 N 週該 series 應出席場次數（截至現在） */
function recentDue(ev, weeks = 8) {
  const now = Date.now();
  let due = 0;
  for (let i = 0; i < weeks * 7; i += 1) {
    const p = new Date(now - i * 86400000);
    const key = `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, '0')}-${String(p.getDate()).padStart(2, '0')}`;
    const occ = seriesOccurrenceOnDateKey(ev, key);
    if (occ && occ.start <= now) due += 1;
  }
  return due;
}

function renderStats() {
  const checkins = lastCheckins;
  const total = checkins.length;
  const eventIds = new Set(checkins.map((c) => c.event).filter(Boolean));
  const sessions = new Set(checkins.map((c) => `${c.event}|${sessionKeyOf(c)}`).filter((k) => !k.endsWith('|')));
  const verified = checkins.filter((c) => c.verified).length;
  const last = checkins[0] ? fmtDate(checkins[0].checkin_at, false) : '—';
  statsHost.innerHTML = `
    <div class="stat"><span class="small muted">${esc(bi('總出席次數', 'Total check-ins'))}</span><b class="num">${total}</b></div>
    <div class="stat"><span class="small muted">${esc(bi('出席聚會', 'Gatherings'))}</span><b class="num">${eventIds.size}</b></div>
    <div class="stat"><span class="small muted">${esc(bi('出席場次', 'Sessions'))}</span><b class="num">${sessions.size}</b></div>
    <div class="stat"><span class="small muted">${esc(bi('已核實', 'Verified'))}</span><b class="num">${verified}</b></div>
    <div class="stat"><span class="small muted">${esc(bi('最近出席', 'Last check-in'))}</span><b class="num" style="font-size:18px">${esc(last)}</b></div>`;
}

function renderHistory() {
  const checkins = lastCheckins;
  const events = lastEvents;

  if (!checkins.length) {
    historyHost.innerHTML = `<div class="card empty">${esc(bi(
      '尚未有出席記錄。在聚會中使用會員 App 打卡後，記錄會顯示在這裡。',
      'No attendance records yet. Check in at a gathering with the member App and your records will appear here.'
    ))}</div>`;
    return;
  }

  // group by event series
  const groups = new Map();
  checkins.forEach((c) => {
    const key = c.event || '_unknown';
    if (!groups.has(key)) {
      const ev = c.expand?.event || events.find((e) => e.id === c.event);
      groups.set(key, { event: ev, rows: [] });
    }
    groups.get(key).rows.push(c);
  });

  historyHost.innerHTML = [...groups.values()].map((g) => {
    const title = g.event?.title ? dataLabel(g.event.title) : bi('（已刪除的活動）', '(deleted gathering)');
    const loc = g.event?.location_name ? dataLabel(g.event.location_name) : '—';
    const spec = g.event ? seriesSpec(g.event) : { hh: null, durationMinutes: 120, leadMinutes: 120, weekdays: [] };
    const next = g.event ? seriesNext(g.event, Date.now()) : null;
    const weekly = spec.hh == null
      ? bi('每週時間待定', 'Weekly · time TBA')
      : `${bi('每週', 'Weekly')} ${weekdayLabel(g.event)} · ${spec.startTime}（${hoursText(spec.durationMinutes)}）`;
    const due = g.event ? recentDue(g.event) : 0;
    const inWindow = g.rows.filter((c) => Date.now() - new Date(c.checkin_at).getTime() <= 56 * 86400000).length;
    const rows = g.rows.map((c) => `
      <div class="ev-line">
        <span class="num small">${esc(sessionLabel(sessionKeyOf(c)))}<br><span class="muted">${esc(fmtHM(new Date(c.checkin_at).getTime()))}</span></span>
        <span class="small muted">
          <span class="chip ${esc(c.method || '')}">${esc(methodLabel(c.method))}</span>
          ${c.expand?.device ? esc(c.expand.device.label) : ''}
          ${c.verified ? `<span class="chip open">${esc(bi('已核實', 'Verified'))}</span>` : ''}
        </span>
      </div>`).join('');
    const nextLine = next
      ? ` · ${bi('下一場', 'Next')} ${esc(fmtDateKey(next.dateKey))} ${esc(fmtHM(next.start))}`
      : '';
    return `
      <article class="ev-group">
        <div class="ev-head">
          <div>
            <strong>${esc(title)}</strong><span class="muted small">${esc(loc)}</span>
            <div class="small muted">${esc(weekly)}${nextLine}</div>
          </div>
          <div class="num small muted" style="text-align:right">
            ${bi(`${g.rows.length} 次`, `${g.rows.length} check-in${g.rows.length > 1 ? 's' : ''}`)}${due ? `<br><span class="muted">${bi(`近 8 週 ${Math.min(inWindow, due)}/${due}`, `Last 8 weeks ${Math.min(inWindow, due)}/${due}`)}</span>` : ''}
          </div>
        </div>
        <div class="ev-body">${rows}</div>
      </article>`;
  }).join('');
}

function render() {
  if (!loaded) return;
  renderStats();
  renderHistory();
}

async function main() {
  try {
    [lastCheckins, lastEvents] = await Promise.all([
      pb.collection('checkins').getFullList({
        filter: `member = "${me.id}"`, sort: '-checkin_at', expand: 'event,device',
      }),
      pb.collection('events').getFullList({ sort: 'title' }),
    ]);
  } catch (e) {
    historyHost.innerHTML = `<div class="card err">${esc(e.message)}</div>`;
    return;
  }
  loaded = true;
  render();
}

window.addEventListener('langchange', render);
main();
