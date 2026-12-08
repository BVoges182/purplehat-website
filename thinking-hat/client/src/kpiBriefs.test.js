import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { briefFor, columnHeading, packFromReport, threeThings } from "./kpiBriefs.js";

const BOOK = "C:\\Users\\Ben\\Downloads\\PurpleHat Demo, LLC Dec 31 2026.xlsx";

test("trend columns are labelled Trend and the other headers stay", () => {
  assert.equal(columnHeading({ key: "movement", label: "FY2025 Trend" }), "Trend");
  assert.equal(columnHeading({ key: "movement", label: "Movement" }), "Trend");
  assert.equal(columnHeading({ key: "fy2026", label: "FY2026" }), "FY2026");
  assert.equal(columnHeading({ key: "fy2025", label: "Dec 2025" }), "Dec 2025");
  assert.equal(columnHeading({ key: "amount", label: "Amount" }), "Amount");
  assert.equal(columnHeading({ key: "share", label: "Share of total debt" }), "Share of total debt");
});

test("the December KPI Summary drives the briefs layout", async (t) => {
  if (!existsSync(BOOK)) {
    t.skip("the December workbook is not on this machine");
    return;
  }
  const { readFile } = await import("node:fs/promises");
  const { parseManagementWorkbook } = await import("../../server/src/parseManagementWorkbook.js");
  const parsed = await parseManagementWorkbook(await readFile(BOOK));
  const pack = packFromReport({
    entityName: parsed.entityName,
    kpis: parsed.kpis,
    sections: parsed.sections,
  });
  assert.equal(pack.kpis.sheet, "KPI Summary");
  assert.equal(pack.currency, "$");
  const profit = briefFor(pack, pack.kpis.sections[0]);
  assert.equal(profit.title, "Profitability - Where Every Sales Dollar Goes");
  assert.equal(profit.lede, "What happens to each $1 of sales in FY2026");
  assert.equal(profit.snapshot.figure, "$19,070");
  assert.deepEqual(profit.snapshot.rows.map(([label]) => label), ["Gross margin", "Operating expenses", "Net margin"]);
  assert.equal(profit.snapshot.rows[0][1], "35% (prior year 35%)");
  assert.equal(profit.rows[0].segments.find((part) => part.tone === "payroll").tone, "payroll");
  assert.equal(profit.caption.includes("share of that year's sales"), true);
  const cash = briefFor(pack, pack.kpis.sections[1]);
  assert.equal(cash.title, "For Every $1 You Owe");
  const funding = briefFor(pack, pack.kpis.sections[2]);
  assert.equal(funding.title, "Financial Leverage — Who Funded the Business?");
  const operating = briefFor(pack, pack.kpis.sections[3]);
  assert.equal(operating.title, "Operating Leverage — How Far Are Sales From Covering Costs?");
  const things = threeThings(pack.kpis.sections[0].commentary);
  assert.equal(things.length, 3);
  assert.equal(things[0].title.includes("profitable and improving"), true);
  const headers = pack.kpis.sections[0].blocks[0].columns.map(columnHeading);
  assert.deepEqual(headers, ["FY2026", "FY2025", "Trend"]);
});
