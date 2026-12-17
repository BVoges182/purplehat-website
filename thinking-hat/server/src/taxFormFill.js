// Fills the official IRS Form 1065, Schedule K-1, and Schedule B-1 PDFs
// from the Per Grok column. Nothing here calls an outside service or the database.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PDFBool,
  PDFDocument,
  PDFName,
  PDFString,
  StandardFonts,
  TextAlignment,
  degrees,
  rgb,
} from "pdf-lib";
import { perGrok } from "./taxCompare.js";

const formsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "forms");
const blankDir = path.join(formsRoot, "blank");

export const FLORIDA_BLOCK = "The official Florida blank could not be downloaded. floridarevenue.com timed out, so Florida F-1065 is not generated.";

const PDF_FILES = {
  "1065": "f1065_filled.pdf",
  "k1-john": "f1065sk1_john_doe.pdf",
  "k1-betty": "f1065sk1_betty_doe.pdf",
  b1: "f1065sb1_filled.pdf",
};

const P1 = "topmostSubform[0].Page1[0].";
const NAME = `${P1}NameReadOrder[0].`;
const AC = `${P1}LinesA-C[0].`;
const P2 = "topmostSubform[0].Page2[0].";
const P5 = "topmostSubform[0].Page5[0].";
const P6 = "topmostSubform[0].Page6[0].";
const K1 = "topmostSubform[0].Page1[0].";
const K1L = `${K1}LeftCol[0].`;
const K1J = `${K1L}LineJTable[0].`;
const K1CAP = `${K1L}LIneLTable[0].LineLTable[0].`;
const K1R = `${K1}RightCol[0].`;
const B1 = "topmostSubform[0].Page1[0].";
const B1P = `${B1}PartIITable[0].`;

function outDir() {
  return path.join(formsRoot, "filled", "purple-hat-demo-llc", "2026");
}

function sheet() {
  return {
    name: "Purple Hat Demo LLC",
    street: "750 Jefferson Ave",
    city: "Miami Beach",
    state: "FL",
    zip: "33139",
    ein: "00-0000000",
    ssn: "000-00-0000",
    activity: "Online retail",
    product: "E-commerce goods",
    assetsEnd: 204507,
    cash: [132586, 102007],
    receivable: [10000, 12500],
    inventory: [42000, 54000],
    equity: [156735, 149526],
    partners: [
      { key: "k1-john", fileKey: "john", name: "John Doe", begin: 78368, end: 74763, dist: 11000 },
      { key: "k1-betty", fileKey: "betty", name: "Betty Doe", begin: 78367, end: 74763, dist: 11000 },
    ],
  };
}

function grokColumn() {
  return perGrok("1065", {
    returns_json: JSON.stringify(["1065"]),
    members_json: JSON.stringify([
      { name: "John Doe", share: "50" },
      { name: "Betty Doe", share: "50" },
    ]),
  });
}

function amount(value) {
  return value === null || value === undefined ? "" : String(value);
}

function text(line, field, value, reason = "") {
  return { line, field, kind: "text", value: value ?? "", reason };
}

function money(line, field, value, reason = "") {
  return { line, field, kind: "amount", value: value === null || value === undefined ? "" : amount(value), reason };
}

function check(line, field, on, reason = "") {
  return { line, field, kind: "check", value: on ? "Yes" : "", reason };
}

function note(line, reason) {
  return { line, field: "", kind: "note", value: "", reason };
}

function blank(line, reason) {
  return { line, field: "", kind: "blank", value: "", reason };
}

