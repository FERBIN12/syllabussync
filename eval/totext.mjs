import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'node:fs'; import { createRequire } from 'node:module';
const { pdfToText } = createRequire(import.meta.url)('../lib/pdftext.js');
export async function fileToText(f) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(f)), verbosity: 0 }).promise;
  return pdfToText(doc);
}
if (import.meta.url === `file://${process.argv[1]}`) for (const f of process.argv.slice(2)) { const t = await fileToText(f); fs.writeFileSync(f.replace(/\.pdf$/, '.txt'), t); console.log(f, t.length); }
