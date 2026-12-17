// Three-way dummy tax comparison. Grok is calculated here from the QuickBooks
// dummy figures. Drake Tax and ChatGPT are stored per client and tax year.
// Nothing in this file calls an outside service.

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { REVIEWERS } from "./taxContent.js";

export const COMPARE_CONFIG = {
  thirdLabel: "ChatGPT",
  matchTolerance: 1,
  minorTolerance: 100,
};

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const SOURCE_KEYS = ["grok", "drake", "chatgpt"];

const BOOKS = {
  "1065": {
    note: "Partnership - no entity-level federal tax; income passes to members via K-1.",
    finalCode: "obi",
    finalLabel: "Ordinary business income",
    inputs: {
      "gross-receipts": 720000,
      returns: 15000,
      cogs: 420000,
      wages: 180000,
      rent: 36000,
      advertising: 24000,
      "merchant-fees": 12000,
      shipping: 8000,
      depreciation: 6000,
      other: 4209,
      "fl-f1065": 0,
    },
    drake: { "fl-f1065": 1 },
    chatgpt: { depreciation: 6250 },
    noteSeed: {
      code: "depreciation",
      body: "Dummy. Depreciation is about $250 higher than the QuickBooks figure.",
      reviewedBy: "",
    },
  },
  "1120s": {
    note: "S corporation - ordinary income passes to the shareholder on Schedule K-1. Dummy figures.",
    finalCode: "obi",
    finalLabel: "Ordinary business income",
    inputs: {
      "gross-receipts": 480000,
      returns: 8000,
      cogs: 190000,
      "officer-compensation": 72000,
      wages: 40000,
      rent: 24000,
      advertising: 6000,
      "merchant-fees": 3500,
      shipping: 4500,
      depreciation: 9000,
      other: 5100,
      "fl-f1120": 0,
    },
    drake: { "fl-f1120": 1 },
    chatgpt: { depreciation: 9250 },
    noteSeed: {
      code: "depreciation",
      body: "Dummy. Depreciation is about $250 higher than the QuickBooks figure.",
      reviewedBy: "",
    },
  },
  "1040": {
    note: "Sole proprietor - Schedule C, self-employment tax, and Form 1040. Dummy figures.",
    finalCode: "balance",
    finalLabel: "Balance due / refund",
    inputs: {
      "sch-c": 84200,
      qbi: 15650,
      "income-tax": 9200,
      payments: 18000,
    },
    drake: { payments: 18001 },
    chatgpt: { qbi: 15900 },
    noteSeed: {
      code: "qbi",
      body: "Dummy. The QBI deduction is about $250 higher than the QuickBooks figure.",
      reviewedBy: "",
    },
  },
};

