import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";
import JSZip from "jszip";

const templateDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
  "docs",
  "budget-cash-refs-v2",
  "templates",
);

export const PLANNING_FILES = {
  budget: "PurpleHatDemo_Budget.xlsx",
  variance: "PurpleHatDemo_Budget.xlsx",
  week: "PurpleHatDemo_Cashflow.xlsx",
  month: "PurpleHatDemo_Cashflow.xlsx",
  budgetPdf: "PurpleHatDemo_Budget_report.pdf",
  cashPdf: "PurpleHatDemo_Cashflow_report.pdf",
  budgetTemplate: "PurpleHatDemo_Budget_template.xlsx",
  cashTemplate: "PurpleHatDemo_Cashflow_template.xlsx",
};

function readTemplate(name) {
  const file = path.join(templateDir, name);
  if (!fs.existsSync(file)) {
    const error = new Error(`Planning template is missing: ${name}`);
    error.status = 500;
    throw error;
  }
  return fs.readFileSync(file);
}

export function buildBudgetWorkbook() {
  return readTemplate("Budget_master.xlsx");
}

export function buildVarianceWorkbook() {
  return readTemplate("Budget_master.xlsx");
}

export function buildWeekWorkbook() {
  return readTemplate("Cashflow_master.xlsx");
}

export function buildMonthWorkbook() {
  return readTemplate("Cashflow_master.xlsx");
}

function isYellow(cell) {
  const argb = String(cell.fill?.fgColor?.argb || "").toUpperCase();
  return argb.endsWith("FFF3CD");
}

function isFormula(value) {
  return Boolean(value && typeof value === "object" && (value.formula || value.sharedFormula));
}

function clearCell(xml, ref) {
  const token = `r="${ref}"`;
  const at = xml.indexOf(token);
  if (at < 0) return xml;
  const start = xml.lastIndexOf("<c", at);
  const end = xml.indexOf("</c>", at);
  const next = xml.indexOf("<c", at + token.length);
  if (start < 0 || end < 0 || at - start > 80) return xml;
  if (next !== -1 && next < end) return xml;
  const body = xml.slice(start, end + 4);
  if (body.includes("<f")) return xml;
  const openEnd = body.indexOf(">");
  const open = body.slice(0, openEnd).replace(/\s+t="[^"]*"/, "");
  return `${xml.slice(0, start)}${open}></c>${xml.slice(end + 4)}`;
}

export async function blankWorkbook(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const refs = new Set();
  for (const sheet of workbook.worksheets) {
    sheet.eachRow({ includeEmpty: false }, (row) => {
      row.eachCell({ includeEmpty: false }, (cell) => {
        const label = String(cell.value || "").trim().toLowerCase();
        if (label === "budget version" || label === "report month end") {
          const input = sheet.getCell(row.number, cell.col + 1);
          if (!isFormula(input.value)) refs.add(input.address);
        }
        if (!isYellow(cell) || isFormula(cell.value)) return;
        refs.add(cell.address);
      });
    });
  }
  const zip = await JSZip.loadAsync(buffer);
  const names = Object.keys(zip.files).filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name));
  for (const name of names) {
    let xml = await zip.file(name).async("string");
    for (const ref of refs) xml = clearCell(xml, ref);
    zip.file(name, xml);
  }
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

export async function buildBlankBudgetWorkbook() {
  return blankWorkbook(buildBudgetWorkbook());
}

export async function buildBlankCashWorkbook() {
  return blankWorkbook(buildWeekWorkbook());
}
