import ExcelJS from "exceljs";
import { readValuationSheet } from "./parseValuationSheet.js";

function raw(cell) {
  if (!cell) return null;
  let value = cell.value;
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "object") {
    if (Object.prototype.hasOwnProperty.call(value, "result")) value = value.result;
    else if (Array.isArray(value.richText)) value = value.richText.map((part) => part.text).join("");
    else if (typeof value.text === "string") value = value.text;
    else return null;
  }
  if (value && typeof value === "object") return null;
  return value;
}

function textOf(cell) {
  const value = raw(cell);
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function numberOf(cell) {
  const value = raw(cell);
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value.trim())) return Number(value.trim());
  return null;
}

function cellText(row, col) {
  return textOf(row.getCell(col)).trim();
}

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function excelDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (value && typeof value === "object" && value.result instanceof Date && !Number.isNaN(value.result.getTime())) return value.result;
  return null;
}

function formatHeaderDate(date, numFmt) {
  const day = date.getUTCDate();
  const month = SHORT_MONTHS[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  const fmt = String(numFmt || "").toLowerCase();
  if (/d/.test(fmt) && /m/.test(fmt)) return `${day} ${month} ${year}`;
  return `${month} ${year}`;
}

function headerLabel(cell) {
  const date = excelDate(cell && cell.value);
  if (date) return formatHeaderDate(date, cell.numFmt);
  return textOf(cell).trim();
}

function cellBold(cell) {
  return Boolean(cell && cell.font && cell.font.bold);
}

function isTotal(label) {
  const name = String(label || "").trim();
  return /^total\b/i.test(name)
    || name === "Gross Profit"
    || name === "Net Profit"
    || name === "Net Assets"
    || name === "Net Cash Flows"
    || name.startsWith("Net Cash Flows from");
}

function isCurrencyToken(text) {
  return text === "£" || text === "R" || text === "$" || text === "ZAR" || text === "GBP";
}

function looksLikePeriodHeader(text) {
  if (!text || text.length > 24) return false;
  if (/year to date/i.test(text)) return true;
  if (/^q[1-4]$/i.test(text)) return true;
  if (/^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)/i.test(text)) return true;
  return /^\d{1,2}\s+[A-Za-z]+\s+\d{4}$/.test(text);
}

function isContactHeading(text) {
  return /top\s+(expenses|income)\b/i.test(text) || (/contact/i.test(text) && /(expense|income)/i.test(text));
}

function isGroupedNote(text) {
  return /grouped into other/i.test(text);
}

function findSheet(workbook, names) {
  const wanted = new Set(names.map((name) => name.toLowerCase()));
  return workbook.worksheets.find((sheet) => wanted.has(sheet.name.trim().toLowerCase())) || null;
}

function findQuarterlyProfit(workbook) {
  return findSheet(workbook, [
    "Profit and Loss Q",
    "Profit and loss Q",
    "Profit & Loss Q",
    "Profit and Loss Quarterly",
    "Profit and loss quarterly",
  ]);
}

function readQuarterlyProfit(sheet) {
  if (findPeriodHeader(sheet)) return readModernStatement(sheet, "Profit and loss quarterly");
  return readStatement(sheet, "Profit and loss quarterly", 1, [2, 3, 4, 5]);
}

export function fillCashSubtotals(rows) {
  let heading = "";
  return (rows || []).map((row) => {
    if (row.kind === "heading") {
      heading = String(row.label || "");
      return row;
    }
    if (row.kind === "total" && !String(row.label || "").trim()) {
      const label = /operating/i.test(heading)
        ? "Net cash from operating activities"
        : /investing/i.test(heading)
          ? "Net cash from investing activities"
          : /financing/i.test(heading)
            ? "Net cash from financing activities"
            : "";
      if (label) return { ...row, label };
    }
    return row;
  });
}

export function statementCopy(title, note, rows) {
  const nextNote = /^profit and loss quarterly$/i.test(String(title || "").trim())
    ? String(note || "").replace(/for the month ended/gi, "For the year ended")
    : note;
  const nextRows = /cash flow/i.test(String(title || "")) ? fillCashSubtotals(rows) : rows;
  return { note: nextNote, rows: nextRows };
}

