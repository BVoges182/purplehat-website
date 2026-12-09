import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import ExcelJS from "exceljs";
import { buildValuationView, formatValuation, valuationRow } from "../../client/src/valuationView.js";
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

async function withValuation(sheetName, lines) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await profitSheet("new"));
  const sheet = workbook.addWorksheet(sheetName);
  lines.forEach((line, index) => {
    const row = sheet.getRow(index + 1);
    line.forEach((value, column) => {
      if (value == null || value === "") return;
      const cell = row.getCell(column + 1);
      cell.value = value;
      if (column > 0 && typeof value === "number") cell.numFmt = '#,##0; (#,##0);"-"';
    });
  });
  return workbook;
}

test("a workbook without a valuation sheet still parses the other tabs", async () => {
  const parsed = await parseManagementWorkbook(await profitSheet("new"));
  assert.equal(parsed.valuation, null);
  assert.equal(parsed.kpis.sheet, "KPI S");
  assert.ok(labels(parsed, "Profit and loss").includes("Net income"));
  assert.equal(buildValuationView(parsed.valuation), null);
});

test("an empty Valuation sheet leaves the valuation empty", async () => {
  const workbook = await withValuation("Valuation", [
    ["1. Inputs and research ranges", "1. Inputs and research ranges"],
  ]);
  const parsed = await parseManagementWorkbook(await workbook.xlsx.writeBuffer());
  assert.equal(parsed.valuation, null);
  assert.ok(parsed.sections.length);
});

test("the Valuations sheet name is accepted and rows match by label", async () => {
  const workbook = await withValuation("Valuations", [
    ["10. Summary", "10. Summary"],
    ["Method", "Low value", "Base", "High value"],
    ["DCF, free cash flow", 23880, 35080, 62255],
    ["Suggested operating value", null, 79506],
  ]);
  const before = await parseManagementWorkbook(await workbook.xlsx.writeBuffer());
  assert.equal(before.valuation.sheet, "Valuations");
  assert.equal(valuationRow(before.valuation, "summary", "Suggested operating value").values.base, 79506);
  assert.equal(valuationRow(before.valuation, "summary", "Suggested operating value").address, "A4");

  workbook.getWorksheet("Valuations").insertRow(4, []);
  const shifted = await parseManagementWorkbook(await workbook.xlsx.writeBuffer());
  const suggested = valuationRow(shifted.valuation, "summary", "Suggested operating value");
  assert.equal(suggested.address, "A5");
  assert.equal(suggested.values.base, 79506);
  assert.equal(valuationRow(shifted.valuation, "summary", "DCF, free cash flow").values.low, 23880);
  assert.ok(labels(shifted, "Profit and loss").includes("Net income"));
});

