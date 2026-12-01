import db, { nowIso, transaction } from "./db.js";
import { parseDrakeCheckFiles } from "./drakeCheckParse.js";
import {
  emptyFigures,
  figuresFromPacks,
  prefillAvailable,
  ratioSummary,
  reviewMeta,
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
  payload.entityName = figures.entityName || "";
  payload.periodLabel = figures.periodLabel || "";
  return payload;
}

export function drakeStatus(userId) {
  const figures = extractDrakeCheckInputs(userId);
  return { available: true, prefillAvailable: prefillAvailable(figures) };
}

export function drakePrefill(userId) {
  const figures = extractDrakeCheckInputs(userId);
  const meta = reviewMeta(figures);
  return {
    figures: publicFigures(figures),
    sources: figures.sources || {},
    proposed: meta.proposed,
    proposals: meta.proposals,
    proposedCount: meta.proposedCount,
    remainingQuestions: meta.remainingQuestions,
    notes: figures.notes || [],
    ratios: ratioSummary(figures),
    prefillAvailable: prefillAvailable(figures),
    entity: figures.entityName || "",
    periodLabel: figures.periodLabel || "Dec 2026",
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

function reviewFromFigures(parsed, warnings) {
  const figures = parsed.figures;
  return {
    files: (parsed.files || []).map(({ raw, figures: _figures, evaluatorProof, cashAtBeginning, quarterly, ...file }) => file),
    figures: publicFigures(figures),
    sources: parsed.sources || figures.sources || {},
    missing: parsed.missing || [],
    proposals: parsed.proposals,
    proposed: parsed.proposed,
    proposedCount: parsed.proposedCount,
    remainingQuestions: parsed.remainingQuestions,
    notes: [],
    ratios: ratioSummary(figures),
    prefillAvailable: prefillAvailable(figures),
    warnings,
    entity: parsed.entity || figures.entityName || "",
    periodLabel: parsed.periodLabel || figures.periodLabel || "",
  };
}

export async function reviewDrakeUpload(files) {
  const parsed = await parseDrakeCheckFiles(files || []);
  return reviewFromFigures(parsed, parsed.warnings || []);
}
