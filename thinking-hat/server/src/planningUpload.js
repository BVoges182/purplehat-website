import ExcelJS from "exceljs";
import { cashPosition, recalcTotals } from "./planning.js";

const PNL_INPUTS = [
  "online_product_sales",
  "shipping_income",
  "returns_and_refunds",
  "product_purchases",
  "fulfilment_and_courier",
  "payment_processing_fees",
  "packaging",
  "marketing",
  "software",
  "wages",
  "warehouse_rent",
  "insurance",
  "office",
];

const PNL_OPTIONAL = ["income_tax_expense"];
const PNL_KNOWN = new Set([...PNL_INPUTS, ...PNL_OPTIONAL]);
const FY2027_MONTHS = Array.from({ length: 12 }, (_, index) => `2027-${String(index + 1).padStart(2, "0")}`);
const FY2026_MONTHS = Array.from({ length: 12 }, (_, index) => `2026-${String(index + 1).padStart(2, "0")}`);
const BALANCE_SHEET_CASH = 71970;

const WEEKLY_KEYS = [
  "card", "wholesale_ar", "wholesale_new", "ap_old", "summit", "loom", "courier_pack",
  "marketing", "payroll", "rent", "software", "salestax", "insurance", "office", "drawings",
];
const AR_KEYS = ["northwind_buyers", "harbour_co", "lumen_retail", "maple_street_shop", "kite_parcel"];
const AP_KEYS = ["summit_supplies", "bright_courier", "packright_ltd", "adstream_media", "stripe_fees"];
const BRIDGE_KEYS = [
  "netRevenue", "netIncome", "changeReceivables", "changeInventory", "changePayables",
  "capex", "drawings", "netCashFlow",
];
const DRIVER_KEYS = [
  "revenue_growth_pct", "seasonality", "gross_margin_pct", "marketing_pct", "target_roas",
  "wages_monthly", "wages_monthly_oct_dec", "returns_pct", "product_cost_pct", "fulfilment_pct",
  "card_fees_pct", "packaging_pct", "shipping_income_pct", "fy2026_net_revenue", "fy2026_net_income",
];
const THRESHOLD_KEYS = [
  "green_max_abs_pct", "green_or_abs_amount_below", "amber_max_abs_pct",
  "red_min_abs_pct", "red_and_abs_amount_above", "favourable_is_green",
];
const COMMENTARY_KEYS = ["revenue", "gross_margin", "operating_costs", "result_and_recommendation"];
const ASSUMPTION_KEYS = [
  "opening_cash", "minimum_cash", "card_sales_factor_base", "restock_factor_base",
  "card_sales_factor_downside", "restock_factor_downside", "card_sales_factor_upside", "restock_factor_upside",
];
const TEXT_DRIVERS = new Set(["seasonality"]);

function textOf(value) {
  if (value == null) return "";
  if (value instanceof Date) return "";
  if (typeof value === "object") {
    if (Array.isArray(value.richText)) return value.richText.map((part) => part.text || "").join("");
    if (typeof value.text === "string") return value.text;
    if (value.result != null && typeof value.result !== "object") return String(value.result);
    return "";
  }
  return String(value);
}

function rawValue(cell) {
  const value = cell?.value;
  if (value == null || value === "") return null;
  if (value instanceof Date) return value;
  if (typeof value === "object") {
    if (Array.isArray(value.richText)) return value.richText.map((part) => part.text || "").join("");
    if (typeof value.text === "string" && value.text && value.result == null) return value.text;
    if (value.result != null && typeof value.result !== "object") return value.result;
    if (value.result && typeof value.result === "object" && value.result.error) return String(value.result.error);
    if (typeof value.text === "string" && value.text) return value.text;
    return null;
  }
  return value;
}

function asNumber(value) {
  if (typeof value === "number" && Number.isFinite(value)) return { ok: true, value };
  if (value instanceof Date) return { ok: false };
  const text = textOf(value).trim();
  if (!text) return { ok: false, empty: true };
  const paren = text.match(/^\(\s*[$]?([0-9,]+(?:\.[0-9]+)?)\s*\)$/);
  if (paren) return { ok: true, value: -Number(paren[1].replace(/,/g, "")) };
  const cleaned = text.replace(/[$,\s]/g, "");
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) return { ok: true, value: Number(cleaned) };
  return { ok: false };
}

function isoDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${value.getFullYear()}-${month}-${day}`;
  }
  if (typeof value === "number" && value > 20000 && value < 80000) {
    const date = new Date(Date.UTC(1899, 11, 30) + Math.round(value) * 86400000);
    return date.toISOString().slice(0, 10);
  }
  const text = textOf(value).trim();
  const match = text.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
}

function sheetMatrix(worksheet) {
  const rows = [];
  for (let number = 1; number <= worksheet.rowCount; number += 1) {
    const row = worksheet.getRow(number);
    const cells = [];
    for (let column = 1; column <= worksheet.columnCount; column += 1) {
      cells.push(rawValue(row.getCell(column)));
    }
    rows.push({ number, cells });
  }
  return rows;
}

function cellText(value) {
  return textOf(value).replace(/\s+/g, " ").trim();
}

function findBlocks(rows) {
  const blocks = [];
  rows.forEach((row, index) => {
    const headers = row.cells.map((value) => cellText(value));
    if (headers[0].toLowerCase() !== "line_key") return;
    if (!headers.some((header) => header.toLowerCase() === "row_type")) return;
    let title = "";
    for (let cursor = index - 1; cursor >= Math.max(0, index - 8); cursor -= 1) {
      const label = cellText(rows[cursor].cells[0]);
      if (!label || label.length > 80 || /^source:/i.test(label)) continue;
      title = label;
      break;
    }
    blocks.push({ title, headers, headerRow: row.number, start: index + 1 });
  });
  return blocks;
}

function blockKind(title) {
  const name = title.toUpperCase();
  if (name.includes("MONTHLY ACTUALS")) return "actuals";
  if (name.includes("Q1") && name.includes("REFORECAST")) return "reforecast";
  if (name.includes("FY2026") && name.includes("BUDGET")) return "budget2026";
  if (name.includes("FY2027") && name.includes("BUDGET")) return "budget2027";
  if (name.includes("DRIVER")) return "drivers";
  if (name.includes("VERSION")) return "versions";
  if (name.includes("THRESHOLD")) return "thresholds";
  if (name.includes("COMMENTARY INPUT")) return "commentary";
  if (name.includes("WEEKLY CASH")) return "weekly";
  if (name.includes("CASH POSITION")) return "scenario";
  if (name.includes("RECEIVABLES INPUT")) return "ar";
  if (name.includes("PAYABLES INPUT")) return "ap";
  if (name.includes("MONTHLY BRIDGE")) return "bridge";
  if (name.includes("CLOSING CASH")) return "closing2026";
  if (name.includes("TIMING")) return "timing";
  if (name.includes("13-WEEK ASSUMPTION")) return "assumptions";
  if (name.includes("MONTHLY FORECAST ASSUMPTION")) return "monthlyAssumptions";
  if (name.includes("RISK")) return "risks";
  return "other";
}

function readBlock(rows, block) {
  const lines = [];
  for (let index = block.start; index < rows.length; index += 1) {
    const row = rows[index];
    const key = cellText(row.cells[0]);
    if (!key) break;
    if (key.toLowerCase() === "line_key") break;
    const values = {};
    block.headers.forEach((header, column) => {
      if (!header || column === 0) return;
      values[header] = row.cells[column];
    });
    const rowType = cellText(values.row_type).toLowerCase();
    if (rowType !== "input" && rowType !== "total") break;
    lines.push({
      row: row.number,
      key,
      label: cellText(values.label),
      rowType,
      values,
    });
  }
  return lines;
}

function amountColumns(headers) {
  return headers.filter((header) => /^\d{4}-\d{2}(?:-\d{2})?$/.test(header) || ["budget_month", "budget_ytd", "current", "30", "60", "90"].includes(header));
}

function takeAmount(line, column, errors, required) {
  const value = line.values[column];
  if (value == null || value === "") {
    if (required) errors.push(`Row ${line.row}, ${column}: amount is missing.`);
    return null;
  }
  const parsed = asNumber(value);
  if (!parsed.ok) {
    errors.push(`Row ${line.row}, ${column}: enter a number, not text.`);
    return null;
  }
  return parsed.value;
}

function rejectUnknown(lines, allowed, errors) {
  const known = new Set(allowed);
  for (const line of lines) {
    if (line.rowType !== "input") continue;
    if (!known.has(line.key)) errors.push(`Row ${line.row}: unknown line_key "${line.key}".`);
  }
}

function requireMonths(lines, months, errors) {
  const present = new Set(lines.filter((line) => line.rowType === "input").map((line) => line.key));
  for (const key of PNL_INPUTS) {
    if (!present.has(key)) errors.push(`Monthly budget is missing line_key "${key}".`);
  }
  for (const line of lines) {
    if (line.rowType !== "input" || !PNL_KNOWN.has(line.key)) continue;
    for (const month of months) {
      if (!Object.prototype.hasOwnProperty.call(line.values, month)) {
        errors.push(`Row ${line.row}: month ${month} column is missing.`);
      }
    }
  }
}

function mapMonths(lines, months) {
  const monthly = {};
  for (const month of months) {
    const values = {};
    for (const line of lines) {
      if (line.rowType !== "input" || !PNL_KNOWN.has(line.key)) continue;
      const parsed = asNumber(line.values[month]);
      if (parsed.ok) values[line.key] = parsed.value;
    }
    monthly[month] = values;
  }
  return monthly;
}

function fingerprintMonths(monthly) {
  const out = {};
  for (const period of Object.keys(monthly || {}).sort()) {
    const values = {};
    for (const key of PNL_INPUTS) values[key] = Math.round(Number(monthly[period]?.[key] || 0));
    const tax = Number(monthly[period]?.income_tax_expense || 0);
    if (tax) values.income_tax_expense = Math.round(tax);
    out[period] = values;
  }
  return out;
}

function sumInputs(monthly) {
  const totals = {};
  for (const values of Object.values(monthly)) {
    for (const [key, amount] of Object.entries(values)) totals[key] = (totals[key] || 0) + amount;
  }
  return recalcTotals(null, totals);
}

function oneColumn(lines, column) {
  const values = {};
  for (const line of lines) {
    if (line.rowType !== "input" || !PNL_KNOWN.has(line.key)) continue;
    const parsed = asNumber(line.values[column]);
    if (parsed.ok) values[line.key] = parsed.value;
  }
  return recalcTotals(null, values);
}

function labelledLine(key) {
  return key.replace(/_/g, " ");
}

function findLabelled(rows, label) {
  const wanted = label.toLowerCase();
  for (const row of rows) {
    for (let column = 0; column < row.cells.length - 1; column += 1) {
      if (cellText(row.cells[column]).toLowerCase() === wanted) {
        return { row: row.number, value: row.cells[column + 1] };
      }
    }
  }
  return null;
}

async function openSheet(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets.find((item) => item.name === "Budget" || item.name === "Cash flow forecast") || workbook.worksheets[0];
  if (!sheet) {
    const error = new Error("The workbook has no sheet.");
    error.status = 400;
    throw error;
  }
  return sheetMatrix(sheet);
}

export async function parseBudgetWorkbook(buffer) {
  const rows = await openSheet(buffer);
  const errors = [];
  const blocks = findBlocks(rows).map((block) => ({ ...block, kind: blockKind(block.title), lines: readBlock(rows, block) }));
  const byKind = Object.fromEntries(blocks.map((block) => [block.kind, block]));

  const versionCell = findLabelled(rows, "Budget version");
  const versionName = cellText(versionCell?.value || "");
  if (!versionName) errors.push(`Row ${versionCell?.row || 4}: budget version name is missing.`);

  const monthCell = findLabelled(rows, "Report month end");
  const reportMonth = isoDate(monthCell?.value);
  if (!reportMonth) errors.push(`Row ${monthCell?.row || 5}: report month is missing.`);

  for (const kind of ["actuals", "budget2026", "budget2027", "reforecast"]) {
    const block = byKind[kind];
    if (!block) continue;
    rejectUnknown(block.lines, PNL_KNOWN, errors);
    for (const line of block.lines) {
      if (line.rowType !== "input" || !PNL_KNOWN.has(line.key)) continue;
      for (const column of amountColumns(block.headers)) takeAmount(line, column, errors, kind === "budget2027" || kind === "reforecast");
    }
  }
  if (!byKind.budget2027) errors.push("The FY2027 monthly budget inputs were not found.");
  else {
    const missing = FY2027_MONTHS.filter((month) => !byKind.budget2027.headers.includes(month));
    for (const month of missing) errors.push(`Monthly budget is missing the ${month} column.`);
    if (!missing.length) requireMonths(byKind.budget2027.lines, FY2027_MONTHS, errors);
  }
  if (byKind.drivers) {
    rejectUnknown(byKind.drivers.lines, DRIVER_KEYS, errors);
    for (const line of byKind.drivers.lines) {
      if (line.rowType !== "input" || TEXT_DRIVERS.has(line.key)) continue;
      for (const column of ["fy2026", "fy2027"]) {
        const value = line.values[column];
        if (value == null || value === "") continue;
        if (!asNumber(value).ok) errors.push(`Row ${line.row}, ${column}: enter a number, not text.`);
      }
    }
  }
  if (byKind.thresholds) {
    rejectUnknown(byKind.thresholds.lines, THRESHOLD_KEYS, errors);
    for (const line of byKind.thresholds.lines) {
      if (line.rowType !== "input" || line.key === "favourable_is_green") continue;
      takeAmount(line, "value", errors, true);
    }
  }
  if (byKind.commentary) rejectUnknown(byKind.commentary.lines, COMMENTARY_KEYS, errors);
  if (byKind.versions) {
    for (const line of byKind.versions.lines) {
      if (line.rowType === "input" && !/^[a-z0-9][a-z0-9._-]*$/i.test(line.key)) {
        errors.push(`Row ${line.row}: unknown line_key "${line.key}".`);
      }
    }
  }

  const monthly = byKind.budget2027 ? mapMonths(byKind.budget2027.lines, FY2027_MONTHS) : {};
  const reforecastMonthly = byKind.reforecast ? mapMonths(byKind.reforecast.lines, FY2027_MONTHS) : null;
  const actualMonthly = byKind.actuals ? mapMonths(byKind.actuals.lines, FY2026_MONTHS) : null;
  const decemberActual = actualMonthly ? recalcTotals(null, actualMonthly["2026-12"] || {}) : null;
  const fyActual = actualMonthly ? sumInputs(actualMonthly) : null;
  const monthBudget = byKind.budget2026 ? oneColumn(byKind.budget2026.lines, "budget_month") : null;
  const ytdBudget = byKind.budget2026 ? oneColumn(byKind.budget2026.lines, "budget_ytd") : null;
  const fyBudget = sumInputs(monthly);
  const savedVersion = byKind.versions?.lines.find((line) => line.key === "fy2027-v1")?.key
    || byKind.versions?.lines.find((line) => line.rowType === "input" && line.key.startsWith("fy2027"))?.key
    || versionName;

  const lines = (byKind.budget2027?.lines || [])
    .filter((line) => line.rowType === "input" && PNL_KNOWN.has(line.key))
    .map((line) => ({
      key: line.key,
      label: line.label || labelledLine(line.key),
      total: FY2027_MONTHS.reduce((sum, month) => sum + Math.round(Number(monthly[month]?.[line.key] || 0)), 0),
    }));

  const preview = {
    versionName: savedVersion,
    reportMonth,
    actualsSaved: false,
    lines,
    totals: {
      monthNetRevenue: decemberActual?.net_revenue ?? null,
      monthNetIncome: decemberActual?.net_income ?? null,
      monthBudgetNetRevenue: monthBudget?.net_revenue ?? null,
      monthBudgetNetIncome: monthBudget?.net_income ?? null,
      fyNetRevenue: fyActual?.net_revenue ?? null,
      fyNetIncome: fyActual?.net_income ?? null,
      ytdBudgetNetRevenue: ytdBudget?.net_revenue ?? null,
      ytdBudgetNetIncome: ytdBudget?.net_income ?? null,
      fy2027NetRevenue: fyBudget.net_revenue,
      fy2027NetIncome: fyBudget.net_income,
    },
  };
  const figures = fingerprintMonths(monthly);
  const reforecastFigures = reforecastMonthly ? fingerprintMonths(reforecastMonthly) : null;
  return {
    ok: errors.length === 0,
    errors,
    preview,
    versionName: savedVersion,
    reforecastName: byKind.reforecast ? "fy2027-q1-rf" : "",
    figures,
    reforecastFigures,
    payload: { monthly, reforecast: reforecastMonthly },
  };
}

function series(lines, key, columns) {
  const line = lines.find((item) => item.key === key && item.rowType === "input");
  if (!line) return null;
  return columns.map((column) => {
    const parsed = asNumber(line.values[column]);
    return parsed.ok ? parsed.value : null;
  });
}

export async function parseCashWorkbook(buffer) {
  const rows = await openSheet(buffer);
  const errors = [];
  const blocks = findBlocks(rows).map((block) => ({ ...block, kind: blockKind(block.title), lines: readBlock(rows, block) }));
  const byKind = Object.fromEntries(blocks.map((block) => [block.kind, block]));
  const weekly = byKind.weekly;
  const bridge = byKind.bridge;
  const assumptions = byKind.assumptions;
  if (!weekly) errors.push("The 13-week weekly inputs were not found.");
  if (!bridge) errors.push("The monthly cash bridge inputs were not found.");
  if (!assumptions) errors.push("The cash assumption inputs were not found.");

  const weekColumns = (weekly?.headers || []).filter((header) => /^\d{4}-\d{2}-\d{2}$/.test(header));
  if (weekly && weekColumns.length !== 13) errors.push("The 13-week forecast must have 13 Monday week columns.");
  if (weekly) {
    rejectUnknown(weekly.lines, WEEKLY_KEYS, errors);
    const present = new Set(weekly.lines.filter((line) => line.rowType === "input").map((line) => line.key));
    for (const key of WEEKLY_KEYS) {
      if (!present.has(key)) errors.push(`Weekly forecast is missing line_key "${key}".`);
    }
    for (const line of weekly.lines) {
      if (line.rowType !== "input") continue;
      const direction = cellText(line.values.direction).toLowerCase();
      if (direction !== "receipt" && direction !== "payment") errors.push(`Row ${line.row}: direction must be receipt or payment.`);
      for (const column of weekColumns) takeAmount(line, column, errors, true);
    }
  }
  if (bridge) {
    rejectUnknown(bridge.lines, BRIDGE_KEYS, errors);
    const missing = FY2027_MONTHS.filter((month) => !bridge.headers.includes(month));
    for (const month of missing) errors.push(`Monthly cash bridge is missing the ${month} column.`);
    for (const key of BRIDGE_KEYS) {
      if (!bridge.lines.some((line) => line.key === key && line.rowType === "input")) {
        errors.push(`Monthly cash bridge is missing line_key "${key}".`);
      }
    }
    for (const line of bridge.lines) {
      if (line.rowType !== "input" || !BRIDGE_KEYS.includes(line.key)) continue;
      for (const month of FY2027_MONTHS) {
        if (bridge.headers.includes(month)) takeAmount(line, month, errors, true);
      }
    }
  }
  if (byKind.ar) {
    rejectUnknown(byKind.ar.lines, AR_KEYS, errors);
    for (const line of byKind.ar.lines) {
      if (line.rowType !== "input") continue;
      for (const column of ["current", "30", "60", "90"]) takeAmount(line, column, errors, true);
    }
  }
  if (byKind.ap) {
    rejectUnknown(byKind.ap.lines, AP_KEYS, errors);
    for (const line of byKind.ap.lines) {
      if (line.rowType !== "input") continue;
      for (const column of ["current", "30", "60", "90"]) takeAmount(line, column, errors, true);
    }
  }
  if (assumptions) {
    rejectUnknown(assumptions.lines, ASSUMPTION_KEYS, errors);
    for (const line of assumptions.lines) {
      if (line.rowType !== "input") continue;
      takeAmount(line, "value", errors, true);
    }
  }
  if (byKind.closing2026) {
    rejectUnknown(byKind.closing2026.lines, ["closing_cash"], errors);
    for (const column of ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]) {
      const line = byKind.closing2026.lines.find((item) => item.key === "closing_cash");
      if (line) takeAmount(line, column, errors, true);
    }
  }
  if (byKind.risks) {
    for (const line of byKind.risks.lines) {
      if (line.rowType === "input" && !/^(risk|opportunity)_\d+$/.test(line.key)) {
        errors.push(`Row ${line.row}: unknown line_key "${line.key}".`);
      }
    }
  }

  const openingLine = assumptions?.lines.find((line) => line.key === "opening_cash");
  const minimumLine = assumptions?.lines.find((line) => line.key === "minimum_cash");
  const openingCash = openingLine ? asNumber(openingLine.values.value).value : null;
  const minimumCash = minimumLine ? asNumber(minimumLine.values.value).value : null;
  if (openingCash == null || !Number.isFinite(openingCash)) {
    errors.push(`Row ${openingLine?.row || "?"}: opening bank is missing.`);
  } else if (Math.round(openingCash) !== BALANCE_SHEET_CASH) {
    errors.push(`Row ${openingLine.row}: opening bank ${Math.round(openingCash).toLocaleString("en-US")} does not agree to the balance sheet cash of 71,970.`);
  }
  const decemberClose = byKind.closing2026?.lines.find((line) => line.key === "closing_cash");
  const decemberCash = decemberClose ? asNumber(decemberClose.values["2026-12"]).value : null;
  if (decemberCash != null && openingCash != null && Math.round(decemberCash) !== Math.round(openingCash)) {
    errors.push(`Row ${decemberClose.row}: December 2026 closing cash does not agree to the opening bank.`);
  }

  const factor = (key) => {
    const line = assumptions?.lines.find((item) => item.key === key);
    const parsed = line ? asNumber(line.values.value) : null;
    return parsed?.ok ? parsed.value : null;
  };
  const scenarios = {
    base: { label: "Base", cardSalesFactor: factor("card_sales_factor_base"), restockFactor: factor("restock_factor_base") },
    downside: { label: "Downside", cardSalesFactor: factor("card_sales_factor_downside"), restockFactor: factor("restock_factor_downside") },
    upside: { label: "Upside", cardSalesFactor: factor("card_sales_factor_upside"), restockFactor: factor("restock_factor_upside") },
  };

  const lines = (weekly?.lines || [])
    .filter((line) => line.rowType === "input" && WEEKLY_KEYS.includes(line.key))
    .map((line) => ({
      key: line.key,
      label: line.label || labelledLine(line.key),
      direction: cellText(line.values.direction).toLowerCase(),
      weekly: weekColumns.map((column) => Math.round(Number(asNumber(line.values[column]).value || 0))),
    }));

  const monthlyRows = {};
  for (const key of BRIDGE_KEYS) {
    const values = bridge ? series(bridge.lines, key, FY2027_MONTHS) : null;
    if (values && values.every((value) => value != null)) monthlyRows[key] = values.map((value) => Math.round(value));
  }

  let positions = null;
  let closing = [];
  if (errors.length === 0) {
    const model = {
      openingCash,
      minimumCash,
      weekStarts: weekColumns,
      lines,
      scenarios,
    };
    positions = {
      base: cashPosition(model, "base"),
      downside: cashPosition(model, "downside"),
      upside: cashPosition(model, "upside"),
    };
    let open = openingCash;
    closing = monthlyRows.netCashFlow.map((net) => {
      const next = open + net;
      const row = { opening: open, net, closing: next };
      open = next;
      return row;
    });
    closing.forEach((row, index) => {
      if (Math.round(row.opening + row.net) !== Math.round(row.closing)) {
        errors.push(`Monthly period ${FY2027_MONTHS[index]}: opening plus net cash flow does not equal closing.`);
      }
      if (index > 0 && Math.round(row.opening) !== Math.round(closing[index - 1].closing)) {
        errors.push(`Monthly period ${FY2027_MONTHS[index]}: opening cash does not equal the prior closing.`);
      }
    });
  }

  const lowIndex = closing.reduce((best, row, index) => (row.closing < closing[best].closing ? index : best), 0);
  const versionLine = byKind.monthlyAssumptions?.lines.find((line) => line.key === "based_on_budget");
  const versionName = cellText(versionLine?.values?.value || "") || "fy2027-v1";
  const preview = {
    versionName,
    actualsSaved: false,
    openingCash: openingCash == null ? null : Math.round(openingCash),
    minimumCash: minimumCash == null ? null : Math.round(minimumCash),
    lines: lines.map((line) => ({ key: line.key, label: line.label, total: line.weekly.reduce((sum, value) => sum + value, 0) })),
    totals: {
      openingCash: openingCash == null ? null : Math.round(openingCash),
      week13Closing: positions?.base.week13Closing ?? null,
      baseLow: positions?.base.low?.amount ?? null,
      downsideLow: positions?.downside.low?.amount ?? null,
      upsideLow: positions?.upside.low?.amount ?? null,
      monthlyLow: closing.length ? closing[lowIndex].closing : null,
      monthlyLowPeriod: closing.length ? FY2027_MONTHS[lowIndex] : null,
      decemberClosing: closing.length ? closing[closing.length - 1].closing : null,
    },
  };
  const weeklyMap = {};
  for (const key of WEEKLY_KEYS) {
    const line = lines.find((item) => item.key === key);
    if (line) weeklyMap[key] = line.weekly;
  }
  return {
    ok: errors.length === 0,
    errors,
    preview,
    versionName,
    openingCash: preview.totals.openingCash,
    weekly: weeklyMap,
    monthlyRows,
    figures: {
      openingCash: preview.totals.openingCash,
      weekly: weeklyMap,
      monthly: monthlyRows,
    },
    payload: {
      openingCash: preview.totals.openingCash,
      minimumCash: preview.totals.minimumCash,
      lines,
      scenarios,
      rows: monthlyRows,
    },
  };
}

function sameFigures(left, right) {
  return JSON.stringify(left || null) === JSON.stringify(right || null);
}

function figuresFor(parsed, versionName) {
  if (parsed.reforecastName && versionName === parsed.reforecastName && parsed.reforecastFigures) return parsed.reforecastFigures;
  return parsed.figures;
}

function payloadFor(parsed, versionName) {
  if (parsed.reforecastName && versionName === parsed.reforecastName && parsed.payload?.reforecast) {
    return { monthly: parsed.payload.reforecast };
  }
  if (parsed.payload?.monthly) return { monthly: parsed.payload.monthly };
  return parsed.payload;
}

export function commitPlanningVersion({ parsed, versionName, existing }) {
  if (!parsed?.ok) {
    return { ok: false, changed: false, errors: parsed?.errors?.length ? parsed.errors : ["The file has errors."] };
  }
  const name = String(versionName || "").trim();
  if (!name) return { ok: false, changed: false, errors: ["Enter a version name."] };
  if (name.length > 80) return { ok: false, changed: false, errors: ["Use a version name of 80 characters or fewer."] };
  const figures = figuresFor(parsed, name);
  const prior = (existing || []).find((item) => item.name === name);
  if (prior) {
    if (sameFigures(prior.figures, figures)) {
      return {
        ok: true,
        changed: false,
        unchanged: true,
        versionName: name,
        message: `Version "${name}" already has these figures. Nothing was changed.`,
      };
    }
    return {
      ok: false,
      changed: false,
      errors: [`Version "${name}" already exists with different figures. Choose a new name. The previous version was kept.`],
    };
  }
  return {
    ok: true,
    changed: true,
    unchanged: false,
    versionName: name,
    version: { name, figures, payload: payloadFor(parsed, name) },
  };
}

export function budgetFiguresFromMonthly(monthly) {
  return fingerprintMonths(monthly);
}

export function cashFiguresFromParts({ openingCash, lines, rows }) {
  const weekly = {};
  for (const key of WEEKLY_KEYS) {
    const line = (lines || []).find((item) => item.key === key);
    if (line) weekly[key] = (line.weekly || []).map((value) => Math.round(Number(value)));
  }
  const monthly = {};
  for (const key of BRIDGE_KEYS) {
    if (Array.isArray(rows?.[key])) monthly[key] = rows[key].map((value) => Math.round(Number(value)));
  }
  return { openingCash: Math.round(Number(openingCash)), weekly, monthly };
}
