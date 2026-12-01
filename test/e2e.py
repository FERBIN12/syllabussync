"""Headless end-to-end check of the SyllabusSync UI. Usage: python test/e2e.py URL [--shots DIR]"""
import sys, os, re, tempfile, pathlib
from playwright.sync_api import sync_playwright, expect

url = sys.argv[1]
shots = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
here = pathlib.Path(__file__).parent
fixture = here / 'fixtures' / 'chem-101-synthetic.pdf'
checks = []
def ok(name, cond):
    checks.append((name, bool(cond))); print(('PASS ' if cond else 'FAIL ') + name)

with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--mute-audio', '--lang=en-US'], env={**os.environ, 'LANG': 'en_US.UTF-8', 'LANGUAGE': 'en_US'})
    ctx = b.new_context(viewport={'width': 1350, 'height': 900}, accept_downloads=True, device_scale_factor=1, locale='en-US')
    pg = ctx.new_page()
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    if not fixture.exists():  # make our own synthetic PDF fixture with the browser's print-to-PDF
        pg.set_content('<pre style="font:13px monospace">CHEM 101 General Chemistry (synthetic test syllabus)\n\n'
                       'Quiz 1 on Friday, January 22\nLab 1 report due 1/27 at 11:59 pm\nMidterm Exam on February 18, 9:00 am\n'
                       'Spring Break: March 15-19, no classes\nFinal Exam: April 28</pre>')
        pg.pdf(path=str(fixture), format='Letter')
    pg.goto(url, wait_until='networkidle')
    expect(pg.locator('#status')).to_have_text('Ready.', timeout=20000)
    ok('page loads with no JS errors', not errors)
    if shots: pg.screenshot(path=f'{shots}/01-start.png')
    pg.click('#sampleBtn')
    expect(pg.locator('#items tbody tr').first).to_be_visible()
    n = pg.locator('#items tbody tr').count()
    ok(f'sample produces rows ({n})', n >= 15)
    ok('source sentence shown', 'Midterm Exam 1 on Thursday' in pg.inner_text('#items'))
    ok('low-confidence rows flagged', pg.locator('tr.low').count() >= 1)
    conf = pg.inner_text('#conflicts')
    ok('exam clash detected', 'Exam clash' in conf)
    ok('crunch week detected', 'Crunch week' in conf)
    if shots:
        pg.screenshot(path=f'{shots}/02-conflicts.png')
        pg.evaluate("document.querySelector('#reviewCard').scrollIntoView()")
        pg.screenshot(path=f'{shots}/03-review.png')
    # edit a row
    first = pg.locator('#items tbody tr').first
    first.locator('input[data-f=title]').fill('Edited title')
    first.locator('input[data-f=title]').dispatch_event('change')
    ok('edit persists in model', pg.evaluate("window.__ss.items.some(i => i.title === 'Edited title')"))
    # export ics with reminder
    pg.fill('#remind', '3')
    with pg.expect_download() as d:
        pg.click('#icsBtn')
    ics = open(d.value.path(), 'rb').read().decode()
    ok('ics has events + CRLF', ics.count('BEGIN:VEVENT') >= 15 and '\r\n' in ics and 'Edited title' in ics.replace('\r\n ', ''))
    ok('ics reminder 3 days', 'TRIGGER:-P3D' in ics)
    ok('ics all-day VALUE=DATE', 'DTSTART;VALUE=DATE:' in ics)
    with pg.expect_download() as d:
        pg.click('#csvBtn')
    ok('csv downloads', open(d.value.path()).read().startswith('course,date'))
    # PDF upload through pdf.js
    pg.click('#clearBtn')
    pg.set_input_files('#fileInput', str(fixture))
    expect(pg.locator('#status')).to_contain_text('Found', timeout=20000)
    txt = pg.inner_text('#items')
    rows = pg.locator('#items tbody tr').count()
    ok(f'PDF upload via pdf.js extracts items ({rows})', rows >= 4 and 'Midterm Exam' in txt)
    ok('course guessed from PDF text', 'CHEM 101' in pg.content())
    if shots:
        pg.screenshot(path=f'{shots}/04-pdf.png', full_page=False)
    ok('no JS errors at end', not errors)
    b.close()
failed = [c for c in checks if not c[1]]
print(f'{len(checks) - len(failed)}/{len(checks)} e2e checks passed')
sys.exit(1 if failed else 0)
