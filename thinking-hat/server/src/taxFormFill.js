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

export const FLORIDA_BLOCK = "The official Florida blank could not be downloaded. floridarevenue.com timed out, so this Florida return is not generated.";
export const FLORIDA_STATUS = "On hold - FL DOR site down";

const PDF_FILES = {
  "purple-hat": {
    "1065": "f1065_filled.pdf",
    "k1-john": "f1065sk1_john_doe.pdf",
    "k1-betty": "f1065sk1_betty_doe.pdf",
    b1: "f1065sb1_filled.pdf",
  },
  seabreeze: {
    "1120s": "f1120s_filled.pdf",
    "k1-carlos": "f1120ssk_carlos_reyes.pdf",
  },
  "lena-hart": {
    "1040": "f1040_lena_hart.pdf",
    "sch-c": "f1040sc_lena_hart.pdf",
    "sch-se": "f1040sse_lena_hart.pdf",
    "sch-1": "f1040s1_lena_hart.pdf",
    "sch-2": "f1040s2_lena_hart.pdf",
  },
};

const ALIAS = {
  "purple-hat": {
    "sch-b": ["1065", 2],
    "sch-k": ["1065", 5],
    "sch-l": ["1065", 6],
    m1: ["1065", 6],
    m2: ["1065", 6],
  },
  seabreeze: {
    "sch-b": ["1120s", 2],
    "sch-k": ["1120s", 3],
    "sch-l": ["1120s", 4],
    m1: ["1120s", 5],
    m2: ["1120s", 5],
  },
};

const CLIENT_DIR = {
  "purple-hat": "purple-hat-demo-llc",
  seabreeze: "seabreeze",
  "lena-hart": "lena-hart",
};

