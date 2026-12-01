import ExcelJS from "exceljs";
import db, { nowIso, transaction } from "./db.js";
import { parseManagementWorkbook } from "./parseManagementWorkbook.js";
import {
  emptyFigures,
  figuresFromPacks,
  prefillAvailable,
  proposeAnswers,
  ratioSummary,
  scoreAnswers,
  stressBucket,
} from "../../client/src/drakeCheckMath.js";

/**
 * Q6 stress-test thresholds are implemented in stressBucket
 * (thinking-hat/client/src/drakeCheckMath.js) and shared by the score route.
 * Comfortably profitable: modelled profit > 0 and at least half of this month's
 * profit (10% of revenue when this month's profit is not positive).
 * About breakeven: within max($500, 1% of monthly revenue) of zero.
 * Still profitable, but thin: profit remains above 0, below that floor, and
 * outside the breakeven band.
 * A small loss: no deeper than 10% of monthly revenue.
 * A significant loss: anything deeper.
 */
export { stressBucket };

const DRAKE_EMAIL = "dgens@thefinteam.com";
const DEMO_EMAIL = "demo@purplehat.fun";
const PACK_MONTHS = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];
const ASSIGNED_FLAG = "drake-check-assigned:dgens@thefinteam.com";

const FIGURE_KEYS = [
  "cash",
  "accountsReceivable",
  "inventory",
  "accountsPayable",
  "shortTermLoans",
  "creditCards",
  "otherCurrentLiabilities",
  "loansPayable",
  "totalAssets",
  "rent",
  "salariedStaff",
  "software",
  "insurance",
  "office",
  "cogs",
  "opex",
  "monthlyRevenue",
  "largestCustomerRevenue",
  "totalRevenue",
  "trailingRevenue",
  "trailingProfit",
  "interest",
  "tax",
  "depreciation",
  "priorRevenue",
  "priorProfit",
  "currentRevenue",
  "currentProfit",
  "arOver90",
  "drawings",
  "profitForDrawings",
  "cashAtPrior",
];

export function requireDrakeCheck(req, res, next) {
  if (Number(req.user?.drake_check_enabled) !== 1) {
    res.status(404).json({ error: "That page was not found." });
    return;
  }
  next();
}

function userByEmail(email) {
  return db.prepare("SELECT * FROM users WHERE lower(trim(email)) = ?").get(email) || null;
}

function packFromRow(row, month, origin) {
  let sections = [];
  try {
    const content = JSON.parse(row.content_json);
    sections = Array.isArray(content.sections) ? content.sections : [];
  } catch {
    sections = [];
  }
  return {
    month,
    sections,
    entityName: row.entity_name || "",
    origin,
  };
}

export function extractDrakeCheckInputs(userId) {
  const user = db.prepare("SELECT id, business_name FROM users WHERE id = ?").get(userId);
  const packs = [];
  if (user) {
    for (const month of PACK_MONTHS) {
      const row = db.prepare(
        "SELECT entity_name, content_json FROM management_reports WHERE user_id = ? AND month = ?",
      ).get(userId, month);
      if (row) packs.push(packFromRow(row, month, "user"));
    }
  }
  const template = db.prepare("SELECT id FROM client_templates WHERE template_key = 'purple-hat-demo'").get();
  if (template) {
    for (const month of PACK_MONTHS) {
      const row = db.prepare(
        "SELECT entity_name, content_json FROM client_template_reports WHERE template_id = ? AND month = ?",
      ).get(template.id, month);
      if (row) packs.push(packFromRow(row, month, "template"));
    }
  }
  return figuresFromPacks(packs, { businessName: user?.business_name || "" });
}

function publicFigures(figures) {
  const payload = {};
  for (const key of FIGURE_KEYS) payload[key] = figures[key] ?? null;
  payload.priorLabel = figures.priorLabel || "";
  payload.currentLabel = figures.currentLabel || "";
  payload.industry = figures.industry || "";
  payload.sources = figures.sources || {};
  payload.notes = figures.notes || [];
  payload.arThirtyToSixty = figures.arThirtyToSixty ?? null;
  return payload;
}