function findCourtLease(workbook) {
  return workbook.worksheets.find((sheet) => /court\s*lease/i.test(sheet.name)) || null;
}

function readCourtLease(sheet) {
  if (findPeriodHeader(sheet)) return readModernStatement(sheet, "Court lease profit and loss");
  return readStatement(sheet, "Court lease profit and loss", 1, [2, 3, 4, 5]);
}

function valueFormat(cell, modern) {
  const fmt = String(cell.numFmt || "");
  if (fmt.includes("%")) return /0\.0+%/.test(fmt) ? "percent2" : "percent";
  if (!modern) return undefined;
  if (/0\.0/.test(fmt)) return "money2";
  return "money";
}

function usesLegacyExecutive(sheet) {
  let roles = 0;
  const last = Math.min(sheet.rowCount || 40, 40);
  for (let rowNumber = 1; rowNumber <= last; rowNumber += 1) {
    const role = cellText(sheet.getRow(rowNumber), 1);
    if (role === "Line item" || role === "Heading" || role === "Sub Total" || role === "Month") roles += 1;
  }
  return roles >= 2;
}

function readExecutive(sheet) {
  const rows = [];
  const notes = [];
  let entityName = "";
  let columns = [];
  let recognised = false;
  sheet.eachRow((row) => {
    const role = textOf(row.getCell(1)).trim();
    const label = textOf(row.getCell(2));
    if (role === "Company Name" && label.trim()) {
      entityName = label.trim();
      notes.push(label.trim());
      recognised = true;
    }
    if (role === "Month End" && label.trim()) notes.push(label.trim());
    if (role === "Month") {
      columns = [3, 4, 5].map((col) => textOf(row.getCell(col)).trim()).filter(Boolean);
      recognised = true;
      return;
    }
    if (!label.trim()) return;
    if (role === "Heading") {
      rows.push({ kind: "heading", label });
      recognised = true;
    }
    if (role === "Line item") {
      rows.push({ kind: "line", label, values: [3, 4, 5].map((col) => numberOf(row.getCell(col))) });
      recognised = true;
    }
    if (role === "Sub Total") {
      rows.push({ kind: "total", label, values: [3, 4, 5].map((col) => numberOf(row.getCell(col))) });
      recognised = true;
    }
  });
  if (!recognised || !columns.length || !rows.some((row) => row.values?.some((value) => typeof value === "number"))) {
    throw new Error("The Executive summary sheet does not match the expected layout.");
  }
  return {
    title: "Executive summary",
    note: notes.join(" · "),
    labelHeader: "",
    columns,
    rows,
    entityName,
  };
}

function readStatement(sheet, title, labelCol, valueCols) {
  let headerRow = 0;
  let columns = [];
  for (let rowNumber = 1; rowNumber <= Math.min(sheet.rowCount, 30); rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const probe = textOf(row.getCell(labelCol)).trim() || textOf(row.getCell(1)).trim();
    if (probe === "Account") {
      headerRow = rowNumber;
      columns = valueCols.map((col) => textOf(row.getCell(col)).trim()).filter(Boolean);
      break;
    }
  }
  if (!headerRow) throw new Error(`The ${title} sheet needs an Account header.`);
  const company = textOf(sheet.getRow(2).getCell(1)).trim();
  const period = textOf(sheet.getRow(3).getCell(1)).trim();
  const rows = [];
  let blanks = 0;
  for (let rowNumber = headerRow + 1; rowNumber <= headerRow + 80; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const label = textOf(row.getCell(labelCol)) || textOf(row.getCell(1));
    if (!label.trim()) {
      blanks += 1;
      if (blanks > 3) break;
      continue;
    }
    blanks = 0;
    const values = valueCols.map((col) => numberOf(row.getCell(col)));
    const hasNumber = values.some((value) => value !== null);
    if (!hasNumber) rows.push({ kind: "heading", label });
    else if (isTotal(label)) rows.push({ kind: "total", label, values });
    else rows.push({ kind: "line", label, values });
  }
  if (!rows.some((row) => Array.isArray(row.values) && row.values.some((value) => typeof value === "number"))) {
    throw new Error(`The ${title} sheet did not contain any figures.`);
  }
  const copy = statementCopy(title, [company, period].filter(Boolean).join(" · "), rows);
  return {
    title,
    note: copy.note,
    labelHeader: "Account",
    columns,
    rows: copy.rows,
    entityName: company,
  };
}

