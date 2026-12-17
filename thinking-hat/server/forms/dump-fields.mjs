import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { PDFDocument, PDFName, PDFString, PDFHexString } from "pdf-lib";

const which = process.argv[2];
const src = new URL(`./blank/${which}.pdf`, import.meta.url);
const outDir = new URL("./maps/", import.meta.url);
mkdirSync(outDir, { recursive: true });
const pdf = await PDFDocument.load(readFileSync(src), { ignoreEncryption: true });
const form = pdf.getForm();
function textOf(value) {
  if (!value) return "";
  if (value instanceof PDFString || value instanceof PDFHexString) return value.decodeText();
  try { return String(value); } catch { return ""; }
}
const fields = form.getFields().map((field) => {
  const widget = field.acroField.getWidgets()[0];
  const rect = widget?.getRectangle?.() || null;
  const pageRef = widget?.P?.();
  let page = -1;
  if (pageRef) page = pdf.getPages().findIndex((item) => item.ref === pageRef);
  return {
    name: field.getName(),
    type: field.constructor.name.replace("PDF", ""),
    page,
    x: rect ? Math.round(rect.x) : null,
    y: rect ? Math.round(rect.y) : null,
    tooltip: textOf(field.acroField.dict.lookup(PDFName.of("TU"))),
  };
});
writeFileSync(new URL(`${which}_fields.json`, outDir), JSON.stringify({ file: which, pages: pdf.getPageCount(), count: fields.length, fields }, null, 2));
console.log(`${which} pages=${pdf.getPageCount()} fields=${fields.length} tooltips=${fields.filter((field) => field.tooltip).length}`);
