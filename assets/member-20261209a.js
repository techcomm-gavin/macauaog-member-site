// 會員端：我的出席記錄（Event = 每週重複 series，同一 series 累積多次場次）
import {
  pb, t, initLangSwitch, initHeader, requireAuth, esc, fmtDate,
  seriesSpec, seriesNext, weekdayLabel, hoursText, moDateKey, fmtHM, fmtDateKey,
  seriesOccurrenceOnDateKey,
} from './app-20261209a.js';

const me = requireAuth('member');
initLangSwitch();
initHeader();

const statsHost = document.querySelector('#stats');
const historyHost = document.querySelector('#history');
const meLine = document.querySelector('#me-line');

meLine.innerHTML = `<strong>${esc(me.name || '')}</strong> · <span class="mono">${esc(me.email || '')}</span>`;

function methodLabel(m) {
  const map = { ble: 'BLE 藍牙', nfc: 'NFC', manual: '人手登記', gps: 'GPS（舊）' };
  return map[m] || (m || '—');
}

/* 該筆打卡屬於哪一場（澳門日期） */
function sessionKeyOf(c) {
  if (c.session_date) return String(c.session_date).slice(0, 10);
  const ms = c.checkin_at ? new Date(c.checkin_at).getTime() : NaN;
  return Number.isNaN(ms) ? '' : moDateKey(ms);
}

const WD_ZH = ['日', '一', '二', '三', '四', '五', '六'];
function sessionLabel(key) {
  if (!key) return '—';
  const d = new Date(`${key}T00:00:00Z`);
  const wd = Number.isNaN(d.getTime()) ? '' : `（週${WD_ZH[new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())).getUTCDay()]}）`;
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

async function main() {
  let checkins = [];
  let events = [];
  try {
    [checkins, events] = await Promise.all([
      pb.collection('checkins').getFullList({
        filter: `member = "${me.id}"`, sort: '-checkin_at', expand: 'event,device',
      }),
      pb.collection('events').getFullList({ sort: 'title' }),
    ]);
  } catch (e) {
    historyHost.innerHTML = `<div class="card err">${esc(e.message)}</div>`;
    return;
  }

  // stats
  const total = checkins.length;
  const eventIds = new Set(checkins.map((c) => c.event).filter(Boolean));
  const sessions = new Set(checkins.map((c) => `${c.event}|${sessionKeyOf(c)}`).filter((k) => !k.endsWith('|')));
  const verified = checkins.filter((c) => c.verified).length;
  const last = checkins[0] ? fmtDate(checkins[0].checkin_at, false) : '—';
  statsHost.innerHTML = `
    <div class="stat"><span class="small muted">總出席次數 Total</span><b class="num">${total}</b></div>
    <div class="stat"><span class="small muted">出席聚會 Series</span><b class="num">${eventIds.size}</b></div>
    <div class="stat"><span class="small muted">出席場次 Sessions</span><b class="num">${sessions.size}</b></div>
    <div class="stat"><span class="small muted">已核實 Verified</span><b class="num">${verified}</b></div>
    <div class="stat"><span class="small muted">最近出席 Last</span><b class="num" style="font-size:18px">${esc(last)}</b></div>`;

  if (!checkins.length) {
    historyHost.innerHTML = `<div class="card empty">尚未有出席記錄。<span class="en">No attendance records yet. Check in at a gathering with the member App.</span></div>`;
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
    const title = g.event?.title || '（已刪除的活動）';
    const loc = g.event?.location_name || '—';
    const spec = g.event ? seriesSpec(g.event) : { hh: null, durationMinutes: 120, leadMinutes: 120, weekdays: [] };
    const next = g.event ? seriesNext(g.event, Date.now()) : null;
    const weekly = spec.hh == null
      ? '每週時間待定'
      : `每週 ${weekdayLabel(g.event)} · ${spec.startTime}（${hoursText(spec.durationMinutes)}）`;
    const due = g.event ? recentDue(g.event) : 0;
    const rows = g.rows.map((c) => `
      <div class="ev-line">
        <span class="num small">${esc(sessionLabel(sessionKeyOf(c)))}<br><span class="muted">${esc(fmtHM(new Date(c.checkin_at).getTime()))}</span></span>
        <span class="small muted">
          <span class="chip ${esc(c.method || '')}">${esc(methodLabel(c.method))}</span>
          ${c.expand?.device ? esc(c.expand.device.label) : ''}
          ${c.verified ? '<span class="chip open">已核實</span>' : ''}
        </span>
      </div>`).join('');
    return `
      <article class="ev-group">
        <div class="ev-head">
          <div>
            <strong>${esc(title)}</strong><span class="en">${esc(loc)}</span>
            <div class="small muted">${esc(weekly)}${next ? ` · 下一場 ${esc(fmtDateKey(next.dateKey))} ${esc(fmtHM(next.start))}` : ''}</div>
          </div>
          <div class="num small muted" style="text-align:right">
            ${g.rows.length} 次${due ? `<br><span class="muted">近 8 週 ${Math.min(g.rows.filter((c) => Date.now() - new Date(c.checkin_at).getTime() <= 56 * 86400000).length, due)}/${due}</span>` : ''}
          </div>
        </div>
        <div class="ev-body">${rows}</div>
      </article>`;
  }).join('');
}

main();