function form1065Entries(grok, books) {
  const v = grok.values;
  const other = v.advertising + v["merchant-fees"] + v.shipping + v.other;
  const grossProfit = v["gross-profit"];
  const line5 = v.obi + v.depreciation;
  const line8 = v.depreciation;
  const m2start = books.equity[0] + v.obi;
  return [
    text("Name of partnership", `${NAME}f1_4[0]`, books.name),
    text("Street", `${NAME}f1_5[0]`, books.street),
    blank("Room or suite", "The engagement letter address has no suite."),
    text("City", `${NAME}f1_7[0]`, books.city),
    text("State", `${NAME}f1_8[0]`, books.state),
    blank("Country", "The profile address has no separate country."),
    text("ZIP", `${NAME}f1_10[0]`, books.zip),
    text("A Principal business activity", `${AC}f1_11[0]`, books.activity),
    text("B Principal product or service", `${AC}f1_12[0]`, books.product),
    blank("C Business code number", "No business activity code is in the client profile."),
    text("D EIN", `${P1}f1_14[0]`, books.ein),
    blank("E Date business started", "No start date is in the client profile."),
    money("F Total assets", `${P1}f1_16[0]`, books.assetsEnd),
    blank("G Initial, final, name, address, amended", "The dummy return is not an initial, final, changed, or amended return."),
    check("H Accounting method, accrual", `${P1}c1_6[1]`, true),
    note("H Accounting method", "Accrual is checked because the dummy balance sheet has accounts receivable and inventory. There is no cash-or-accrual flag on the profile."),
    money("I Number of Schedules K-1", `${P1}f1_18[0]`, 2),
    blank("J Schedules C and M-3", "Schedules C and M-3 are not attached."),
    blank("K Aggregated or grouped activities", "The profile does not say the partnership is aggregated or grouped."),
    blank("Fiscal year beginning and ending", "Calendar year 2026 is printed on the form."),
    money("1a Gross receipts", `${P1}f1_19[0]`, v["gross-receipts"]),
    money("1b Returns and allowances", `${P1}f1_20[0]`, v.returns),
    money("1c Balance", `${P1}f1_21[0]`, v["gross-receipts"] - v.returns),
    money("2 Cost of goods sold", `${P1}f1_22[0]`, v.cogs),
    money("3 Gross profit", `${P1}f1_23[0]`, grossProfit),
    blank("4 Ordinary income from other partnerships", "No other partnership income is in the Per Grok column."),
    blank("5 Net farm profit", "No farm income is in the Per Grok column."),
    blank("6 Net gain from Form 4797", "No Form 4797 gain is in the Per Grok column."),
    blank("7 Other income", "No other income is in the Per Grok column."),
    money("8 Total income", `${P1}f1_28[0]`, grossProfit),
    money("9 Salaries and wages", `${P1}f1_29[0]`, v.wages),
    blank("10 Guaranteed payments", "The tax computation shows guaranteed payments as a dash."),
    blank("11 Repairs and maintenance", "No repairs amount is in the Per Grok column."),
    blank("12 Bad debts", "No bad debt amount is in the Per Grok column."),
    money("13 Rent", `${P1}f1_33[0]`, v.rent),
    blank("14 Taxes and licenses", "Payroll taxes are on the other-taxes list, not in the Per Grok deduction column."),
    blank("15 Interest", "No interest expense is in the Per Grok column."),
    money("16a Depreciation", `${P1}f1_36[0]`, v.depreciation),
    blank("16b Depreciation reported elsewhere", "No depreciation is reported on Form 1125-A."),
    money("16c Depreciation", `${P1}f1_38[0]`, v.depreciation),
    blank("17 Depletion", "No depletion is in the Per Grok column."),
    blank("18 Retirement plans", "No retirement plan amount is in the Per Grok column."),
    blank("19 Employee benefit programs", "No employee benefit amount is in the Per Grok column."),
    blank("20 Energy efficient buildings", "No energy deduction is in the Per Grok column."),
    money("21 Other deductions", `${P1}f1_43[0]`, other),
    note("21 Other deductions", "Advertising, merchant fees, shipping, and other deductions are combined. Form 1065 page 1 has no separate line for them."),
    money("22 Total deductions", `${P1}f1_44[0]`, v["total-deductions"]),
    money("23 Ordinary business income", `${P1}f1_45[0]`, v.obi),
    blank("24 through 32 Tax and payments", "Form 1065 is an information return. The computation shows no entity-level federal tax or payments."),
    blank("Signature and preparer", "Signature blocks stay blank. Nothing is filed from this screen."),
    check("Schedule B 1c Domestic LLC", `${P2}c2_1[2]`, true),
    check("Schedule B 2a Entity owner of 50% or more, No", `${P2}c2_2[1]`, true),
    check("Schedule B 2b Individual owner of 50% or more, Yes", `${P2}c2_3[0]`, true),
    note("Schedule B-1", "John Doe and Betty Doe each own 50%, so question 2b is Yes and Schedule B-1 is attached."),
    check("Schedule B 3a Owns a corporation, No", `${P2}c2_4[1]`, true),
    check("Schedule B 3b Owns another partnership, No", `${P2}c2_5[1]`, true),
    note("Schedule B 3", "No other entities are in the client profile."),
    check("Schedule B 4 Receipts under $250,000 and the other three conditions, No", `${P2}c2_6[1]`, true),
    note("Schedule B 4", "Gross receipts are 720,000, so the under-$250,000 condition is not met. Schedules L, M-1, and M-2 are required."),
    check("Schedule B 5 Publicly traded partnership, No", `${P2}c2_7[1]`, true),
    note("Schedule B questions 6 through 24", "Left blank. The dummy profile does not answer them, so they are not marked No."),
    money("Schedule K line 1 Ordinary business income", `${P5}f5_1[0]`, v.obi),
    money("Schedule K line 19a Cash distributions", `${P5}f5_50[0]`, books.partners[0].dist + books.partners[1].dist),
    note("Schedule K other lines", "Left blank. The Per Grok column has no other partnership items."),
    money("Analysis of net income line 1", `${P6}f6_1[0]`, v.obi),
    blank("Analysis line 2 partner type", "Partner active or passive classification is not in the profile."),
    money("Schedule L line 1 Cash, beginning column (b)", `${P6}Table_Assets[0].Line1[0].f6_15[0]`, books.cash[0]),
    money("Schedule L line 1 Cash, end column (d)", `${P6}Table_Assets[0].Line1[0].f6_17[0]`, books.cash[1]),
    money("Schedule L line 2a Accounts receivable, beginning column (b)", `${P6}Table_Assets[0].Line2a[0].f6_19[0]`, books.receivable[0]),
    money("Schedule L line 2a Accounts receivable, end column (d)", `${P6}Table_Assets[0].Line2a[0].f6_21[0]`, books.receivable[1]),
    money("Schedule L line 3 Inventory, beginning column (b)", `${P6}Table_Assets[0].Line3[0].f6_27[0]`, books.inventory[0]),
    money("Schedule L line 3 Inventory, end column (d)", `${P6}Table_Assets[0].Line3[0].f6_29[0]`, books.inventory[1]),
    money("Schedule L line 21 Partners' capital, beginning column (b)", `${P6}Table_Liabilities[0].Line21[0].f6_119[0]`, books.equity[0]),
    money("Schedule L line 21 Partners' capital, end column (d)", `${P6}Table_Liabilities[0].Line21[0].f6_121[0]`, books.equity[1]),
    blank("Schedule L columns (a) and (c)", "Book amounts are in columns (b) and (d). There is no gross-and-allowance split."),
    blank("Schedule L line 14 Total assets", "Cash, receivables, and inventory do not add to total assets. The 36,000 gap is not a named account, so the total lines stay blank. Item F still shows 204,507."),
    blank("Schedule L liability lines", "Total liabilities are on the sheet, but the liability accounts are not itemized, so no liability line is filled."),
    money("Schedule M-1 line 1 Net income per books", `${P6}SchM-1_Left[0].f6_126[0]`, v.obi),
    money("Schedule M-1 line 4a Depreciation", `${P6}SchM-1_Left[0].f6_130[0]`, v.depreciation),
    money("Schedule M-1 line 4 Expenses on books not on the return", `${P6}SchM-1_Left[0].f6_132[0]`, v.depreciation),
    money("Schedule M-1 line 5", `${P6}SchM-1_Left[0].f6_133[0]`, line5),
    money("Schedule M-1 line 7a Depreciation", `${P6}SchM-1_Right[0].f6_137[0]`, v.depreciation),
    money("Schedule M-1 line 7 Deductions on the return not on the books", `${P6}SchM-1_Right[0].f6_139[0]`, v.depreciation),
    money("Schedule M-1 line 8", `${P6}SchM-1_Right[0].f6_140[0]`, line8),
    money("Schedule M-1 line 9 Income per return", `${P6}SchM-1_Right[0].f6_141[0]`, v.obi),
    money("Schedule M-2 line 1 Balance at beginning of year", `${P6}SchM-2_Left[0].f6_142[0]`, books.equity[0]),
    money("Schedule M-2 line 3 Net income", `${P6}SchM-2_Left[0].f6_145[0]`, v.obi),
    money("Schedule M-2 line 5", `${P6}SchM-2_Left[0].f6_148[0]`, m2start),
    money("Schedule M-2 line 6a Cash distributions", `${P6}SchM-2Right[0].f6_149[0]`, books.partners[0].dist + books.partners[1].dist),
    money("Schedule M-2 line 8", `${P6}SchM-2Right[0].f6_154[0]`, books.partners[0].dist + books.partners[1].dist),
    money("Schedule M-2 line 9 Balance at end of year", `${P6}SchM-2Right[0].f6_155[0]`, books.equity[1]),
    note("Capital dollar", "Each partner's stored ending capital is $1 away from beginning plus income minus distributions. The partnership totals tie, so the stored sheet endings are used."),
  ];
}

