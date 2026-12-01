const test = require('node:test'); const assert = require('node:assert/strict');
const P = require('../lib/parser.js');
const ctx = P.makeCtx({ start: '2026-08-31' });
const one = s => P.findDates(s, ctx).map(d => d.start + (d.end ? '..' + d.end : ''));
test('month name forms', () => {
  assert.deepEqual(one('Quiz on Oct 3'), ['2026-10-03']);
  assert.deepEqual(one('Tuesday, October 3'), ['2026-10-03']);
  assert.deepEqual(one('Sept. 15, 2026'), ['2026-09-15']);
  assert.deepEqual(one('due 3 November'), ['2026-11-03']);
});
test('numeric forms', () => {
  assert.deepEqual(one('due 10/03'), ['2026-10-03']);
  assert.deepEqual(one('due 10/03/2026'), ['2026-10-03']);
  assert.deepEqual(one('8/26/26 week 1'), ['2026-08-26', '2026-08-31..2026-09-04']);
});
test('ranges', () => {
  assert.deepEqual(one('Week 5 (Oct 2-6)'), ['2026-09-28..2026-10-02', '2026-10-02..2026-10-06']);
  assert.deepEqual(one('Nov 25 - Dec 1 break'), ['2026-11-25..2026-12-01']);
  assert.deepEqual(one('9/30 - 10/4'), ['2026-09-30..2026-10-04']);
});
test('rejects non-dates', () => {
  assert.deepEqual(one('24/7 support, TI 83/84 calculator'), []);
  assert.deepEqual(one('Document 03-9, April 19, 2004'), []);
  assert.deepEqual(one('February 30'), []);
});
test('spring semester rolls into next year', () => {
  const c = P.makeCtx({ start: '2026-08-31' });
  assert.equal(P.findDates('Final review Jan 5', c)[0].start, '2027-01-05');
});
test('relative Week N uses the semester start (Monday aligned)', () => {
  const items = P.extract('Week 3  Quiz 2', { start: '2026-09-02' });
  assert.equal(items[0].date, '2026-09-14');
  assert.equal(items[0].confidence, 'low');
});
test('times', () => {
  assert.equal(P.parseTime('at 11:59 pm'), '23:59');
  assert.equal(P.parseTime('8:00-9:00 PM'), '20:00');
  assert.equal(P.parseTime('10 am'), '10:00');
  assert.equal(P.parseTime('Noon EST'), '12:00');
  assert.equal(P.parseTime('section 3.4'), null);
});
test('extract: types, due-date preference, source kept', () => {
  const t = '1 8/26 - 8/30 HW #01 - Section 2.2 (Due on Wednesday, 8/28)\nNo class on Monday, September 7 (Labor Day)\nMidterm Exam 1 on Thursday, October 8, 10:00 am';
  const it = P.extract(t, { start: '2026-08-24', course: 'X 1' });
  assert.equal(it.length, 3);
  assert.deepEqual(it.map(i => [i.date, i.type]), [['2026-08-28', 'assignment'], ['2026-09-07', 'no-class'], ['2026-10-08', 'exam']]);
  assert.equal(it[2].time, '10:00');
  assert.match(it[0].source, /HW #01/);
  assert.equal(it[0].course, 'X 1');
});
test('lines without a keyword are not items', () => {
  assert.equal(P.extract('Sep 3 Introduction to networks', { start: '2026-08-31' }).length, 0);
});
test('table row date carries to the next lines (low confidence)', () => {
  const it = P.extract('9/16/26 4 Topic A\nExam 1', { start: '2026-08-31' });
  assert.equal(it[0].date, '2026-09-16'); assert.equal(it[0].confidence, 'low');
});
