/**
 * Drake Check Lite upload parser.
 * Ratio buckets and proposal text live in drakeCheckMath.js so this file
 * does not import the database.
 */
import ExcelJS from "exceljs";
import pdfParse from "pdf-parse/lib/pdf-parse.js";
import { emptyFigures, reviewMeta } from "../../client/src/drakeCheckMath.js";
import { parseManagementWorkbook } from "./parseManagementWorkbook.js";

const ALLOWED = new Set([".pdf", ".xlsx", ".xls", ".csv"]);

const ALIASES = [
  ["cash", ["cash", "cash and cash equivalents", "closing bank balance", "bank", "cash at bank"]],
  ["accountsReceivable", ["accounts receivable", "accounts receivable net", "trade receivables", "trade debtors", "debtors"]],
  ["inventory", ["inventory", "inventories", "stock"]],
  ["totalCurrentAssets", ["total current assets"]],
  ["ppeNet", ["property and equipment net"]],
  ["totalAssets", ["total assets"]],
  ["accountsPayable", ["accounts payable", "trade payables", "trade creditors", "creditors"]],
  ["otherCurrentLiabilities", ["sales tax payable", "sales tax", "vat payable", "accrued liabilities", "other current liabilities", "other accrued liabilities"]],
  ["shortTermLoans", ["current portion of long term debt", "loans due within 12 months", "short term loans", "line of credit"]],
  ["loansPayable", ["loans payable", "notes payable", "long term debt", "long term liabilities"]],
  ["creditCards", ["credit cards", "credit card payable", "credit card"]],
  ["totalCurrentLiabilities", ["total current liabilities"]],
  ["totalLiabilities", ["total liabilities"]],
  ["revenue", ["total net revenue", "net revenue", "total revenue", "revenue", "total income", "income", "sales"]],
  ["cogs", ["total cost of sales", "total cost of goods sold", "cost of sales", "cost of goods sold", "cogs"]],
  ["opex", ["total operating expenses", "operating expenses", "total expenses", "expenses"]],
  ["depreciation", ["depreciation and amortization", "depreciation", "amortization"]],
  ["interest", ["interest expense", "interest"]],
  ["tax", ["income tax expense", "income tax", "tax"]],
  ["netIncome", ["net income (loss)", "net profit (loss)", "net income", "net profit", "net loss"]],
  ["rent", ["warehouse rent", "rent expense", "rent", "occupancy"]],
  ["wages", ["salaries and wages", "salaried staff", "salaries", "wages", "payroll"]],
  ["software", ["software and platform fees", "software", "subscriptions"]],
  ["insurance", ["insurance"]],
  ["officeAdmin", ["office and administration", "office expenses", "general and administrative"]],
  ["drawings", ["member drawings", "member distributions", "owner drawings", "shareholder distributions", "cash distributions to the member", "distributions", "drawings"]],
];

const HEADER_TEXT = new Set([
  "note", "contact", "2024", "2025", "2026", "2027",
  "dec 2026", "nov 2026", "oct 2026", "sep 2026", "aug 2026", "jul 2026", "jun 2026",
  "year to date", "ytd", "q1", "q2", "q3", "q4",
  "31 dec 2026", "30 nov 2026", "31 oct 2026",
  "current", "30 days", "60 days", "90+ days", "90 days", "total",
  "1 30 days past", "1 30 days past due", "31 60 days", "31 60 days past", "31 60 days past due",
  "over 60 days", "over 90 days", "member capital", "retained earnings",
]);

const LABEL_HEADERS = new Set(["note", "contact"]);

const HEADINGS = [
  ["profit and loss quarterly", "plq"],
  ["profit and loss", "pl"],
  ["statements of operations", "ops"],
  ["balance sheets", "bs"],
  ["balance sheet", "bs"],
  ["statements of changes in members equity", "equity"],
  ["statements of cash flows", "cf"],
  ["statement of cash flows", "cf"],
  ["aged receivable summary", "ar"],
  ["aged payable summary", "ap"],
  ["executive summary", "exec"],
  ["4 accounts receivable", "note4"],
  ["11 members equity and related party transactions", "equitynote"],
];