function k1Entries(grok, books, partner, income) {
  const address = `${books.name}\n${books.street}\n${books.city}, ${books.state} ${books.zip}`;
  return [
    text("Partnership EIN", `${K1L}f1_6[0]`, books.ein),
    text("Partnership name and address", `${K1L}f1_7[0]`, address),
    blank("Part I C IRS center", "The IRS filing center is not in the profile."),
    text("Partner SSN", `${K1L}f1_9[0]`, books.ssn),
    text("Partner name", `${K1L}f1_10[0]`, partner.name),
    blank("Partner address", "Partner street, city, and ZIP are not in the client profile."),
    text("I1 Type of entity", `${K1L}f1_13[0]`, "Individual"),
    blank("G General or limited partner", "Member-manager versus member is not in the profile."),
    blank("H1 Domestic or foreign partner", "Domestic or foreign status is not in the profile."),
    blank("D Publicly traded partnership", "This is not a publicly traded partnership."),
    blank("I2 Retirement plan", "The profile does not say the partner is a retirement plan."),
    money("J Profit, beginning", `${K1J}Profit[0].f1_14[0]`, 50),
    money("J Profit, ending", `${K1J}Profit[0].f1_15[0]`, 50),
    money("J Loss, beginning", `${K1J}Loss[0].f1_16[0]`, 50),
    money("J Loss, ending", `${K1J}Loss[0].f1_17[0]`, 50),
    money("J Capital, beginning", `${K1J}Capital[0].f1_18[0]`, 50),
    money("J Capital, ending", `${K1J}Capital[0].f1_19[0]`, 50),
    blank("K1 Liabilities", "No partner share of liabilities is in the data."),
    blank("Capital account method", "The figures are QuickBooks book capital. Tax basis, 704(b), or other is not stated, so the method box stays blank."),
    money("Box 1 Ordinary business income", `${K1R}RightCol1[0].f1_34[0]`, income),
    text("Box 14 code", `${K1R}RightCol2[0].Line14[0]`, "A"),
    money("Box 14 Self-employment earnings", `${K1R}RightCol2[0].f1_60[0]`, income),
    note("Box 14", "Code A is net earnings from self-employment. The amount equals box 1."),
    text("Box 19 code", `${K1R}RightCol2[0].Line19[0]`, "A"),
    money("Box 19 Distributions", `${K1R}RightCol2[0].f1_89[0]`, partner.dist),
    note("Box 19", "Code A is cash and marketable securities."),
    money("L Beginning capital", `${K1CAP}Row1[0].f1_26[0]`, partner.begin),
    blank("L Capital contributed", "No capital contribution is in the sheet."),
    money("L Current year net income", `${K1CAP}Row3[0].f1_28[0]`, income),
    blank("L Other increase or decrease", "No other capital change is in the sheet."),
    money("L Withdrawals and distributions", `${K1CAP}Row5[0].f1_30[0]`, partner.dist),
    money("L Ending capital", `${K1CAP}Row6[0].f1_31[0]`, partner.end),
    blank("M Built-in gain", "No built-in gain statement is in the data."),
    blank("N Section 704(c)", "No section 704(c) amount is in the data."),
    note("Capital dollar", "The stored ending capital is $1 away from beginning plus income minus the distribution. The stored ending is filled."),
  ];
}

