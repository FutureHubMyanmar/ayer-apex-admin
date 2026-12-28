import { PDFDocument, StandardFonts, rgb, type PDFPage } from "pdf-lib";
import type { ListData } from "./list-export";
import { exportBrand, exportPrimaryRed, exportFont, exportLogo, exportSummary } from "./export-brand";

const ink = rgb(.13, .14, .17);

const white = rgb(1, 1, 1);
const latin = (s: string) => /^[ -~]*$/.test(s);

export async function listPdf({ title, headers, rows }: ListData) {
  const channel = (start: number) => parseInt(exportPrimaryRed.slice(start, start + 2), 16) / 255;
  const accent = rgb(channel(2), channel(4), channel(6));
  const doc = await PDFDocument.create();
  doc.setTitle(exportBrand + " - " + title);
  doc.setAuthor(exportBrand);
  const summary = exportSummary(rows.length);
  const image = await exportLogo();
  const logo = image ? await doc.embedJpg(image) : undefined;
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const family = exportFont + ', Arial, "Myanmar Text", sans-serif';
  await document.fonts.ready;
  // Use the browser's text shaping for Myanmar. Keep Latin text searchable.
  function width(text: string, size: number, strong = false) {
    if (latin(text)) return (strong ? bold : regular).widthOfTextAtSize(text, size);
    ctx.font = (strong ? "bold " : "") + size + "px " + family;
    return ctx.measureText(text).width;
  }
  let page: PDFPage;
  async function draw(text: string, x: number, y: number, size = 9, strong = false, color = ink) {
    if (!text) return;
    if (latin(text)) {
      page.drawText(text, { x, y, size, font: strong ? bold : regular, color });
      return;
    }
    const w = Math.ceil(width(text, size, strong)) + 4;
    canvas.width = w * 3;
    canvas.height = size * 6;
    ctx.scale(3, 3);
    ctx.font = (strong ? "bold " : "") + size + "px " + family;
    ctx.fillStyle = color === white ? "#fff" : "#22242b";
    ctx.fillText(text, 2, size * 1.3);
    const image = await doc.embedPng(canvas.toDataURL());
    page.drawImage(image, { x: x - 2, y: y - size * .7, width: w, height: size * 2 });
  }
  const weights = headers.map((h, i) => Math.min(190, rows.slice(0, 150).reduce(
    (n, row) => Math.max(n, width(String(row[i]).slice(0, 60), 9)), Math.max(55, width(h, 9, true)))));
  const sum = weights.reduce((a, b) => a + b, 0);
  const min = headers.map(h => Math.max(50, width(h, 9, true) + 12));
  const totalMin = min.reduce((a, b) => a + b, 0);
  const pageWidth = Math.max(842, totalMin + 130);
  const widths = weights.map((w, i) => min[i] + (pageWidth - 56 - totalMin) * w / sum);
  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  function wrap(value: string, limit: number) {
    const lines: string[] = [];
    for (const paragraph of value.split(/\r?\n/)) {
      let line = "";
      for (const word of paragraph.split(/\s+/)) {
        const candidate = line ? line + " " + word : word;
        if (width(candidate, 9) <= limit) { line = candidate; continue; }
        if (line) lines.push(line);
        line = "";
        for (const { segment } of segmenter.segment(word)) {
          if (line && width(line + segment, 9) > limit) { lines.push(line); line = ""; }
          line += segment;
        }
      }
      lines.push(line);
    }
    return lines;
  }
  let y = 0;
  async function newPage() {
    page = doc.addPage([pageWidth, 595]);
    if (logo) page.drawImage(logo, { x: 22, y: 546, width: 60, height: 40 });
    const left = logo ? 87 : 28;
    await draw(exportBrand, left, 571, 12, true, accent);
    await draw(title, left, 551, 16, true);
    const pageNumber = "Page " + doc.getPageCount();
    await draw(pageNumber, pageWidth - 28 - width(pageNumber, 10, true), 571, 10, true, accent);
    await draw(summary, pageWidth - 28 - width(summary, 9), 551);
    page.drawRectangle({ x: 28, y: 514, width: pageWidth - 56, height: 26, color: accent });
    let x = 34;
    for (const [i, header] of headers.entries()) {
      await draw(header, x, 524, 9, true, white);
      x += widths[i];
    }
    y = 514;
  }
  await newPage();
  for (const [index, row] of rows.entries()) {
    const cells = row.map((v, i) => wrap(String(v), widths[i] - 12));
    const count = Math.max(...cells.map(c => c.length));
    if (y - 30 < count * 16 + 10 && y < 514) await newPage();
    for (let offset = 0; offset < count;) {
      const lines = Math.min(count - offset, Math.floor((y - 40) / 16));
      const height = lines * 16 + 10;
      if (index % 2) page!.drawRectangle({ x: 28, y: y - height, width: pageWidth - 56, height, color: rgb(.97, .96, .97) });
      let x = 34;
      for (const [i, cell] of cells.entries()) {
        for (let j = 0; j < lines; j++) await draw(cell[offset + j] ?? "", x, y - 16 - j * 16);
        x += widths[i];
      }
      y -= height;
      offset += lines;
      if (offset < count) await newPage();
    }
  }
  return doc.save();
}
