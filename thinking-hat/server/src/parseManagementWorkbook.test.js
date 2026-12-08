import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import ExcelJS from "exceljs";
import { parseManagementWorkbook } from "./parseManagementWorkbook.js";

const NEW_BOOK = "C:\\Users\\Ben\\Downloads\\PurpleHat Demo, LLC Dec 31 2026.xlsx";
const OLD_BOOK = "C:\\Users\\Ben\\Documents\\Jobs\\PurpleHat Demo LLC\\PurpleHat Demo, LLC 31 Dec 2026.xlsx";

function labels(parsed, title) {
  const section = parsed.sections.find((item) => item.title === title);
  assert.ok(section, title);
  return section.rows.map((row) => row.label);
}

function row(parsed, title, label) {
  const section = parsed.sections.find((item) => item.title === title);
  return section.rows.find((item) => item.label === label);
}

async function profitSheet(layout) {
  const workbook = new ExcelJS.Workbook();
  const executive = workbook.addWorksheet("Executive Summary");
  executive.getCell("A1").value = "EXECUTIVE SUMMARY";
  executive.getCell("A2").value = "PurpleHat Demo, LLC";
  executive.getCell("A3").value = "For the month ended December 31, 2026";
  executive.getCell("B4").value = new Date(Date.UTC(2026, 11, 1));
  executive.getCell("B4").numFmt = "mmm yyyy";
  executive.getCell("C4").value = new Date(Date.UTC(2026, 10, 1));
  executive.getCell("C4").numFmt = "mmm yyyy";
  executive.getCell("D4").value = "Year to date";
  executive.getCell("B5").value = "$";
  executive.getCell("C5").value = "$";
  executive.getCell("D5").value = "$";
  executive.getCell("A7").value = "Income";
  executive.getCell("B7").value = 1;
  executive.getCell("C7").value = 1;
  executive.getCell("D7").value = 1;

  const profit = workbook.addWorksheet("Profit and Loss");
  profit.getCell("A1").value = "TRADING AND PROFIT AND LOSS ACCOUNT";
  profit.getCell("A2").value = "PurpleHat Demo, LLC";
  profit.getCell("A3").value = "For the month ended December 31, 2026";
  profit.getCell("D4").value = new Date(Date.UTC(2026, 11, 1));
  profit.getCell("D4").numFmt = "mmm yyyy";
  profit.getCell("E4").value = new Date(Date.UTC(2026, 10, 1));
  profit.getCell("E4").numFmt = "mmm yyyy";
  profit.getCell("D5").value = "$";
  profit.getCell("E5").value = "$";
  profit.getCell("A6").value = "Net revenue";
  profit.getCell("B7").value = "Online product sales";
  profit.getCell("D7").value = 100;
  profit.getCell("E7").value = 90;
  profit.getCell("B8").value = "Office and administration";
  profit.getCell("D8").value = 540;
  profit.getCell("E8").value = 680;
  if (layout === "new") {
    profit.getCell("B9").value = "Depreciation";
    profit.getCell("D9").value = 500;
    profit.getCell("E9").value = 500;
    profit.getCell("B10").value = "Total operating expenses";
    profit.getCell("B10").font = { bold: true };
    profit.getCell("D10").value = 22680;
    profit.getCell("D10").font = { bold: true };
    profit.getCell("A12").value = "Operating income (loss)";
    profit.getCell("A12").font = { bold: true };
    profit.getCell("D12").value = 7260;
    profit.getCell("A14").value = "Net income";
    profit.getCell("A14").font = { bold: true };
    profit.getCell("D14").value = 7260;
    profit.getCell("E14").value = 10050;
  } else {
    profit.getCell("B9").value = "Total operating expenses";
    profit.getCell("B9").font = { bold: true };
    profit.getCell("D9").value = 22180;
    profit.getCell("D9").font = { bold: true };
    profit.getCell("A11").value = "Operating income (loss)";
    profit.getCell("A11").font = { bold: true };
    profit.getCell("D11").value = 7760;
    profit.getCell("A13").value = "Net income";
    profit.getCell("A13").font = { bold: true };
    profit.getCell("D13").value = 7760;
    profit.getCell("E13").value = 10550;
  }

  const balance = workbook.addWorksheet("Balance Sheet");
  balance.getCell("A1").value = "BALANCE SHEET";
  balance.getCell("A2").value = "PurpleHat Demo, LLC";
  balance.getCell("D4").value = new Date(Date.UTC(2026, 11, 31));
  balance.getCell("D4").numFmt = "d mmm yyyy";
  balance.getCell("E4").value = new Date(Date.UTC(2026, 10, 30));
  balance.getCell("E4").numFmt = "d mmm yyyy";
  balance.getCell("D5").value = "$";
  balance.getCell("E5").value = "$";
  balance.getCell("B8").value = "Cash";
  balance.getCell("D8").value = 10;
  balance.getCell("E8").value = 9;

  const cash = workbook.addWorksheet("Statement of Cash Flows");
  cash.getCell("A1").value = "STATEMENT OF CASH FLOWS";
  cash.getCell("A2").value = "PurpleHat Demo, LLC";
  cash.getCell("D4").value = new Date(Date.UTC(2026, 11, 1));
  cash.getCell("D4").numFmt = "mmm yyyy";
  cash.getCell("E4").value = new Date(Date.UTC(2026, 10, 1));
  cash.getCell("E4").numFmt = "mmm yyyy";
  cash.getCell("D5").value = "$";
  cash.getCell("E5").value = "$";
  cash.getCell("B7").value = "Receipts from customers";
  cash.getCell("D7").value = 20;
  cash.getCell("E7").value = 18;

  const kpi = workbook.addWorksheet("KPI S");
  kpi.getCell("A1").value = "PurpleHat Demo, LLC";
  kpi.getCell("A2").value = "Summary";
  kpi.getCell("A3").value = "Key Summaries & Takeaways - Refer to the KPI tab for the full monthly breakdown, concerns and recommendations.";
  kpi.getCell("A7").value = "1.  Profitability";
  kpi.getCell("A7").font = { bold: true };
  kpi.getCell("A8").value = "Metric";
  kpi.getCell("B8").value = "FY2026";
  kpi.getCell("C8").value = "FY2025";
  kpi.getCell("D8").value = "FY2025 Trend";
  kpi.getCell("A9").value = "Total Revenue";
  kpi.getCell("B9").value = 694110;
  kpi.getCell("B9").numFmt = '#,##0;(#,##0);"-"';
  kpi.getCell("C9").value = 553480;
  kpi.getCell("A10").value = "Gross Profit Margin %";
  kpi.getCell("A10").font = { bold: true };
  kpi.getCell("B10").value = 0.3458817766636412;
  kpi.getCell("B10").numFmt = '0%;(0%);"-"';
  kpi.getCell("C10").value = 0.3465346534653465;
  kpi.getCell("D10").value = -0.0018840159134923859;
  kpi.getCell("D10").numFmt = '0%;(0%);"-"';
  kpi.getCell("A21").value = "The entity is profitable and improving. Net income was $19.1k (2.7% margin) in FY2026, up from $10.8k (1.9%) in FY2025. There are no other income or expense items, so EBIT and net income are the same.";
  kpi.mergeCells("A21:D21");
  kpi.getCell("A23").value = "5.  Accounting Processes and Procedures";
  kpi.getCell("A24").value = "The FY2026 figures agree to the audited financial statements, and the FY2025 figures agree to the FY2025 comparatives in the audited financial statements. No concerns noted.";

  return workbook.xlsx.writeBuffer();
}

