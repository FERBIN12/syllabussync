// SyllabusSync UI. All processing happens in this tab.
import * as pdfjsLib from 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

const $ = s => document.querySelector(s);
const TYPES = ['exam', 'quiz', 'assignment', 'project', 'lab', 'no-class', 'deadline', 'other'];
let items = [];
const sources = []; // {course, text}

function status(msg) { $('#status').textContent = msg; }
function courseFromName(name) {
  const m = name.match(/([A-Za-z]{2,5})[\s_-]?(\d{3,4})/);
  return m ? (m[1].toUpperCase() + ' ' + m[2]) : name.replace(/\.(pdf|txt)$/i, '').slice(0, 24);
}
function guessCourse(text, fallback) {
  const m = text.slice(0, 600).match(/\b([A-Z]{2,5})\s?-?(\d{3,4}[A-Z]?)\b/);
  return m ? m[1] + ' ' + m[2] : fallback;
}
function opts(course) { return { start: $('#semStart').value || null, course }; }

function addText(text, course) {
  sources.push({ text, course });
  const found = SSParser.extract(text, opts(course)).map(it => ({ ...it, keep: true, id: Math.random().toString(36).slice(2) }));
  items = items.concat(found);
  render();
  return found.length;
}
function reparseAll() {
  items = [];
  sources.forEach(s => { items = items.concat(SSParser.extract(s.text, opts(s.course)).map(it => ({ ...it, keep: true, id: Math.random().toString(36).slice(2) }))); });
  render();
}

async function readFile(file) {
  if (/\.txt$/i.test(file.name) || file.type === 'text/plain') return file.text();
  const buf = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjsLib.getDocument({ data: buf }).promise;
  return SSPdf.pdfToText(doc);
}
async function handleFiles(files) {
  for (const f of files) {
    status('Reading ' + f.name + '...');
    try {
      const text = await readFile(f);
      const n = addText(text, guessCourse(text, courseFromName(f.name)));
      status('Found ' + n + ' dated items in ' + f.name + (n ? '' : ' (is it a scanned image PDF?)'));
    } catch (e) { status('Could not read ' + f.name + ': ' + e.message); }
  }
}

function esc(s) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function highlight(src, title) {
  const words = (title || '').split(/\s+/).filter(w => w.length > 3).slice(0, 3).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  let h = esc(src);
  if (words.length) h = h.replace(new RegExp('(' + words.map(esc).join('|') + ')', 'gi'), '<mark>$1</mark>');
  return h;
}

function render() {
  const has = items.length > 0;
  ['#reviewCard', '#exportCard', '#conflictCard'].forEach(s => $(s).hidden = !has);
  const onlyLow = $('#onlyLow').checked;
  const rows = items.slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const tb = $('#items tbody');
  tb.innerHTML = rows.filter(it => !onlyLow || it.confidence !== 'high').map(it => `
    <tr data-id="${it.id}" class="${it.confidence !== 'high' ? 'low' : ''} ${it.keep ? '' : 'off'}">
      <td><input type="checkbox" data-f="keep" ${it.keep ? 'checked' : ''} aria-label="keep"></td>
      <td><input type="date" data-f="date" value="${esc(it.date)}"></td>
      <td><input type="text" data-f="time" value="${esc(it.time || '')}" placeholder="all day" style="min-width:70px;width:80px"></td>
      <td><select data-f="type">${TYPES.map(t => `<option ${t === it.type ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
      <td><input type="text" data-f="course" value="${esc(it.course)}" style="min-width:80px;width:90px"></td>
      <td><input type="text" data-f="title" value="${esc(it.title)}" class="${it.type === 'exam' ? 't-exam' : ''}">${it.confidence !== 'high' ? `<span class="flag" title="${esc((it.reasons || []).join('; '))}">check: ${esc((it.reasons || [])[0] || 'low confidence')}</span>` : ''}</td>
      <td class="src">${it.line ? 'line ' + it.line + ': ' : ''}${highlight(it.source || '', it.title)}</td>
    </tr>`).join('');
  $('#count').textContent = items.filter(i => i.keep).length + ' items';
  const conf = SSConflicts.detectConflicts(items.filter(i => i.keep));
  $('#conflicts').innerHTML = conf.length ? conf.map(c => `<li class="${c.kind}"><strong>${c.kind === 'exam-clash' ? 'Exam clash' : 'Crunch week'}:</strong> ${esc(c.message)}: ${c.items.map(i => esc((i.course ? i.course + ' ' : '') + i.title)).join(', ')}</li>`).join('') : '<li class="muted">No exam clashes or crunch windows found.</li>';
}

$('#items').addEventListener('input', e => {
  const tr = e.target.closest('tr'); if (!tr) return;
  const it = items.find(i => i.id === tr.dataset.id); const f = e.target.dataset.f;
  if (!it || !f) return;
  it[f] = f === 'keep' ? e.target.checked : e.target.value;
  if (f !== 'title' && f !== 'course' && f !== 'time') render(); else { $('#count').textContent = items.filter(i => i.keep).length + ' items'; }
});
$('#items').addEventListener('change', e => { if (e.target.dataset.f === 'title' || e.target.dataset.f === 'course') render(); });
$('#addRow').onclick = () => { items.push({ id: Math.random().toString(36).slice(2), date: $('#semStart').value, type: 'assignment', title: 'New item', course: '', keep: true, confidence: 'high', source: '(added by you)' }); render(); };
$('#onlyLow').onchange = render;
$('#semStart').onchange = () => { if (sources.length) reparseAll(); };
$('#clearBtn').onclick = () => { items = []; sources.length = 0; render(); status(''); };
$('#sampleBtn').onclick = async () => {
  const text = await (await fetch('samples/sample-syllabus.txt')).text();
  $('#semStart').value = '2027-01-12';
  const n = addText(text, 'BIO 210');
  status('Loaded the sample syllabus: ' + n + ' dated items.');
};
$('#parsePaste').onclick = () => {
  const t = $('#pasteText').value; if (!t.trim()) return;
  const n = addText(t, $('#courseName').value.trim() || guessCourse(t, 'Course'));
  status('Found ' + n + ' dated items in pasted text.');
};
const drop = $('#drop');
['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => handleFiles([...e.dataTransfer.files]));
$('#fileInput').onchange = e => handleFiles([...e.target.files]);

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
$('#icsBtn').onclick = () => download('syllabussync.ics', SSExport.toICS(items.filter(i => i.keep && i.date), { reminderDays: +$('#remind').value || 0 }), 'text/calendar');
$('#csvBtn').onclick = () => download('syllabussync.csv', SSExport.toCSV(items.filter(i => i.keep)), 'text/csv');
window.__ss = { get items() { return items; } };
status('Ready.');
