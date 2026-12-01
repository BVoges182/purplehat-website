import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";
import { PDFDocument } from "pdf-lib";
import {
  calcBar,
  coverageRatio,
  figuresFromPacks,
  marginChange,
  proposeAnswers,
  reviewMeta,
  roundTo,
  runwayMonths,
  stressTest,
  trailingMargin,
} from "../../client/src/drakeCheckMath.js";
import { makeFormulaEvaluator, parseDrakeCheckFiles } from "./drakeCheckParse.js";

const fixtureDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "drake-check");
const hashes = {
  "purple-hat-demo-afs-2026.xlsx": "330cf00c9e71a1b0de214a62d8c1de7ed307805b01fea1f3b87af649bceeeb30",
  "purple-hat-demo-afs-2026.pdf": "f745b157f6169c2d1c92afa6d8b79c7d7695efb38fc624d6b135a523ffe74679",
  "thinking-hat-management-report-dec-2026.pdf": "9a0b16b5d877bdf553212db224434a0c8fd74b0cf4aae1ea2c866d5f0d0e41de",
};
const bytes = {
  "purple-hat-demo-afs-2026.xlsx": 73913,
  "purple-hat-demo-afs-2026.pdf": 69682,
  "thinking-hat-management-report-dec-2026.pdf": 907143,
};

function load(name) {
  const file = path.join(fixtureDir, name);
  const buffer = fs.readFileSync(file);
  assert.equal(buffer.length, bytes[name]);
  assert.equal(createHash("sha256").update(buffer).digest("hex"), hashes[name]);
  return { originalname: name, buffer };
}

function close(actual, expected) {
  assert.equal(roundTo(actual, 4), expected);
}

function expectBar(figures, id, metric, bucket, formula) {
  const bar = calcBar(id, figures);
  assert.deepEqual(
    { metric: bar.metric, bucket: bar.bucket, formula: bar.formula, missing: bar.missing },
    { metric, bucket, formula, missing: false },
  );
}

const PROPOSED = ["q2", "q3", "q4", "q5", "q6", "q8", "q9", "q11", "q12", "q13"];
const REMAINING = [1, 7, 10, 14, 15, 16, 17, 18];

function line(label, values, kind = "line") {
  return { kind, label, values };
}

function demoPacks() {
  return [
    {
      month: "2026-12",
      entityName: "PurpleHat Demo, LLC",
      origin: "user",
      sections: [
        {
          title: "Balance sheet",
          columns: ["31 Dec 2026", "30 Nov 2026", "31 Oct 2026"],
          rows: [
            line("Cash", [71970, 58210, 59160]),
            line("Accounts receivable", [12500, 14200, 10800]),
            line("Inventory", [54000, 61000, 52000]),
            line("Total assets", [174470, 169410, 157960], "total"),
            line("Accounts payable", [8400, 9600, 7200]),
            line("Sales tax payable", [1800, 1800, 1800]),
            line("Long-term liabilities", [0, 0, 0]),
            line("Total liabilities", [10200, 11400, 9000], "total"),
            line("Net income", [19070, 11310, 760]),
            line("Member drawings", [-18000, -16500, -15000], "total"),
          ],
        },
        {
          title: "Profit and loss",
          columns: ["Dec 2026", "Nov 2026", "Oct 2026", "Year to date"],
          rows: [
            line("Total net revenue", [86700, 98700, 74600, 712800], "total"),
            line("Total cost of goods sold", [56760, 64680, 48840, 466470], "total"),
            line("Wages", [11000, 11000, 9800, 113700]),
            line("Software and platform fees", [990, 990, 990, 11380]),
            line("Warehouse rent", [2200, 2200, 2200, 26400]),
            line("Insurance", [450, 0, 0, 1800]),
            line("Office and administration", [540, 680, 510, 5080]),
            line("Total operating expenses", [22180, 23470, 20700, 227260], "total"),
            line("Net income", [7760, 10550, 5060, 19070], "total"),
          ],
        },
        {
          title: "Profit and loss quarterly",
          columns: ["Q4", "Q3", "Q2", "Q1"],
          rows: [
            line("Total net revenue", [260000, 170500, 155400, 126900], "total"),
            line("Net income (loss)", [23370, 1690, -1000, -4990], "total"),
          ],
        },
        {
          title: "Aged Receivable Summary",
          columns: ["Current", "30 days", "60 days", "90 days", "Total"],
          rows: [line("Total", [10600, 1700, 200, 0, 12500], "total")],
        },
      ],
    },
  ];
}