function b1Entries(books) {
  const rows = books.partners.map((partner, index) => {
    const base = index === 0 ? 38 : 42;
    const row = `TableBodyRow${index + 1}[0]`;
    return [
      text(`Part II ${partner.name}`, `${B1P}${row}.f1_${base}[0]`, partner.name),
      text(`Part II ${partner.name} identifying number`, `${B1P}${row}.f1_${base + 1}[0]`, books.ssn),
      blank(`Part II ${partner.name} country of citizenship`, "Country of citizenship is not in the profile."),
      text(`Part II ${partner.name} percentage`, `${B1P}${row}.f1_${base + 3}[0]`, "50"),
    ];
  }).flat();
  return [
    text("Name of partnership", `${B1}f1_1[0]`, books.name),
    text("EIN", `${B1}f1_2[0]`, books.ein),
    note("Part I", "Part I is for entities. Question 2a is No, so Part I is blank."),
    ...rows,
  ];
}

function markChecked(pdf, field) {
  const widget = field.acroField.getWidgets()[0];
  const rect = widget?.getRectangle?.();
  const pageRef = widget?.P?.();
  const page = pageRef ? pdf.getPages().find((item) => item.ref === pageRef) : null;
  if (!page || !rect) return;
  const inset = 1.6;
  const color = rgb(0.12, 0.22, 0.39);
  page.drawLine({
    start: { x: rect.x + inset, y: rect.y + inset },
    end: { x: rect.x + rect.width - inset, y: rect.y + rect.height - inset },
    thickness: 0.8,
    color,
  });
  page.drawLine({
    start: { x: rect.x + inset, y: rect.y + rect.height - inset },
    end: { x: rect.x + rect.width - inset, y: rect.y + inset },
    thickness: 0.8,
    color,
  });
}