function formatTaxDate(iso) {
  if (!iso) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
  if (!match) return String(iso);
  return `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
}

function formatTaxStamp(stamp) {
  if (!stamp) return "";
  const [day, time] = String(stamp).split("T");
  const date = formatTaxDate(day);
  return time ? `${date}, ${time.slice(0, 5)}` : date;
}

function readJson(text) {
  try {
    const value = JSON.parse(text || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function isTaxAdmin(actor) {
  return Boolean(actor && (actor.role === "admin" || Number(actor.taxAccess) === 1));
}

function actorName(actor) {
  return String(actor?.name || actor?.business_name || "FinTeam").slice(0, 80);
}

export function profileKeyFor(engagement) {
  const text = readJson(engagement?.returns_json).join(" ").toLowerCase();
  if (/1120-s|1120s/.test(text)) return "1120s";
  if (/\b1065\b/.test(text)) return "1065";
  if (/1040|schc|schedule c/.test(text)) return "1040";
  return "";
}

function sharesFor(engagement) {
  const members = readJson(engagement?.members_json).map((member) => ({
    name: String(member?.name || "Owner").slice(0, 80),
    share: Number(String(member?.share || "").replace(/[^0-9.]/g, "")) || 0,
  })).filter((member) => member.name);
  const list = members.length ? members : [{ name: "Owner", share: 100 }];
  const sum = list.reduce((total, member) => total + member.share, 0);
  if (sum <= 0) {
    const each = 100 / list.length;
    return list.map((member) => ({ ...member, share: each }));
  }
  return list.map((member) => ({ ...member, share: (member.share * 100) / sum }));
}

function input(code, label) {
  return { code, label, kind: "input" };
}

function sum(code, label, parts, total = false) {
  return { code, label, kind: "sum", parts, total };
}

function linesFor(profile, engagement) {
  if (profile === "1065") {
    return [
      input("gross-receipts", "Gross receipts"),
      input("returns", "Returns and allowances"),
      input("cogs", "Cost of goods sold"),
      sum("gross-profit", "Gross profit", [["gross-receipts", 1], ["returns", -1], ["cogs", -1]], true),
      input("wages", "Wages"),
      input("rent", "Rent"),
      input("advertising", "Advertising"),
      input("merchant-fees", "Merchant fees"),
      input("shipping", "Shipping"),
      input("depreciation", "Depreciation"),
      input("other", "Other deductions"),
      sum("total-deductions", "Total deductions", [
        ["wages", 1], ["rent", 1], ["advertising", 1], ["merchant-fees", 1], ["shipping", 1], ["depreciation", 1], ["other", 1],
      ], true),
      sum("obi", "Ordinary business income", [["gross-profit", 1], ["total-deductions", -1]], true),
      ...sharesFor(engagement).map((member, index) => ({
        code: `k1-${index + 1}`,
        label: `K-1 ${member.name} (${trimShare(member.share)})`,
        kind: "alloc",
        of: "obi",
        share: member.share,
        total: true,
      })),
      input("fl-f1065", "FL F-1065"),
    ];
  }
  if (profile === "1120s") {
    return [
      input("gross-receipts", "Gross receipts"),
      input("returns", "Returns and allowances"),
      input("cogs", "Cost of goods sold"),
      sum("gross-profit", "Gross profit", [["gross-receipts", 1], ["returns", -1], ["cogs", -1]], true),
      input("officer-compensation", "Officer compensation"),
      input("wages", "Wages"),
      input("rent", "Rent"),
      input("advertising", "Advertising"),
      input("merchant-fees", "Merchant fees"),
      input("shipping", "Shipping"),
      input("depreciation", "Depreciation"),
      input("other", "Other deductions"),
      sum("total-deductions", "Total deductions", [
        ["officer-compensation", 1], ["wages", 1], ["rent", 1], ["advertising", 1], ["merchant-fees", 1],
        ["shipping", 1], ["depreciation", 1], ["other", 1],
      ], true),
      sum("obi", "Ordinary business income", [["gross-profit", 1], ["total-deductions", -1]], true),
      ...sharesFor(engagement).map((member, index) => ({
        code: `k1-${index + 1}`,
        label: `K-1 ${member.name} (${trimShare(member.share)})`,
        kind: "alloc",
        of: "obi",
        share: member.share,
        total: true,
      })),
      input("fl-f1120", "FL F-1120"),
    ];
  }
  if (profile === "1040") {
    return [
      input("sch-c", "Schedule C net profit"),
      { code: "se-tax", label: "SE tax", kind: "se", of: "sch-c" },
      { code: "half-se", label: "Half SE tax deduction", kind: "half", of: "se-tax" },
      input("qbi", "QBI deduction"),
      sum("taxable", "Taxable income", [["sch-c", 1], ["half-se", -1], ["qbi", -1]], true),
      input("income-tax", "Income tax"),
      sum("total-tax", "Total tax", [["income-tax", 1], ["se-tax", 1]], true),
      input("payments", "Payments"),
      sum("balance", "Balance due / refund", [["total-tax", 1], ["payments", -1]], true),
    ];
  }
  return [];
}

function trimShare(share) {
  const rounded = Math.round(share * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded}%`;
}

export function allocate(total, shares) {
  if (total === null || total === undefined) return shares.map(() => null);
  const out = [];
  let used = 0;
  shares.forEach((share, index) => {
    if (index === shares.length - 1) out.push(total - used);
    else {
      const part = Math.round((total * share) / 100);
      out.push(part);
      used += part;
    }
  });
  return out;
}

export function perGrok(profile, engagement) {
  const book = BOOKS[profile];
  if (!book) return null;
  const lines = linesFor(profile, engagement);
  return {
    inputs: { ...book.inputs },
    lines,
    values: evaluateColumn(lines, book.inputs),
  };
}