test("profit and loss follows the depreciation row instead of a fixed net-income cell", async () => {
  const previous = await parseManagementWorkbook(await profitSheet("old"));
  const shifted = await parseManagementWorkbook(await profitSheet("new"));
  assert.equal(row(previous, "Profit and loss", "Net income").values[0], 7760);
  assert.equal(row(previous, "Profit and loss", "Depreciation"), undefined);
  assert.equal(row(shifted, "Profit and loss", "Depreciation").values[0], 500);
  assert.equal(row(shifted, "Profit and loss", "Total operating expenses").values[0], 22680);
  assert.equal(row(shifted, "Profit and loss", "Net income").values[0], 7260);
  assert.equal(row(shifted, "Profit and loss", "Net income").values[1], 10050);
  const names = labels(shifted, "Profit and loss");
  assert.ok(names.indexOf("Depreciation") === names.indexOf("Total operating expenses") - 1);
  assert.equal(names.at(-1), "Net income");
  assert.equal(names.includes(""), false);
});

test("the KPI S sheet is read as five areas when the workbook uses that name", async () => {
  const parsed = await parseManagementWorkbook(await profitSheet("new"));
  assert.equal(parsed.kpis.sheet, "KPI S");
  assert.equal(parsed.kpis.preface.includes("KPI tab"), true);
  assert.deepEqual(parsed.kpis.sections.map((section) => section.key), ["profitability", "accounting"]);
  const revenue = parsed.kpis.sections[0].blocks[0].rows[0];
  assert.equal(revenue.label, "Total Revenue");
  assert.equal(revenue.address, "A9");
  assert.equal(revenue.cells.fy2026, "B9");
  assert.equal(revenue.values.fy2026, 694110);
  assert.equal(revenue.formats.fy2026, "number");
  const margin = parsed.kpis.sections[0].blocks[0].rows[1];
  assert.equal(margin.emphasis, true);
  assert.equal(margin.formats.fy2026, "percent");
  assert.equal(margin.cells.movement, "D10");
  assert.match(parsed.kpis.sections[0].commentary, /profitable and improving/);
  assert.match(parsed.kpis.sections[1].commentary, /audited financial statements/);
  assert.equal(parsed.sections.some((section) => section.title === "KPI S" || section.title === "KPI Summary"), false);
});