function watermark(pdf, font) {
  for (const page of pdf.getPages()) {
    page.drawText("DUMMY DATA - NOT FOR FILING", {
      x: 78,
      y: page.getHeight() * 0.4,
      size: 16,
      font,
      color: rgb(0.55, 0.12, 0.12),
      opacity: 0.28,
      rotate: degrees(32),
    });
  }
}

function writeAtomic(file, bytes) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, bytes);
  fs.rmSync(file, { force: true });
  fs.renameSync(tmp, file);
}

async function writePdf(blankName, entries, dest) {
  const pdf = await PDFDocument.load(fs.readFileSync(path.join(blankDir, blankName)), { ignoreEncryption: true });
  const form = pdf.getForm();
  form.deleteXFA();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const filled = [];
  const blanks = [];
  const notes = [];
  const problems = [];
  for (const entry of entries) {
    if (entry.kind === "note") {
      notes.push({ line: entry.line, reason: entry.reason });
      continue;
    }
    if (!entry.value) {
      blanks.push({ line: entry.line, reason: entry.reason || "No figure in the dummy data." });
      continue;
    }
    try {
      if (entry.kind === "check") {
        const box = form.getCheckBox(entry.field);
        box.check();
        const ink = PDFString.of("0.12 0.22 0.39 rg");
        box.acroField.dict.set(PDFName.of("DA"), ink);
        for (const widget of box.acroField.getWidgets()) widget.dict.delete(PDFName.of("DA"));
        try {
          box.updateAppearances();
        } catch {
          problems.push({ line: entry.line, detail: "The box is checked, but the check mark could not be drawn." });
        }
        markChecked(pdf, box);
      } else {
        const field = form.getTextField(entry.field);
        const attempts = [String(entry.value), String(entry.value).replace(/-/g, ""), String(entry.value).replace(/\n/g, " ")];
        let placed = false;
        let lastError = null;
        for (const attempt of attempts) {
          try {
            field.setText(attempt);
            placed = true;
            break;
          } catch (error) {
            lastError = error;
          }
        }
        if (!placed) throw lastError || new Error("The field rejected the value.");
        field.setFontSize(8);
        if (entry.kind === "amount") field.setAlignment(TextAlignment.Right);
        try {
          field.updateAppearances(font);
        } catch {
          problems.push({ line: entry.line, detail: "The value is stored, but the appearance could not be drawn." });
        }
      }
      filled.push({ line: entry.line, value: String(entry.value) });
    } catch (error) {
      problems.push({ line: entry.line, detail: error instanceof Error ? error.message : "Could not fill this field." });
      blanks.push({ line: entry.line, reason: "The PDF field rejected the value." });
    }
  }
  form.acroForm.dict.set(PDFName.of("NeedAppearances"), PDFBool.True);
  watermark(pdf, font);
  const bytes = Buffer.from(await pdf.save({ updateFieldAppearances: false }));
  writeAtomic(dest, bytes);
  return {
    filled,
    blank: blanks,
    notes,
    problems,
    filledCount: filled.length,
    totalCount: filled.length + blanks.length,
  };
}

