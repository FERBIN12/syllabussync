# SyllabusSync

**Every syllabus deadline in your calendar, checked against its source.** Drop your course syllabus PDFs, review every dated item next to the sentence it came from, get warned about exam clashes and crunch weeks, and export a `.ics` calendar. Runs fully in your browser: your files are never uploaded.

Live demo: https://ferbin12.github.io/syllabussync/ (click **Try a sample**)

![Conflicts and import](docs/img/02-conflicts.png)

## The problem

A student gets one syllabus per course, and the dates hide in tables, week ranges ("Week 5 (Oct 2-6)") and prose: the 8 public syllabi in our eval hold 154 dated items, about 19 each. Copying them into a calendar by hand is slow, a typo is silent, and the week where three things are due on the same Thursday is only noticed when it arrives.

## What it does

- **Reads PDFs locally** with pdf.js (or pasted text), rebuilding table rows from the text layout.
- **Extracts dated items**: assignments, quizzes, exams, labs, project milestones, no-class days and academic deadlines, with date, time if present, type and course.
- **Rule-based date parser** (no LLM, no server): `Oct 3`, `Sept. 15, 2026`, `Tuesday, October 3`, `3 October`, `10/03`, `8/26/24`, ISO dates, ranges like `Oct 2-6`, `Nov 25 - Dec 1`, `9/30 - 10/4`, relative `Week N` from the semester start you enter, and year roll-over for spring terms. It rejects `24/7`, `TI 83/84`, impossible dates and years far from the semester.
- **Editable review table**: every row shows the exact source line; rows guessed from a week range or table layout are flagged "check" with the reason. Edit, untick, or add rows.
- **Conflict detection**: two or more exams on the same day (across all loaded courses) and crunch windows (3+ graded items within 48 h).
- **Export**: `.ics` (RFC 5545: CRLF, 75-octet line folding, `DTSTART;VALUE=DATE` for all-day items, optional reminder N days before) and CSV.

![Review table](docs/img/03-review.png)

## Setup (3 commands)

It is a static site with no build step.

```bash
git clone https://github.com/FERBIN12/syllabussync && cd syllabussync
python3 -m http.server 8000        # then open http://localhost:8000
node --test test/*.test.js         # unit tests (Node 18+)
```

Optional: `npm install` (pdfjs-dist for the Node eval) and `python test/e2e.py http://localhost:8000/` (headless Playwright UI check).

## Evaluation

Numbers below come from real runs of `eval/run_eval.mjs`, which uses the same `lib/parser.js` and `lib/pdftext.js` as the app, with pdfjs-dist in Node.

- **Data**: 8 real public Fall 2024 syllabus PDFs from university websites (math, CS, ECE, business computing), listed with URLs in [eval/SOURCES.md](eval/SOURCES.md). The PDFs are not redistributed.
- **Labels**: `eval/labels/*.json`. **The labels were made by the AI agent (Claude Code) reading the extracted PDF text, and spot-checked**; they are not an independent human annotation. Labeled: assignment/HW due dates, quizzes, exams, labs, projects, no-class days, and student-facing academic deadlines (add/drop/withdraw, classes begin/end). Not labeled: lecture topics, instructor-only dates.
- **Split**: 4 dev syllabi (rules tuned on these) and 4 held-out syllabi (never looked at while tuning, scored once at the end).
- **Matching**: one-to-one; a prediction matches a label if its title contains the label key (for example `Quiz 3`) within 7 days, or it has the same date and type. Date-exact = matched items with exactly the labeled date.
- **Baseline**: every line containing a month name or m/d date becomes one item at the first date on that line.

| Split | System | Precision | Recall | Date-exact | Labels | Predictions |
|---|---|---|---|---|---|---|
| Dev (4 syllabi) | SyllabusSync | 0.849 | 0.952 | 0.962 | 83 | 93 |
| Dev (4 syllabi) | Naive baseline | 0.617 | 0.892 | 0.635 | 83 | 120 |
| **Held-out (4 syllabi)** | **SyllabusSync** | **0.711** | **0.831** | **0.966** | 71 | 83 |
| Held-out (4 syllabi) | Naive baseline | 0.523 | 0.648 | 0.674 | 71 | 88 |

With 8 syllabi and about 150 labeled items this is a small eval: treat the numbers as indicative, not as a benchmark.

### Failure cases (held-out, reported as found)

- **Unknown abbreviations**: one calculus syllabus lists quizzes as `Q1, W: 09/04`. The parser has no rule for a bare `Q1`, so all 11 quizzes were missed. This is most of the held-out recall loss.
- **Repeated dates**: syllabi that list the same exam twice (a summary bullet plus a calendar list) produce a duplicate row, which counts as a false positive.
- **Prose and policy lines**: "The questions on the final exam are all multiple-choice" next to a date becomes a spurious exam row, and instructor items like "Grades due by 5 PM" are extracted.
- **Multi-day holidays**: "Thanksgiving ... November 27-29" placed one line under a weekly row date was assigned the row date (Nov 25) instead.
- **Week-only items** (dev): an exam listed only under a week range gets the week's Monday, flagged "check".

## Tests

- `node --test test/*.test.js`: 20 unit tests for the date parser (formats, ranges, Week N, year roll-over, rejects), conflict detection, and the `.ics` exporter (CRLF, line folding including multibyte text, `VALUE=DATE` with exclusive `DTEND`, escaping, reminders) plus CSV quoting.
- `test/e2e.py`: headless Playwright check of the real UI: load, sample, flags, conflicts, inline edit, `.ics` and CSV download, and a real PDF upload through pdf.js (a synthetic PDF fixture we generate). 14/14 checks pass locally and on the live GitHub Pages URL.

## Limitations

- Rule-based: unusual abbreviations (`Q1`, `D3`), dates in images, or scanned PDFs without a text layer are not found. Always review the table before exporting.
- Table reconstruction from PDF text is heuristic; multi-line table cells can attach an item to the wrong row date (those rows are flagged "check").
- Times are exported as floating local time; time ranges keep only the start (events last 1 hour).
- English-language US-style syllabi only (month/day order).

## Credits

- [pdf.js](https://github.com/mozilla/pdf.js) by Mozilla, Apache-2.0, loaded from jsDelivr (`pdfjs-dist@4.10.38`) in the app and from npm for the eval.
- [Playwright](https://playwright.dev/) (Apache-2.0) for the end-to-end test and screenshots.
- Evaluation syllabi belong to their institutions and are linked, not copied. The "Try a sample" syllabus (`samples/sample-syllabus.txt`) is synthetic text written for this project.

## How it was built

All work was done during the event. Built during LaunchPad Hacks (Dec 2026) with Claude Code (an AI coding agent) directed by Ferbin.

## License

MIT, see [LICENSE](LICENSE).