test("the December 2026 Valuation sheet is shown as stored", async (t) => {
  if (!existsSync(NEW_BOOK)) {
    t.skip("local Purple Hat Demo workbook is not on this machine");
    return;
  }
  const { readFile } = await import("node:fs/promises");
  const parsed = await parseManagementWorkbook(await readFile(NEW_BOOK));
  const valuation = parsed.valuation;
  assert.equal(valuation.sheet, "Valuation");
  assert.equal(parsed.sections.some((section) => /valuation/i.test(section.title)), false);
  assert.equal(row(parsed, "Profit and loss", "Net income").values[3], 19070);
  assert.equal(parsed.kpis.sheet, "KPI Summary");

  const stored = {
    suggested: valuationRow(valuation, "summary", "Suggested operating value").values.base,
    equity: valuationRow(valuation, "summary", "Suggested equity value").values.base,
    spare: valuationRow(valuation, "summary", "Spare cash").values.base,
    rangeLow: valuationRow(valuation, "summary", "Full range, low").values.low,
    rangeHigh: valuationRow(valuation, "summary", "Full range, high").values.high,
    buffer: valuationRow(valuation, "summary", "Cash buffer").values.low,
    fcf: valuationRow(valuation, "fcf", "Free cash flow").values.low,
    growth: valuationRow(valuation, "capex", "Growth capex").values.low,
    maintenance: valuationRow(valuation, "capex", "Maintenance capex").values.low,
    sde: valuationRow(valuation, "earnings", "Seller's discretionary earnings").values.low,
    dcfBase: valuationRow(valuation, "dcf", "DCF value").values.base,
    dcfHigh: valuationRow(valuation, "dcf", "DCF value").values.high,
    ownerBase: valuationRow(valuation, "dcf-owner", "DCF value").values.base,
  };
  assert.equal(stored.suggested, 79506);
  assert.equal(stored.equity, 96223);
  assert.equal(stored.spare, 16717);
  assert.equal(stored.rangeLow, 23880);
  assert.equal(stored.rangeHigh, 125350);
  assert.equal(stored.buffer, 55253);
  assert.equal(stored.fcf, 5970);
  assert.equal(stored.growth, 0);
  assert.equal(stored.maintenance, 6000);
  assert.equal(stored.sde, 25070);
  assert.equal(stored.dcfBase, 35080.45454345904);
  assert.equal(stored.dcfHigh, 62255.263169013866);
  assert.equal(stored.ownerBase, stored.dcfBase);

  const view = buildValuationView(valuation);
  assert.equal(JSON.stringify(view).includes("\u2014"), false);
  for (const entry of view.audit) {
    const match = valuation.sections
      .find((section) => section.key === entry.section)
      .rows.find((item) => item.label === entry.label && item.values[entry.column] === entry.value);
    assert.ok(match, `${entry.section} ${entry.label} ${entry.column}`);
    assert.equal(entry.value, match.values[entry.column]);
  }

  const dcf = valuationRow(valuation, "summary", "DCF, free cash flow");
  const shown = view.methods.find((method) => method.name === "DCF, free cash flow");
  assert.equal(shown.base, formatValuation(dcf.values.base, dcf.formats.base, dcf.zeroDash.base));
  assert.equal(shown.base, "$35,080");
  assert.equal(shown.high, "$62,255");
  assert.equal(shown.low, "$23,880");
  assert.notEqual(shown.base, formatValuation(
    valuationRow(valuation, "football", "DCF, free cash flow").values.base,
    "money",
    false,
  ));
  assert.equal(view.suggested.text, "$79,506");
  assert.deepEqual(view.snapshot, [
    ["Full range", "$23,880 - $125,350"],
    ["Spare cash", "$16,717"],
    ["Equity value", "$96,223"],
    ["SDE", "$25,070"],
  ]);
  assert.equal(view.cash.bridge.find((item) => item.label === "Growth capex").amount, "-");
  assert.equal(view.cash.flow.find((item) => item.label === "Free cash flow").amount, "$5,970");
  assert.deepEqual(view.cash.scenarios[0].cells, ["25.0%", "20.0%", "15.0%"]);
  assert.deepEqual(view.multiples.stated.headers, ["3.00x", "4.00x", "5.00x"]);
  assert.deepEqual(view.multiples.research.headers, ["2.00x", "3.30x", "4.00x"]);
  const statedSde = view.multiples.stated.rows.find((item) => item.label === "SDE");
  assert.deepEqual(statedSde.cells, ["$75,210", "$100,280", "$125,350"]);
  assert.equal(statedSde.earnings, "$25,070");
  const researchNi = view.multiples.research.rows.find((item) => item.label === "Net income");
  assert.deepEqual(researchNi.cells, ["$38,140", "$62,931", "$76,280"]);
  assert.equal(view.multiples.build.filter((item) => item.label === "Depreciation").length, 2);
  assert.equal(view.multiples.build.find((item) => item.label === "Interest").amount, "-");
  assert.equal(view.scaleMax, 125350);
  assert.equal(view.markerAt, (79506 / 125350) * 100);
  assert.match(view.multiples.sources.map((item) => item.hrefs.join(" ")).join(" "), /feinternational\.com/);
  assert.equal(view.plain.length, 10);
});
