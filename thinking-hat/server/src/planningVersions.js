import db, { nowIso } from "./db.js";
import { loadPlanning, setPlanningOverlays } from "./planning.js";
import { budgetFiguresFromMonthly, cashFiguresFromParts, commitPlanningVersion } from "./planningUpload.js";

const ENTITY = "purple-hat-demo";

function fail(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

export function refreshPlanningOverlays() {
  const budgets = db.prepare(
    "SELECT version_name, payload_json FROM planning_versions WHERE entity_key = ? AND kind = 'budget' ORDER BY id",
  ).all(ENTITY);
  const cashRows = db.prepare(
    "SELECT payload_json FROM planning_versions WHERE entity_key = ? AND kind = 'cash' ORDER BY id",
  ).all(ENTITY);
  const latest = cashRows.length ? JSON.parse(cashRows[cashRows.length - 1].payload_json) : null;
  setPlanningOverlays({
    budgets: budgets.map((row) => {
      const payload = JSON.parse(row.payload_json);
      return {
        id: row.version_name,
        label: row.version_name,
        status: "draft",
        locked: false,
        monthly: payload.monthly || {},
      };
    }),
    cash: latest,
  });
}

function savedFigures(kind, toFigures) {
  return db.prepare(
    "SELECT version_name, payload_json FROM planning_versions WHERE entity_key = ? AND kind = ? ORDER BY id",
  ).all(ENTITY, kind).map((row) => ({
    name: row.version_name,
    figures: toFigures(JSON.parse(row.payload_json)),
  }));
}

function budgetExisting() {
  const { budget2026, budget2027 } = loadPlanning(ENTITY, { seed: true });
  const seed = [...budget2026.versions, ...budget2027.versions].map((version) => ({
    name: version.id,
    figures: budgetFiguresFromMonthly(version.monthly),
  }));
  return [...seed, ...savedFigures("budget", (payload) => budgetFiguresFromMonthly(payload.monthly))];
}

function cashExisting() {
  const { cash13, cashMonthly } = loadPlanning(ENTITY, { seed: true });
  const seed = [{
    name: "fy2027-v1",
    figures: cashFiguresFromParts({
      openingCash: cash13.openingCash,
      lines: cash13.lines,
      rows: cashMonthly.rows,
    }),
  }];
  return [...seed, ...savedFigures("cash", (payload) => cashFiguresFromParts(payload))];
}

function insertVersion(kind, versionName, payload) {
  db.prepare(
    `INSERT INTO planning_versions (entity_key, kind, version_name, payload_json, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(ENTITY, kind, versionName, JSON.stringify(payload), nowIso());
  refreshPlanningOverlays();
}

export function saveBudgetVersion(parsed, versionName) {
  const decision = commitPlanningVersion({ parsed, versionName: versionName || parsed.versionName, existing: budgetExisting() });
  if (!decision.ok || !decision.changed) return decision;
  try {
    insertVersion("budget", decision.versionName, decision.version.payload);
  } catch (error) {
    if (String(error.message || "").includes("UNIQUE")) {
      return { ok: false, changed: false, errors: [`Version "${decision.versionName}" already exists. The previous version was kept.`] };
    }
    throw error;
  }
  return { ...decision, message: `Saved budget version "${decision.versionName}". The previous version was kept.` };
}

export function saveCashVersion(parsed, versionName) {
  const decision = commitPlanningVersion({ parsed, versionName: versionName || parsed.versionName, existing: cashExisting() });
  if (!decision.ok || !decision.changed) return decision;
  const payload = decision.version.payload;
  if (!payload?.lines || !payload?.rows) fail("The cash forecast could not be saved.");
  try {
    insertVersion("cash", decision.versionName, payload);
  } catch (error) {
    if (String(error.message || "").includes("UNIQUE")) {
      return { ok: false, changed: false, errors: [`Version "${decision.versionName}" already exists. The previous version was kept.`] };
    }
    throw error;
  }
  return { ...decision, message: `Saved cash forecast "${decision.versionName}". The previous version was kept.` };
}

refreshPlanningOverlays();
