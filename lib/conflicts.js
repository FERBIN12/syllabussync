// Conflict detection: two+ exams on the same day, and "crunch" windows (3+ graded items within 48 h).
(function (root) {
  'use strict';
  const GRADED = new Set(['exam', 'quiz', 'assignment', 'project', 'lab']);
  function dayNum(iso) { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; }
  function detectConflicts(items, opts) {
    opts = opts || {};
    const windowDays = opts.windowDays || 2, minItems = opts.minItems || 3;
    const out = [];
    const exams = items.filter(i => i.type === 'exam' && i.date);
    const byDay = {};
    exams.forEach(e => (byDay[e.date] = byDay[e.date] || []).push(e));
    Object.keys(byDay).sort().forEach(d => {
      if (byDay[d].length >= 2) out.push({ kind: 'exam-clash', date: d, items: byDay[d], message: byDay[d].length + ' exams on ' + d });
    });
    const graded = items.filter(i => GRADED.has(i.type) && i.date).sort((a, b) => dayNum(a.date) - dayNum(b.date));
    let lastEnd = -1;
    for (let i = 0; i < graded.length; i++) {
      const s = dayNum(graded[i].date);
      const win = graded.filter(g => { const n = dayNum(g.date); return n >= s && n < s + windowDays; });
      if (win.length >= minItems && s > lastEnd) {
        const endDate = win[win.length - 1].date;
        out.push({ kind: 'crunch', date: graded[i].date, end: endDate, items: win, message: win.length + ' graded items within 48 h (' + graded[i].date + ' to ' + endDate + ')' });
        lastEnd = dayNum(endDate);
      }
    }
    return out;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { detectConflicts };
  else root.SSConflicts = { detectConflicts };
})(typeof self !== 'undefined' ? self : this);