test("the December 2026 export shifts only the profit-and-loss totals", async (t) => {
  if (!existsSync(NEW_BOOK) || !existsSync(OLD_BOOK)) {
    t.skip("local Purple Hat Demo workbooks are not on this machine");
    return;
  }
  const { readFile } = await import("node:fs/promises");
  const previous = await parseManagementWorkbook(await readFile(OLD_BOOK));
  const current = await parseManagementWorkbook(await readFile(NEW_BOOK));
  assert.equal(previous.kpis, null);
  assert.equal(current.kpis.sheet, "KPI Summary");
  assert.deepEqual(
    current.kpis.sections.map((section) => section.key),
    ["profitability", "cash", "financial-leverage", "operating-leverage", "accounting"],
  );

  const oldProfit = labels(previous, "Profit and loss");
  const newProfit = labels(current, "Profit and loss");
  const inserted = newProfit.filter((label) => !oldProfit.includes(label));
  assert.deepEqual(inserted, ["Depreciation"]);
  assert.equal(row(current, "Profit and loss", "Depreciation").values[0], 500);
  assert.equal(row(current, "Profit and loss", "Depreciation").values[3], 6000);
  assert.equal(row(current, "Profit and loss", "Net income").values[0], 7260);
  assert.equal(row(current, "Profit and loss", "Net income").values[3], 19070);
  assert.equal(row(previous, "Profit and loss", "Net income").values[0], 7760);

  const oldQuarter = labels(previous, "Profit and loss quarterly");
  const newQuarter = labels(current, "Profit and loss quarterly");
  assert.deepEqual(newQuarter.filter((label) => !oldQuarter.includes(label)), ["Depreciation"]);
  assert.equal(row(current, "Profit and loss quarterly", "Net income (loss)").values[0], 21870);
  assert.equal(newQuarter.includes(""), false);

  assert.deepEqual(labels(previous, "Balance sheet"), labels(current, "Balance sheet"));
  assert.deepEqual(row(current, "Balance sheet", "Accumulated depreciation").values, [-6000, -5500, -5000]);
  assert.deepEqual(row(previous, "Balance sheet", "Accumulated depreciation").values, [-6000, -6000, -6000]);
  assert.deepEqual(row(current, "Balance sheet", "Property and equipment, net").values, [36000, 36500, 37000]);
  const oldCash = labels(previous, "Statement of cash flows");
  const newCash = labels(current, "Statement of cash flows");
  assert.deepEqual(oldCash.filter((label) => label !== "Net cash from investing activities"), newCash.filter((label) => label !== "Net cash from investing activities"));
  assert.equal(newCash.includes("Net cash from investing activities"), true);
  assert.equal(row(current, "Statement of cash flows", "Net cash from investing activities").values[3], -6000);
  assert.deepEqual(
    labels(previous, "Aged Receivable Summary"),
    labels(current, "Aged Receivable Summary"),
  );
  assert.deepEqual(
    labels(previous, "Aged Payable Summary"),
    labels(current, "Aged Payable Summary"),
  );

  const cash = current.kpis.sections.find((section) => section.key === "cash");
  assert.equal(cash.blocks.length, 1);
  const runway = cash.blocks[0].rows.find((item) => item.label === "Cash runway (months)");
  assert.equal(runway.values.fy2026, "N/A - profitable");
  assert.equal(runway.formats.fy2026, "text");
  assert.equal(runway.cells.fy2026, "B29");
  const dso = cash.blocks[0].rows.find((item) => item.label.startsWith("DSO"));
  assert.equal(dso.cells.fy2026, "B30");
  const ratio = cash.blocks[0].rows.find((item) => item.label === "Current ratio");
  assert.equal(ratio.cells.fy2026, "B26");
  assert.equal(ratio.formats.fy2026, "multiple");
  const leverage = current.kpis.sections.find((section) => section.key === "financial-leverage");
  assert.equal(leverage.blocks.length, 2);
  const ownerShare = leverage.blocks[1].rows.find((item) => item.label === "Owner debt % of total debt");
  assert.equal(ownerShare.values.fy2026, null);
  assert.match(current.kpis.sections[0].commentary, /Key Concern/);
  assert.match(current.kpis.sections[4].commentary, /US GAAP/);
});
