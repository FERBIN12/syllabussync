const test = require('node:test'); const assert = require('node:assert/strict');
const { toICS, toCSV, fold } = require('../lib/exporters.js');
const items = [
  { date: '2026-10-08', type: 'exam', title: 'Midterm Exam 1, chapters 1-4; bring calculator', course: 'MATH 101', time: '10:00', source: 'Midterm Exam 1 on Thursday, October 8, 10:00 am, room 5. ' + 'x'.repeat(120) },
  { date: '2026-11-25', end: '2026-11-27', type: 'no-class', title: 'Thanksgiving break', course: 'MATH 101' },
];
const ics = toICS(items, { reminderDays: 2, now: new Date('2026-12-01T12:00:00Z') });
test('CRLF line endings only', () => {
  assert.ok(ics.endsWith('\r\n'));
  assert.equal(ics.replace(/\r\n/g, '').includes('\n'), false);
});
test('lines folded to <= 75 octets with leading space continuation', () => {
  for (const l of ics.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  assert.ok(ics.includes('\r\n '));
  const unfolded = ics.replace(/\r\n /g, '');
  assert.ok(unfolded.includes('x'.repeat(120)));
});
test('fold handles multibyte characters', () => {
  const f = fold('SUMMARY:' + 'é'.repeat(60));
  for (const l of f.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75);
});
test('all-day uses VALUE=DATE with exclusive DTEND; timed uses local datetime', () => {
  assert.match(ics, /DTSTART;VALUE=DATE:20261125\r\nDTEND;VALUE=DATE:20261128/);
  assert.match(ics, /DTSTART:20261008T100000/);
});
test('structure, escaping and reminders', () => {
  const u = ics.replace(/\r\n /g, '');
  assert.ok(u.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:'));
  assert.equal((u.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.equal((u.match(/END:VEVENT/g) || []).length, 2);
  assert.match(u, /SUMMARY:\[MATH 101\] Midterm Exam 1\\, chapters 1-4\; bring calculator/);
  assert.equal((u.match(/TRIGGER:-P2D/g) || []).length, 1); // no reminder for no-class days
  assert.match(u, /DTSTAMP:20261201T120000Z/);
  for (const l of u.split('\r\n').filter(Boolean)) assert.match(l, /^[A-Z-]+[;:]/);
});
test('CSV quotes commas and quotes', () => {
  const c = toCSV([{ course: 'A', date: '2026-10-01', type: 'quiz', title: 'Quiz "1", ch 2' }]);
  assert.match(c, /"Quiz ""1"", ch 2"/);
  assert.ok(c.startsWith('course,date,end,time,type,title,confidence,source\r\n'));
});