test("Excel AFS fixture evaluates formulas and ignores the Note column", async () => {
  const parsed = await parseDrakeCheckFiles([load("purple-hat-demo-afs-2026.xlsx")]);
  const file = parsed.files[0];
  assert.equal(file.detected, "annual_financial_statements_xlsx");
  assert.equal(file.entity, "Purple Hat Demo LLC");
  assert.equal(file.raw.cash2026, 71970);
  assert.notEqual(file.raw.cash2026, 2);
  assert.equal(parsed.figures.cash, 71970);
  assert.deepEqual(file.evaluatorProof, { balanceSheetC9: 71970, workingsE86: 71970 });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(load("purple-hat-demo-afs-2026.xlsx").buffer);
  const evaluator = makeFormulaEvaluator(workbook);
  assert.equal(evaluator.cellValue("Balance Sheets", "C9"), evaluator.cellValue("Workings & Reconciliations", "E86"));
  assert.equal(file.raw.cash2025, 84000);
  assert.equal(file.raw.ar2026, 12500);
  assert.equal(file.raw.inventory2026, 54000);
  assert.equal(file.raw.totalCurrentAssets2026, 138470);
  assert.equal(file.raw.ppe2026, 36000);
  assert.equal(file.raw.totalAssets2026, 174470);
  assert.equal(file.raw.totalAssets2025, 172000);
  assert.equal(file.raw.ap2026, 8400);
  assert.equal(file.raw.salesTax2026, 1800);
  assert.equal(file.raw.totalCurrentLiabilities2026, 10200);
  assert.equal(file.raw.totalLiabilities2026, 10200);
  assert.equal(file.raw.totalLiabilities2025, 8800);
  assert.equal(file.raw.netRevenue2026, 694110);
  assert.equal(file.raw.netRevenue2025, 553480);
  assert.equal(file.raw.cogs2026, 454030);
  assert.equal(file.raw.opex2026, 221010);
  assert.equal(file.raw.depreciation2026, 6000);
  assert.equal(file.raw.depreciation2025, 0);
  assert.equal(file.raw.netIncome2026, 19070);
  assert.equal(file.raw.netIncome2025, 10790);
  assert.equal(file.raw.drawings2026, 18000);
  assert.equal(file.raw.arOver90, 0);
  assert.equal(parsed.figures.monthlyRevenue, 57842.5);
  assert.equal(parsed.figures.opex, 17917.5);
  close(parsed.figures.rent + parsed.figures.salariedStaff + parsed.figures.software + parsed.figures.insurance + parsed.figures.office, 12400.8333);
});

test("PDF AFS fixture matches the Excel AFS figures", async () => {
  const excel = await parseDrakeCheckFiles([load("purple-hat-demo-afs-2026.xlsx")]);
  const pdf = await parseDrakeCheckFiles([load("purple-hat-demo-afs-2026.pdf")]);
  assert.equal(pdf.files[0].detected, "annual_financial_statements_pdf");
  assert.equal(pdf.files[0].entity, "Purple Hat Demo LLC");
  assert.deepEqual(pdf.files[0].raw, excel.files[0].raw);
  const keys = ["cash", "accountsReceivable", "inventory", "accountsPayable", "otherCurrentLiabilities", "shortTermLoans", "loansPayable", "creditCards", "totalAssets", "monthlyRevenue", "cogs", "opex", "rent", "salariedStaff", "software", "insurance", "office", "trailingRevenue", "trailingProfit", "depreciation", "interest", "tax", "priorRevenue", "priorProfit", "currentRevenue", "currentProfit", "drawings", "profitForDrawings", "arOver90"];
  const pick = (figures) => Object.fromEntries(keys.map((key) => [key, figures[key]]));
  assert.deepEqual(pick(pdf.figures), pick(excel.figures));
});