export function drakeStatus(userId) {
  const figures = extractDrakeCheckInputs(userId);
  return { available: true, prefillAvailable: prefillAvailable(figures) };
}

export function drakePrefill(userId) {
  const figures = extractDrakeCheckInputs(userId);
  return {
    figures: publicFigures(figures),
    sources: figures.sources || {},
    proposed: proposeAnswers(figures),
    notes: figures.notes || [],
    ratios: ratioSummary(figures),
    prefillAvailable: prefillAvailable(figures),
  };
}

function sanitizeFigures(input) {
  const figures = emptyFigures();
  const source = input && typeof input === "object" ? input : {};
  for (const key of FIGURE_KEYS) {
    const value = source[key];
    if (typeof value === "number" && Number.isFinite(value)) figures[key] = value;
    else if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) figures[key] = Number(value);
  }
  figures.priorLabel = String(source.priorLabel || "");
  figures.currentLabel = String(source.currentLabel || "");
  figures.industry = String(source.industry || "");
  return figures;
}

export function scoreDrakeCheck({ answers, figures }) {
  const safe = sanitizeFigures(figures);
  const scored = scoreAnswers(answers || {});
  return {
    areas: scored.areas,
    overall: scored.overall,
    ratios: ratioSummary(safe),
    notes: ["Prototype scores use indicative weights. Real FinTeam Drake Check weights can be plugged in directly."],
  };
}

function templateReport(templateId, month) {
  if (!templateId) return null;
  return db.prepare(
    "SELECT month, title, period_label, entity_name, content_json FROM client_template_reports WHERE template_id = ? AND month = ?",
  ).get(templateId, month) || null;
}

function userReport(userId, month) {
  if (!userId) return null;
  return db.prepare(
    "SELECT month, title, period_label, entity_name, content_json FROM management_reports WHERE user_id = ? AND month = ?",
  ).get(userId, month) || null;
}