function findPeriodHeader(sheet) {
  const last = Math.min(sheet.rowCount || 15, 15);
  for (let rowNumber = 1; rowNumber <= last; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const found = [];
    for (let col = 1; col <= 12; col += 1) {
      const text = headerLabel(row.getCell(col));
      if (looksLikePeriodHeader(text)) found.push({ col, label: text });
    }
    if (found.length >= 2) return { headerRow: rowNumber, columns: found };
  }
  return null;
}

function readCurrencyUnits(sheet, headerRow, columns) {
  const row = sheet.getRow(headerRow + 1);
  const tokens = columns.map(({ col }) => {
    const text = cellText(row, col);
    if (!text) return "";
    return isCurrencyToken(text) ? text : null;
  });
  if (tokens.some((token) => token === null)) return null;
  if (!tokens.some(Boolean)) return null;
  const inherited = tokens.find(Boolean);
  return tokens.map((token) => token || inherited);
}

function prefaceLines(sheet, headerRow) {
  const lines = [];
  for (let rowNumber = 1; rowNumber < headerRow; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    for (let col = 1; col <= 3; col += 1) {
      const text = cellText(row, col);
      if (text) {
        lines.push(text);
        break;
      }
    }
  }
  return lines;
}

function isDocumentTitle(text) {
  return /^(executive summary|trading and profit and loss account|profit and loss|balance sheet|statement of cash flows)(\s+master)?$/i.test(String(text || "").trim());
}

function readModernExecutive(sheet) {
  const header = findPeriodHeader(sheet);
  if (!header) throw new Error("The Executive summary sheet does not match the expected layout.");
  const units = readCurrencyUnits(sheet, header.headerRow, header.columns);
  const lines = prefaceLines(sheet, header.headerRow);
  const titled = isDocumentTitle(lines[0]);
  const entityName = titled ? (lines[1] || "") : (lines[0] || "");
  const note = (titled ? lines.slice(1) : lines).filter(Boolean).join(" · ");
  const dataStart = units ? header.headerRow + 2 : header.headerRow + 1;
  const rows = [];
  const last = Math.min(sheet.rowCount || 120, 160);
  for (let rowNumber = dataStart; rowNumber <= last; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const label = cellText(row, 1);
    if (isContactHeading(label) || isContactHeading(cellText(row, 2))) break;
    const values = header.columns.map(({ col }) => numberOf(row.getCell(col)));
    const formats = header.columns.map(({ col }) => valueFormat(row.getCell(col), true));
    const hasNumber = values.some((value) => value !== null);
    if (!label && !hasNumber) continue;
    const bold = cellBold(row.getCell(1)) || header.columns.some(({ col }) => cellBold(row.getCell(col)));
    if (!hasNumber) rows.push({ kind: "heading", label });
    else if (!label || bold || isTotal(label)) rows.push({ kind: "total", label, values, formats });
    else rows.push({ kind: "line", label, values, formats });
  }
  if (!rows.some((row) => row.values?.some((value) => typeof value === "number"))) {
    throw new Error("The Executive summary sheet does not match the expected layout.");
  }
  return {
    entityName,
    symbol: (units || []).find(Boolean) || "£",
    section: {
      title: "Executive summary",
      note,
      labelHeader: "",
      columns: header.columns.map((column) => column.label),
      units: units || header.columns.map(() => "£"),
      rows,
    },
  };
}

function describeContact(heading) {
  return String(heading || "").replace(/\s+by\s+contact\b/gi, "").replace(/\s+/g, " ").trim();
}

function contactSortKey(section) {
  const title = section.title.toLowerCase();
  const period = /year to date/.test(title) || /[a-z]+\s*[–—-]\s*[a-z]+\s+\d{4}/.test(title);
  return (title.includes("expense") ? 0 : 2) + (period ? 1 : 0);
}