test("management report PDF reads monthly, year-to-date, quarterly, and aging columns", async () => {
  const parsed = await parseDrakeCheckFiles([load("thinking-hat-management-report-dec-2026.pdf")]);
  const file = parsed.files[0];
  assert.equal(file.detected, "management_report_pdf");
  assert.equal(file.entity, "PurpleHat Demo, LLC");
  assert.equal(file.periodLabel, "Dec 2026");
  assert.deepEqual(file.cashAtBeginning, [58210, 59160, 60300, 90000]);
  assert.equal(parsed.figures.cash, 71970);
  assert.equal(parsed.figures.accountsReceivable, 12500);
  assert.equal(parsed.figures.inventory, 54000);
  assert.equal(parsed.figures.totalAssets, 174470);
  assert.equal(parsed.figures.accountsPayable, 8400);
  assert.equal(parsed.figures.otherCurrentLiabilities, 1800);
  assert.equal(parsed.figures.monthlyRevenue, 86700);
  assert.equal(parsed.figures.cogs, 56760);
  assert.equal(parsed.figures.opex, 22180);
  assert.equal(parsed.figures.trailingRevenue, 712800);
  assert.equal(parsed.figures.trailingProfit, 19070);
  assert.equal(parsed.figures.priorRevenue, 170500);
  assert.equal(parsed.figures.priorProfit, 1690);
  assert.equal(parsed.figures.currentRevenue, 260000);
  assert.equal(parsed.figures.currentProfit, 23370);
  assert.equal(parsed.figures.drawings, 18000);
  assert.equal(parsed.figures.profitForDrawings, 19070);
  assert.equal(parsed.figures.arOver90, 0);
  assert.notEqual(parsed.figures.arOver90, 1900);
  assert.deepEqual(file.quarterly.columns.map((name) => name.toUpperCase()), ["Q4", "Q3", "Q2", "Q1"]);
  close(coverageRatio(parsed.figures), 13.5755);
  close(trailingMargin(parsed.figures) * 100, 2.6754);
  const change = marginChange(parsed.figures);
  close(change.prior * 100, 0.9912);
  close(change.current * 100, 8.9885);
  close(change.points, 7.9973);
  close(runwayMonths(parsed.figures.cash, parsed.figures.cogs + parsed.figures.opex), 0.9117);
  const stress = stressTest(parsed.figures);
  close(stress.grossMargin * 100, 34.5329);
  assert.equal(stress.droppedRevenue, 69360);
  assert.equal(stress.newGrossProfit, 23952);
  assert.equal(stress.modelledProfit, 1772);
});

test("a small CSV proposes the management-report answers except quarterly and aging", async () => {
  const csv = [
    "Line item,DEC 2026,YEAR TO DATE",
    "Cash,\"71,970\",",
    "Accounts receivable,\"12,500\",",
    "Inventory,\"54,000\",",
    "Total assets,\"174,470\",",
    "Accounts payable,\"8,400\",",
    "Sales tax payable,\"1,800\",",
    "Total net revenue,\"86,700\",\"712,800\"",
    "Total cost of goods sold,\"56,760\",\"466,470\"",
    "Total operating expenses,\"22,180\",\"227,260\"",
    "Net income,\"7,760\",\"19,070\"",
    "Member drawings,\"(1,500)\",\"(18,000)\"",
    "Warehouse rent,\"2,200\",",
    "Wages,\"11,000\",",
    "Software and platform fees,990,",
    "Insurance,450,",
    "Office and administration,540,",
  ].join("\n");
  const parsed = await parseDrakeCheckFiles([{ originalname: "december.csv", buffer: Buffer.from(csv) }]);
  assert.equal(parsed.files[0].detected, "simple_table");
  assert.equal(parsed.figures.monthlyRevenue, 86700);
  assert.equal(parsed.figures.trailingRevenue, 712800);
  assert.equal(parsed.figures.drawings, 18000);
  assert.equal(parsed.figures.arOver90, null);
  assert.equal(parsed.figures.priorRevenue, null);
  assert.equal(parsed.proposals.q9, undefined);
  assert.equal(parsed.proposals.q12, undefined);
  assert.equal(parsed.proposals.q1, undefined);
  assert.equal(parsed.proposedCount, 8);
  assert.deepEqual(Object.keys(parsed.proposals), ["q2", "q3", "q4", "q5", "q6", "q8", "q11", "q13"]);
});