export function linkDrakeCheckPack() {
  const columns = db.prepare("PRAGMA table_info(users)").all();
  if (!columns.some((column) => column.name === "drake_check_enabled")) {
    return { found: false, copiedMonths: [], copiedAnnual: false };
  }
  const user = userByEmail(DRAKE_EMAIL);
  if (!user) return { found: false, copiedMonths: [], copiedAnnual: false };
  const named = db.prepare("SELECT id FROM client_templates WHERE lower(trim(name)) = 'us gaap demo copy'").get();
  const demoTemplate = db.prepare("SELECT id FROM client_templates WHERE template_key = 'purple-hat-demo'").get();
  const demoUser = userByEmail(DEMO_EMAIL);
  const have = new Set(
    db.prepare("SELECT month FROM management_reports WHERE user_id = ?").all(user.id).map((row) => row.month),
  );
  const copiedMonths = [];
  let copiedAnnual = false;
  transaction(() => {
    const insert = db.prepare(
      `INSERT INTO management_reports (user_id, month, title, period_label, entity_name, content_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const month of PACK_MONTHS) {
      if (have.has(month)) continue;
      const source = templateReport(named?.id, month)
        || templateReport(demoTemplate?.id, month)
        || userReport(demoUser?.id, month);
      if (!source) continue;
      insert.run(user.id, month, source.title, source.period_label, source.entity_name, source.content_json, nowIso());
      copiedMonths.push(month);
      have.add(month);
    }
    const annualReady = db.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'annual_statements'",
    ).get();
    if (annualReady && demoUser) {
      const own = db.prepare(
        "SELECT id FROM annual_statements WHERE user_id = ? AND year_end = '2026-12-31' AND status = 'published'",
      ).get(user.id);
      if (!own) {
        const source = db.prepare(
          `SELECT * FROM annual_statements
           WHERE user_id = ? AND year_end = '2026-12-31' AND status = 'published'
           ORDER BY version DESC LIMIT 1`,
        ).get(demoUser.id);
        if (source) {
          const versionRow = db.prepare(
            "SELECT COALESCE(MAX(version), 0) AS version FROM annual_statements WHERE user_id = ? AND year_end = '2026-12-31'",
          ).get(user.id);
          db.prepare(
            `INSERT INTO annual_statements
              (user_id, year_end, version, status, content_json, source_name, source_file, created_at, published_at)
             VALUES (?, '2026-12-31', ?, 'published', ?, ?, ?, ?, ?)`,
          ).run(
            user.id,
            Number(versionRow.version) + 1,
            source.content_json,
            source.source_name,
            source.source_file,
            nowIso(),
            source.published_at || nowIso(),
          );
          copiedAnnual = true;
        }
      }
    }
  });
  return { found: true, userId: Number(user.id), copiedMonths, copiedAnnual };
}

export function setDrakeCheckEnabled(userId, enabled) {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  if (!user) return null;
  db.prepare("UPDATE users SET drake_check_enabled = ?, updated_at = ? WHERE id = ?").run(
    enabled ? 1 : 0,
    nowIso(),
    user.id,
  );
  if (String(user.email || "").trim().toLowerCase() === DRAKE_EMAIL) {
    db.prepare("INSERT OR REPLACE INTO app_flags (name, value) VALUES (?, '1')").run(ASSIGNED_FLAG);
  }
  return db.prepare("SELECT * FROM users WHERE id = ?").get(user.id);
}

function reviewFromFigures(figures, warnings) {
  return {
    figures: publicFigures(figures),
    sources: figures.sources || {},
    proposed: proposeAnswers(figures),
    notes: figures.notes || [],
    ratios: ratioSummary(figures),
    prefillAvailable: prefillAvailable(figures),
    warnings,
  };
}

function normalLabel(label) {
  return String(label || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
}

function numberFrom(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const text = String(value || "").replace(/[$,\s]/g, "").replace(/^\((.*)\)$/, "-$1");
  if (!text || text === "-") return null;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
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

function entriesToPack(entries) {
  const balance = { title: "Balance sheet", columns: ["Dec 2026"], rows: [] };
  const profit = { title: "Profit and loss", columns: ["Dec 2026"], rows: [] };
  const quarterly = { title: "Profit and loss quarterly", columns: ["Q4", "Q3"], rows: [] };
  const aging = { title: "Aged Receivable Summary", columns: ["Current", "30 days", "60 days", "90 days", "Total"], rows: [{ kind: "total", label: "Total", values: [null, null, null, null, null] }] };
  const revenue = { q3: null, q4: null };
  const profitQ = { q3: null, q4: null };
  let agingTouched = false;
  for (const entry of entries) {
    const label = normalLabel(entry.label);
    const amount = numberFrom(entry.amount);
    if (!label || amount == null) continue;
    const line = { kind: "line", label: entry.label, values: [amount] };
    if (/^(q4|current) (revenue|profit)$/.test(label) || label === "q4 revenue" || label === "q4 profit") {
      if (/profit/.test(label)) profitQ.q4 = amount;
      else revenue.q4 = amount;
    } else if (/^(q3|prior) (revenue|profit)$/.test(label) || label === "q3 revenue" || label === "q3 profit") {
      if (/profit/.test(label)) profitQ.q3 = amount;
      else revenue.q3 = amount;
    } else if (/90/.test(label) && /day|overdue|past due|bucket/.test(label)) {
      aging.rows[0].values[3] = amount;
      agingTouched = true;
    } else if (/^(total )?accounts receivable$|trade debtors|trade receivables/.test(label)) {
      balance.rows.push({ kind: "line", label: "Accounts receivable", values: [amount] });
      aging.rows[0].values[4] = amount;
      agingTouched = true;
    } else if (/revenue|net revenue|income|cogs|cost of goods|cost of sales|operating expense|wages|salar|software|rent|insurance|office|marketing/.test(label)) {
      profit.rows.push(line);
    } else {
      balance.rows.push(line);
    }
  }
  if (revenue.q3 != null || revenue.q4 != null) {
    quarterly.rows.push({ kind: "total", label: "Total net revenue", values: [revenue.q4, revenue.q3] });
  }
  if (profitQ.q3 != null || profitQ.q4 != null) {
    quarterly.rows.push({ kind: "total", label: "Net income (loss)", values: [profitQ.q4, profitQ.q3] });
  }
  const sections = [];
  if (balance.rows.length) sections.push(balance);
  if (profit.rows.length) sections.push(profit);
  if (quarterly.rows.length) sections.push(quarterly);
  if (agingTouched) sections.push(aging);
  if (!sections.length) return null;
  return { month: "2026-12", sections, entityName: "", origin: "upload" };
}

function csvEntries(text) {
  const lines = String(text || "").replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (!lines.length) return [];
  const header = splitCsvLine(lines[0]).map((cell) => normalLabel(cell));
  const labelAt = header.findIndex((cell) => /label|account|line|description/.test(cell));
  const amountAt = header.findIndex((cell) => /amount|value|balance|dec/.test(cell));
  const start = labelAt >= 0 && amountAt >= 0 ? 1 : 0;
  const entries = [];
  for (const line of lines.slice(start)) {
    const cells = splitCsvLine(line);
    if (start === 0) {
      if (cells.length < 2) continue;
      entries.push({ label: cells[0], amount: cells[1] });
    } else {
      entries.push({ label: cells[labelAt], amount: cells[amountAt] });
    }
  }
  return entries;
}

function pdfPlainText(buffer) {
  const raw = buffer.toString("latin1");
  const parts = [];
  const pattern = /\((?:\\\)|\\.|[^)]){1,180}\)/g;
  let match = pattern.exec(raw);
  while (match) {
    const text = match[0].slice(1, -1).replace(/\\n/g, " ").replace(/\\(.)/g, "$1");
    if (/[A-Za-z]/.test(text)) parts.push(text);
    match = pattern.exec(raw);
  }
  return parts.join("\n");
}

function entriesFromText(text) {
  const entries = [];
  for (const line of String(text || "").split(/\n+/)) {
    const match = line.match(/([A-Za-z][A-Za-z0-9 &'().,/-]{2,80}?)\s+\$?\(?(-?\d[\d,]*(?:\.\d+)?)\)?/);
    if (!match) continue;
    entries.push({ label: match[1], amount: match[2] });
  }
  return entries;
}

async function simpleWorkbook(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const entries = [];
  for (const sheet of workbook.worksheets) {
    const last = Math.min(sheet.rowCount || 1, 120);
    for (let rowNumber = 1; rowNumber <= last; rowNumber += 1) {
      const row = sheet.getRow(rowNumber);
      const label = String(row.getCell(1).text || "").trim();
      const amount = numberFrom(row.getCell(2).value?.result ?? row.getCell(2).value);
      if (label && amount != null) entries.push({ label, amount });
    }
  }
  return entriesToPack(entries);
}

async function packsFromFile(file) {
  const name = String(file.originalname || "upload");
  const ext = name.toLowerCase().slice(name.lastIndexOf("."));
  if (ext === ".xlsx") {
    try {
      const parsed = await parseManagementWorkbook(file.buffer);
      return [{ month: "2026-12", sections: parsed.sections || [], entityName: parsed.entityName || "", origin: "upload" }];
    } catch (error) {
      const simple = await simpleWorkbook(file.buffer);
      if (simple) return [simple];
      throw error;
    }
  }
  if (ext === ".csv" || ext === ".txt") {
    const pack = entriesToPack(csvEntries(file.buffer.toString("utf8")));
    if (!pack) throw new Error("That CSV did not contain labelled amounts.");
    return [pack];
  }
  if (ext === ".pdf") {
    const pack = entriesToPack(entriesFromText(pdfPlainText(file.buffer)));
    if (!pack) {
      const error = new Error("This PDF could not be read into figures. Enter the numbers on the review card, or upload an Excel or CSV file.");
      error.pdf = true;
      throw error;
    }
    return [pack];
  }
  throw new Error("Use a PDF, Excel workbook, or CSV file.");
}

export async function reviewDrakeUpload(files) {
  const warnings = [];
  const packs = [];
  for (const file of files || []) {
    const name = file.originalname || "upload";
    try {
      packs.push(...await packsFromFile(file));
    } catch (error) {
      warnings.push(`${name}: ${error.message || "Could not read that file."}`);
    }
  }
  if (!files?.length) warnings.push("Choose a PDF, Excel workbook, or CSV file.");
  const figures = figuresFromPacks(packs);
  return reviewFromFigures(figures, warnings);
}