function headerMap(row) {
  const map = {};
  for (let col = 1; col <= 8; col += 1) {
    const text = cellText(row, col).toLowerCase();
    if (text === "rank") map.rank = col;
    else if (text === "contact") map.contact = col;
    else if (text === "spend" || text === "amount" || text === "received") map.amount = col;
  }
  if (!map.contact || !map.amount) return null;
  return map;
}

function readContactBlocks(sheet, symbol) {
  const blocks = [];
  const last = Math.min(sheet.rowCount || 200, 200);
  let rowNumber = 1;
  while (rowNumber <= last) {
    const row = sheet.getRow(rowNumber);
    const heading = cellText(row, 1) || cellText(row, 2);
    if (!isContactHeading(heading)) {
      rowNumber += 1;
      continue;
    }
    let headerRow = 0;
    for (let probe = rowNumber + 1; probe <= Math.min(rowNumber + 3, last); probe += 1) {
      if (headerMap(sheet.getRow(probe))) {
        headerRow = probe;
        break;
      }
    }
    if (!headerRow) {
      rowNumber += 1;
      continue;
    }
    const map = headerMap(sheet.getRow(headerRow));
    const rows = [];
    const notes = [];
    let cursor = headerRow + 1;
    let blanks = 0;
    for (; cursor <= last; cursor += 1) {
      const current = sheet.getRow(cursor);
      const lead = cellText(current, 1) || cellText(current, 2);
      if (isContactHeading(lead)) break;
      const rankText = map.rank ? cellText(current, map.rank) : "";
      const contact = cellText(current, map.contact);
      const amount = numberOf(current.getCell(map.amount));
      if (!rankText && !contact && amount === null) {
        blanks += 1;
        if (blanks > 15 && rows.length) {
          cursor += 1;
          break;
        }
        continue;
      }
      blanks = 0;
      if ((contact && amount === null) || (rankText && amount === null && isGroupedNote(rankText))) {
        if (contact && !isGroupedNote(contact)) notes.push(contact);
        continue;
      }
      if (!contact || amount === null || isGroupedNote(contact)) continue;
      const total = /^total\b/i.test(contact);
      rows.push({
        kind: total ? "total" : "line",
        label: contact,
        value: amount,
      });
    }
    if (rows.some((item) => typeof item.value === "number")) {
      blocks.push({
        title: describeContact(heading),
        note: notes.join(" · "),
        presentation: "contacts",
        amountHeader: cellText(sheet.getRow(headerRow), map.amount) || "Amount",
        currency: symbol || "£",
        rows,
        slices: rows.filter((item) => item.kind === "line").map((item) => ({ label: item.label, value: item.value })),
      });
    }
    rowNumber = cursor;
  }
  return blocks.sort((a, b) => contactSortKey(a) - contactSortKey(b));
}

function columnHasLabels(sheet, startRow, col) {
  const last = Math.min(sheet.rowCount || startRow, startRow + 80);
  for (let rowNumber = startRow; rowNumber <= last; rowNumber += 1) {
    const text = cellText(sheet.getRow(rowNumber), col);
    if (text && !isCurrencyToken(text)) return true;
  }
  return false;
}

function statementLabel(row, nested) {
  const first = cellText(row, 1);
  const second = cellText(row, 2);
  if (nested && second && !first) return { label: second, indent: 1 };
  if (first && !isCurrencyToken(first)) {
    return { label: first, indent: Number(row.getCell(1).alignment?.indent) || 0 };
  }
  if (second && !isCurrencyToken(second)) return { label: second, indent: 0 };
  return { label: "", indent: 0 };
}

function findEcommerce(workbook) {
  return workbook.worksheets.find((sheet) => /e-?\s*commerce/i.test(sheet.name)) || null;
}

function ecommerceFormat(label, cell) {
  const name = String(label || "").toLowerCase();
  const fmt = String(cell?.numFmt || "");
  if (fmt.includes("%") || /ctr|conversion/.test(name)) return "percent2";
  if (/^roas$/.test(name)) return "number2";
  if (/\bcpc\b|\bcpa\b/.test(name)) return "money2";
  if (/spend|revenue/.test(name)) return "money";
  const value = numberOf(cell);
  if (typeof value === "number" && !Number.isInteger(value)) return "number2";
  return "number";
}

