import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(new URL("../../package.json", import.meta.url));
const pdfParse = require("pdf-parse");
const which = process.argv[2];
const pageWanted = Number(process.argv[3] || 1);
const pages = [];
await pdfParse(readFileSync(new URL(`./blank/${which}.pdf`, import.meta.url)), {
  pagerender: async (pageData) => {
    const content = await pageData.getTextContent();
    const text = content.items.map((item) => item.str).join(" ").replace(/\s+/g, " ").trim();
    pages.push(text);
    return text;
  },
});
const index = Math.max(0, pageWanted - 1);
console.log(pages[index] || "");
console.log("---PAGE", pageWanted, "OF", pages.length);