test("the three documents and Purple Hat pre-fill propose 10 answers and the calc-bar strings", async () => {
  const excel = await parseDrakeCheckFiles([load("purple-hat-demo-afs-2026.xlsx")]);
  const pdf = await parseDrakeCheckFiles([load("purple-hat-demo-afs-2026.pdf")]);
  const report = await parseDrakeCheckFiles([load("thinking-hat-management-report-dec-2026.pdf")]);
  const prefill = figuresFromPacks(demoPacks());
  for (const parsed of [excel, pdf, report]) {
    assert.equal(parsed.proposedCount, 10);
    assert.deepEqual(Object.keys(parsed.proposals), PROPOSED);
    assert.deepEqual(parsed.remainingQuestions, REMAINING);
    assert.equal(parsed.proposals.q1, undefined);
  }
  const meta = reviewMeta(prefill);
  assert.equal(meta.proposedCount, 10);
  assert.deepEqual(Object.keys(meta.proposals), PROPOSED);
  assert.deepEqual(meta.remainingQuestions, REMAINING);
  assert.equal(meta.proposals.q1, undefined);
  assert.equal(proposeAnswers(prefill).q1, undefined);

  const same = [
    ["q2", "13.6×", "3 times or more", "$138,470 ÷ $10,200"],
    ["q3", "5.8%", "Under 15%", "$10,200 ÷ $174,470"],
    ["q4", "$0 debt", "No debt", "Loans $0 + credit cards $0"],
    ["q12", "0.0%", "None, or customers pay upfront", "$0 ÷ $12,500"],
    ["q13", "94.4%", "About equal to profit", "$18,000 ÷ $19,070"],
  ];
  for (const figures of [excel.figures, pdf.figures, report.figures, prefill]) {
    for (const [id, metric, bucket, formula] of same) expectBar(figures, id, metric, bucket, formula);
  }
  for (const figures of [report.figures, prefill]) {
    expectBar(figures, "q5", "19.2%", "15% to 30%", "$15,180 ÷ $78,940");
    expectBar(figures, "q6", "+$1,772", "Still profitable, but thin", "$23,952 \u2212 $22,180");
    expectBar(figures, "q11", "0.9 months", "1 month or less", "$71,970 ÷ $78,940");
  }
  expectBar(report.figures, "q8", "2.7%", "0% to 5%", "$19,070 ÷ $712,800");
  expectBar(report.figures, "q9", "+8.0 pts", "Up meaningfully", "9.0% \u2212 1.0%");
  expectBar(prefill, "q8", "5.8%", "5% to 10%", "$25,060 ÷ $430,500");
  expectBar(prefill, "q9", "+8.0 pts", "Up meaningfully", "9.0% \u2212 1.0%");
  for (const figures of [excel.figures, pdf.figures]) {
    expectBar(figures, "q5", "22.2%", "15% to 30%", "$12,401 ÷ $55,753");
    expectBar(figures, "q6", "\u2212$1,912", "A small loss", "$16,005 \u2212 $17,918");
    expectBar(figures, "q8", "3.6%", "0% to 5%", "$25,070 ÷ $694,110");
    expectBar(figures, "q9", "+0.8 pts", "About the same", "2.7% \u2212 1.9%");
    expectBar(figures, "q11", "1.3 months", "1 to 3 months", "$71,970 ÷ $55,753");
    const stress = stressTest(figures);
    close(stress.grossMargin * 100, 34.5882);
    assert.equal(stress.droppedRevenue, 46274);
    close(stress.newGrossProfit, 16005.3333);
    close(stress.modelledProfit, -1912.1667);
    close(stress.currentProfit, 2089.1667);
    close((figures.rent + figures.salariedStaff + figures.software + figures.insurance + figures.office) / (figures.cogs + figures.opex) * 100, 22.2423);
    close(trailingMargin(figures) * 100, 3.6118);
    const change = marginChange(figures);
    close(change.prior * 100, 1.9495);
    close(change.current * 100, 2.7474);
    close(change.points, 0.7979);
    close(runwayMonths(figures.cash, figures.cogs + figures.opex), 1.2909);
  }
});

test("live recalculation follows edited cash and inventory", async () => {
  const report = await parseDrakeCheckFiles([load("thinking-hat-management-report-dec-2026.pdf")]);
  const edited = { ...report.figures, cash: 0, inventory: 0 };
  expectBar(edited, "q2", "1.2×", "1 to 1.5 times", "$12,500 ÷ $10,200");
  expectBar(edited, "q11", "0.0 months", "1 month or less", "$0 ÷ $78,940");
});

test("unreadable PDFs, unsupported formulas, and other file types stay explicit", async () => {
  const blank = await PDFDocument.create();
  blank.addPage();
  const unread = await parseDrakeCheckFiles([{ originalname: "scan.pdf", buffer: Buffer.from(await blank.save()) }]);
  assert.equal(unread.files[0].detected, "unreadable_pdf");
  assert.equal(unread.figures.cash, null);
  assert.match(unread.warnings.join(" "), /couldn't read text/i);
  assert.equal(unread.proposedCount, 0);

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Sheet1");
  sheet.getCell("A1").value = "Line item";
  sheet.getCell("B1").value = "DEC 2026";
  sheet.getCell("A2").value = "Cash";
  sheet.getCell("B2").value = { formula: "FOO(1)" };
  const bad = await parseDrakeCheckFiles([{ originalname: "bad.xlsx", buffer: Buffer.from(await workbook.xlsx.writeBuffer()) }]);
  assert.match(bad.warnings.join(" "), /Unsupported formula/i);
  assert.equal(bad.figures.cash ?? null, null);

  await assert.rejects(
    () => parseDrakeCheckFiles([{ originalname: "notes.txt", buffer: Buffer.from("Cash,1") }]),
    (error) => {
      assert.equal(error.status, 400);
      assert.equal(error.message, "Only PDF, Excel, or CSV files.");
      return true;
    },
  );
});

