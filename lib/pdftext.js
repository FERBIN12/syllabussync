// Turn a pdf.js document into plain text lines (shared by the browser app and the Node eval).
(function (root) {
  async function pdfToText(doc) {
    const out = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const rows = [];
      for (const it of tc.items) {
        if (!it.str || !it.transform) continue;
        const y = it.transform[5], x = it.transform[4];
        let row = rows.find(r => Math.abs(r.y - y) < 3);
        if (!row) { row = { y, parts: [] }; rows.push(row); }
        row.parts.push({ x, s: it.str, w: it.width || 0 });
      }
      rows.sort((a, b) => b.y - a.y);
      for (const r of rows) {
        r.parts.sort((a, b) => a.x - b.x);
        let line = '', end = null;
        for (const pt of r.parts) {
          if (end !== null && pt.x - end > 1.5 && !line.endsWith(' ') && !pt.s.startsWith(' ')) line += pt.x - end > 12 ? '  ' : ' ';
          line += pt.s; end = pt.x + pt.w;
        }
        line = line.replace(/\s+$/, '');
        if (line.trim()) out.push(line);
      }
    }
    return out.join('\n');
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { pdfToText };
  else root.SSPdf = { pdfToText };
})(typeof self !== 'undefined' ? self : this);
