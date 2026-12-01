const test = require('node:test'); const assert = require('node:assert/strict');
const { detectConflicts } = require('../lib/conflicts.js');
test('two exams same day across courses', () => {
  const c = detectConflicts([{ date: '2026-10-08', type: 'exam', course: 'A' }, { date: '2026-10-08', type: 'exam', course: 'B' }]);
  assert.equal(c.filter(x => x.kind === 'exam-clash').length, 1);
});
test('crunch: 3 graded items within 48 h', () => {
  const c = detectConflicts([{ date: '2026-10-01', type: 'quiz' }, { date: '2026-10-02', type: 'assignment' }, { date: '2026-10-02', type: 'lab' }]);
  assert.equal(c.filter(x => x.kind === 'crunch').length, 1);
});
test('no crunch when spread out, and no-class days do not count', () => {
  const c = detectConflicts([{ date: '2026-10-01', type: 'quiz' }, { date: '2026-10-03', type: 'assignment' }, { date: '2026-10-01', type: 'no-class' }, { date: '2026-10-02', type: 'no-class' }]);
  assert.equal(c.length, 0);
});
test('one crunch window is not reported repeatedly', () => {
  const its = ['01', '01', '02', '02'].map(d => ({ date: '2026-10-' + d, type: 'assignment' }));
  assert.equal(detectConflicts(its).filter(x => x.kind === 'crunch').length, 1);
});