const FLORIDA_KEYS = {
  "fl-f1065": "https://floridarevenue.com/forms_library/current/f1065.pdf",
  "fl-f1120": "https://floridarevenue.com/forms_library/current/f1120.pdf",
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

function outDir(clientKey = "purple-hat") {
  return path.join(formsRoot, "filled", CLIENT_DIR[clientKey] || clientKey, "2026");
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
    liabilities: [63851, 54981],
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

function problem(line, reason) {
  return { line, field: "", kind: "problem", value: "", reason };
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
    check("Schedule B 7 Reportable transaction, No", `${P2}c2_9[1]`, true),
    note("Schedule B 7", "The profile is not a tax shelter and has no reportable transaction, so Form 8918 is No."),
    check("Schedule B 14 Foreign partners, No", "topmostSubform[0].Page3[0].c3_9[1]", true),
    note("Schedule B 14", "Both partners are the two individual members. There is no foreign partner."),
    check("Schedule B 24 Tax shelter or business interest limit, No", "topmostSubform[0].Page3[0].c3_17[1]", true),
    note("Schedule B 24", "Gross receipts are 720,000, under $32 million, and there is no business interest expense. The profile is not a tax shelter."),
    note("Schedule B questions left open", "Questions 6, 8 through 13, 15 through 23, and 25 through 33 stay blank. The profile does not answer them, so they are not marked No."),
    blank("Partnership representative", "No partnership representative is named in the profile, so the designation stays blank."),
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
    money("Schedule L line 14 Total assets, beginning column (b)", `${P6}Table_Assets[0].Line14[0].f6_87[0]`, books.equity[0] + books.liabilities[0]),
    money("Schedule L line 14 Total assets, end column (d)", `${P6}Table_Assets[0].Line14[0].f6_89[0]`, books.assetsEnd),
    money("Schedule L line 21 Partners' capital, beginning column (b)", `${P6}Table_Liabilities[0].Line21[0].f6_119[0]`, books.equity[0]),
    money("Schedule L line 21 Partners' capital, end column (d)", `${P6}Table_Liabilities[0].Line21[0].f6_121[0]`, books.equity[1]),
    money("Schedule L line 22 Total liabilities and capital, beginning column (b)", `${P6}Table_Liabilities[0].Line22[0].f6_123[0]`, books.equity[0] + books.liabilities[0]),
    money("Schedule L line 22 Total liabilities and capital, end column (d)", `${P6}Table_Liabilities[0].Line22[0].f6_125[0]`, books.assetsEnd),
    blank("Schedule L columns (a) and (c)", "Book amounts are in columns (b) and (d). There is no gross-and-allowance split."),
    blank("Schedule L liability lines", "Total liabilities are 63,851 at the beginning and 54,981 at the end. The accounts are not itemized, so no liability line is filled."),
    problem("Schedule L asset detail", "Cash, receivables, and inventory are 36,000 below total assets in both years. Line 14 uses the balance-sheet total. No plug account was added."),
    problem("Schedule L liabilities", "Line 22 equals total assets because liabilities plus capital equal assets on the sheet. The liability lines themselves stay blank."),
    note("Schedule L cross-check", "Line 14 equals line 22. Line 21 ending capital equals Schedule M-2 and the two K-1 endings. Line 23 equals Schedule K line 1 and the K-1 box 1 total."),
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

const S = "topmostSubform[0].Page1[0].";
const S2 = "topmostSubform[0].Page2[0].";
const S3 = "topmostSubform[0].Page3[0].";
const S5 = "topmostSubform[0].Page5[0].";
const SK = "topmostSubform[0].Page1[0].";

function seaBooks() {
  return {
    name: "Seabreeze Marine Services Inc.",
    city: "Fort Lauderdale",
    state: "FL",
    zip: "33301",
    ein: "00-0000000",
    ssn: "000-00-0000",
    activity: "Boat repair",
    product: "Marine repair",
    shareholder: "Carlos Reyes",
  };
}

function seaColumn() {
  return perGrok("1120s", {
    returns_json: JSON.stringify(["1120s"]),
    members_json: JSON.stringify([{ name: "Carlos Reyes", share: "100" }]),
  });
}

function form1120sEntries(grok, books) {
  const v = grok.values;
  const other = v["merchant-fees"] + v.shipping + v.other;
  const netReceipts = v["gross-receipts"] - v.returns;
  const line4 = v.obi + v.depreciation;
  return [
    text("Name", `${S}Name_ReadOrder[0].f1_04[0]`, books.name),
    blank("Street", "The client profile has the city and ZIP only. No street is stored."),
    text("City", `${S}Name_ReadOrder[0].f1_07[0]`, books.city),
    text("State", `${S}Name_ReadOrder[0].f1_08[0]`, books.state),
    text("ZIP", `${S}Name_ReadOrder[0].f1_10[0]`, books.zip),
    blank("A S election date", "The profile does not say when the S election started."),
    blank("B Business activity code", "No business activity code is in the client profile."),
    text("D EIN", `${S}f1_13[0]`, books.ein),
    blank("E Date incorporated", "No incorporation date is in the client profile."),
    blank("F Total assets", "No balance sheet is in the dummy data."),
    blank("G Electing S status this year", "The company is already an S corporation. The profile does not say this is the first S year."),
    money("I Number of shareholders", `${S}f1_16[0]`, 1),
    money("1a Gross receipts", `${S}f1_17[0]`, v["gross-receipts"]),
    money("1b Returns and allowances", `${S}f1_18[0]`, v.returns),
    money("1c Balance", `${S}f1_19[0]`, netReceipts),
    money("2 Cost of goods sold", `${S}f1_20[0]`, v.cogs),
    money("3 Gross profit", `${S}f1_21[0]`, v["gross-profit"]),
    blank("4 Net gain from Form 4797", "No Form 4797 gain is in the Per Grok column."),
    blank("5 Other income", "No other income is in the Per Grok column."),
    money("6 Total income", `${S}f1_24[0]`, v["gross-profit"]),
    money("7 Compensation of officers", `${S}f1_25[0]`, v["officer-compensation"]),
    money("8 Salaries and wages", `${S}f1_26[0]`, v.wages),
    blank("9 Repairs and maintenance", "No repairs amount is in the Per Grok column."),
    blank("10 Bad debts", "No bad debt amount is in the Per Grok column."),
    money("11 Rents", `${S}f1_29[0]`, v.rent),
    blank("12 Taxes and licenses", "No tax expense is in the Per Grok column."),
    blank("13 Interest", "No interest expense is in the Per Grok column."),
    money("14 Depreciation", `${S}f1_32[0]`, v.depreciation),
    blank("15 Depletion", "No depletion is in the Per Grok column."),
    money("16 Advertising", `${S}f1_34[0]`, v.advertising),
    blank("17 Pension plans", "No pension amount is in the Per Grok column."),
    blank("18 Employee benefit programs", "No employee benefit amount is in the Per Grok column."),
    blank("19 Energy efficient buildings", "No energy deduction is in the Per Grok column."),
    money("20 Other deductions", `${S}f1_38[0]`, other),
    note("20 Other deductions", "Merchant fees, shipping, and other deductions are combined. Advertising is on line 16."),
    money("21 Total deductions", `${S}f1_39[0]`, v["total-deductions"]),
    money("22 Ordinary business income", `${S}f1_40[0]`, v.obi),
    blank("23 through 28 Tax and payments", "The Per Grok column has no entity-level federal tax or payments."),
    blank("Signature and preparer", "Signature blocks stay blank. Nothing is filed from this screen."),
    text("Schedule B 2a Business activity", `${S2}Lines1-2_ReadOrder[0].f2_02[0]`, books.activity),
    text("Schedule B 2b Product or service", `${S2}Lines1-2_ReadOrder[0].f2_03[0]`, books.product),
    blank("Schedule B 1 Accounting method", "The profile does not say cash or accrual."),
    check("Schedule B 3 Disregarded or nominee shareholder, No", `${S2}c2_2[1]`, true),
    note("Schedule B 3", "The only shareholder is Carlos Reyes, an individual."),
    check("Schedule B 4a Owns a corporation, No", `${S2}c2_3[1]`, true),
    check("Schedule B 4b Owns a partnership, No", `${S2}c2_4[1]`, true),
    note("Schedule B 4", "No owned entity is in the client profile."),
    check("Schedule B 11 Receipts and assets under $250,000, No", `${S2}c2_11[1]`, true),
    note("Schedule B 11", "Gross receipts are 480,000, so the under-$250,000 test is not met. Schedules L and M-1 are still required, and L has no balance sheet to fill."),
    note("Schedule B other questions", "The remaining Schedule B questions stay blank. The profile does not answer them."),
    money("Schedule K line 1 Ordinary business income", `${S3}f3_03[0]`, v.obi),
    note("Schedule K other lines", "The Per Grok column has no other shareholder items and no distribution amount."),
    blank("Schedule L Balance sheet", "No balance-sheet figures are in the dummy data, so beginning and end of year stay blank."),
    money("Schedule M-1 line 1 Net income per books", `${S5}SchM-1_Left[0].f5_01[0]`, v.obi),
    money("Schedule M-1 line 3a Depreciation", `${S5}SchM-1_Left[0].f5_04[0]`, v.depreciation),
    money("Schedule M-1 line 4", `${S5}SchM-1_Left[0].f5_09[0]`, line4),
    money("Schedule M-1 line 6a Depreciation", `${S5}f5_13[0]`, v.depreciation),
    money("Schedule M-1 line 7", `${S5}f5_16[0]`, v.depreciation),
    money("Schedule M-1 line 8 Income per return", `${S5}f5_17[0]`, v.obi),
    note("Schedule M-1", "Book depreciation and tax depreciation are both the Per Grok figure, so income per return equals ordinary business income."),
    blank("Schedule M-2 Accumulated adjustments account", "No beginning AAA balance and no distribution amount are in the dummy data."),
    problem("Schedule L and M-2", "There is no balance sheet, so total assets cannot be tied to liabilities and capital, and M-2 cannot be tied to Schedule L."),
    note("Cross-check", "Page 1 line 22 equals Schedule K line 1 and the Schedule K-1 ordinary income."),
  ];
}

function k1sEntries(grok, books) {
  const address = `${books.name}\n${books.city}, ${books.state} ${books.zip}`;
  return [
    text("Corporation EIN", `${SK}LeftCol[0].f1_06[0]`, books.ein),
    text("Corporation name and address", `${SK}LeftCol[0].f1_07[0]`, address),
    blank("IRS center", "The IRS filing center is not in the profile."),
    blank("Corporation shares", "The number of shares is not in the profile. The allocation percentage is 100."),
    text("Shareholder SSN", `${SK}LeftCol[0].f1_11[0]`, books.ssn),
    text("Shareholder name", `${SK}LeftCol[0].f1_12[0]`, books.shareholder),
    blank("Shareholder address", "The shareholder street, city, and ZIP are not in the client profile."),
    text("Current year allocation percentage", `${SK}LeftCol[0].f1_16[0]`, "100"),
    money("Box 1 Ordinary business income", `${SK}RightCol[0].Lines1-12[0].f1_21[0]`, grok.values.obi),
    blank("Other K-1 boxes", "The Per Grok column has no other shareholder items."),
    note("Cross-check", "Box 1 equals Form 1120-S line 22. Carlos Reyes owns 100 percent."),
  ];
}

function lenaColumn() {
  return perGrok("1040", {
    returns_json: JSON.stringify(["1040"]),
    members_json: JSON.stringify([{ name: "Lena Hart", share: "100" }]),
  });
}

function lenaBooks() {
  return {
    first: "Lena",
    last: "Hart",
    name: "Lena Hart",
    business: "Lena Hart Consulting",
    activity: "Consulting",
    city: "Tampa",
    state: "FL",
    zip: "33602",
    ein: "00-0000000",
    ssn: "000-00-0000",
  };
}

function form1040Entries(grok, books) {
  const v = grok.values;
  const agi = v["sch-c"] - v["half-se"];
  const p1 = "topmostSubform[0].Page1[0].";
  const p2 = "topmostSubform[0].Page2[0].";
  return [
    text("First name", `${p1}f1_11[0]`, books.first),
    text("Last name", `${p1}f1_12[0]`, books.last),
    text("SSN", `${p1}f1_13[0]`, books.ssn),
    blank("Street", "The client profile has the city and ZIP only. No street is stored."),
    text("City", `${p1}Address_ReadOrder[0].f1_22[0]`, books.city),
    text("State", `${p1}Address_ReadOrder[0].f1_23[0]`, books.state),
    text("ZIP", `${p1}Address_ReadOrder[0].f1_24[0]`, books.zip),
    blank("Filing status", "Filing status and dependents are still open on the checklist."),
    blank("Spouse", "No spouse is in the profile."),
    blank("Dependents", "Dependents are still open on the checklist."),
    blank("Wages", "No W-2 is in the Per Grok column. A W-2 is still open on the checklist."),
    money("8 Additional income from Schedule 1", `${p1}f1_72[0]`, v["sch-c"]),
    money("9 Total income", `${p1}f1_73[0]`, v["sch-c"]),
    money("10 Adjustments from Schedule 1", `${p1}f1_74[0]`, v["half-se"]),
    money("11a Adjusted gross income", `${p1}f1_75[0]`, agi),
    money("11b Adjusted gross income", `${p2}f2_01[0]`, agi),
    blank("12e Standard deduction", "Filing status is still open, and the Per Grok taxable income does not include a standard deduction."),
    money("13b Qualified business income deduction", `${p2}f2_05[0]`, v.qbi),
    money("14 Add lines 12e through 13b", `${p2}f2_06[0]`, v.qbi),
    money("15 Taxable income", `${p2}f2_07[0]`, v.taxable),
    money("16 Income tax", `${p2}f2_09[0]`, v["income-tax"]),
    blank("17 Schedule 2, Part I", "Schedule 2 Part I has no additional tax in the Per Grok column."),
    money("18 Tax after Schedule 2, Part I", `${p2}f2_11[0]`, v["income-tax"]),
    blank("19 through 21 Credits", "No credits are in the Per Grok column."),
    money("22 Tax after credits", `${p2}f2_15[0]`, v["income-tax"]),
    money("23 Self-employment tax from Schedule 2", `${p2}f2_16[0]`, v["se-tax"]),
    money("24a Total tax", `${p2}f2_17[0]`, v["total-tax"]),
    money("24c Total tax", `${p2}f2_19[0]`, v["total-tax"]),
    money("26 Payments", `${p2}f2_24[0]`, v.payments),
    note("26 Payments", "The Per Grok payments figure is not split between withholding and estimates. The whole amount is on line 26."),
    money("33 Total payments", `${p2}f2_34[0]`, v.payments),
    money("37 Amount you owe", `${p2}f2_40[0]`, v.balance),
    blank("34 Overpayment", "Total tax is larger than payments, so there is no overpayment."),
    blank("Signature and preparer", "Signature blocks stay blank. Nothing is filed from this screen."),
    note("Cross-check", "Taxable income, total tax, and the balance due match the Per Grok column. Schedule C net profit flows through Schedule 1, and self-employment tax flows through Schedule 2."),
  ];
}

function scheduleCEntries(grok, books) {
  const p = "topmostSubform[0].Page1[0].";
  return [
    text("Name of proprietor", `${p}f1_1[0]`, books.name),
    text("SSN", `${p}f1_2[0]`, books.ssn),
    text("A Principal business", `${p}f1_3[0]`, books.activity),
    blank("B Business code", "No business activity code is in the client profile."),
    text("C Business name", `${p}f1_5[0]`, books.business),
    text("D EIN", `${p}BoxD[0].f1_6[0]`, books.ein),
    blank("E Street", "The client profile has the city and ZIP only. No street is stored."),
    text("City", `${p}f1_9[0]`, books.city),
    text("State", `${p}f1_10[0]`, books.state),
    text("ZIP", `${p}f1_11[0]`, books.zip),
    blank("F Accounting method", "The profile does not say cash or accrual."),
    blank("Lines 1 through 30", "The Per Grok column stores Schedule C net profit only. The gross-receipts and expense lines are not in that column."),
    money("31 Net profit", `${p}f1_51[0]`, grok.values["sch-c"]),
    note("Cross-check", "Line 31 equals the Per Grok Schedule C net profit and Schedule 1 line 3."),
  ];
}

function scheduleSeEntries(grok, books) {
  const v = grok.values;
  const base = Math.round(v["sch-c"] * 0.9235);
  const social = Math.round(base * 0.124);
  const medicare = Math.round(base * 0.029);
  if (social + medicare !== v["se-tax"]) {
    throw new Error("Schedule SE lines 10 and 11 do not add to the self-employment tax.");
  }
  const p = "topmostSubform[0].Page1[0].";
  return [
    text("Name", `${p}f1_1[0]`, books.name),
    text("SSN", `${p}f1_2[0]`, books.ssn),
    blank("1a and 1b Farm and partnership", "No farm profit and no partnership K-1 are in this return."),
    money("2 Net profit from Schedule C", `${p}f1_5[0]`, v["sch-c"]),
    money("3 Combined net profit", `${p}f1_6[0]`, v["sch-c"]),
    money("4a Net earnings at 92.35 percent", `${p}f1_7[0]`, base),
    money("4c Combined 92.35 percent amount", `${p}f1_9[0]`, base),
    money("6 Amount subject to self-employment tax", `${p}f1_12[0]`, base),
    money("10 Social security tax", `${p}f1_19[0]`, social),
    money("11 Medicare tax", `${p}f1_20[0]`, medicare),
    money("12 Self-employment tax", `${p}f1_21[0]`, v["se-tax"]),
    note("Self-employment tax", "Lines 10 and 11 are 12.4 percent and 2.9 percent of line 6, rounded to the dollar. They add to the Per Grok self-employment tax. No W-2 wages reduce the wage base."),
    note("Half of self-employment tax", "The deductible half is on Schedule 1, not on line 13."),
    blank("Line 7 through line 9 and optional methods", "The wage-base maximum is printed on the form. There are no W-2 wages and no optional method."),
  ];
}

function schedule1Entries(grok, books) {
  const v = grok.values;
  const p1 = "topmostSubform[0].Page1[0].";
  const p2 = "topmostSubform[0].Page2[0].";
  return [
    text("Name", `${p1}f1_01[0]`, books.name),
    text("SSN", `${p1}f1_02[0]`, books.ssn),
    money("3 Business income", `${p1}f1_07[0]`, v["sch-c"]),
    money("10 Additional income", `${p1}f1_38[0]`, v["sch-c"]),
    blank("Part I other income lines", "The Per Grok column has no income besides Schedule C."),
    money("15 Deductible part of self-employment tax", `${p2}f2_05[0]`, v["half-se"]),
    money("26 Total adjustments", `${p2}f2_30[0]`, v["half-se"]),
    blank("Part II other adjustments", "The Per Grok column has no adjustment besides half of the self-employment tax."),
    note("Cross-check", "Line 10 equals Form 1040 line 8. Line 26 equals Form 1040 line 10."),
  ];
}

function schedule2Entries(grok, books) {
  const v = grok.values;
  const p1 = "form1[0].Page1[0].";
  const p2 = "form1[0].Page2[0].";
  return [
    text("Name", `${p1}f1_01[0]`, books.name),
    text("SSN", `${p1}f1_02[0]`, books.ssn),
    blank("Part I Additional taxes", "The Per Grok column has no Part I additional tax."),
    money("4 Self-employment tax", `${p1}f1_15[0]`, v["se-tax"]),
    money("21 Total additional taxes", `${p2}f2_20[0]`, v["se-tax"]),
    blank("Other additional taxes", "The Per Grok column has no additional tax besides self-employment tax."),
    note("Cross-check", "Line 4 equals the Schedule SE tax and Form 1040 line 23."),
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
    if (entry.kind === "problem") {
      problems.push({ line: entry.line, detail: entry.reason });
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

function resolveKey(clientKey, key) {
  const alias = ALIAS[clientKey]?.[key];
  return alias ? alias[0] : key;
}

export function formPdfPath(key, clientKey = "purple-hat") {
  const name = PDF_FILES[clientKey]?.[resolveKey(clientKey, key)];
  if (!name) return "";
  const root = outDir(clientKey);
  const file = path.join(root, name);
  if (!file.startsWith(root)) return "";
  return fs.existsSync(file) ? file : "";
}

export function readFormReports(clientKey = "purple-hat") {
  const reportPath = path.join(outDir(clientKey), "report.json");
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

async function fillInto(dir, jobs, maps, ordinaryIncome) {
  const forms = {};
  writeMaps(maps);
  for (const [key, blankName, fileName, entries] of jobs) {
    forms[key] = packReport(await writePdf(blankName, entries, path.join(dir, fileName)), fileName);
  }
  const report = {
    generatedAt: new Date().toISOString(),
    source: "Per Grok",
    ordinaryIncome,
    forms,
  };
  writeAtomic(path.join(dir, "report.json"), JSON.stringify(report, null, 2));
  return report;
}

export async function fillSeabreezeReturn(dir = outDir("seabreeze")) {
  const grok = seaColumn();
  const books = seaBooks();
  if (!grok || grok.values.obi !== 117900) {
    throw new Error("Per Grok ordinary income for the S corporation is not the expected 117,900.");
  }
  const formEntries = form1120sEntries(grok, books);
  const k1 = k1sEntries(grok, books);
  return fillInto(dir, [
    ["1120s", "f1120s.pdf", "f1120s_filled.pdf", formEntries],
    ["k1-carlos", "f1120ssk.pdf", "f1120ssk_carlos_reyes.pdf", k1],
  ], {
    "f1120s_map.json": formEntries,
    "f1120ssk_map.json": k1,
  }, grok.values.obi);
}

export async function fillLenaReturn(dir = outDir("lena-hart")) {
  const grok = lenaColumn();
  const books = lenaBooks();
  if (!grok || grok.values.balance !== 3097 || grok.values["se-tax"] !== 11897) {
    throw new Error("Per Grok Form 1040 figures are not the expected self-employment tax and balance due.");
  }
  const formEntries = form1040Entries(grok, books);
  const scheduleC = scheduleCEntries(grok, books);
  const scheduleSe = scheduleSeEntries(grok, books);
  const schedule1 = schedule1Entries(grok, books);
  const schedule2 = schedule2Entries(grok, books);
  return fillInto(dir, [
    ["1040", "f1040.pdf", "f1040_lena_hart.pdf", formEntries],
    ["sch-c", "f1040sc.pdf", "f1040sc_lena_hart.pdf", scheduleC],
    ["sch-se", "f1040sse.pdf", "f1040sse_lena_hart.pdf", scheduleSe],
    ["sch-1", "f1040s1.pdf", "f1040s1_lena_hart.pdf", schedule1],
    ["sch-2", "f1040s2.pdf", "f1040s2_lena_hart.pdf", schedule2],
  ], {
    "f1040_map.json": formEntries,
    "f1040sc_map.json": scheduleC,
    "f1040sse_map.json": scheduleSe,
    "f1040s1_map.json": schedule1,
    "f1040s2_map.json": schedule2,
  }, grok.values.balance);
}

const FILLERS = {
  "purple-hat": fillPurpleReturn,
  seabreeze: fillSeabreezeReturn,
  "lena-hart": fillLenaReturn,
};

function filesReady(clientKey, dir) {
  return Object.values(PDF_FILES[clientKey] || {}).every((name) => fs.existsSync(path.join(dir, name)));
}

export async function ensureFormPdfs(options = {}) {
  if (options.dir) return fillPurpleReturn(options.dir);
  const keys = options.clientKey ? [options.clientKey] : Object.keys(FILLERS);
  let last = null;
  for (const clientKey of keys) {
    const dir = outDir(clientKey);
    const reportPath = path.join(dir, "report.json");
    const ready = !options.force && fs.existsSync(reportPath) && filesReady(clientKey, dir);
    last = ready ? JSON.parse(fs.readFileSync(reportPath, "utf8")) : await FILLERS[clientKey](dir);
  }
  return last;
}

function sliceReport(report, prefix) {
  if (!report) return null;
  const keep = (item) => String(item.line || "").startsWith(prefix);
  const filled = (report.filled || []).filter(keep);
  const blank = (report.blank || []).filter(keep);
  return {
    ...report,
    filled,
    blank,
    notes: (report.notes || []).filter(keep),
    problems: (report.problems || []).filter(keep),
    filledCount: filled.length,
    totalCount: filled.length + blank.length,
  };
}

const SLICE = {
  "sch-b": "Schedule B",
  "sch-k": "Schedule K",
  "sch-l": "Schedule L",
  m1: "Schedule M-1",
  m2: "Schedule M-2",
};

export function pdfViewFor(key, reports = null, clientKey = "purple-hat") {
  if (FLORIDA_KEYS[key]) {
    const label = key === "fl-f1120" ? "Florida F-1120" : "Florida F-1065";
    return {
      status: FLORIDA_STATUS,
      pdf: {
        ready: false,
        hold: true,
        yearLabel: "Florida form",
        linesFilled: 0,
        linesTotal: 0,
        filled: [],
        blank: [{ line: label, reason: FLORIDA_BLOCK }],
        notes: [],
        problems: [],
      },
    };
  }
  const sourceKey = resolveKey(clientKey, key);
  if (!PDF_FILES[clientKey]?.[sourceKey]) return null;
  const pack = reports || readFormReports(clientKey);
  const alias = ALIAS[clientKey]?.[key];
  const report = alias && SLICE[key] ? sliceReport(pack[sourceKey], SLICE[key]) : pack[sourceKey];
  const filledCount = report?.filledCount || 0;
  const ready = Boolean(formPdfPath(key, clientKey) && report && (filledCount > 0 || alias));
  const status = filledCount > 0 ? "Filled - draft" : (alias && ready ? "Waiting on client" : "Not generated");
  return {
    status,
    pdf: {
      ready,
      hold: false,
      page: alias ? alias[1] : 1,
      yearLabel: "2026 IRS form",
      linesFilled: report?.filledCount || 0,
      linesTotal: report?.totalCount || 0,
      filled: report?.filled || [],
      blank: report?.blank || [{ line: "PDF", reason: "The draft PDF has not been generated." }],
      notes: report?.notes || [],
      problems: report?.problems || [],
    },
  };
}

export async function tryFloridaDownload(key) {
  const url = FLORIDA_KEYS[key];
  if (!url) return { ok: false, reason: "That form is not a Florida download." };
  const dest = path.join(blankDir, `${key}.pdf`);
  const tmp = `${dest}.${process.pid}.tmp`;
  try {
    const { execFile } = await import("node:child_process");
    await new Promise((resolve, reject) => {
      execFile("curl.exe", ["-L", "--fail", "--max-time", "25", "-A", "Mozilla/5.0", "-o", tmp, url], { timeout: 30000 }, (error) => {
        if (error) reject(error);
        else resolve();
      });
    });
    const size = fs.existsSync(tmp) ? fs.statSync(tmp).size : 0;
    const head = size > 5 ? fs.readFileSync(tmp).subarray(0, 5).toString() : "";
    if (head !== "%PDF-" || size < 10000) {
      fs.rmSync(tmp, { force: true });
      return { ok: false, reason: "The download did not return an official PDF. The form stays on hold." };
    }
    fs.rmSync(dest, { force: true });
    fs.renameSync(tmp, dest);
    return { ok: true, reason: "The official blank downloaded. The Florida return is still not filled." };
  } catch {
    fs.rmSync(tmp, { force: true });
    return { ok: false, reason: FLORIDA_BLOCK };
  }
}

export function clientHasPdf(clientKey, key) {
  return Boolean(PDF_FILES[clientKey]?.[resolveKey(clientKey, key)] || FLORIDA_KEYS[key]);
}
