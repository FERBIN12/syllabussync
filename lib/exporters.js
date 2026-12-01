// .ics (RFC 5545) and CSV export. Pure functions, no DOM.
(function (root) {
  'use strict';
  function esc(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  // Fold lines longer than 75 octets (UTF-8) with CRLF + space.
  function fold(line) {
    const enc = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
    const len = s => enc ? enc.encode(s).length : Buffer.byteLength(s);
    if (len(line) <= 75) return line;
    const parts = []; let cur = '';
    for (const ch of line) {
      const limit = parts.length ? 74 : 75;
      if (len(cur + ch) > limit) { parts.push(cur); cur = ch; } else cur += ch;
    }
    parts.push(cur);
    return parts.join('\r\n ');
  }
  function ymd(iso) { return iso.replace(/-/g, ''); }
  function nextDay(iso) { const [y, m, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + 1)); return t.toISOString().slice(0, 10); }
  function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }
  function toICS(items, opts) {
    opts = opts || {};
    const stamp = (opts.now || new Date()).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SyllabusSync//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + esc(opts.calName || 'SyllabusSync')];
    items.forEach((it, i) => {
      if (!it.date) return;
      const summary = (it.course ? '[' + it.course + '] ' : '') + it.title;
      L.push('BEGIN:VEVENT');
      L.push('UID:' + hash(it.date + summary + i) + '-' + i + '@syllabussync');
      L.push('DTSTAMP:' + stamp);
      if (it.time) {
        const t = it.time.replace(':', '') + '00';
        L.push('DTSTART:' + ymd(it.date) + 'T' + t);
        const [h, m] = it.time.split(':').map(Number);
        const e = Math.min(h + 1, 23);
        L.push('DTEND:' + ymd(it.date) + 'T' + String(e).padStart(2, '0') + String(m).padStart(2, '0') + '00');
      } else {
        L.push('DTSTART;VALUE=DATE:' + ymd(it.date));
        L.push('DTEND;VALUE=DATE:' + ymd(nextDay(it.end || it.date)));
      }
      L.push('SUMMARY:' + esc(summary));
      L.push('CATEGORIES:' + esc(it.type));
      if (it.source) L.push('DESCRIPTION:' + esc('From syllabus: "' + it.source + '"'));
      if (opts.reminderDays > 0 && it.type !== 'no-class') {
        L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc('Reminder: ' + summary), 'TRIGGER:-P' + Math.round(opts.reminderDays) + 'D', 'END:VALARM');
      }
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  }
  function csvCell(v) { v = v == null ? '' : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCSV(items) {
    const cols = ['course', 'date', 'end', 'time', 'type', 'title', 'confidence', 'source'];
    return [cols.join(',')].concat(items.map(it => cols.map(c => csvCell(it[c])).join(','))).join('\r\n') + '\r\n';
  }
  const api = { toICS, toCSV, fold, esc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SSExport = api;
})(typeof self !== 'undefined' ? self : this);