function findEcommerceHeader(sheet) {
  const last = Math.min(sheet.rowCount || 1, 12);
  for (let rowNumber = 1; rowNumber <= last; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const first = headerLabel(row.getCell(1)) || cellText(row, 1);
    if (!/^month$/i.test(first)) continue;
    const columns = [];
    for (let col = 1; col <= Math.min(sheet.columnCount || 1, 16); col += 1) {
      const label = headerLabel(row.getCell(col)) || cellText(row, col);
      if (!label) break;
      columns.push({ col, label });
    }
    if (columns.length >= 2) return { headerRow: rowNumber, columns };
  }
  return null;
}

function readEcommerce(sheet) {
  const header = findEcommerceHeader(sheet);
  if (!header) throw new Error("The e-commerce sheet does not match the expected layout.");
  const { columns } = header;
  const rows = [];
  const notes = [];
  const last = Math.min(sheet.rowCount || 1, 80);
  for (let rowNumber = header.headerRow + 1; rowNumber <= last; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const month = headerLabel(row.getCell(columns[0].col)) || cellText(row, columns[0].col);
    const metrics = columns.slice(1);
    const values = metrics.map(({ col }) => numberOf(row.getCell(col)));
    const hasNumber = values.some((value) => value !== null);
    if (!month && !hasNumber) continue;
    if (!hasNumber) {
      if (month && !/^notes$/i.test(month)) notes.push(month);
      continue;
    }
    rows.push({
      month,
      values,
      formats: metrics.map(({ col, label }) => ecommerceFormat(label, row.getCell(col))),
    });
  }
  if (!rows.length) throw new Error("The e-commerce sheet did not contain any figures.");
  return {
    title: "E-commerce report",
    presentation: "ecommerce",
    note: "",
    notes,
    columns: columns.slice(1).map((column) => column.label),
    rows,
  };
}

function agingBucketLabel(label) {
  return String(label || "").trim();
}

function findAgingSheet(workbook, kind) {
  return workbook.worksheets.find((sheet) => {
    const name = sheet.name.toLowerCase();
    return /aging/.test(name) && (kind === "receivable" ? /receivable/.test(name) : /payable/.test(name));
  }) || null;
}

function findAgingHeader(sheet) {
  const last = Math.min(sheet.rowCount || 1, 12);
  for (let rowNumber = 1; rowNumber <= last; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    let contactCol = 0;
    const columns = [];
    for (let col = 1; col <= Math.min(sheet.columnCount || 1, 10); col += 1) {
      const label = cellText(row, col);
      if (/^contact$/i.test(label)) contactCol = col;
      else if (contactCol && label) columns.push({ col, label: agingBucketLabel(label) });
    }
    if (contactCol && columns.length >= 2) return { headerRow: rowNumber, contactCol, columns };
  }
  return null;
}

function completeAgingTotal(rows, width) {
  const lines = rows.filter((row) => row.kind === "line");
  let total = [...rows].reverse().find((row) => row.kind === "total");
  if (!total) {
    total = { kind: "total", label: "Total", values: [], formats: [] };
    rows.push(total);
  }
  total.values = Array.from({ length: width }, (_, index) => {
    const given = total.values?.[index];
    if (typeof given === "number") return given;
    return lines.reduce((sum, row) => sum + (typeof row.values?.[index] === "number" ? row.values[index] : 0), 0);
  });
  total.formats = Array(width).fill("money");
}