function packReport(partial, file) {
  return { file, yearLabel: "2026 IRS form", ...partial };
}

export function formPdfPath(key) {
  const name = PDF_FILES[key];
  if (!name) return "";
  const root = outDir();
  const file = path.join(root, name);
  if (!file.startsWith(root)) return "";
  return fs.existsSync(file) ? file : "";
}

export function readFormReports() {
  const reportPath = path.join(outDir(), "report.json");
  if (!fs.existsSync(reportPath)) return {};
  try {
    const data = JSON.parse(fs.readFileSync(reportPath, "utf8"));
    return data.forms || {};
  } catch {
    return {};
  }
}

function writeMaps(groups) {
  const mapDir = path.join(formsRoot, "maps");
  fs.mkdirSync(mapDir, { recursive: true });
  for (const [name, entries] of Object.entries(groups)) {
    const lines = entries
      .filter((entry) => entry.field)
      .map((entry) => ({ line: entry.line, field: entry.field, key: entry.line, kind: entry.kind }));
    writeAtomic(path.join(mapDir, name), JSON.stringify({ form: name, lines }, null, 2));
  }
}

export async function fillPurpleReturn(dir = outDir()) {
  const grok = grokColumn();
  const books = sheet();
  if (!grok || grok.values.obi !== 14791) {
    throw new Error("Per Grok ordinary income is not the expected 14,791.");
  }
  const incomes = [grok.values["k1-1"], grok.values["k1-2"]];
  if (incomes[0] + incomes[1] !== grok.values.obi) {
    throw new Error("The K-1 split does not add to ordinary business income.");
  }
  const forms = {};
  const jobs = [
    ["1065", "f1065.pdf", "f1065_filled.pdf", form1065Entries(grok, books)],
    ["k1-john", "f1065sk1.pdf", "f1065sk1_john_doe.pdf", k1Entries(grok, books, books.partners[0], incomes[0])],
    ["k1-betty", "f1065sk1.pdf", "f1065sk1_betty_doe.pdf", k1Entries(grok, books, books.partners[1], incomes[1])],
    ["b1", "f1065sb1.pdf", "f1065sb1_filled.pdf", b1Entries(books)],
  ];
  writeMaps({
    "f1065_map.json": jobs[0][3],
    "f1065sk1_map.json": jobs[1][3],
    "f1065sb1_map.json": jobs[3][3],
  });
  for (const [key, blankName, fileName, entries] of jobs) {
    forms[key] = packReport(await writePdf(blankName, entries, path.join(dir, fileName)), fileName);
  }
  const report = {
    generatedAt: new Date().toISOString(),
    source: "Per Grok",
    ordinaryIncome: grok.values.obi,
    forms,
  };
  writeAtomic(path.join(dir, "report.json"), JSON.stringify(report, null, 2));
  return report;
}

export async function ensureFormPdfs(options = {}) {
  const dir = options.dir || outDir();
  const reportPath = path.join(dir, "report.json");
  const ready = !options.force && fs.existsSync(reportPath) && Object.keys(PDF_FILES).every((key) => {
    return fs.existsSync(path.join(dir, PDF_FILES[key]));
  });
  if (ready) return JSON.parse(fs.readFileSync(reportPath, "utf8"));
  return fillPurpleReturn(dir);
}

export function pdfViewFor(key, reports = readFormReports()) {
  const yearLabel = key === "fl-f1065" ? "Florida form" : "2026 IRS form";
  if (key === "fl-f1065") {
    return {
      status: "Not generated",
      pdf: {
        ready: false,
        yearLabel,
        linesFilled: 0,
        linesTotal: 0,
        filled: [],
        blank: [{ line: "Florida F-1065", reason: FLORIDA_BLOCK }],
        notes: [],
        problems: [],
      },
    };
  }
  if (!PDF_FILES[key]) return null;
  const report = reports[key];
  const ready = Boolean(formPdfPath(key) && report && report.filledCount > 0);
  return {
    status: ready ? "Filled - draft" : "Not generated",
    pdf: {
      ready,
      yearLabel,
      linesFilled: report?.filledCount || 0,
      linesTotal: report?.totalCount || 0,
      filled: report?.filled || [],
      blank: report?.blank || [{ line: "PDF", reason: "The draft PDF has not been generated." }],
      notes: report?.notes || [],
      problems: report?.problems || [],
    },
  };
}
