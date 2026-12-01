// Scores lib/parser.js against hand labels. Usage: node eval/run_eval.mjs [dev|heldout|all]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { fileToText } from './totext.mjs';
const require = createRequire(import.meta.url);
const P = require('../lib/parser.js');
const split = process.argv[2] || 'dev';
const dir = path.dirname(new URL(import.meta.url).pathname);
const norm = s => ' ' + String(s).toLowerCase().replace(/[^a-z0-9#/]+/g, ' ').replace(/#\s*0*(\d)/g, '#$1').trim() + ' ';
function match(preds, labels) {
  const used = new Set(); let hit = 0, exact = 0; const missed = [];
  for (const L of labels) {
    const key = norm(L.key);
    let best = -1, bestScore = -1;
    preds.forEach((p, i) => {
      if (used.has(i)) return;
      const dd = Math.abs(P.daysBetween(p.date, L.date));
      const keyHit = norm(p.title).includes(key);
      let sc = -1;
      if (keyHit && dd <= 7) sc = 10 - dd;
      else if (dd === 0 && p.type === L.type) sc = 1;
      if (sc > bestScore) { bestScore = sc; best = i; }
    });
    if (best >= 0) { used.add(best); hit++; if (preds[best].date === L.date) exact++; else missed.push({ ...L, got: preds[best].date, title: preds[best].title }); }
    else missed.push({ ...L, got: null });
  }
  return { hit, exact, nPred: preds.length, nLab: labels.length, missed, fp: preds.filter((_, i) => !used.has(i)) };
}
const rows = []; const tot = { s: { hit: 0, exact: 0, nPred: 0, nLab: 0 }, b: { hit: 0, exact: 0, nPred: 0, nLab: 0 } };
for (const f of fs.readdirSync(path.join(dir, 'labels')).sort()) {
  const lab = JSON.parse(fs.readFileSync(path.join(dir, 'labels', f)));
  if (split !== 'all' && lab.split !== split) continue;
  const text = await fileToText(path.join(dir, 'syllabi', lab.file));
  const opts = { start: lab.semester_start };
  const s = match(P.extract(text, opts), lab.items), b = match(P.baseline(text, opts), lab.items);
  for (const k of ['hit', 'exact', 'nPred', 'nLab']) { tot.s[k] += s[k]; tot.b[k] += b[k]; }
  rows.push({ file: lab.file, course: lab.course, labels: lab.items.length, preds: s.nPred, P: (s.hit / s.nPred).toFixed(2), R: (s.hit / s.nLab).toFixed(2), baseP: (b.hit / b.nPred).toFixed(2), baseR: (b.hit / b.nLab).toFixed(2) });
  if (process.env.VERBOSE) { console.log('--', lab.file, 'MISSED/WRONG', s.missed); console.log('FP', s.fp.map(p => p.date + ' ' + p.type + ' ' + p.title)); }
}
const sum = t => ({ precision: +(t.hit / t.nPred).toFixed(3), recall: +(t.hit / t.nLab).toFixed(3), date_exact: +(t.exact / t.hit).toFixed(3), labels: t.nLab, predictions: t.nPred });
const res = { split, files: rows, syllabussync: sum(tot.s), baseline: sum(tot.b) };
console.table(rows); console.log(JSON.stringify({ syllabussync: res.syllabussync, baseline: res.baseline }, null, 1));
fs.writeFileSync(path.join(dir, `results_${split}.json`), JSON.stringify(res, null, 1));
