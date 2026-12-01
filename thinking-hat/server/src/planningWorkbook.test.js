import assert from "node:assert/strict";
import test from "node:test";
import ExcelJS from "exceljs";
import { cashMonthPack, cashWeekPack, variancePack } from "./planning.js";
import { PLANNING_FILES, buildBudgetWorkbook, buildMonthWorkbook, buildVarianceWorkbook, buildWeekWorkbook } from "./planningWorkbook.js";
import { renderBudgetReport, renderCashReport } from "./planningPdf.js";

async function openBook(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  return workbook;
}

function names(workbook) {
  return (workbook.definedNames.model || []).map((item) => item.name);
}

function pageCount(buffer) {
  const text = buffer.toString("latin1");
  const pages = text.match(/\/Type \/Page(?!s)/g) || [];
  return pages.length;
}

test("budget workbook is the formatted master", async () => {
  const budget = await openBook(buildBudgetWorkbook());
  const variance = await openBook(buildVarianceWorkbook());
  assert.deepEqual(budget.worksheets.map((sheet) => sheet.name), ["Budget"]);
  assert.equal(budget.getWorksheet("Budget").getCell("A1").value, "PurpleHat Demo, LLC");
  assert.equal(budget.getWorksheet("Budget").getCell("A2").value, "Budget versus Actual");
  assert.equal(budget.getWorksheet("Budget").getCell("D4").value, "fy2026-v2");
  const shipping = budget.getWorksheet("Budget").getCell("D12").value;
  assert.equal(shipping?.result ?? shipping, 4600);
  assert.equal(budget.getWorksheet("Budget").views[0].state, "frozen");
  assert.equal(budget.getWorksheet("Budget").views[0].ySplit, 7);
  for (const name of ["Budget2027v1", "Budget2027Q1RF", "Budget2026", "Actuals2026", "Drivers", "Versions", "Thresholds", "CommentaryInputs"]) {
    assert.ok(names(budget).includes(name), name);
  }
  assert.equal(variance.getWorksheet("Budget").getCell("D4").value, "fy2026-v2");
  assert.equal(PLANNING_FILES.budget, "PurpleHatDemo_Budget.xlsx");
  assert.equal(PLANNING_FILES.variance, "PurpleHatDemo_Budget.xlsx");
});

test("cash workbook is the formatted master", async () => {
  const week = await openBook(buildWeekWorkbook());
  const month = await openBook(buildMonthWorkbook());
  const sheet = week.getWorksheet("Cash flow forecast");
  assert.ok(sheet);
  assert.equal(sheet.getCell("A1").value, "PurpleHat Demo, LLC");
  assert.equal(sheet.getCell("A2").value, "Cash Flow Forecast");
  assert.equal(sheet.getCell("D201").value, 71970);
  assert.equal(sheet.views[0].state, "frozen");
  assert.equal(sheet.views[0].ySplit, 7);
  for (const name of ["OpeningCash", "MinimumCash", "WeeklyInputs", "MonthlyBridge", "ARInputs", "APInputs", "RisksInputs"]) {
    assert.ok(names(week).includes(name), name);
  }
  assert.equal(month.getWorksheet("Cash flow forecast").getCell("D201").value, 71970);
  assert.equal(PLANNING_FILES.week, "PurpleHatDemo_Cashflow.xlsx");
  assert.equal(PLANNING_FILES.month, "PurpleHatDemo_Cashflow.xlsx");
});

test("budget PDF follows the five-page report", async () => {
  const generated = new Date(2026, 10, 28);
  const buffer = await renderBudgetReport({
    generated,
    commentary: {
      status: "draft",
      paragraphs: [
        { heading: "Revenue", text: "Net revenue was $86,700 in the seeded draft." },
        { heading: "Gross margin", text: "Margin held." },
        { heading: "Operating costs", text: "Marketing was over budget." },
        { heading: "Result and recommendation", text: "Hold January ad spend." },
      ],
      lineReasons: { online_product_sales: "Post-Black Friday demand eased." },
    },
  });
  assert.equal(buffer.subarray(0, 5).toString(), "%PDF-");
  assert.equal(pageCount(buffer), 5);
  assert.match(buffer.toString("latin1"), /595\.28 841\.89/);
  assert.match(buffer.toString("latin1"), /841\.89 595\.28/);
  const variance = variancePack();
  const month = variance.month;
  assert.equal(month.kpis.netRevenue.actual, 86700);
  assert.equal(month.kpis.netIncome.actual, 7760);
  assert.equal(month.kpis.netIncome.budget, 11040);
  assert.equal(month.kpis.redLines.length, 1);
  assert.equal(month.kpis.redLines[0].key, "online_product_sales");
  assert.equal(variance.ytd.kpis.redLines.length, 0);
  assert.equal(variance.ytd.kpis.netRevenue.actual, 712800);
  assert.equal(variance.ytd.kpis.netIncome.actual, 19070);
  assert.equal(month.rows.find((row) => row.key === "online_product_sales").budget, 92000);
  assert.equal(PLANNING_FILES.budgetPdf, "PurpleHatDemo_Budget_report.pdf");
});

test("cash PDF follows the six-page forecast", async () => {
  const buffer = await renderCashReport({ generated: new Date(2026, 10, 28) });
  assert.equal(pageCount(buffer), 6);
  assert.match(buffer.toString("latin1"), /841\.89 595\.28/);
  const week = cashWeekPack();
  const base = week.positions.base;
  assert.equal(week.openingCash, 71970);
  assert.equal(base.weeks[12].closing, 58930);
  assert.equal(base.low.amount, 55550);
  assert.equal(base.low.week, 11);
  const monthly = cashMonthPack();
  assert.equal(monthly.closing[11], 68841);
  assert.equal(Math.min(...monthly.closing), 38092);
  assert.equal(monthly.tieOut.map((item) => item.weekForecast).join(","), "84050,78780,58930");
  assert.equal(PLANNING_FILES.cashPdf, "PurpleHatDemo_Cashflow_report.pdf");
});