function readAging(sheet) {
  const header = findAgingHeader(sheet);
  if (!header) throw new Error(`The ${sheet.name} sheet does not match the expected layout.`);
  const lines = [];
  for (let rowNumber = 1; rowNumber < header.headerRow; rowNumber += 1) {
    const text = cellText(sheet.getRow(rowNumber), 1);
    if (text) lines.push(text);
  }
  const rows = [];
  let blanks = 0;
  for (let rowNumber = header.headerRow + 1; rowNumber <= header.headerRow + 80; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const label = cellText(row, header.contactCol);
    const values = header.columns.map(({ col }) => numberOf(row.getCell(col)));
    const hasNumber = values.some((value) => value !== null);
    if (!label && !hasNumber) {
      blanks += 1;
      if (blanks > 2 && rows.length) break;
      continue;
    }
    blanks = 0;
    if (!label) continue;
    rows.push({
      kind: /^total\b/i.test(label) ? "total" : "line",
      label,
      values,
      formats: header.columns.map(() => "money"),
    });
  }
  if (!rows.some((row) => row.kind === "line" && row.values.some((value) => typeof value === "number"))) {
    throw new Error(`The ${sheet.name} sheet did not contain any figures.`);
  }
  completeAgingTotal(rows, header.columns.length);
  return {
    title: lines[0] || sheet.name,
    note: lines.slice(1).join(" · "),
    presentation: "aging",
    labelHeader: "Contact",
    columns: header.columns.map((column) => column.label),
    rows,
  };
}

function agingSections(workbook) {
  return ["receivable", "payable"].flatMap((kind) => {
    const sheet = findAgingSheet(workbook, kind);
    return sheet ? [readAging(sheet)] : [];
  });
}

function readModernStatement(sheet, title) {
  const header = findPeriodHeader(sheet);
  if (!header) throw new Error(`The ${title} sheet does not match the expected layout.`);
  const units = readCurrencyUnits(sheet, header.headerRow, header.columns);
  const lines = prefaceLines(sheet, header.headerRow);
  const entityName = lines.length >= 3 ? lines[1] : (lines[0] || "");
  const period = lines.length >= 3 ? lines[2] : (lines[1] || "");
  const note = [entityName, period].filter(Boolean).join(" · ");
  const dataStart = units ? header.headerRow + 2 : header.headerRow + 1;
  const nested = columnHasLabels(sheet, dataStart, 1) && columnHasLabels(sheet, dataStart, 2);
  const rows = [];
  if (units) {
    const intro = statementLabel(sheet.getRow(header.headerRow + 1), nested);
    if (intro.label) rows.push({ kind: "heading", label: intro.label, indent: intro.indent });
  }
  let blanks = 0;
  for (let rowNumber = dataStart; rowNumber <= dataStart + 80; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const { label, indent } = statementLabel(row, nested);
    const values = header.columns.map(({ col }) => numberOf(row.getCell(col)));
    const formats = header.columns.map(({ col }) => valueFormat(row.getCell(col), true));
    const hasNumber = values.some((value) => value !== null);
    if (!label && !hasNumber) {
      blanks += 1;
      if (blanks > 2) break;
      continue;
    }
    if (!label && values.every((value) => value === null || value === 0)) continue;
    blanks = 0;
    const bold = cellBold(row.getCell(1)) || cellBold(row.getCell(2)) || header.columns.some(({ col }) => cellBold(row.getCell(col)));
    if (!hasNumber) rows.push({ kind: "heading", label, indent });
    else if (!label || bold || isTotal(label)) rows.push({ kind: "total", label, indent, values, formats });
    else rows.push({ kind: "line", label, indent, values, formats });
  }
  if (!rows.some((row) => row.values?.some((value) => typeof value === "number"))) {
    throw new Error(`The ${title} sheet did not contain any figures.`);
  }
  const copy = statementCopy(title, note, rows);
  return {
    title,
    note: copy.note,
    labelHeader: "",
    columns: header.columns.map((column) => column.label),
    units: units || header.columns.map(() => "£"),
    rows: copy.rows,
    entityName,
  };
}

function findKpiSheet(workbook) {
  const named = findSheet(workbook, ["KPI Summary", "KPI S", "KPIs", "KPI"]);
  if (named) return named;
  return workbook.worksheets.find((sheet) => /^kpi\b/i.test(String(sheet.name || "").trim())) || null;
}