export function evaluateColumn(lines, inputs) {
  const values = {};
  const allocs = lines.filter((line) => line.kind === "alloc");
  const shares = allocs.map((line) => line.share);
  for (const line of lines) {
    if (line.kind === "input") {
      const raw = inputs[line.code];
      values[line.code] = raw === null || raw === undefined || raw === "" ? null : Number(raw);
    } else if (line.kind === "sum") {
      let total = 0;
      let missing = false;
      for (const [code, sign] of line.parts) {
        if (values[code] === null || values[code] === undefined) missing = true;
        else total += sign * values[code];
      }
      values[line.code] = missing ? null : total;
    } else if (line.kind === "se") {
      const base = values[line.of];
      values[line.code] = base === null || base === undefined ? null : Math.round(base * 0.9235 * 0.153);
    } else if (line.kind === "half") {
      const base = values[line.of];
      values[line.code] = base === null || base === undefined ? null : Math.round(base / 2);
    } else if (line.kind === "alloc") {
      const base = values[line.of];
      const parts = allocate(base === undefined ? null : base, shares);
      values[line.code] = parts[allocs.findIndex((item) => item.code === line.code)];
    }
  }
  return values;
}

export function diffStatus(grok, other) {
  if (grok === null || grok === undefined || other === null || other === undefined) return "empty";
  const gap = Math.abs(other - grok);
  if (gap <= COMPARE_CONFIG.matchTolerance) return "match";
  if (gap <= COMPARE_CONFIG.minorTolerance) return "minor";
  return "differs";
}

function worse(left, right) {
  const rank = { empty: 0, match: 1, minor: 2, differs: 3 };
  return (rank[right] || 0) > (rank[left] || 0) ? right : left;
}

function columnScore(lines, values, grokValues) {
  let total = 0;
  let matches = 0;
  for (const line of lines) {
    const status = diffStatus(grokValues[line.code], values[line.code]);
    if (status === "empty") continue;
    total += 1;
    if (status === "match") matches += 1;
  }
  return { matches, total };
}

function sourceLabel(key) {
  if (key === "grok") return "QuickBooks";
  if (key === "drake") return "Drake Tax import";
  return `${COMPARE_CONFIG.thirdLabel} import`;
}

function columnLabel(key) {
  if (key === "grok") return "Per Grok";
  if (key === "drake") return "Per Drake Tax";
  if (key === "chatgpt") return `Per ${COMPARE_CONFIG.thirdLabel}`;
  if (key === "note") return "Note";
  return key;
}

