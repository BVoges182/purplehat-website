import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(new URL("../../package.json", import.meta.url));
const pdfParse = require("pdf-parse");
const which = process.argv[2];
const pageWanted = Number(process.argv[3] || 1);
const minY = Number(process.argv[4] || 0);
const maxY = Number(process.argv[5] || 900);

await pdfParse(readFileSync(new URL(`./blank/${which}.pdf`, import.meta.url)), {
  pagerender: async (pageData) => {
    const number = pageData.pageNumber || (pageData.pageIndex + 1);
    if (number !== pageWanted) return "";
    const content = await pageData.getTextContent();
    const rows = content.items
      .map((item) => ({
        x: Math.round(item.transform[4]),
        y: Math.round(item.transform[5]),
        text: String(item.str || "").replace(/\s+/g, " ").trim(),
      }))
      .filter((item) => item.text && item.y >= minY && item.y <= maxY)
      .sort((a, b) => b.y - a.y || a.x - b.x);
    for (const item of rows) {
      console.log(`${String(item.y).padStart(4)} ${String(item.x).padStart(4)} ${item.text}`);
    }
    return "";
  },
});