function kpiFormat(cell) {
  const fmt = String(cell?.numFmt || "");
  if (fmt.includes("%")) {
    if (/0\.00%/.test(fmt)) return "percent2";
    if (/0\.0%/.test(fmt)) return "percent1";
    return "percent";
  }
  if (/"x"/i.test(fmt)) return "multiple";
  if (fmt.includes("$") || fmt.includes("£") || fmt.includes("R")) return /0\.00/.test(fmt) ? "money2" : "money";
  if (/0\.00/.test(fmt)) return "number2";
  if (/0\.0/.test(fmt)) return "number1";
  return "number";
}

function kpiColumnKey(label, index) {
  const text = String(label || "").toLowerCase();
  if (/trend|movement|change/.test(text)) return "movement";
  if (/share/.test(text)) return "share";
  if (/^amount$/.test(text)) return "amount";
  if (/2026/.test(text) && !/2025/.test(text)) return "fy2026";
  if (/2025/.test(text)) return "fy2025";
  return `c${index}`;
}

function kpiSectionKey(title) {
  const text = String(title || "").replace(/^\d+\.\s*/, "").trim().toLowerCase();
  if (text.startsWith("profit")) return "profitability";
  if (text.includes("cash")) return "cash";
  if (text.includes("financial")) return "financial-leverage";
  if (text.includes("operat")) return "operating-leverage";
  if (text.includes("account")) return "accounting";
  return text.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
}

function isKpiSectionHeading(label) {
  return /^\d+\.\s+\S/.test(label) && label.length < 90;
}

function isKpiCommentary(row) {
  const label = cellText(row, 1);
  if (label.length < 80) return false;
  const other = textOf(row.getCell(2)).trim();
  return !other || other === label;
}

function looksLikeKpiHeader(text) {
  if (!text || text.length > 48) return false;
  if (/^(fy\s*)?20\d{2}$/i.test(text)) return true;
  if (/movement|trend|change|^amount$|share of/i.test(text)) return true;
  return looksLikePeriodHeader(text);
}

function kpiHeaderColumns(row) {
  const label = cellText(row, 1);
  if (!label || isKpiSectionHeading(label)) return null;
  const columns = [];
  for (let col = 2; col <= 6; col += 1) {
    const cell = row.getCell(col);
    if (numberOf(cell) !== null) return null;
    const text = headerLabel(cell);
    if (!text || text === label) continue;
    if (!looksLikeKpiHeader(text)) return null;
    columns.push({ col, label: text, key: kpiColumnKey(text, columns.length) });
  }
  if (!columns.length) return null;
  const seen = new Map();
  for (const column of columns) {
    const base = column.key;
    const count = (seen.get(base) || 0) + 1;
    seen.set(base, count);
    if (count > 1) column.key = `${base}-${count}`;
  }
  return columns;
}

function readKpiDataRow(row, columns) {
  const label = cellText(row, 1) || cellText(row, 2);
  if (!label || isKpiSectionHeading(label) || isKpiCommentary(row)) return null;
  const values = {};
  const formats = {};
  const cells = {};
  for (const column of columns) {
    const cell = row.getCell(column.col);
    const numeric = numberOf(cell);
    const text = textOf(cell).trim();
    const value = numeric !== null ? numeric : (text && text !== label ? text : null);
    values[column.key] = value;
    formats[column.key] = value == null ? null : (numeric !== null ? kpiFormat(cell) : "text");
    cells[column.key] = value == null ? null : cell.address;
  }
  const emphasis = cellBold(row.getCell(1))
    || cellBold(row.getCell(2))
    || columns.some((column) => cellBold(row.getCell(column.col)));
  return {
    label,
    address: cellText(row, 1) ? row.getCell(1).address : row.getCell(2).address,
    emphasis,
    values,
    formats,
    cells,
  };
}

