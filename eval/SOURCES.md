# Eval syllabi (public PDFs, not redistributed)

The PDFs are downloaded into `eval/syllabi/` (gitignored) and are not part of this repo. All are Fall 2024 syllabi posted publicly on university websites.

| id | split | course | URL |
|---|---|---|---|
| s1 | dev | MATH 241, Windward Community College | https://windward.hawaii.edu/wp-content/uploads/sites/3/syllabus/2024/Fall/Fall2024-MATH241-64199.pdf |
| s3 | dev | ECE 46300, Purdue | https://engineering.purdue.edu/~vshriva/courses/ece46300fa24/syllabus.pdf |
| s5 | dev | MATH 1314, UNT Dallas | https://www.untdallas.edu/hb2504/syllabi/math-1314-becksmith-fa24.pdf |
| s7 | dev | CSE 1322, Kennesaw State | https://www.kennesaw.edu/ccse/first-year-experience/old_syllabi/fall2024/cse1322_schedule_fall24.pdf |
| s2 | held-out | MA 262, Purdue | https://www.math.purdue.edu/academic/courses/semester/202510/ma26200/MA262--Fall-2024-SYLLABUS.pdf |
| s6 | held-out | MA 26500, Purdue | https://www.math.purdue.edu/~zhang500/MA265_FS2024/MA26500Groundrules_Fall_2024.pdf |
| s8 | held-out | BCIS 1305, Lamar State College Port Arthur | https://www2.lamarpa.edu/syllabus/MajAsgn/BCIS_1305_1H_202490_P00197789.pdf |
| s11 | held-out | MATH 2417, UT Dallas | https://dox.utdallas.edu/syl146658 |

To reproduce: download each URL to `eval/syllabi/<id>.pdf`, `npm install`, then `npm run eval:dev` and `npm run eval:heldout`.
