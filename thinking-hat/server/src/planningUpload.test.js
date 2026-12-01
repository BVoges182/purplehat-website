import assert from "node:assert/strict";
import test from "node:test";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { buildBlankBudgetWorkbook, buildBlankCashWorkbook, buildBudgetWorkbook, buildWeekWorkbook } from "./planningWorkbook.js";
import { commitPlanningVersion, parseBudgetWorkbook, parseCashWorkbook } from "./planningUpload.js";
import { renderBudgetReport, renderCashReport } from "./planningPdf.js";

const MONTHS = ["2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06", "2027-07", "2027-08", "2027-09", "2027-10", "2027-11", "2027-12"];
const LINES = [
  "online_product_sales", "shipping_income", "returns_and_refunds", "product_purchases",
  "fulfilment_and_courier", "payment_processing_fees", "packaging", "marketing", "software",
  "wages", "warehouse_rent", "insurance", "office", "income_tax_expense",
];

function snapshot(store) {
  return JSON.stringify(store);
}

async function workbookBuffer(fill) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Budget");
  sheet.getCell("C4").value = "Budget version";
  sheet.getCell("D4").value = "fy2027-upload";
  sheet.getCell("A5").value = "Report month end";
  sheet.getCell("B5").value = new Date(2026, 11, 31);
  sheet.getCell("A8").value = "FY2027 BUDGET v1";
  sheet.getCell("A9").value = "line_key";
  sheet.getCell("B9").value = "label";
  sheet.getCell("C9").value = "row_type";
  MONTHS.forEach((month, index) => {
    sheet.getCell(9, 4 + index).value = month;
  });
  LINES.forEach((key, index) => {
    const row = 10 + index;
    sheet.getCell(row, 1).value = key;
    sheet.getCell(row, 2).value = key;
    sheet.getCell(row, 3).value = "input";
    MONTHS.forEach((month, column) => {
      const amount = key === "returns_and_refunds" ? -100 : 100;
      sheet.getCell(row, 4 + column).value = amount;
    });
  });
  fill(sheet);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

test("the budget master parses to the December and FY2026 control totals", async () => {
  const parsed = await parseBudgetWorkbook(buildBudgetWorkbook());
  assert.equal(parsed.ok, true, parsed.errors.join("\n"));
  assert.equal(parsed.preview.actualsSaved, false);
  assert.equal(parsed.payload.actuals, undefined);
  assert.equal(parsed.preview.totals.monthNetRevenue, 86700);
  assert.equal(parsed.preview.totals.monthNetIncome, 7760);
  assert.equal(parsed.preview.totals.monthBudgetNetIncome, 11040);
  assert.equal(parsed.preview.totals.fyNetRevenue, 712800);
  assert.equal(parsed.preview.totals.fyNetIncome, 19070);
});

test("the cash master parses to the 13-week and monthly control totals", async () => {
  const parsed = await parseCashWorkbook(buildWeekWorkbook());
  assert.equal(parsed.ok, true, parsed.errors.join("\n"));
  assert.equal(parsed.preview.actualsSaved, false);
  assert.equal(parsed.preview.totals.openingCash, 71970);
  assert.equal(parsed.preview.totals.week13Closing, 58930);
  assert.equal(parsed.preview.totals.baseLow, 55550);
  assert.equal(parsed.preview.totals.downsideLow, 39139);
  assert.equal(parsed.preview.totals.upsideLow, 61156);
  assert.equal(parsed.preview.totals.monthlyLow, 38092);
  assert.equal(parsed.preview.totals.monthlyLowPeriod, "2027-10");
  assert.equal(parsed.preview.totals.decemberClosing, 68841);
});