function readKpiSummary(sheet) {
  const sections = [];
  let preface = "";
  let title = "";
  let entity = "";
  let current = null;
  let table = null;
  const last = Math.min(sheet.rowCount || 1, 200);
  function closeTable() {
    if (table && current && table.rows.length) current.blocks.push(table);
    table = null;
  }
  for (let rowNumber = 1; rowNumber <= last; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const label = cellText(row, 1);
    if (isKpiSectionHeading(label)) {
      closeTable();
      current = {
        key: kpiSectionKey(label),
        title: label.replace(/^\d+\.\s*/, "").replace(/\s+/g, " ").trim(),
        address: row.getCell(1).address,
        blocks: [],
        commentary: "",
      };
      sections.push(current);
      continue;
    }
    if (!current) {
      if (!label) continue;
      if (!entity) entity = label;
      else if (!title && label.length < 40) title = label;
      else if (label.length > 40 && !preface) preface = label;
      continue;
    }
    if (!label) {
      closeTable();
      continue;
    }
    if (isKpiCommentary(row)) {
      closeTable();
      current.commentary = current.commentary ? `${current.commentary}\n\n${label}` : label;
      continue;
    }
    const header = kpiHeaderColumns(row);
    if (header) {
      closeTable();
      table = {
        address: row.getCell(1).address,
        label: /^metric$/i.test(label) ? "" : label,
        columns: header,
        rows: [],
      };
      continue;
    }
    if (!table) continue;
    const item = readKpiDataRow(row, table.columns);
    if (item) table.rows.push(item);
  }
  closeTable();
  if (!sections.length) return null;
  return { sheet: sheet.name, entity, title, preface, sections };
}

export async function parseManagementWorkbook(buffer) {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new Error("Could not read that Excel file.");
  }
  const executive = findSheet(workbook, [
    "Executive Summary",
    "Executive summary",
    "Executive Summary MASTER",
    "Executive summary master",
  ]);
  const profit = findSheet(workbook, ["Profit and Loss", "Profit and loss", "Profit & Loss"]);
  const balance = findSheet(workbook, ["Balance Sheet", "Balance sheet"]);
  const cash = findSheet(workbook, ["Statement of Cash Flows", "Statement of cash flows"]);
  if (!executive || !profit || !balance || !cash) {
    throw new Error("The workbook needs four sheets: Executive summary, Profit and loss, Balance sheet, and Statement of cash flows.");
  }
  const quarterly = findQuarterlyProfit(workbook);
  const quarterlySection = quarterly ? readQuarterlyProfit(quarterly) : null;
  const court = findCourtLease(workbook);
  const courtSection = court ? readCourtLease(court) : null;
  const ecommerceSheet = findEcommerce(workbook);
  const ecommerceSection = ecommerceSheet ? readEcommerce(ecommerceSheet) : null;
  const kpiSheet = findKpiSheet(workbook);
  const kpis = kpiSheet ? readKpiSummary(kpiSheet) : null;
  const valuationSheet = findSheet(workbook, ["Valuation", "Valuations"]);
  const valuation = readValuationSheet(valuationSheet);
  if (usesLegacyExecutive(executive)) {
    const executiveSection = readExecutive(executive);
    const sections = [
      executiveSection,
      readStatement(profit, "Profit and loss", 1, [2, 3, 4, 5]),
      ...(quarterlySection ? [quarterlySection] : []),
      ...(courtSection ? [courtSection] : []),
      readStatement(balance, "Balance sheet", 2, [3, 4, 5]),
      readStatement(cash, "Statement of cash flows", 1, [2, 3, 4]),
      ...agingSections(workbook),
      ...(ecommerceSection ? [ecommerceSection] : []),
    ].map(({ entityName, ...section }) => section);
    const entityName = executiveSection.entityName || "";
    return { entityName, sections, kpis, valuation };
  }
  const summary = readModernExecutive(executive);
  const contacts = readContactBlocks(executive, summary.symbol);
  const profitSection = readModernStatement(profit, "Profit and loss");
  const balanceSection = readModernStatement(balance, "Balance sheet");
  const cashSection = readModernStatement(cash, "Statement of cash flows");
  const sections = [
    summary.section,
    ...contacts,
    profitSection,
    ...(quarterlySection ? [quarterlySection] : []),
    ...(courtSection ? [courtSection] : []),
    balanceSection,
    cashSection,
    ...agingSections(workbook),
    ...(ecommerceSection ? [ecommerceSection] : []),
  ].map(({ entityName, ...section }) => section);
  const entityName = summary.entityName || profitSection.entityName || "";
  return { entityName, sections, kpis, valuation };
}