export function ensureCompareTables(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS tax_compare_amounts (
      engagement_id INTEGER NOT NULL,
      source TEXT NOT NULL,
      line_code TEXT NOT NULL,
      amount INTEGER,
      PRIMARY KEY (engagement_id, source, line_code)
    );
    CREATE TABLE IF NOT EXISTS tax_compare_sources (
      engagement_id INTEGER NOT NULL,
      source TEXT NOT NULL,
      source_label TEXT NOT NULL,
      entered_at TEXT NOT NULL DEFAULT '',
      entered_by TEXT NOT NULL DEFAULT '',
      review_ben_at TEXT NOT NULL DEFAULT '',
      review_ben_by TEXT NOT NULL DEFAULT '',
      review_mone_at TEXT NOT NULL DEFAULT '',
      review_mone_by TEXT NOT NULL DEFAULT '',
      review_drake_at TEXT NOT NULL DEFAULT '',
      review_drake_by TEXT NOT NULL DEFAULT '',
      PRIMARY KEY (engagement_id, source)
    );
    CREATE TABLE IF NOT EXISTS tax_compare_notes (
      engagement_id INTEGER NOT NULL,
      line_code TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      reviewed_by TEXT NOT NULL DEFAULT '',
      PRIMARY KEY (engagement_id, line_code)
    );
    CREATE TABLE IF NOT EXISTS tax_compare_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      engagement_id INTEGER NOT NULL,
      source TEXT NOT NULL,
      line_code TEXT NOT NULL,
      previous TEXT NOT NULL DEFAULT '',
      next TEXT NOT NULL DEFAULT '',
      actor_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

function seedInputs(book, source) {
  const values = { ...book.inputs };
  if (source === "drake") Object.assign(values, book.drake);
  if (source === "chatgpt") Object.assign(values, book.chatgpt);
  return values;
}

export function seedComparisons(database) {
  ensureCompareTables(database);
  const rows = database.prepare("SELECT * FROM tax_engagements").all();
  for (const row of rows) seedOneComparison(database, row);
}

function seedOneComparison(database, engagement) {
  const profile = profileKeyFor(engagement);
  const book = BOOKS[profile];
  if (!book) return;
  const found = database.prepare(
    "SELECT source FROM tax_compare_sources WHERE engagement_id = ? AND source = 'grok'",
  ).get(engagement.id);
  if (found) return;
  const stamp = `${engagement.as_of || "2027-01-18"}T09:00`;
  const insertSource = database.prepare(`
    INSERT INTO tax_compare_sources (engagement_id, source, source_label, entered_at, entered_by)
    VALUES (?, ?, ?, ?, 'FinTeam')
  `);
  const insertAmount = database.prepare(`
    INSERT INTO tax_compare_amounts (engagement_id, source, line_code, amount)
    VALUES (?, ?, ?, ?)
  `);
  for (const source of ["drake", "chatgpt"]) {
    insertSource.run(engagement.id, source, sourceLabel(source), stamp);
    for (const [code, amount] of Object.entries(seedInputs(book, source))) {
      insertAmount.run(engagement.id, source, code, amount);
    }
  }
  insertSource.run(engagement.id, "grok", sourceLabel("grok"), stamp);
  if (book.noteSeed) {
    database.prepare(`
      INSERT INTO tax_compare_notes (engagement_id, line_code, body, reviewed_by)
      VALUES (?, ?, ?, ?)
    `).run(engagement.id, book.noteSeed.code, book.noteSeed.body, book.noteSeed.reviewedBy || "");
  }
}

function storedMap(rows, source) {
  const map = {};
  for (const row of rows) {
    if (row.source !== source) continue;
    map[row.line_code] = row.amount === null || row.amount === undefined ? null : Number(row.amount);
  }
  return map;
}

function reviewSlots(row) {
  const source = row || {};
  return REVIEWERS.map((reviewer, index) => {
    const at = source[`review_${reviewer.key}_at`] || "";
    const by = source[`review_${reviewer.key}_by`] || "";
    const previous = index === 0 || Boolean(source[`review_${REVIEWERS[index - 1].key}_at`]);
    return {
      key: reviewer.key,
      label: reviewer.label,
      ticked: Boolean(at),
      by,
      title: at ? `${reviewer.label} · ${by} · ${formatTaxStamp(at)}` : (previous ? "" : `${reviewer.label} can tick only after ${REVIEWERS[index - 1].label}.`),
      enabled: previous,
    };
  });
}

function presentColumn(row, key) {
  return {
    key,
    label: columnLabel(key),
    source: row?.source_label || sourceLabel(key),
    enteredAt: formatTaxDate(row?.entered_at || ""),
    enteredBy: row?.entered_by || "FinTeam",
    review: {
      done: reviewSlots(row).filter((slot) => slot.ticked).length,
      total: REVIEWERS.length,
      slots: reviewSlots(row),
    },
  };
}

export function buildComparison(database, engagement) {
  if (!engagement) return null;
  ensureCompareTables(database);
  seedOneComparison(database, engagement);
  const profile = profileKeyFor(engagement);
  const book = BOOKS[profile];
  if (!book) return null;
  const lines = linesFor(profile, engagement);
  const amountRows = database.prepare(
    "SELECT source, line_code, amount FROM tax_compare_amounts WHERE engagement_id = ?",
  ).all(engagement.id);
  const grokInputs = { ...book.inputs };
  const drakeInputs = { ...seedInputs(book, "drake"), ...storedMap(amountRows, "drake") };
  const chatInputs = { ...seedInputs(book, "chatgpt"), ...storedMap(amountRows, "chatgpt") };
  const grok = evaluateColumn(lines, grokInputs);
  const drake = evaluateColumn(lines, drakeInputs);
  const chatgpt = evaluateColumn(lines, chatInputs);
  const drakeScore = columnScore(lines, drake, grok);
  const chatScore = columnScore(lines, chatgpt, grok);
  const notes = database.prepare(
    "SELECT line_code, body, reviewed_by FROM tax_compare_notes WHERE engagement_id = ?",
  ).all(engagement.id);
  const noteFor = (code) => notes.find((note) => note.line_code === code);
  let matches = 0;
  let total = 0;
  let worst = "empty";
  const presented = lines.map((line) => {
    const drakeState = diffStatus(grok[line.code], drake[line.code]);
    const chatState = diffStatus(grok[line.code], chatgpt[line.code]);
    const entered = [drakeState, chatState].filter((state) => state !== "empty");
    const status = entered.length ? entered.reduce((current, state) => worse(current, state), "match") : "empty";
    if (entered.length) {
      total += 1;
      if (status === "match") matches += 1;
      worst = worse(worst, status);
    }
    const note = noteFor(line.code);
    return {
      code: line.code,
      label: line.label,
      kind: line.kind,
      total: Boolean(line.total),
      formula: formulaOf(line, lines),
      grok: grok[line.code] ?? null,
      drake: drake[line.code] ?? null,
      chatgpt: chatgpt[line.code] ?? null,
      drakeDiff: diffOf(grok[line.code], drake[line.code]),
      chatgptDiff: diffOf(grok[line.code], chatgpt[line.code]),
      drakeStatus: drakeState,
      chatgptStatus: chatState,
      status,
      note: note?.body || "",
      noteBy: note?.reviewed_by || "",
    };
  });
  const sources = database.prepare("SELECT * FROM tax_compare_sources WHERE engagement_id = ?").all(engagement.id);
  const sourceRow = (key) => sources.find((row) => row.source === key);
  const history = database.prepare(`
    SELECT id, source, line_code, previous, next, actor_name, created_at
    FROM tax_compare_history WHERE engagement_id = ? ORDER BY id DESC LIMIT 12
  `).all(engagement.id).map((row) => ({
    id: Number(row.id),
    source: columnLabel(row.source),
    line: lines.find((line) => line.code === row.line_code)?.label || row.line_code,
    previous: row.previous,
    next: row.next,
    actor: row.actor_name,
    when: formatTaxStamp(row.created_at),
  }));
  const third = COMPARE_CONFIG.thirdLabel;
  const pitch = `Grok matched Drake Tax on ${drakeScore.matches} of ${drakeScore.total} lines and ${third} on ${chatScore.matches} of ${chatScore.total} lines.`;
  return {
    banner: "Preliminary - draft for review",
    profile,
    profileNote: book.note,
    labels: {
      grok: "Per Grok",
      drake: "Per Drake Tax",
      third: `Per ${third}`,
      thirdShort: third,
      diffDrake: "Diff Drake vs Grok",
      diffThird: `Diff ${third} vs Grok`,
    },
    tolerances: {
      match: COMPARE_CONFIG.matchTolerance,
      minor: COMPARE_CONFIG.minorTolerance,
    },
    final: {
      code: book.finalCode,
      label: book.finalLabel,
      grok: grok[book.finalCode] ?? null,
      drake: drake[book.finalCode] ?? null,
      chatgpt: chatgpt[book.finalCode] ?? null,
      drakeDiff: diffOf(grok[book.finalCode], drake[book.finalCode]),
      chatgptDiff: diffOf(grok[book.finalCode], chatgpt[book.finalCode]),
    },
    score: {
      matches,
      total,
      tone: worst === "empty" ? "empty" : worst,
      label: total ? `${matches} of ${total} lines match` : "Not entered",
    },
    drakeScore,
    chatScore,
    pitch,
    columns: SOURCE_KEYS.map((key) => presentColumn(sourceRow(key), key)),
    lines: presented,
    differences: presented.filter((line) => line.status === "minor" || line.status === "differs"),
    history,
  };
}

function formulaOf(line, lines) {
  if (line.kind === "sum") return { type: "sum", parts: line.parts };
  if (line.kind === "alloc") {
    const allocs = lines.filter((item) => item.kind === "alloc");
    return {
      type: "alloc",
      of: line.of,
      shares: allocs.map((item) => item.share),
      index: allocs.findIndex((item) => item.code === line.code),
    };
  }
  if (line.kind === "se") return { type: "se", of: line.of };
  if (line.kind === "half") return { type: "half", of: line.of };
  return null;
}

function diffOf(grok, other) {
  if (grok === null || grok === undefined || other === null || other === undefined) return null;
  return other - grok;
}

function engagementOrError(database, actor, engagementId) {
  if (!isTaxAdmin(actor)) return { error: { status: 403, error: "Admin access only." } };
  const engagement = database.prepare("SELECT * FROM tax_engagements WHERE id = ?").get(Number(engagementId));
  if (!engagement) return { error: { status: 404, error: "That client was not found." } };
  if (!profileKeyFor(engagement)) return { error: { status: 400, error: "This client has no comparison lines yet." } };
  return { engagement };
}

function parseAmount(value) {
  if (value === null || value === undefined || value === "") return { ok: true, amount: null };
  if (typeof value === "number" && Number.isFinite(value)) {
    if (!Number.isInteger(value) || Math.abs(value) > 1_000_000_000_000) return { ok: false };
    return { ok: true, amount: value };
  }
  const text = String(value).trim().replace(/[$,\s]/g, "");
  if (!text) return { ok: true, amount: null };
  const negative = /^\(.*\)$/.test(text) || text.startsWith("-");
  const digits = text.replace(/[()]/g, "").replace(/^-/, "");
  if (!/^\d+$/.test(digits)) return { ok: false };
  const amount = Number(digits) * (negative ? -1 : 1);
  if (Math.abs(amount) > 1_000_000_000_000) return { ok: false };
  return { ok: true, amount };
}

function inputCodes(engagement) {
  return new Set(linesFor(profileKeyFor(engagement), engagement).filter((line) => line.kind === "input").map((line) => line.code));
}

function lineLabel(engagement, code) {
  return linesFor(profileKeyFor(engagement), engagement).find((line) => line.code === code)?.label || code;
}

function remember(database, engagementId, source, code, previous, next, actor, stamp) {
  const before = previous === null || previous === undefined ? "" : String(previous);
  const after = next === null || next === undefined ? "" : String(next);
  if (before === after) return;
  database.prepare(`
    INSERT INTO tax_compare_history (engagement_id, source, line_code, previous, next, actor_name, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(engagementId, source, code, before, after, actorName(actor), stamp);
}

function touchSource(database, engagementId, source, actor, stamp) {
  database.prepare(`
    UPDATE tax_compare_sources SET entered_at = ?, entered_by = ? WHERE engagement_id = ? AND source = ?
  `).run(stamp, actorName(actor), engagementId, source);
}

export function saveCompareAmounts(database, { actor, engagementId, source, amounts, stamp }) {
  const found = engagementOrError(database, actor, engagementId);
  if (found.error) return found.error;
  if (source !== "drake" && source !== "chatgpt") return { status: 400, error: "Choose Drake Tax or the third column." };
  ensureCompareTables(database);
  seedOneComparison(database, found.engagement);
  const allowed = inputCodes(found.engagement);
  const current = database.prepare(
    "SELECT line_code, amount FROM tax_compare_amounts WHERE engagement_id = ? AND source = ?",
  ).all(found.engagement.id, source);
  const previous = {};
  for (const row of current) previous[row.line_code] = row.amount === null ? null : Number(row.amount);
  const upsert = database.prepare(`
    INSERT INTO tax_compare_amounts (engagement_id, source, line_code, amount)
    VALUES (?, ?, ?, ?)
    ON CONFLICT (engagement_id, source, line_code) DO UPDATE SET amount = excluded.amount
  `);
  let changed = 0;
  for (const [code, raw] of Object.entries(amounts || {})) {
    if (!allowed.has(code)) continue;
    const parsed = parseAmount(raw);
    if (!parsed.ok) return { status: 400, error: "Enter whole dollars." };
    const before = Object.prototype.hasOwnProperty.call(previous, code) ? previous[code] : null;
    if (before === parsed.amount) continue;
    upsert.run(found.engagement.id, source, code, parsed.amount);
    remember(database, found.engagement.id, source, code, before, parsed.amount, actor, stamp);
    changed += 1;
  }
  if (changed) touchSource(database, found.engagement.id, source, actor, stamp);
  return { status: 200, engagementId: Number(found.engagement.id), message: changed ? "Figures saved." : "No figures changed." };
}

export function parseCompareCsv(text) {
  const lines = String(text || "").replace(/^\uFEFF/, "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return [];
  const first = lines[0].toLowerCase().replace(/["']/g, "");
  const start = first.includes("line_code") ? 1 : 0;
  return lines.slice(start).map((line) => {
    const cells = line.split(",");
    return {
      lineCode: String(cells[0] || "").trim().replace(/^"|"$/g, ""),
      amount: cells.slice(1).join(",").trim().replace(/^"|"$/g, ""),
    };
  });
}

export function previewCompareImport(database, { actor, engagementId, source, csv }) {
  const found = engagementOrError(database, actor, engagementId);
  if (found.error) return found.error;
  if (source !== "drake" && source !== "chatgpt") return { status: 400, error: "Choose Drake Tax or the third column." };
  const lines = linesFor(profileKeyFor(found.engagement), found.engagement);
  const byCode = new Map(lines.map((line) => [line.code, line]));
  const rows = parseCompareCsv(csv).map((row) => {
    const line = byCode.get(row.lineCode);
    if (!line) return { ...row, label: "", flag: "unknown", amountValue: null };
    if (line.kind !== "input") return { ...row, label: line.label, flag: "calculated", amountValue: null };
    const parsed = parseAmount(row.amount);
    if (!parsed.ok) return { ...row, label: line.label, flag: "invalid", amountValue: null };
    return { ...row, label: line.label, flag: "ok", amountValue: parsed.amount };
  });
  return {
    status: 200,
    preview: {
      rows,
      unknown: rows.filter((row) => row.flag === "unknown").length,
      skipped: rows.filter((row) => row.flag !== "ok").length,
      ready: rows.filter((row) => row.flag === "ok").length,
    },
  };
}

export function commitCompareImport(database, { actor, engagementId, source, csv, stamp }) {
  const preview = previewCompareImport(database, { actor, engagementId, source, csv });
  if (preview.error) return preview;
  const ready = preview.preview.rows.filter((row) => row.flag === "ok");
  if (!ready.length) return { status: 400, error: "No rows to save. Check the line codes." };
  const amounts = {};
  for (const row of ready) amounts[row.lineCode] = row.amountValue;
  const saved = saveCompareAmounts(database, { actor, engagementId, source, amounts, stamp });
  if (saved.error) return saved;
  const skipped = preview.preview.skipped;
  saved.message = skipped
    ? `Saved ${ready.length} figures. ${skipped} rows were not saved.`
    : `Saved ${ready.length} figures.`;
  saved.preview = preview.preview;
  return saved;
}

export function saveCompareNote(database, { actor, engagementId, lineCode, body, reviewedBy, stamp }) {
  const found = engagementOrError(database, actor, engagementId);
  if (found.error) return found.error;
  const code = String(lineCode || "").trim();
  const known = linesFor(profileKeyFor(found.engagement), found.engagement).some((line) => line.code === code);
  if (!known) return { status: 400, error: "That line is not on this comparison." };
  const text = String(body || "").trim().slice(0, 2000);
  const who = String(reviewedBy || "").trim().slice(0, 80);
  ensureCompareTables(database);
  const existing = database.prepare(
    "SELECT body, reviewed_by FROM tax_compare_notes WHERE engagement_id = ? AND line_code = ?",
  ).get(found.engagement.id, code);
  database.prepare(`
    INSERT INTO tax_compare_notes (engagement_id, line_code, body, reviewed_by)
    VALUES (?, ?, ?, ?)
    ON CONFLICT (engagement_id, line_code) DO UPDATE SET body = excluded.body, reviewed_by = excluded.reviewed_by
  `).run(found.engagement.id, code, text, who);
  if ((existing?.body || "") !== text || (existing?.reviewed_by || "") !== who) {
    remember(database, found.engagement.id, "note", code, existing?.body || "", text, actor, stamp);
  }
  return { status: 200, engagementId: Number(found.engagement.id), message: "Note saved." };
}

export function setCompareReview(database, { actor, engagementId, source, slot, ticked, stamp }) {
  const found = engagementOrError(database, actor, engagementId);
  if (found.error) return found.error;
  if (!SOURCE_KEYS.includes(source)) return { status: 400, error: "Choose a column." };
  const index = REVIEWERS.findIndex((reviewer) => reviewer.key === slot);
  if (index < 0) return { status: 400, error: "Choose Ben, Moné, or Drake." };
  ensureCompareTables(database);
  seedOneComparison(database, found.engagement);
  const row = database.prepare(
    "SELECT * FROM tax_compare_sources WHERE engagement_id = ? AND source = ?",
  ).get(found.engagement.id, source);
  const reviewer = REVIEWERS[index];
  if (ticked && index > 0 && !row[`review_${REVIEWERS[index - 1].key}_at`]) {
    return { status: 400, error: `${reviewer.label} can tick only after ${REVIEWERS[index - 1].label}.` };
  }
  const names = ticked ? [reviewer] : REVIEWERS.slice(index);
  for (const person of names) {
    database.prepare(`
      UPDATE tax_compare_sources SET review_${person.key}_at = ?, review_${person.key}_by = ?
      WHERE engagement_id = ? AND source = ?
    `).run(
      ticked && person.key === reviewer.key ? stamp : "",
      ticked && person.key === reviewer.key ? actorName(actor) : "",
      found.engagement.id,
      source,
    );
  }
  return { status: 200, engagementId: Number(found.engagement.id), message: "Review saved." };
}

function csvCell(value) {
  if (value === null || value === undefined || value === "") return "";
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function comparisonCsv(comparison) {
  const third = COMPARE_CONFIG.thirdLabel.toLowerCase();
  const header = ["line_code", "line", "per_grok", "per_drake_tax", `per_${third}`, "diff_drake", `diff_${third}`, "status"];
  const lines = comparison.lines.map((line) => [
    line.code,
    line.label,
    line.grok ?? "",
    line.drake ?? "",
    line.chatgpt ?? "",
    line.drakeDiff ?? "",
    line.chatgptDiff ?? "",
    line.status,
  ]);
  return [header, ...lines].map((row) => row.map(csvCell).join(",")).join("\n");
}

function moneyText(value) {
  if (value === null || value === undefined || value === "") return "-";
  const number = Number(value);
  const text = Math.abs(Math.round(number)).toLocaleString("en-US");
  return number < 0 ? `(${text})` : text;
}

export async function comparisonPdf(comparison, entityName, taxYear) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([792, 612]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(31 / 255, 56 / 255, 100 / 255);
  const ink = rgb(0.12, 0.16, 0.22);
  const mute = rgb(0.35, 0.4, 0.48);
  page.drawRectangle({ x: 0, y: 572, width: 792, height: 40, color: navy });
  page.drawText("FinTeam Tax", { x: 36, y: 586, size: 14, font: bold, color: rgb(1, 1, 1) });
  page.drawText("Comparison - dummy draft", { x: 560, y: 586, size: 10, font, color: rgb(1, 1, 1) });
  page.drawText(`${entityName} - tax year ${taxYear}`, { x: 36, y: 546, size: 14, font: bold, color: navy });
  page.drawText(comparison.pitch, { x: 36, y: 526, size: 10, font, color: ink });
  page.drawText(comparison.profileNote, { x: 36, y: 510, size: 9, font, color: mute });
  const columns = [36, 230, 320, 410, 500, 590, 680];
  const headers = ["Line", "Per Grok", "Per Drake Tax", `Per ${COMPARE_CONFIG.thirdLabel}`, "Drake diff", `${COMPARE_CONFIG.thirdLabel} diff`, "Status"];
  let y = 486;
  headers.forEach((label, index) => page.drawText(label, { x: columns[index], y, size: 8, font: bold, color: navy }));
  y -= 16;
  for (const line of comparison.lines) {
    if (y < 48) break;
    const cells = [
      line.label.slice(0, 34),
      moneyText(line.grok),
      moneyText(line.drake),
      moneyText(line.chatgpt),
      moneyText(line.drakeDiff),
      moneyText(line.chatgptDiff),
      line.status === "empty" ? "Not entered" : line.status[0].toUpperCase() + line.status.slice(1),
    ];
    cells.forEach((cell, index) => {
      page.drawText(String(cell), { x: columns[index], y, size: 8, font: line.total ? bold : font, color: ink });
    });
    y -= 14;
  }
  page.drawText("Dummy figures. Nothing on this page is filed.", { x: 36, y: 28, size: 8, font, color: mute });
  return Buffer.from(await pdf.save());
}

export function comparisonFileName(entityName, taxYear, ext) {
  const slug = String(entityName || "client").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "client";
  return `finteam-tax-comparison-${slug}-${taxYear}.${ext}`;
}

export function lineTitle(engagement, code) {
  return lineLabel(engagement, code);
}