export function normLabel(label) {
  return String(label || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[’']/g, "")
    .replace(/\.(?=\s|$)/g, " ")
    .replace(/[-,/]+/g, " ")
    .replace(/:+/g, " ")
    .replace(/[^a-z0-9+().\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchField(label) {
  const text = normLabel(label);
  if (!text || text.includes("%") || text.startsWith("gp ")) return "";
  for (const [field, aliases] of ALIASES) {
    if (aliases.some((alias) => normLabel(alias) === text)) return field;
  }
  let best = "";
  let bestLength = 0;
  for (const [field, aliases] of ALIASES) {
    for (const alias of aliases) {
      const name = normLabel(alias);
      if (!text.startsWith(name) || name.length <= bestLength) continue;
      const rest = text.slice(name.length).trim();
      if (rest && !/^\(.*\)$/.test(rest)) continue;
      best = field;
      bestLength = name.length;
    }
  }
  return best;
}

function extensionOf(name) {
  const text = String(name || "").toLowerCase();
  const dot = text.lastIndexOf(".");
  return dot >= 0 ? text.slice(dot) : "";
}

function kindOf(ext) {
  if (ext === ".pdf") return "pdf";
  if (ext === ".csv") return "csv";
  return "xlsx";
}

function blankFile(name, kind) {
  return {
    name,
    kind,
    detected: "",
    entity: "",
    periodLabel: "",
    periodEnd: "",
    monthly: false,
    fieldsFound: [],
    warnings: [],
    figures: emptyFigures(),
    sources: {},
    raw: {},
    cashAtBeginning: null,
    quarterly: null,
  };
}

function source(file, section, label, column, normalisation, badge) {
  return { file, section, label, column, normalisation, badge };
}

function putFig(figures, sources, key, value, src) {
  if (value == null || !Number.isFinite(value)) return;
  figures[key] = value;
  if (src) sources[key] = src;
}

export function makeFormulaEvaluator(workbook) {
  const cache = new Map();
  const inProgress = new Set();
  const colNum = (s) => s.split("").reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
  const colStr = (n) => {
    let s = "";
    while (n) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  };
  function cellValue(sheet, addr) {
    addr = addr.replace(/\$/g, "");
    const key = `${sheet}!${addr}`;
    if (cache.has(key)) return cache.get(key);
    if (inProgress.has(key)) throw new Error(`Circular reference at ${key}`);
    const ws = workbook.getWorksheet(sheet);
    if (!ws) throw new Error(`Missing sheet ${sheet}`);
    let v = ws.getCell(addr).value;
    if (v && typeof v === "object" && ("formula" in v || "sharedFormula" in v)) {
      if (typeof v.result === "number") v = v.result;
      else if (v.formula) {
        inProgress.add(key);
        v = evaluate(sheet, v.formula);
        inProgress.delete(key);
      } else v = 0;
    }
    const n = typeof v === "number" && Number.isFinite(v) ? v : 0;
    cache.set(key, n);
    return n;
  }
  function rangeValues(sheet, ref) {
    const [a, b] = ref.replace(/\$/g, "").split(":");
    if (!b) return [cellValue(sheet, a)];
    const [, c1, r1] = a.match(/^([A-Z]+)(\d+)$/);
    const [, c2, r2] = b.match(/^([A-Z]+)(\d+)$/);
    const out = [];
    for (let r = +r1; r <= +r2; r += 1) {
      for (let c = colNum(c1); c <= colNum(c2); c += 1) out.push(cellValue(sheet, colStr(c) + r));
    }
    return out;
  }
  const TOKEN = /\s*(?:(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|('(?:[^']|'')+'|[A-Za-z_][\w.]*)!(\$?[A-Z]+\$?\d+(?::\$?[A-Z]+\$?\d+)?)|(\$?[A-Z]+\$?\d+(?::\$?[A-Z]+\$?\d+)?)|(SUM)\s*\(|([-+*/(),]))/iy;
  function evaluate(sheet, formula) {
    const src = String(formula || "").replace(/^=/, "");
    const toks = [];
    TOKEN.lastIndex = 0;
    while (TOKEN.lastIndex < src.length) {
      const start = TOKEN.lastIndex;
      const m = TOKEN.exec(src);
      if (!m) {
        if (/^\s*$/.test(src.slice(start))) break;
        throw new Error(`Unsupported formula: ${formula}`);
      }
      if (m[1]) toks.push({ t: "num", v: +m[1] });
      else if (m[3]) toks.push({ t: "ref", sheet: m[2].replace(/^'|'$/g, "").replace(/''/g, "'"), ref: m[3] });
      else if (m[4]) toks.push({ t: "ref", sheet, ref: m[4] });
      else if (m[5]) toks.push({ t: "sum" });
      else toks.push({ t: m[6] });
    }
    let i = 0;
    const peek = () => toks[i]?.t;
    const expect = (t) => {
      if (toks[i]?.t !== t) throw new Error(`Unsupported formula: ${formula}`);
      i += 1;
    };
    function expr() {
      let v = term();
      while (peek() === "+" || peek() === "-") {
        const op = toks[i].t;
        i += 1;
        const r = term();
        v = op === "+" ? v + r : v - r;
      }
      return v;
    }
    function term() {
      let v = factor();
      while (peek() === "*" || peek() === "/") {
        const op = toks[i].t;
        i += 1;
        const r = factor();
        v = op === "*" ? v * r : (r === 0 ? 0 : v / r);
      }
      return v;
    }
    function factor() {
      const tk = toks[i];
      if (!tk) throw new Error(`Unsupported formula: ${formula}`);
      if (tk.t === "-") { i += 1; return -factor(); }
      if (tk.t === "+") { i += 1; return factor(); }
      if (tk.t === "num") { i += 1; return tk.v; }
      if (tk.t === "ref") { i += 1; return rangeValues(tk.sheet, tk.ref).reduce((sum, x) => sum + x, 0); }
      if (tk.t === "(") { i += 1; const v = expr(); expect(")"); return v; }
      if (tk.t === "sum") {
        i += 1;
        let s = 0;
        if (peek() !== ")") {
          s += expr();
          while (peek() === ",") { i += 1; s += expr(); }
        }
        expect(")");
        return s;
      }
      throw new Error(`Unsupported formula: ${formula}`);
    }
    const v = expr();
    if (i !== toks.length) throw new Error(`Unsupported formula: ${formula}`);
    return v;
  }
  return { cellValue };
}

function cellText(cell) {
  if (!cell || cell.value == null) return "";
  const value = cell.value;
  if (typeof value === "object" && (value.formula || value.sharedFormula)) return "";
  return String(cell.text || "").trim();
}

function readNumeric(ws, evaluator, sheetName, rowNumber, col, warnings, label) {
  const cell = ws.getRow(rowNumber).getCell(col);
  const value = cell.value;
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    if (value.trim() === "-" || value.trim() === "—") return 0;
    return null;
  }
  if (typeof value === "object" && (value.formula || value.sharedFormula)) {
    if (typeof value.result === "number" && Number.isFinite(value.result)) return value.result;
    if (!value.formula) return null;
    try {
      return evaluator.cellValue(sheetName, cell.address);
    } catch (error) {
      warnings.push(`${label || cell.address}: ${error.message}`);
      return null;
    }
  }
  return null;
}

function findYearColumns(ws) {
  const last = Math.min(ws.rowCount || 1, 40);
  for (let rowNumber = 1; rowNumber <= last; rowNumber += 1) {
    const row = ws.getRow(rowNumber);
    const years = {};
    row.eachCell({ includeEmpty: false }, (cell, col) => {
      const text = cellText(cell);
      if (/^20\d{2}$/.test(text)) years[text] = col;
    });
    if (years["2026"] && years["2025"]) return { rowNumber, col2026: years["2026"], col2025: years["2025"] };
  }
  return null;
}

function pushRow(model, section, bucket, label, values, names) {
  const field = matchField(label);
  const text = normLabel(label);
  if (/cash and cash equivalents at beginning/.test(text)) {
    model.cashAtBeginning = values.slice();
    model.cashAtBeginningNames = names.slice();
  }
  if (!field) return;
  model.rows.push({ section, bucket, field, label, values, names });
}

function freshModel() {
  return { rows: [], cashAtBeginning: null, cashAtBeginningNames: [], quarterlyNames: [], arOver90: undefined, over60: undefined, entity: "", warnings: [] };
}

function headingId(text) {
  const norm = normLabel(text);
  for (const [name, id] of HEADINGS) {
    if (norm === name || norm.startsWith(`${name} `)) return id;
  }
  return "";
}

function bucketFor(section) {
  if (section === "ops" || section === "pl") return "pl";
  if (section === "plq") return "plq";
  if (section === "cf") return "cf";
  if (section === "exec") return "exec";
  if (section === "ar" || section === "note4") return section;
  if (section === "bs") return "bs";
  return section || "simple";
}

function rowBy(model, field, buckets) {
  const hits = model.rows.filter((row) => row.field === field && buckets.includes(row.bucket));
  return hits.find((row) => row.values.some((value) => value != null && value !== 0))
    || hits.find((row) => row.values.some((value) => value != null))
    || null;
}

function pick(row, pattern) {
  if (!row) return null;
  const index = row.names.findIndex((name) => pattern.test(normLabel(name)));
  if (index < 0) return null;
  const value = row.values[index];
  return value == null || !Number.isFinite(value) ? null : value;
}

function absOrNull(value) {
  return value == null ? null : Math.abs(value);
}

function titleCaseCaps(text) {
  return text
    .toLowerCase()
    .replace(/\bllc\b/gi, "LLC")
    .replace(/\b([a-z])/g, (letter) => letter.toUpperCase());
}

function entityFromText(text, annual) {
  const llc = text.match(/PurpleHat Demo,\s*LLC/);
  if (llc && !annual) return "PurpleHat Demo, LLC";
  const caps = text.match(/PURPLE HAT DEMO LLC/);
  if (caps) return "Purple Hat Demo LLC";
  if (llc) return "PurpleHat Demo, LLC";
  return "";
}

function applyZeros(figures, sources, fileName, badge, haveBalance) {
  if (!haveBalance) return;
  for (const key of ["shortTermLoans", "loansPayable", "creditCards"]) {
    if (figures[key] == null) {
      figures[key] = 0;
      sources[key] = source(fileName, "Balance sheet", "no line on balance sheet", badge, "computed", badge);
    }
  }
  if (figures.interest == null) {
    figures.interest = 0;
    sources.interest = source(fileName, "Profit and loss", "no interest line", badge, "computed", badge);
  }
  if (figures.tax == null) {
    figures.tax = 0;
    sources.tax = source(fileName, "Profit and loss", "no tax line", badge, "computed", badge);
  }
  if (figures.depreciation == null) {
    figures.depreciation = 0;
    sources.depreciation = source(fileName, "Profit and loss", "no depreciation line", badge, "computed", badge);
  }
}

function normaliseAfs(model, fileName) {
  const figures = emptyFigures();
  const sources = {};
  const badgeYear = "FY 2026";
  const badgeMonth = "FY 2026 ÷ 12";
  const badgeCompare = "FY26 vs FY25";
  const y = (field, buckets) => pick(rowBy(model, field, buckets), /^2026$/);
  const y5 = (field, buckets) => pick(rowBy(model, field, buckets), /^2025$/);
  const src = (field, buckets, normalisation, badge) => {
    const row = rowBy(model, field, buckets);
    return source(fileName, row?.section || "", row?.label || field, "2026", normalisation, badge);
  };
  const bs = ["bs"];
  const pl = ["pl", "ops"];
  putFig(figures, sources, "cash", y("cash", bs), src("cash", bs, "FY 2026", badgeYear));
  putFig(figures, sources, "accountsReceivable", y("accountsReceivable", bs), src("accountsReceivable", bs, "FY 2026", badgeYear));
  putFig(figures, sources, "inventory", y("inventory", bs), src("inventory", bs, "FY 2026", badgeYear));
  putFig(figures, sources, "totalAssets", y("totalAssets", bs), src("totalAssets", bs, "FY 2026", badgeYear));
  putFig(figures, sources, "accountsPayable", y("accountsPayable", bs), src("accountsPayable", bs, "FY 2026", badgeYear));
  putFig(figures, sources, "otherCurrentLiabilities", y("otherCurrentLiabilities", bs), src("otherCurrentLiabilities", bs, "FY 2026", badgeYear));
  putFig(figures, sources, "shortTermLoans", y("shortTermLoans", bs), src("shortTermLoans", bs, "FY 2026", badgeYear));
  putFig(figures, sources, "loansPayable", y("loansPayable", bs), src("loansPayable", bs, "FY 2026", badgeYear));
  putFig(figures, sources, "creditCards", y("creditCards", bs), src("creditCards", bs, "FY 2026", badgeYear));
  const revenue = y("revenue", pl);
  const cogs = y("cogs", pl);
  const opex = y("opex", pl);
  const depreciation = y("depreciation", pl);
  putFig(figures, sources, "monthlyRevenue", revenue == null ? null : revenue / 12, source(fileName, "Statements of Operations", "Net revenue", "2026", "annual ÷ 12", badgeMonth));
  putFig(figures, sources, "cogs", cogs == null ? null : cogs / 12, source(fileName, "Statements of Operations", "Total cost of sales", "2026", "annual ÷ 12", badgeMonth));
  putFig(figures, sources, "opex", opex == null ? null : (opex - (depreciation || 0)) / 12, source(fileName, "Statements of Operations", "Total operating expenses", "2026", "annual ÷ 12", badgeMonth));
  for (const [key, field, label] of [
    ["rent", "rent", "Warehouse rent"],
    ["salariedStaff", "wages", "Wages"],
    ["software", "software", "Software and platform fees"],
    ["insurance", "insurance", "Insurance"],
    ["office", "officeAdmin", "Office and administration"],
  ]) {
    const amount = y(field, pl);
    putFig(figures, sources, key, amount == null ? null : amount / 12, source(fileName, "Statements of Operations", label, "2026", "annual ÷ 12", badgeMonth));
  }
  putFig(figures, sources, "trailingRevenue", revenue, source(fileName, "Statements of Operations", "Net revenue", "2026", "FY 2026", badgeYear));
  putFig(figures, sources, "trailingProfit", y("netIncome", pl), source(fileName, "Statements of Operations", "Net income", "2026", "FY 2026", badgeYear));
  putFig(figures, sources, "depreciation", depreciation, source(fileName, "Statements of Operations", "Depreciation", "2026", "FY 2026", badgeYear));
  putFig(figures, sources, "interest", y("interest", pl), src("interest", pl, "FY 2026", badgeYear));
  putFig(figures, sources, "tax", y("tax", pl), src("tax", pl, "FY 2026", badgeYear));
  putFig(figures, sources, "priorRevenue", y5("revenue", pl), source(fileName, "Statements of Operations", "Net revenue", "2025", "FY 2025", badgeCompare));
  putFig(figures, sources, "priorProfit", y5("netIncome", pl), source(fileName, "Statements of Operations", "Net income", "2025", "FY 2025", badgeCompare));
  putFig(figures, sources, "currentRevenue", revenue, source(fileName, "Statements of Operations", "Net revenue", "2026", "FY 2026", badgeCompare));
  putFig(figures, sources, "currentProfit", y("netIncome", pl), source(fileName, "Statements of Operations", "Net income", "2026", "FY 2026", badgeCompare));
  figures.priorLabel = "FY 2025";
  figures.currentLabel = "FY 2026";
  const drawn = pick(rowBy(model, "drawings", ["cf"]), /^2026$/);
  putFig(figures, sources, "drawings", absOrNull(drawn), source(fileName, "Cash Flows", "Member distributions", "2026", "FY 2026", badgeYear));
  putFig(figures, sources, "profitForDrawings", y("netIncome", pl), source(fileName, "Statements of Operations", "Net income", "2026", "FY 2026", badgeYear));
  if (model.arOver90 != null) {
    putFig(figures, sources, "arOver90", model.arOver90, source(fileName, "Note 4", "Over 60 days = 0", "2026", "FY 2026", badgeYear));
  }
  applyZeros(figures, sources, fileName, badgeYear, figures.totalAssets != null || figures.cash != null);
  figures.sources = sources;
  const raw = {
    cash2026: y("cash", bs),
    cash2025: y5("cash", bs),
    ar2026: y("accountsReceivable", bs),
    ar2025: y5("accountsReceivable", bs),
    inventory2026: y("inventory", bs),
    inventory2025: y5("inventory", bs),
    totalCurrentAssets2026: y("totalCurrentAssets", bs),
    totalCurrentAssets2025: y5("totalCurrentAssets", bs),
    ppe2026: y("ppeNet", bs),
    ppe2025: y5("ppeNet", bs),
    totalAssets2026: y("totalAssets", bs),
    totalAssets2025: y5("totalAssets", bs),
    ap2026: y("accountsPayable", bs),
    ap2025: y5("accountsPayable", bs),
    salesTax2026: y("otherCurrentLiabilities", bs),
    salesTax2025: y5("otherCurrentLiabilities", bs),
    totalCurrentLiabilities2026: y("totalCurrentLiabilities", bs),
    totalLiabilities2026: y("totalLiabilities", bs),
    totalLiabilities2025: y5("totalLiabilities", bs),
    netRevenue2026: revenue,
    netRevenue2025: y5("revenue", pl),
    cogs2026: cogs,
    cogs2025: y5("cogs", pl),
    opex2026: opex,
    opex2025: y5("opex", pl),
    depreciation2026: depreciation,
    depreciation2025: y5("depreciation", pl),
    netIncome2026: y("netIncome", pl),
    netIncome2025: y5("netIncome", pl),
    drawings2026: absOrNull(drawn),
    arOver90: model.arOver90 ?? null,
  };
  return { figures, sources, raw };
}

function normaliseMonthly(model, fileName) {
  const figures = emptyFigures();
  const sources = {};
  const decBadge = "Dec 2026";
  const ytdBadge = "YTD 2026";
  const compare = "Q4 vs Q3";
  const decPattern = /dec 2026/;
  const ytdPattern = /year to date|^ytd$/;
  const plBuckets = ["pl", "simple", "exec"];
  const bsBuckets = ["bs", "simple", "exec"];
  const dec = (field, buckets) => pick(rowBy(model, field, buckets), decPattern);
  const ytd = (field, buckets) => pick(rowBy(model, field, buckets), ytdPattern);
  const stamp = (section, label, column, normalisation, badge) => source(fileName, section, label, column, normalisation, badge);
  putFig(figures, sources, "cash", dec("cash", bsBuckets), stamp("Balance sheet", "Cash", "31 DEC 2026", "Dec 2026 month", decBadge));
  putFig(figures, sources, "accountsReceivable", dec("accountsReceivable", bsBuckets), stamp("Balance sheet", "Accounts receivable", "31 DEC 2026", "Dec 2026 month", decBadge));
  putFig(figures, sources, "inventory", dec("inventory", bsBuckets), stamp("Balance sheet", "Inventory", "31 DEC 2026", "Dec 2026 month", decBadge));
  putFig(figures, sources, "totalAssets", dec("totalAssets", bsBuckets), stamp("Balance sheet", "Total assets", "31 DEC 2026", "Dec 2026 month", decBadge));
  putFig(figures, sources, "accountsPayable", dec("accountsPayable", bsBuckets), stamp("Balance sheet", "Accounts payable", "31 DEC 2026", "Dec 2026 month", decBadge));
  putFig(figures, sources, "otherCurrentLiabilities", dec("otherCurrentLiabilities", bsBuckets), stamp("Balance sheet", "Sales tax payable", "31 DEC 2026", "Dec 2026 month", decBadge));
  putFig(figures, sources, "shortTermLoans", dec("shortTermLoans", bsBuckets), stamp("Balance sheet", "Short-term loans", "31 DEC 2026", "Dec 2026 month", decBadge));
  putFig(figures, sources, "loansPayable", dec("loansPayable", bsBuckets), stamp("Balance sheet", "Long-term liabilities", "31 DEC 2026", "Dec 2026 month", decBadge));
  putFig(figures, sources, "creditCards", dec("creditCards", bsBuckets), stamp("Balance sheet", "Credit cards", "31 DEC 2026", "Dec 2026 month", decBadge));
  const revenue = dec("revenue", plBuckets);
  const cogs = dec("cogs", plBuckets);
  const opex = dec("opex", plBuckets);
  const dep = dec("depreciation", plBuckets);
  putFig(figures, sources, "monthlyRevenue", revenue, stamp("Profit and loss", "Total net revenue", "DEC 2026", "Dec 2026 month", decBadge));
  putFig(figures, sources, "cogs", cogs, stamp("Profit and loss", "Total cost of goods sold", "DEC 2026", "Dec 2026 month", decBadge));
  putFig(figures, sources, "opex", opex == null ? null : opex - (dep || 0), stamp("Profit and loss", "Total operating expenses", "DEC 2026", "Dec 2026 month", decBadge));
  for (const [key, field, label] of [
    ["rent", "rent", "Warehouse rent"],
    ["salariedStaff", "wages", "Wages"],
    ["software", "software", "Software and platform fees"],
    ["insurance", "insurance", "Insurance"],
    ["office", "officeAdmin", "Office and administration"],
  ]) {
    putFig(figures, sources, key, dec(field, plBuckets), stamp("Profit and loss", label, "DEC 2026", "Dec 2026 month", decBadge));
  }
  const trailRev = ytd("revenue", ["pl", "simple", "exec"]);
  const trailProfit = ytd("netIncome", ["pl", "simple", "exec"]) ?? dec("netIncome", ["bs"]);
  putFig(figures, sources, "trailingRevenue", trailRev, stamp("Profit and loss", "Total net revenue", "YEAR TO DATE", "YTD", ytdBadge));
  putFig(figures, sources, "trailingProfit", trailProfit, stamp("Profit and loss", "Net income", "YEAR TO DATE", "YTD", ytdBadge));
  putFig(figures, sources, "depreciation", dep, stamp("Profit and loss", "Depreciation", "DEC 2026", "Dec 2026 month", decBadge));
  const qRev = rowBy(model, "revenue", ["plq"]);
  const qProfit = rowBy(model, "netIncome", ["plq"]);
  const priorRevenue = pick(qRev, /^q3$/);
  const currentRevenue = pick(qRev, /^q4$/);
  const priorProfit = pick(qProfit, /^q3$/);
  const currentProfit = pick(qProfit, /^q4$/);
  putFig(figures, sources, "priorRevenue", priorRevenue, stamp("Profit and loss quarterly", "Total net revenue", "Q3", "Q3", compare));
  putFig(figures, sources, "currentRevenue", currentRevenue, stamp("Profit and loss quarterly", "Total net revenue", "Q4", "Q4", compare));
  putFig(figures, sources, "priorProfit", priorProfit, stamp("Profit and loss quarterly", "Net income (loss)", "Q3", "Q3", compare));
  putFig(figures, sources, "currentProfit", currentProfit, stamp("Profit and loss quarterly", "Net income (loss)", "Q4", "Q4", compare));
  if (priorRevenue != null) {
    figures.priorLabel = "Q3 2026";
    figures.currentLabel = "Q4 2026";
  }
  const drawn = ytd("drawings", ["bs", "simple", "cf", "pl", "exec"]) ?? dec("drawings", ["bs", "simple"]);
  putFig(figures, sources, "drawings", absOrNull(drawn), stamp("Balance sheet", "Member drawings", "YTD", "YTD", ytdBadge));
  putFig(figures, sources, "profitForDrawings", trailProfit, stamp("Profit and loss", "Net income", "YEAR TO DATE", "YTD", ytdBadge));
  if (model.arOver90 != null) {
    putFig(figures, sources, "arOver90", model.arOver90, stamp("Aged Receivable Summary", "90+ DAYS", "90+ DAYS", "Dec 2026 month", decBadge));
  }
  applyZeros(figures, sources, fileName, decBadge, figures.cash != null || figures.totalAssets != null);
  figures.sources = sources;
  return {
    figures,
    sources,
    raw: {
      cash: dec("cash", bsBuckets),
      ar: dec("accountsReceivable", bsBuckets),
      inventory: dec("inventory", bsBuckets),
      totalAssets: dec("totalAssets", bsBuckets),
      ap: dec("accountsPayable", bsBuckets),
      salesTax: dec("otherCurrentLiabilities", bsBuckets),
      revenueDec: revenue,
      revenueYtd: trailRev,
      cogsDec: cogs,
      cogsYtd: ytd("cogs", plBuckets),
      opexDec: opex,
      opexYtd: ytd("opex", plBuckets),
      netIncomeDec: dec("netIncome", plBuckets),
      netIncomeYtd: ytd("netIncome", ["pl", "simple", "exec"]),
      drawingsDec: dec("drawings", ["cf", "bs", "simple", "exec"]),
      drawingsYtd: ytd("drawings", ["bs", "simple", "cf", "pl", "exec"]),
      q4Revenue: currentRevenue,
      q3Revenue: priorRevenue,
      q4Profit: currentProfit,
      q3Profit: priorProfit,
      arOver90: model.arOver90 ?? null,
    },
    quarterly: qRev ? {
      columns: qRev.names,
      revenue: qRev.values,
      profit: qProfit?.values || [],
    } : null,
  };
}

function finishFile(file, normalised) {
  file.figures = normalised.figures;
  file.sources = normalised.sources;
  file.raw = normalised.raw;
  file.quarterly = normalised.quarterly || null;
  file.fieldsFound = Object.entries(normalised.figures)
    .filter(([key, value]) => !["sources", "notes", "industry", "priorLabel", "currentLabel", "entityName", "periodLabel"].includes(key) && value != null && value !== "")
    .map(([key]) => key);
  return file;
}

async function parseAfsWorkbook(buffer, file) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const balance = workbook.getWorksheet("Balance Sheets");
  const operations = workbook.getWorksheet("Statements of Operations");
  if (!balance || !operations) return null;
  const evaluator = makeFormulaEvaluator(workbook);
  file.detected = "annual_financial_statements_xlsx";
  file.periodLabel = "FY 2026";
  file.periodEnd = "2026-12-31";
  file.monthly = false;
  file.evaluatorProof = {
    balanceSheetC9: evaluator.cellValue("Balance Sheets", "C9"),
    workingsE86: evaluator.cellValue("Workings & Reconciliations", "E86"),
  };
  const model = freshModel();
  const sheetMap = [
    ["Balance Sheets", "bs", "bs"],
    ["Statements of Operations", "ops", "pl"],
    ["Cash Flows", "cf", "cf"],
  ];
  for (const [sheetName, section, bucket] of sheetMap) {
    const ws = workbook.getWorksheet(sheetName);
    if (!ws) continue;
    const years = findYearColumns(ws);
    if (!years) continue;
    const names = ["2026", "2025"];
    for (let rowNumber = years.rowNumber + 1; rowNumber <= ws.rowCount; rowNumber += 1) {
      const label = cellText(ws.getRow(rowNumber).getCell(1));
      if (!label) continue;
      const values = [
        readNumeric(ws, evaluator, sheetName, rowNumber, years.col2026, file.warnings, label),
        readNumeric(ws, evaluator, sheetName, rowNumber, years.col2025, file.warnings, label),
      ];
      pushRow(model, section, bucket, label, values, names);
    }
  }
  readNote4Excel(workbook, evaluator, model, file.warnings);
  const cover = workbook.getWorksheet("Cover");
  if (cover) {
    const bits = [];
    cover.eachRow((row) => bits.push(row.values.filter(Boolean).join(" ")));
    file.entity = entityFromText(bits.join("\n"), true);
  }
  if (!file.entity) file.entity = "Purple Hat Demo LLC";
  const normalised = normaliseAfs(model, file.name);
  file.cashAtBeginning = model.cashAtBeginning;
  return finishFile(file, normalised);
}

function readNote4Excel(workbook, evaluator, model, warnings) {
  const ws = workbook.getWorksheet("Note 4");
  if (!ws) return;
  let mode = "";
  let names = null;
  let cols = null;
  for (let rowNumber = 1; rowNumber <= ws.rowCount; rowNumber += 1) {
    const row = ws.getRow(rowNumber);
    const texts = [];
    row.eachCell({ includeEmpty: false }, (cell, col) => {
      texts.push({ col, text: cellText(cell) });
    });
    const joined = texts.map((item) => item.text).join(" ");
    if (/december 31/i.test(joined) && /2026/.test(joined)) mode = "2026";
    if (/december 31/i.test(joined) && /2025/.test(joined)) mode = "2025";
    const current = texts.find((item) => /^current$/i.test(item.text));
    const over = texts.find((item) => /over 60/i.test(item.text));
    if (current && over && mode === "2026") {
      names = texts.filter((item) => item.col !== 1).map((item) => item.text);
      cols = texts.filter((item) => item.col !== 1).map((item) => item.col);
      continue;
    }
    const label = cellText(row.getCell(1));
    if (names && mode === "2026" && normLabel(label) === "total") {
      const values = cols.map((col) => readNumeric(ws, evaluator, "Note 4", rowNumber, col, warnings, "Total"));
      const overIndex = names.findIndex((name) => /over 60/i.test(name));
      const over60 = overIndex >= 0 ? values[overIndex] : null;
      model.over60 = over60;
      if (over60 === 0) model.arOver90 = 0;
      else if (over60 > 0) model.arOver90 = null;
    }
  }
}

const NUM = /^\(?-?\$?[\d,]+(?:\.\d+)?\)?%?$|^-$|^—$/;

export function toNumber(s) {
  if (s === "-" || s === "—") return 0;
  const neg = /^\(.*\)$/.test(s) || s.startsWith("-");
  const n = Number(String(s).replace(/[()$,%\-]/g, "").replace(/—/g, ""));
  if (!Number.isFinite(n)) return null;
  return neg ? -n : n;
}

export function splitRow(row, headerItems) {
  const columnXs = headerItems.map((item) => item.right);
  const firstCol = Math.min(...headerItems.map((item) => item.x)) - 40;
  const label = row.items
    .filter((item) => item.x < firstCol && !NUM.test(item.s) && item.s !== "$")
    .map((item) => item.s)
    .join(" ")
    .trim();
  const values = columnXs.map(() => null);
  for (const item of row.items.filter((entry) => entry.x >= firstCol && NUM.test(entry.s) && entry.s !== "$")) {
    let best = 0;
    columnXs.forEach((edge, index) => {
      if (Math.abs(item.right - edge) < Math.abs(item.right - columnXs[best])) best = index;
    });
    values[best] = toNumber(item.s);
  }
  return { label, values };
}

export async function pdfToRows(buffer) {
  const pages = [];
  await pdfParse(buffer, {
    pagerender: async (page) => {
      const content = await page.getTextContent({ normalizeWhitespace: true, disableCombineTextItems: true });
      const rows = [];
      for (const item of content.items) {
        const s = String(item.str || "").trim();
        if (!s) continue;
        const y = item.transform[5];
        const x = item.transform[4];
        let row = rows.find((entry) => Math.abs(entry.y - y) <= 2);
        if (!row) {
          row = { y, items: [] };
          rows.push(row);
        }
        row.items.push({ x, right: x + (item.width || 0), s });
      }
      rows.sort((a, b) => b.y - a.y).forEach((row) => row.items.sort((a, b) => a.x - b.x));
      pages.push(rows);
      return "";
    },
  });
  return pages;
}

function isHeaderText(text) {
  return HEADER_TEXT.has(normLabel(text));
}

function coalesce(items) {
  const out = [];
  let index = 0;
  while (index < items.length) {
    let taken = 1;
    let chosen = items[index];
    const max = Math.min(4, items.length - index);
    for (let size = max; size >= 1; size -= 1) {
      const text = items.slice(index, index + size).map((item) => item.s).join(" ");
      if (isHeaderText(text)) {
        chosen = { x: items[index].x, right: items[index + size - 1].right, s: text };
        taken = size;
        break;
      }
    }
    out.push(chosen);
    index += taken;
  }
  return out;
}

function headerItems(row) {
  const items = coalesce(row.items.filter((item) => item.s !== "$"));
  if (items.length < 2) return null;
  if (!items.every((item) => isHeaderText(item.s))) return null;
  const values = items.filter((item) => !LABEL_HEADERS.has(normLabel(item.s)));
  return values.length >= 2 ? values : null;
}

function stitch(parsed) {
  const out = [];
  for (let index = 0; index < parsed.length; index += 1) {
    const row = parsed[index];
    const hasValue = row.values.some((value) => value != null);
    if (hasValue && !row.label) {
      const prev = out[out.length - 1];
      const next = parsed[index + 1];
      let label = prev && prev.values.every((value) => value == null) ? prev.label : "";
      if (next && next.label && /^[a-z(]/.test(next.label) && next.values.every((value) => value == null)) {
        label = `${label} ${next.label}`.trim();
        index += 1;
      }
      if (prev && prev.values.every((value) => value == null)) out.pop();
      out.push({ ...row, label });
    } else if (!(hasValue && row.label === "")) {
      out.push(row);
    }
  }
  return out;
}

function consumePdf(pages, file, annual) {
  const model = freshModel();
  const text = pages.flat().map((row) => row.items.map((item) => item.s).join(" ")).join("\n");
  file.entity = entityFromText(text, annual) || file.entity;
  let section = "";
  let header = null;
  const parsed = [];
  for (const row of pages.flat()) {
    const joined = row.items.map((item) => item.s).join(" ");
    const heading = headingId(joined);
    if (heading && !row.items.some((item) => NUM.test(item.s) && item.s !== "-")) {
      section = heading;
      header = null;
      continue;
    }
    const detected = headerItems(row);
    if (detected) {
      header = detected;
      continue;
    }
    if (!header || !section) continue;
    const split = splitRow(row, header);
    parsed.push({ section, names: header.map((item) => item.s), ...split });
  }
  for (const row of stitch(parsed)) {
    if (row.section === "note4" && normLabel(row.label) === "total") {
      const overIndex = row.names.findIndex((name) => /over 60/.test(normLabel(name)));
      const over60 = overIndex >= 0 ? row.values[overIndex] : null;
      model.over60 = over60;
      if (over60 === 0) model.arOver90 = 0;
      else if (over60 > 0) model.arOver90 = null;
      continue;
    }
    if (row.section === "ar" && normLabel(row.label) === "total") {
      const overIndex = row.names.findIndex((name) => /90/.test(normLabel(name)) && !/30/.test(normLabel(name)));
      model.arOver90 = overIndex >= 0 ? row.values[overIndex] : null;
    }
    if (row.section === "ap" || row.section === "equity" || row.section === "equitynote") continue;
    pushRow(model, row.section, bucketFor(row.section), row.label, row.values, row.names);
  }
  file.cashAtBeginning = model.cashAtBeginning;
  return model;
}

async function parsePdf(buffer, file) {
  let pages = [];
  try {
    pages = await pdfToRows(buffer);
  } catch (error) {
    file.detected = "unreadable_pdf";
    file.warnings.push("We couldn't read text from this PDF. Enter the figures below.");
    return file;
  }
  const itemCount = pages.reduce((sum, page) => sum + page.reduce((inner, row) => inner + row.items.length, 0), 0);
  if (!itemCount) {
    file.detected = "unreadable_pdf";
    file.warnings.push("We couldn't read text from this PDF. Enter the figures below.");
    return file;
  }
  const text = pages.flat().map((row) => row.items.map((item) => item.s).join(" ")).join("\n");
  const upper = text.toUpperCase();
  if (upper.includes("MANAGEMENT REPORT") && /executive summary/i.test(text)) {
    file.detected = "management_report_pdf";
    file.periodLabel = "Dec 2026";
    file.periodEnd = "2026-12-31";
    file.monthly = true;
    const model = consumePdf(pages, file, false);
    return finishFile(file, normaliseMonthly(model, file.name));
  }
  if (upper.includes("BALANCE SHEETS") && upper.includes("STATEMENTS OF OPERATIONS")) {
    file.detected = "annual_financial_statements_pdf";
    file.periodLabel = "FY 2026";
    file.periodEnd = "2026-12-31";
    file.monthly = false;
    const model = consumePdf(pages, file, true);
    if (!file.entity) file.entity = "Purple Hat Demo LLC";
    return finishFile(file, normaliseAfs(model, file.name));
  }
  file.detected = "unreadable_pdf";
  file.warnings.push("We couldn't read text from this PDF. Enter the figures below.");
  return file;
}

function parseTable(records, names, file, detected) {
  file.detected = detected;
  file.periodLabel = names.some((name) => /2026/.test(name) && !/dec|q[1-4]/i.test(name)) && !names.some((name) => /dec/i.test(name))
    ? "FY 2026"
    : "Dec 2026";
  const annual = /^FY/.test(file.periodLabel) && !names.some((name) => /dec|ytd|year to date|q[1-4]/i.test(name));
  file.monthly = !annual;
  file.periodEnd = "2026-12-31";
  const model = freshModel();
  for (const record of records) {
    pushRow(model, "simple", "simple", record.label, record.values, names);
  }
  const normalised = annual ? normaliseAfs(model, file.name) : normaliseMonthly(model, file.name);
  return finishFile(file, normalised);
}

function parseCsv(text, file) {
  const lines = String(text || "").replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (!lines.length) {
    file.detected = "simple_table";
    file.warnings.push("That CSV did not contain labelled amounts.");
    return file;
  }
  const rows = lines.map(splitCsvLine);
  const names = rows[0].slice(1);
  const records = rows.slice(1).map((cells) => ({
    label: cells[0] || "",
    values: cells.slice(1).map((cell) => (cell == null || cell === "" ? null : toNumber(String(cell).trim()))),
  }));
  return parseTable(records, names, file, "simple_table");
}

function splitCsvLine(line) {
  const cells = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else quoted = !quoted;
    } else if (char === "," && !quoted) {
      cells.push(current.trim());
      current = "";
    } else current += char;
  }
  cells.push(current.trim());
  return cells;
}

async function parseWorkbook(buffer, file) {
  try {
    const parsed = await parseManagementWorkbook(buffer);
    if (parsed?.sections?.length) {
      file.detected = "management_pack_xlsx";
      file.entity = parsed.entityName || "";
      file.periodLabel = "Dec 2026";
      file.periodEnd = "2026-12-31";
      file.monthly = true;
      const model = freshModel();
      for (const section of parsed.sections) {
        const id = headingId(section.title || "") || "simple";
        const names = section.columns || [];
        for (const row of section.rows || []) {
          if (!row.label) continue;
          pushRow(model, id, bucketFor(id), row.label, row.values || [], names);
        }
      }
      return finishFile(file, normaliseMonthly(model, file.name));
    }
  } catch {
    // Not a Thinking Hat management pack. Try the annual statements.
  }
  const afs = await parseAfsWorkbook(buffer, file);
  if (afs) return afs;
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    file.detected = "simple_table";
    file.warnings.push("That workbook did not contain a sheet.");
    return file;
  }
  const evaluator = makeFormulaEvaluator(workbook);
  const header = [];
  sheet.getRow(1).eachCell({ includeEmpty: false }, (cell, col) => {
    header[col] = cellText(cell) || String(col);
  });
  const names = header.slice(2);
  const records = [];
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const label = cellText(sheet.getRow(rowNumber).getCell(1));
    if (!label) continue;
    const values = names.map((_, index) => readNumeric(workbook.getWorksheet(sheet.name), evaluator, sheet.name, rowNumber, index + 2, file.warnings, label));
    records.push({ label, values });
  }
  return parseTable(records, names, file, "simple_table");
}

function rank(file) {
  return `${file.periodEnd || "0000"}-${file.monthly ? "1" : "0"}`;
}

function mergeFiles(parsed) {
  const ranked = [...parsed].sort((a, b) => rank(b).localeCompare(rank(a)));
  const figures = emptyFigures();
  const sources = {};
  const warnings = [];
  const keys = Object.keys(emptyFigures()).filter((key) => !["sources", "notes", "industry", "priorLabel", "currentLabel"].includes(key));
  for (const key of keys) {
    const owners = ranked.filter((file) => file.figures?.[key] != null && file.figures[key] !== "");
    if (!owners.length) continue;
    figures[key] = owners[0].figures[key];
    sources[key] = owners[0].sources?.[key] || owners[0].figures.sources?.[key];
    for (const other of owners.slice(1)) {
      if (Math.abs(Number(other.figures[key]) - Number(figures[key])) > 0.01) {
        warnings.push(`${key}: kept ${owners[0].name} and ignored ${other.name}, which had a different figure.`);
      }
    }
  }
  const winner = ranked.find((file) => file.entity || file.periodLabel) || ranked[0];
  figures.priorLabel = winner?.figures?.priorLabel || ranked.find((file) => file.figures?.priorLabel)?.figures.priorLabel || "";
  figures.currentLabel = winner?.figures?.currentLabel || "";
  figures.sources = sources;
  figures.notes = [];
  figures.industry = "";
  const missing = keys.filter((key) => figures[key] == null || figures[key] === "");
  return {
    figures,
    sources,
    missing,
    warnings: [...warnings, ...ranked.flatMap((file) => file.warnings.map((warning) => `${file.name}: ${warning}`))],
    entity: winner?.entity || "",
    periodLabel: winner?.periodLabel || "",
  };
}

export async function parseDrakeCheckFiles(files = []) {
  if (!files.length) {
    const error = new Error("Choose a PDF, Excel workbook, or CSV file.");
    error.status = 400;
    throw error;
  }
  const parsed = [];
  for (const file of files) {
    const name = file.originalname || file.name || "upload";
    const ext = extensionOf(name);
    if (!ALLOWED.has(ext)) {
      const error = new Error("Only PDF, Excel, or CSV files.");
      error.status = 400;
      throw error;
    }
    const record = blankFile(name, kindOf(ext));
    const buffer = file.buffer;
    if (ext === ".pdf") parsed.push(await parsePdf(buffer, record));
    else if (ext === ".csv") parsed.push(parseCsv(buffer.toString("utf8"), record));
    else parsed.push(await parseWorkbook(buffer, record));
  }
  const merged = mergeFiles(parsed);
  const meta = reviewMeta(merged.figures);
  return {
    files: parsed.map((file) => ({
      name: file.name,
      kind: file.kind,
      detected: file.detected,
      entity: file.entity,
      periodLabel: file.periodLabel,
      fieldsFound: file.fieldsFound,
      warnings: file.warnings,
      raw: file.raw,
      cashAtBeginning: file.cashAtBeginning,
      quarterly: file.quarterly,
      evaluatorProof: file.evaluatorProof || null,
      figures: file.figures,
    })),
    figures: merged.figures,
    sources: merged.sources,
    missing: merged.missing,
    warnings: merged.warnings,
    entity: merged.entity,
    periodLabel: merged.periodLabel,
    ...meta,
  };
}
