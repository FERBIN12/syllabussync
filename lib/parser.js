// SyllabusSync rule-based date + item extractor. No network, no LLM.
// Works in the browser (window.SSParser) and in Node (require).
(function (root) {
  'use strict';
  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
  const MON_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
  const DOW_RE = '(?:(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(?:day|nesday|sday|rsday|urday)?\\.?,?\\s+)?';

  // Ordered patterns. Each returns {m1,d1,y1,m2,d2,y2}.
  const PATTERNS = [
    // "Oct 2 - Oct 6", "Nov 25 – Dec 1", "Oct 2-6", "Oct. 7 & 8", "November 28-29, 2024"
    { re: new RegExp('\\b' + DOW_RE + MON_RE + '\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:[-\u2013\u2014]|to|&)\\s*' + DOW_RE + '(?:' + MON_RE + '\\s*)?(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s*(\\d{4}))?', 'gi'),
      get: m => ({ m1: MONTHS[m[1].toLowerCase().slice(0, 3)] || MONTHS[m[1].toLowerCase().slice(0, 4)], d1: +m[2], m2: m[3] ? MONTHS[m[3].toLowerCase().slice(0, 3)] : null, d2: +m[4], y1: m[5] ? +m[5] : null }) },
    // "Tuesday, October 3, 2026", "Oct 3", "Sept. 15"
    { re: new RegExp('\\b' + DOW_RE + MON_RE + '\\s*(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*[:.]\\d)(?:,?\\s*(\\d{4}))?', 'gi'),
      get: m => ({ m1: MONTHS[m[1].toLowerCase().slice(0, 3)], d1: +m[2], y1: m[3] ? +m[3] : null }) },
    // "3 October"
    { re: new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+' + MON_RE + '\\b(?:,?\\s*(\\d{4}))?', 'gi'),
      get: m => ({ m1: MONTHS[m[2].toLowerCase().slice(0, 3)], d1: +m[1], y1: m[3] ? +m[3] : null }) },
    // "8/26 - 8/30", "09/02 – 09/06", "11/25, Monday - 11/27"
    { re: /(?<![\d./])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?:,?\s*[A-Za-z]{3,9}\.?)?\s*[-\u2013\u2014]\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![\d/])/g,
      get: m => ({ m1: +m[1], d1: +m[2], y1: m[3] ? +m[3] : null, m2: +m[4], d2: +m[5], y2: m[6] ? +m[6] : null }) },
    // "10/03", "10/03/2026", "8/26/24"
    { re: /(?<![\d./])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![\d/])/g,
      get: m => ({ m1: +m[1], d1: +m[2], y1: m[3] ? +m[3] : null }) },
    // ISO "2026-10-03"
    { re: /\b(20\d\d)-(\d\d)-(\d\d)\b/g, get: m => ({ m1: +m[2], d1: +m[3], y1: +m[1] }) },
  ];

  const TYPES = [
    ['no-class', /\b(no\s+class(es)?|no\s+lecture|holiday|break|labor day|thanksgiving|veterans|election day|reading day|recess|vacation|campus closed|independence day|mlk|memorial day)\b/i],
    ['exam', /\b(exams?|midterms?|finals?|tests?)\b/i],
    ['quiz', /\b(quiz(zes)?)\b/i],
    ['project', /\b(project|milestone|proposal|presentation|poster|demo)\b/i],
    ['lab', /\b(lab|labs)\s*#?\d*\b/i],
    ['assignment', /\b(hw|homework|assignments?|problem set|pset|essay|paper|reading response|due|submit|late work)\b/i],
    ['deadline', /\b(drop|withdraw\w*|add\/drop|last day|first day|classes (begin|end|start)|deadline|registration)\b/i],
  ];

  const TIME_RE = /\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)(?:\s*[-–]\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?)?|\b(\d{1,2})[:.](\d{2})\s*[-–]\s*(\d{1,2})[:.](\d{2})\s*(am|pm)\b|\bnoon\b|\bmidnight\b/i;

  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(y, m, d) { return y + '-' + pad(m) + '-' + pad(d); }
  function validDate(y, m, d) {
    if (!m || m < 1 || m > 12 || d < 1 || d > 31) return false;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }
  function addDays(isoStr, n) {
    const [y, m, d] = isoStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + n));
    return iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }
  function daysBetween(a, b) {
    const pa = a.split('-').map(Number), pb = b.split('-').map(Number);
    return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
  }

  // Choose a year for month m given the semester start (a semester spans < 12 months).
  function pickYear(m, explicit, ctx) {
    if (explicit) return explicit < 100 ? 2000 + explicit : explicit;
    const sm = ctx.startMonth, sy = ctx.year;
    if (!sm) return sy;
    return m < sm - 2 ? sy + 1 : sy;
  }

  // Find every date mention in a string. Returns [{start,end?,index,length,text}]
  function findDates(text, ctx) {
    const found = [];
    const taken = new Array(text.length).fill(false);
    for (const p of PATTERNS) {
      p.re.lastIndex = 0;
      let m;
      while ((m = p.re.exec(text))) {
        const s = m.index, e = s + m[0].length;
        let clash = false;
        for (let i = s; i < e; i++) if (taken[i]) { clash = true; break; }
        if (clash) continue;
        const g = p.get(m);
        if (!g.m1) continue;
        const y1 = pickYear(g.m1, g.y1, ctx);
        if (!validDate(y1, g.m1, g.d1)) continue;
        if (ctx.year && Math.abs(y1 - ctx.year) > 1) continue; // "April 19, 2004" policy citations
        const item = { start: iso(y1, g.m1, g.d1), index: s, length: e - s, text: m[0] };
        if (g.d2) {
          const m2 = g.m2 || g.m1;
          const y2 = g.y2 ? pickYear(m2, g.y2, ctx) : (m2 < g.m1 ? y1 + 1 : pickYear(m2, g.y1, ctx));
          if (validDate(y2, m2, g.d2)) {
            const endIso = iso(y2, m2, g.d2);
            const span = daysBetween(item.start, endIso);
            if (span > 0 && span <= 14) item.end = endIso;
          }
        }
        for (let i = s; i < e; i++) taken[i] = true;
        found.push(item);
      }
    }
    // "Week 5" relative dates when semester start is known
    if (ctx.start) {
      const wr = /\bweek\s*#?\s*(\d{1,2})\b/gi;
      let m;
      while ((m = wr.exec(text))) {
        const s = m.index; let clash = false;
        for (let i = s; i < s + m[0].length; i++) if (taken[i]) clash = true;
        if (clash) continue;
        const n = +m[1];
        if (n < 1 || n > 20) continue;
        const st = addDays(ctx.mondayOfStart, 7 * (n - 1));
        found.push({ start: st, end: addDays(st, 4), index: s, length: m[0].length, text: m[0], week: n });
      }
    }
    return found.sort((a, b) => a.index - b.index);
  }

  function parseTime(text) {
    const m = text.match(TIME_RE);
    if (!m) return null;
    const lower = m[0].toLowerCase();
    if (lower === 'noon') return '12:00';
    if (lower === 'midnight') return '23:59';
    let h, mi, ap;
    if (m[1]) { h = +m[1]; mi = m[2] ? +m[2] : 0; ap = m[3]; }
    else { h = +m[7]; mi = +m[8]; ap = m[11]; }
    if (h > 12 || mi > 59) return null;
    ap = ap.toLowerCase().replace(/\./g, '');
    if (ap === 'pm' && h !== 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    return pad(h) + ':' + pad(mi);
  }

  function classify(text) {
    for (const [t, re] of TYPES) if (re.test(text)) return t;
    return null;
  }

  function cleanTitle(cell, dates) {
    let t = cell;
    for (const d of dates.slice().sort((a, b) => b.index - a.index)) t = t.slice(0, d.index) + ' ' + t.slice(d.index + d.length);
    t = t.replace(TIME_RE, ' ')
      .replace(/\b(due( on| by)?|must complete by|on|by|before|at|available on)\s*[:,]?\s*(?=[)(,.\s]*$)/gi, ' ')
      .replace(/\(\s*\)/g, ' ').replace(/^[\s\d*^#:,.()\u2013\u2014-]+(?=[A-Za-z])/, '')
      .replace(/\s+/g, ' ').replace(/\s+([,.;:)])/g, '$1').replace(/([,:;])([\s,:;.]*[,:;.])+/g, '$1')
      .replace(/[\s,:;.(\u2013\u2014-]+$/, '').trim();
    return t.slice(0, 120);
  }

  function makeCtx(opts) {
    opts = opts || {};
    const ctx = { year: opts.year || null, start: opts.start || null };
    if (ctx.start) {
      const [y, m] = ctx.start.split('-').map(Number);
      ctx.year = ctx.year || y; ctx.startMonth = m;
      const dow = new Date(ctx.start + 'T12:00:00Z').getUTCDay();
      ctx.mondayOfStart = addDays(ctx.start, dow === 0 ? 1 : 1 - dow);
    }
    if (!ctx.year) ctx.year = new Date().getFullYear();
    return ctx;
  }

  // Main entry: text -> items
  function extract(text, opts) {
    opts = opts || {};
    const ctx = makeCtx(opts);
    const course = opts.course || '';
    const lines = String(text).replace(/\r/g, '').split('\n');
    const items = [];
    let rowCtx = null; // {date, end, age}
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      if (rowCtx) rowCtx.age++;
      if (!line.trim()) continue;
      const lineDates = findDates(line, ctx);
      // A date (or week) near the start of the line sets the row context for table layouts.
      const lead = lineDates.find(d => d.index <= 12);
      if (lead) rowCtx = { date: lead.start, end: lead.end, age: 0, week: !!lead.week || !!lead.end };
      const cells = line.split(/\s{2,}|\t/).filter(c => c.trim());
      let offset = 0;
      for (const cell of cells) {
        const ci = line.indexOf(cell, offset); offset = ci + cell.length;
        const ds = lineDates.filter(d => d.index >= ci && d.index < ci + cell.length).map(d => Object.assign({}, d, { index: d.index - ci }));
        const stripped = cleanTitle(cell, ds);
        const type = classify(stripped) || classify(cell.replace(/\bweek\s*\d+/gi, ''));
        if (!type) continue;
        if (!/[A-Za-z]{2,}/.test(stripped)) continue;
        let date = null, end = null, conf = 'high', why = [];
        const explicit = ds.filter(d => !d.week);
        if (explicit.length) {
          // prefer a single-day date (a due date) over the row's week range
          const single = explicit.filter(d => !d.end);
          const pick = single.length ? single[single.length > 1 && /\b(due|by|complete)\b/i.test(cell) ? single.length - 1 : 0] : explicit[explicit.length - 1];
          date = pick.start; end = pick.end || null;
          if (pick.end && type !== 'no-class') { conf = 'medium'; why.push('only a date range given'); }
          if (single.length > 1) { conf = 'medium'; why.push('several dates in one cell'); }
        } else if (ds.length) {
          date = ds[0].start; conf = 'low'; why.push('relative "Week ' + ds[0].week + '" date');
        } else if (rowCtx && rowCtx.age <= 2) {
          date = rowCtx.date; end = type === 'no-class' ? rowCtx.end || null : null;
          conf = 'low'; why.push('date taken from the table row');
        } else continue;
        if (stripped.length < 3 || !/[A-Za-z]{2,}/.test(stripped.replace(/\b(are|is|the|and|or|of|to|due|by|on|at)\b/gi, ''))) continue;
        // lecture rows that only talk about an exam, and instructor-only deadlines
        if (/\b(recap|revision)\b|^review for\b|\b(midterm|final|exam)s?\s+review\b(?!\s+and)|\bkick-?off\b|\bgrades (are )?due\b/i.test(stripped)) continue;
        const time = parseTime(cell);
        const prose = cell.length > 140 && !/\b(due|exam|quiz)\b/i.test(cell.slice(0, 40));
        if (prose) { conf = 'low'; why.push('long prose sentence'); }
        if (end && type !== 'no-class' && type !== 'exam') end = null;
        items.push({ course, date, end, time, type, title: stripped, source: line.trim(), line: li + 1, confidence: conf, reasons: why });
      }
    }
    return dedupe(items);
  }

  function dedupe(items) {
    const seen = new Map();
    const out = [];
    for (const it of items) {
      const k = it.date + '|' + it.type + '|' + it.title.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (seen.has(k)) continue;
      seen.set(k, true); out.push(it);
    }
    return out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  }

  // Naive baseline: every line that mentions a month name or m/d date = one item at the first date.
  function baseline(text, opts) {
    const ctx = makeCtx(opts || {});
    const out = [];
    String(text).split('\n').forEach((line, i) => {
      if (!new RegExp('\\b' + MON_RE + '\\s*\\d|\\d{1,2}/\\d{1,2}', 'i').test(line)) return;
      const d = findDates(line, Object.assign({}, ctx, { start: null }))[0];
      if (d) out.push({ date: d.start, type: classify(line) || 'other', title: line.trim(), source: line.trim(), line: i + 1 });
    });
    return out;
  }

  const api = { extract, baseline, findDates, parseTime, classify, addDays, daysBetween, makeCtx };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SSParser = api;
})(typeof self !== 'undefined' ? self : this);