test("a downloaded workbook uploads to the same figures", async () => {
  const budgetFile = buildBudgetWorkbook();
  const budget = await parseBudgetWorkbook(budgetFile);
  const budgetAgain = await parseBudgetWorkbook(Buffer.from(budgetFile));
  assert.equal(budget.ok && budgetAgain.ok, true);
  assert.deepEqual(budgetAgain.preview.totals, budget.preview.totals);
  assert.deepEqual(budgetAgain.figures, budget.figures);

  const cashFile = buildWeekWorkbook();
  const cash = await parseCashWorkbook(cashFile);
  const cashAgain = await parseCashWorkbook(Buffer.from(cashFile));
  assert.equal(cash.ok && cashAgain.ok, true);
  assert.deepEqual(cashAgain.preview.totals, cash.preview.totals);
  assert.deepEqual(cashAgain.figures, cash.figures);
});

test("an unknown line, a missing month, and text in a number cell are rejected", async () => {
  const store = [{ name: "fy2027-v1", figures: { kept: true } }];
  const before = snapshot(store);

  const unknown = await parseBudgetWorkbook(await workbookBuffer((sheet) => {
    sheet.getCell("A24").value = "not_a_real_line";
    sheet.getCell("B24").value = "Not a real line";
    sheet.getCell("C24").value = "input";
    MONTHS.forEach((_, index) => { sheet.getCell(24, 4 + index).value = 1; });
  }));
  assert.equal(unknown.ok, false);
  assert.match(unknown.errors.join("\n"), /Row 24: unknown line_key "not_a_real_line"/);

  const missing = await parseBudgetWorkbook(await workbookBuffer((sheet) => {
    sheet.getCell("H10").value = null;
  }));
  assert.equal(missing.ok, false);
  assert.match(missing.errors.join("\n"), /Row 10, 2027-05: amount is missing/);

  const text = await parseBudgetWorkbook(await workbookBuffer((sheet) => {
    sheet.getCell("I10").value = "abc";
  }));
  assert.equal(text.ok, false);
  assert.match(text.errors.join("\n"), /Row 10, 2027-06: enter a number, not text/);

  for (const parsed of [unknown, missing, text]) {
    const result = commitPlanningVersion({ parsed, versionName: "fy2027-v1", existing: store });
    assert.equal(result.ok, false);
    assert.equal(result.changed, false);
  }
  assert.equal(snapshot(store), before);
});

test("blank templates keep the layout and clear the yellow inputs", async () => {
  const budget = new ExcelJS.Workbook();
  await budget.xlsx.load(await buildBlankBudgetWorkbook());
  const sheet = budget.getWorksheet("Budget");
  assert.equal(sheet.getCell("A1").value, "PurpleHat Demo, LLC");
  assert.equal(sheet.getCell("D4").value, null);
  assert.equal(sheet.getCell("A2").value, "Budget versus Actual");
  const formula = sheet.getCell("D11").value;
  assert.ok(formula && (formula.formula || formula.sharedFormula || formula.result != null));

  const cash = new ExcelJS.Workbook();
  await cash.xlsx.load(await buildBlankCashWorkbook());
  const cashSheet = cash.getWorksheet("Cash flow forecast");
  assert.equal(cashSheet.getCell("A1").value, "PurpleHat Demo, LLC");
  assert.equal(cashSheet.getCell("D201").value, null);
});

test("planning PDFs do not draw a line key", async () => {
  const seen = [];
  const original = PDFDocument.prototype.text;
  PDFDocument.prototype.text = function draw(text, ...rest) {
    seen.push(String(text));
    return original.call(this, text, ...rest);
  };
  try {
    const budget = await renderBudgetReport({ generated: new Date(2026, 10, 28) });
    const cash = await renderCashReport({ generated: new Date(2026, 10, 28) });
    assert.equal(budget.subarray(0, 5).toString(), "%PDF-");
    assert.equal(cash.subarray(0, 5).toString(), "%PDF-");
    const drawn = seen.join("\n");
    assert.equal(/line_key/i.test(drawn), false);
    assert.equal(/real demo data/i.test(drawn), false);
    assert.equal(/illustrative/i.test(drawn), false);
    assert.equal(/unaudited/i.test(drawn), false);
    assert.ok(seen.includes("of 13 account lines"));
    assert.ok(seen.includes("Online product sales"));
    assert.ok(seen.includes("Purple Hat"));
  } finally {
    PDFDocument.prototype.text = original;
  }
});
