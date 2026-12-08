import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseManagementWorkbook } from "../server/src/parseManagementWorkbook.js";

const source = process.argv[2];
if (!source) {
  console.error("Usage: node thinking-hat/scripts/build-kpi-mockups.mjs <workbook.xlsx>");
  process.exit(1);
}

const parsed = await parseManagementWorkbook(await readFile(source));
const take = (title) => parsed.sections.find((section) => section.title === title) || null;
const pack = {
  generatedFrom: path.basename(source),
  entity: parsed.entityName || parsed.kpis?.entity || "",
  period: take("Executive summary")?.note || "",
  currency: (take("Profit and loss")?.units || []).find(Boolean) || "$",
  kpis: parsed.kpis,
  profit: take("Profit and loss"),
  balance: take("Balance sheet"),
  cashFlow: take("Statement of cash flows"),
};
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../docs/kpi-mockups");
await mkdir(dir, { recursive: true });
const file = path.join(dir, "kpi-data.js");
await writeFile(file, `/* Generated from the management workbook. Run thinking-hat/scripts/build-kpi-mockups.mjs to refresh. */\nwindow.KPI_PACK = ${JSON.stringify(pack)};\n`);
console.log(`Wrote ${file}`);
