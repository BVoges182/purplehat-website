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
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function numberOf(cell) {
  const value = raw(cell);
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value.trim())) return Number(value.trim());
  return null;
}

function cellBold(cell) {
  return Boolean(cell && cell.font && cell.font.bold);
}

function zeroIsDash(fmt) {
  const parts = String(fmt || "").split(";");
  if (parts.length < 3) return false;
  return /^["']?-\s*["']?$/.test(parts[2].trim());
}

function valueFormat(cell) {
  const fmt = String(cell?.numFmt || "");
  if (fmt.includes("%")) {
    if (/0\.00%/.test(fmt)) return "percent2";
    if (/0\.0%/.test(fmt)) return "percent1";
    return "percent";
  }
  if (/"x"/i.test(fmt)) return "multiple";
  if (fmt === "0") return "int";
  if (/#,##0/.test(fmt) || fmt.includes("$") || fmt.includes("£")) {
    return /0\.00/.test(fmt) ? "money2" : "money";
  }
  if (/0\.00/.test(fmt)) return "number2";
  if (/0\.0/.test(fmt)) return "number1";
  return "number";
}

function sectionKey(title) {
  const text = String(title || "").replace(/^\d+\.\s*/, "").trim().toLowerCase();
  if (text.startsWith("input")) return "inputs";
  if (text.startsWith("linked")) return "linked";
  if (text.startsWith("maintenance")) return "capex";
  if (text.startsWith("earnings used")) return "earnings";
  if (text.startsWith("free cash")) return "fcf";
  if (text.includes("owner")) return "dcf-owner";
  if (text.startsWith("dcf")) return "dcf";
  if (text.includes("3x")) return "stated";
  if (text.includes("research")) return "research";
  if (text.startsWith("summary")) return "summary";
  if (text.includes("football")) return "football";
  if (text.includes("plain")) return "plain";
  if (text.includes("tie")) return "tieout";
  return text.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
}

function isSectionHeading(label) {
  return /^\d+\.\s+\S/.test(label) && label.length < 90;
}

function isHeaderLabel(label) {
  return /^(item|line|measure|method|check)$/i.test(label);
}

const COLUMNS = [
  { key: "low", col: 2 },
  { key: "base", col: 3 },
  { key: "high", col: 4 },
];

function readSide(row, col, label) {
  const cell = row.getCell(col);
  const text = textOf(cell);
  if (!text || text === label) return "";
  return text;
}

function readMeasure(row, col, label) {
  const cell = row.getCell(col);
  const text = textOf(cell);
  const numeric = numberOf(cell);
  if (numeric === null && (!text || text === label)) {
    return { value: null, format: null, zeroDash: false, address: null };
  }
  return {
    value: numeric !== null ? numeric : text,
    format: numeric !== null ? valueFormat(cell) : "text",
    zeroDash: numeric !== null && zeroIsDash(cell.numFmt),
    address: cell.address,
  };
}

export function readValuationSheet(sheet) {
  if (!sheet) return null;
  const sections = [];
  const preface = [];
  let current = null;
  const last = Math.min(sheet.rowCount || 1, 400);

  for (let rowNumber = 1; rowNumber <= last; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const label = textOf(row.getCell(1));
    if (!label) continue;
    const across = textOf(row.getCell(2));
    const merged = across === label && numberOf(row.getCell(2)) === null;

    if (isSectionHeading(label) && merged) {
      current = {
        key: sectionKey(label),
        number: (label.match(/^(\d+)\./) || [])[1] || "",
        title: label.replace(/^\d+\.\s*/, "").replace(/\s+/g, " ").trim(),
        address: row.getCell(1).address,
        notes: [],
        rows: [],
      };
      sections.push(current);
      continue;
    }

    if (merged) {
      if (current) current.notes.push(label);
      else preface.push(label);
      continue;
    }

    if (isHeaderLabel(label)) continue;
    if (!current) continue;

    const values = {};
    const formats = {};
    const zeroDash = {};
    const cells = {};
    for (const column of COLUMNS) {
      const measure = readMeasure(row, column.col, label);
      values[column.key] = measure.value;
      formats[column.key] = measure.format;
      zeroDash[column.key] = measure.zeroDash;
      cells[column.key] = measure.address;
    }
    const filled = COLUMNS.some((column) => values[column.key] != null);
    if (!filled) continue;

    current.rows.push({
      label,
      section: current.key,
      address: row.getCell(1).address,
      emphasis: cellBold(row.getCell(1)) || COLUMNS.some((column) => cellBold(row.getCell(column.col))),
      values,
      formats,
      zeroDash,
      cells,
      source: readSide(row, 5, label),
      note: readSide(row, 6, label),
    });
  }

  if (!sections.some((section) => section.rows.length)) return null;
  return {
    sheet: sheet.name,
    title: preface[0] || sheet.name,
    preface,
    sections,
  };
}
