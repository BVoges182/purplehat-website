// FinTeam Tax demo pack for Purple Hat Demo LLC, tax year 2026.
// Figures and checklist lines follow the sheet "MASTER PurpleHat Demo, LLC FY2026 - Tax Workflow"
// (tabs Tax Workflow FY2026 and Tax FY2026). The accounting source is QuickBooks.
// Received dates match the 18 JAN 2027 planner snapshot. This module never writes users or passwords.

import {
  FILING_STATUSES,
  ITEM_STATUSES,
  REMINDER_KEY,
  REVIEWERS,
  automaticItemStatus,
  buildReminderBody,
  docKeyForSheet,
  documentByKey,
  filingToneFor,
  reminderGroupForSheet,
  seedEmails,
  taxComputation,
  taxForms,
} from "./taxContent.js";

export const TAX_YEAR = 2026;
export const AS_OF = "2027-01-18";
export const DEMO_EMAIL = "demo@purplehat.fun";

export const STAGES = [
  { n: 1, label: "Engagement" },
  { n: 2, label: "Information requested" },
  { n: 3, label: "Partly received" },
  { n: 4, label: "Waiting on you" },
  { n: 5, label: "All information received" },
  { n: 6, label: "Preparing" },
  { n: 7, label: "In review" },
  { n: 8, label: "Ready to sign" },
  { n: 9, label: "Filed" },
  { n: 10, label: "Complete" },
];

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export function formatTaxDate(iso) {
  if (!iso) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
  if (!match) return String(iso);
  return `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
}

export function formatTaxStamp(stamp) {
  if (!stamp) return "";
  const [day, time] = String(stamp).split("T");
  const date = formatTaxDate(day);
  return time ? `${date}, ${time.slice(0, 5)}` : date;
}

function filing(sortOrder, row) {
  return {
    deadlineDetail: "",
    infoDetail: "",
    sortOrder,
    ...row,
  };
}

export function demoFilings() {
  return [
    filing(1, {
      filing: "Form 1065 and K-1s",
      who: "Purple Hat Demo LLC",
      startCollecting: "2027-01-04",
      clientInfoDue: "2027-02-01",
      fileBy: "2027-03-08",
      dueDate: "2027-03-15",
      status: "Collecting",
      tone: "collecting",
      infoDetail: "For Form 1065 (due 15 MAR 2027)",
    }),
    filing(2, {
      filing: "Form 1040",
      who: "John Doe",
      startCollecting: "2027-01-04",
      clientInfoDue: "2027-03-15",
      fileBy: "2027-04-09",
      dueDate: "2027-04-15",
      status: "Collecting",
      tone: "collecting",
    }),
    filing(3, {
      filing: "Form 1040",
      who: "Betty Doe",
      startCollecting: "2027-01-04",
      clientInfoDue: "2027-03-15",
      fileBy: "2027-04-09",
      dueDate: "2027-04-15",
      status: "Collecting",
      tone: "collecting",
    }),
    filing(4, {
      filing: "941 Q4, 940, W-2, 1099s, RT-6",
      who: "Purple Hat Demo LLC",
      startCollecting: "2026-12-01",
      clientInfoDue: "2027-01-08",
      fileBy: "2027-01-29",
      dueDate: "2027-02-01",
      status: "Waiting on W-9s",
      tone: "waiting",
      deadlineDetail: "941 Q4, 940, W-2, 1099-NEC, RT-6",
    }),
    filing(5, {
      filing: "Florida DR-405",
      who: "Purple Hat Demo LLC",
      startCollecting: "2027-01-04",
      clientInfoDue: "2027-02-01",
      fileBy: "2027-03-25",
      dueDate: "2027-04-01",
      status: "Collecting",
      tone: "collecting",
    }),
    filing(6, {
      filing: "Florida DR-15 (Dec 2026)",
      who: "Purple Hat Demo LLC",
      startCollecting: "2027-01-02",
      clientInfoDue: "2027-01-08",
      fileBy: "2027-01-15",
      dueDate: "2027-01-20",
      status: "Filed",
      tone: "filed",
    }),
    filing(7, {
      filing: "Florida LLC annual report",
      who: "Purple Hat Demo LLC",
      startCollecting: "2027-01-01",
      clientInfoDue: "2027-04-01",
      fileBy: "2027-04-15",
      dueDate: "2027-05-01",
      status: "Collecting",
      tone: "collecting",
    }),
  ];
}

function line(row) {
  return {
    clientLabel: "",
    clientNote: "",
    noteTone: "",
    dueOn: "",
    receivedOn: "",
    ticked: false,
    portal: false,
    portalOrder: 0,
    highlight: "",
    bundle: "",
    shortName: "",
    ...row,
  };
}

export function demoItems() {
  const held = "2026-12-16";
  return [
    line({ sheetNo: 1, name: "Profit and loss FY2026", neededFor: "1065, 1125-A", sourceKind: "existing", sourceLabel: "QuickBooks - P&L FY2026 Tax", receivedOn: held, ticked: true, bundle: "financials" }),
    line({ sheetNo: 2, name: "Balance sheets 31 DEC 2025 and 2026", neededFor: "Sch L, M-2", sourceKind: "existing", sourceLabel: "QuickBooks - BS tabs", receivedOn: held, ticked: true, bundle: "financials" }),
    line({ sheetNo: 3, name: "Cash flow FY2026", neededFor: "Review", sourceKind: "existing", sourceLabel: "QuickBooks - CF FY2026 Tax", receivedOn: held, ticked: true, bundle: "financials" }),
    line({ sheetNo: 4, name: "AR and AP ageing", neededFor: "Sch L tie-out", sourceKind: "existing", sourceLabel: "QuickBooks - AR / AP", receivedOn: held, ticked: true }),
    line({ sheetNo: 5, name: "Income and expenses by contact", neededFor: "1099 check", sourceKind: "existing", sourceLabel: "QuickBooks", receivedOn: held, ticked: true }),
    line({ sheetNo: 6, name: "Fixed asset additions", neededFor: "4562, DR-405", sourceKind: "existing", sourceLabel: "QuickBooks - asset register", receivedOn: held, ticked: true }),
    line({ sheetNo: 7, name: "Term loan schedule", neededFor: "Interest, Sch L", sourceKind: "existing", sourceLabel: "QuickBooks - loan schedule", receivedOn: held, ticked: true }),
    line({ sheetNo: 8, name: "Sales tax collected and remitted", neededFor: "DR-15", sourceKind: "existing", sourceLabel: "QuickBooks - tax schedules", receivedOn: held, ticked: true }),
    line({ sheetNo: 9, name: "Payroll totals and employer taxes", neededFor: "941, 940, W-2, RT-6", sourceKind: "existing", sourceLabel: "QuickBooks - payroll", receivedOn: held, ticked: true }),
    line({ sheetNo: 10, name: "2025 returns (1065, K-1s, 1040s)", neededFor: "Prior-year figures, capital accounts", sourceKind: "existing", sourceLabel: "FinTeam files", receivedOn: held, ticked: true, highlight: "prior" }),
    line({ sheetNo: 11, name: "Signed engagement letter", neededFor: "All", sourceKind: "request", sourceLabel: "Client", dueOn: "2027-02-01", receivedOn: "2027-01-06", ticked: true, highlight: "engagement" }),
    line({ sheetNo: 12, name: "Bank statements at 31 DEC 2026", neededFor: "Sch L cash", sourceKind: "request", sourceLabel: "Client / bank", dueOn: "2027-02-01", receivedOn: "2027-01-18", ticked: true, highlight: "bank" }),
    line({
      sheetNo: 13,
      name: "Lender year-end loan statement",
      clientLabel: "Year-end loan statement from Gulf Coast Bank",
      clientNote: "By 1 FEB 2027",
      neededFor: "Interest, Sch L",
      sourceKind: "request",
      sourceLabel: "Gulf Coast Bank",
      dueOn: "2027-02-01",
      portal: true,
      portalOrder: 2,
    }),
    line({ sheetNo: 14, name: "Stock count at 31 DEC 2026", neededFor: "1125-A", sourceKind: "request", sourceLabel: "Client", dueOn: "2027-02-01", receivedOn: "2027-01-18", ticked: true, highlight: "stock" }),
    line({
      sheetNo: 15,
      name: "Invoices for 2026 asset purchases",
      clientLabel: "Invoices for the website and equipment bought in 2026",
      clientNote: "By 1 FEB 2027",
      neededFor: "4562, DR-405",
      sourceKind: "request",
      sourceLabel: "Client",
      dueOn: "2027-02-01",
      portal: true,
      portalOrder: 3,
    }),
    line({ sheetNo: 16, name: "Form 1099-K from Stripe", neededFor: "Income tie-out", sourceKind: "request", sourceLabel: "Client", dueOn: "2027-02-01", receivedOn: "2027-01-15", ticked: true, highlight: "form1099k" }),
    line({
      sheetNo: 17,
      name: "W-9s for contractor and landlord",
      clientLabel: "W-9s from your contractor and landlord",
      clientNote: "Please send by 22 JAN 2027 - needed for the 1099 forms due 1 FEB 2027",
      noteTone: "soon",
      neededFor: "1099-NEC, 1099-MISC",
      sourceKind: "request",
      sourceLabel: "Client",
      dueOn: "2027-01-08",
      portal: true,
      portalOrder: 1,
      shortName: "W-9s",
    }),
    line({
      sheetNo: 18,
      name: "Employee details and payroll register",
      clientLabel: "Payroll register for 2026",
      clientNote: "By 22 JAN 2027",
      noteTone: "soon",
      neededFor: "W-2, 941",
      sourceKind: "request",
      sourceLabel: "Client / payroll provider",
      dueOn: "2027-01-08",
      portal: true,
      portalOrder: 4,
      shortName: "payroll register",
    }),
    line({ sheetNo: 19, name: "Florida DOR account numbers and filed DR-15 / RT-6 confirmations", neededFor: "DR-15, RT-6", sourceKind: "request", sourceLabel: "Client", dueOn: "2027-02-01" }),
    line({
      sheetNo: 20,
      name: "Sales shipped to other states, by state",
      clientLabel: "Sales shipped to other states, by state",
      clientNote: "By 1 FEB 2027 - a simple list is fine",
      neededFor: "Sales tax check",
      sourceKind: "request",
      sourceLabel: "Client",
      dueOn: "2027-02-01",
      portal: true,
      portalOrder: 5,
    }),
    line({ sheetNo: 21, name: "Changes in ownership or capital contributions", neededFor: "K-1", sourceKind: "request", sourceLabel: "Members", dueOn: "2027-02-01" }),
    line({ sheetNo: 22, name: "Personal details: SSN, address, filing status, dependents (secure upload)", neededFor: "1040", sourceKind: "request", sourceLabel: "John Doe, Betty Doe", dueOn: "2027-03-15" }),
    line({
      sheetNo: 23,
      name: "Betty Doe - W-2",
      clientLabel: "Betty - your W-2",
      clientNote: "By 15 MAR 2027",
      neededFor: "1040",
      sourceKind: "request",
      sourceLabel: "Betty Doe",
      dueOn: "2027-03-15",
      portal: true,
      portalOrder: 6,
    }),
    line({
      sheetNo: 24,
      name: "John Doe - 1099-INT",
      clientLabel: "John - your 1099-INT from the bank",
      clientNote: "By 15 MAR 2027",
      neededFor: "1040",
      sourceKind: "request",
      sourceLabel: "John Doe, Betty Doe",
      dueOn: "2027-03-15",
      portal: true,
      portalOrder: 7,
    }),
    line({ sheetNo: 25, name: "2026 estimated tax payments", neededFor: "1040", sourceKind: "request", sourceLabel: "John Doe, Betty Doe", dueOn: "2027-03-15" }),
    line({ sheetNo: 26, name: "Health insurance forms (1095), retirement and HSA contributions", neededFor: "1040", sourceKind: "request", sourceLabel: "John Doe, Betty Doe", dueOn: "2027-03-15" }),
    line({ sheetNo: 27, name: "Bank details for refunds or payments", neededFor: "1040", sourceKind: "request", sourceLabel: "John Doe, Betty Doe", dueOn: "2027-03-15" }),
    line({ sheetNo: 28, name: "Last DR-405 or property appraiser waiver notice", neededFor: "DR-405", sourceKind: "request", sourceLabel: "Client", dueOn: "2027-02-01" }),
  ];
}

export function demoActivities() {
  return [
    { sortOrder: 1, title: "Checking your bank statements against your books", whenLabel: "This week", tone: "now" },
    { sortOrder: 2, title: "Preparing your payroll and 1099 forms", whenLabel: "By 29 JAN 2027", tone: "upcoming" },
    { sortOrder: 3, title: "Florida sales tax return for December", whenLabel: "Filed 15 JAN 2027", tone: "done" },
  ];
}

export function demoClientTiles() {
  return {
    nextDate: { date: "2027-01-22", detail: "Please upload the W-9s and payroll register" },
    businessReturn: { date: "2027-03-15", detail: "Form 1065 - we aim to file by 8 MAR 2027" },
    personalReturns: { date: "2027-04-15", detail: "John and Betty - Form 1040 each" },
  };
}

export const PRIVACY_NOTE = "Please share Social Security numbers and bank details only through this page, never by email. Questions? Reply to any of our emails or message us here.";

export function ensureTaxTables(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS tax_engagements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      tax_year INTEGER NOT NULL,
      entity_name TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      region TEXT NOT NULL,
      members_json TEXT NOT NULL,
      stage INTEGER NOT NULL,
      stage_count INTEGER NOT NULL,
      as_of TEXT NOT NULL,
      portal_name TEXT NOT NULL,
      greeting_lead TEXT NOT NULL,
      greeting_emphasis TEXT NOT NULL,
      lede TEXT NOT NULL,
      privacy_note TEXT NOT NULL,
      client_tiles_json TEXT NOT NULL,
      UNIQUE (user_id, tax_year)
    );
    CREATE TABLE IF NOT EXISTS tax_filings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      engagement_id INTEGER NOT NULL,
      sort_order INTEGER NOT NULL,
      filing TEXT NOT NULL,
      who TEXT NOT NULL,
      start_collecting TEXT NOT NULL,
      client_info_due TEXT NOT NULL,
      file_by TEXT NOT NULL,
      due_date TEXT NOT NULL,
      status TEXT NOT NULL,
      tone TEXT NOT NULL,
      deadline_detail TEXT NOT NULL DEFAULT '',
      info_detail TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (engagement_id) REFERENCES tax_engagements(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS tax_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      engagement_id INTEGER NOT NULL,
      sheet_no INTEGER NOT NULL,
      name TEXT NOT NULL,
      client_label TEXT NOT NULL DEFAULT '',
      client_note TEXT NOT NULL DEFAULT '',
      note_tone TEXT NOT NULL DEFAULT '',
      needed_for TEXT NOT NULL,
      source_kind TEXT NOT NULL,
      source_label TEXT NOT NULL,
      due_on TEXT NOT NULL DEFAULT '',
      received_on TEXT NOT NULL DEFAULT '',
      ticked INTEGER NOT NULL DEFAULT 0,
      portal INTEGER NOT NULL DEFAULT 0,
      portal_order INTEGER NOT NULL DEFAULT 0,
      highlight TEXT NOT NULL DEFAULT '',
      bundle TEXT NOT NULL DEFAULT '',
      short_name TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (engagement_id) REFERENCES tax_engagements(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS tax_activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      engagement_id INTEGER NOT NULL,
      sort_order INTEGER NOT NULL,
      title TEXT NOT NULL,
      when_label TEXT NOT NULL,
      tone TEXT NOT NULL,
      FOREIGN KEY (engagement_id) REFERENCES tax_engagements(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS tax_uploads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      engagement_id INTEGER NOT NULL,
      item_id INTEGER,
      user_id INTEGER NOT NULL,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      uploaded_at TEXT NOT NULL,
      FOREIGN KEY (engagement_id) REFERENCES tax_engagements(id) ON DELETE CASCADE,
      FOREIGN KEY (item_id) REFERENCES tax_items(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS tax_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      engagement_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      item_id INTEGER,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (engagement_id) REFERENCES tax_engagements(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS tax_emails (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      engagement_id INTEGER NOT NULL,
      email_key TEXT NOT NULL,
      sent_on TEXT NOT NULL DEFAULT '',
      direction TEXT NOT NULL,
      status TEXT NOT NULL,
      from_name TEXT NOT NULL,
      to_name TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      attachments_json TEXT NOT NULL DEFAULT '[]',
      body_edited INTEGER NOT NULL DEFAULT 0,
      UNIQUE (engagement_id, email_key),
      FOREIGN KEY (engagement_id) REFERENCES tax_engagements(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS tax_form_signoffs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      engagement_id INTEGER NOT NULL,
      form_key TEXT NOT NULL,
      slot TEXT NOT NULL,
      ticked_at TEXT NOT NULL DEFAULT '',
      ticked_by TEXT NOT NULL DEFAULT '',
      UNIQUE (engagement_id, form_key, slot),
      FOREIGN KEY (engagement_id) REFERENCES tax_engagements(id) ON DELETE CASCADE
    );
  `);
  addColumn(database, "tax_items", "status_manual", "INTEGER NOT NULL DEFAULT 0");
  addColumn(database, "tax_items", "status_override", "TEXT NOT NULL DEFAULT ''");
  addColumn(database, "tax_items", "remind_include", "INTEGER NOT NULL DEFAULT 1");
  addColumn(database, "tax_items", "doc_key", "TEXT NOT NULL DEFAULT ''");
  addColumn(database, "tax_items", "review_ben_at", "TEXT NOT NULL DEFAULT ''");
  addColumn(database, "tax_items", "review_mone_at", "TEXT NOT NULL DEFAULT ''");
  addColumn(database, "tax_items", "review_drake_at", "TEXT NOT NULL DEFAULT ''");
  addColumn(database, "tax_items", "review_ben_by", "TEXT NOT NULL DEFAULT ''");
  addColumn(database, "tax_items", "review_mone_by", "TEXT NOT NULL DEFAULT ''");
  addColumn(database, "tax_items", "review_drake_by", "TEXT NOT NULL DEFAULT ''");
  addColumn(database, "tax_filings", "status_manual", "INTEGER NOT NULL DEFAULT 0");
  addColumn(database, "tax_filings", "status_base", "TEXT NOT NULL DEFAULT ''");
  addColumn(database, "tax_filings", "tone_base", "TEXT NOT NULL DEFAULT ''");
}

function addColumn(database, table, column, definition) {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((item) => item.name === column)) {
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function findDemoClientId(database) {
  const row = database.prepare(`
    SELECT id FROM users
    WHERE role = 'client' AND (
      lower(trim(email)) = ?
      OR lower(business_name) LIKE '%purplehat demo%'
      OR lower(business_name) LIKE '%purple hat demo%'
    )
    ORDER BY CASE WHEN lower(trim(email)) = ? THEN 0 ELSE 1 END, id
    LIMIT 1
  `).get(DEMO_EMAIL, DEMO_EMAIL);
  return row ? Number(row.id) : null;
}

export function seedTaxDemoOn(database) {
  ensureTaxTables(database);
  const userId = findDemoClientId(database);
  if (!userId) return null;
  const existing = database.prepare(
    "SELECT id FROM tax_engagements WHERE user_id = ? AND tax_year = ?",
  ).get(userId, TAX_YEAR);
  if (existing) {
    backfillTaxWorkflow(database, Number(existing.id));
    return Number(existing.id);
  }
  database.exec("BEGIN");
  try {
    const id = insertTaxDemo(database, userId);
    backfillTaxWorkflow(database, id);
    database.exec("COMMIT");
    return id;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

const SOURCE_LABELS = {
  1: "QuickBooks - P&L FY2026 Tax",
  2: "QuickBooks - BS FY2025 Tax / BS FY2026 Tax",
  3: "QuickBooks - CF FY2026 Tax",
  4: "QuickBooks - AR FY2026 / AP FY2026",
  5: "QuickBooks - I&E by Contact FY2026 Tax",
  6: "QuickBooks - BS FY2026 Tax",
  7: "QuickBooks - Loan Schedule",
  8: "QuickBooks - Tax Schedules",
  9: "QuickBooks - Tax Schedules / payroll",
  10: "FinTeam files",
};

function backfillTaxWorkflow(database, engagementId) {
  database.prepare(
    "UPDATE tax_filings SET status_base = status, tone_base = tone WHERE engagement_id = ? AND status_base = ''",
  ).run(engagementId);
  const items = database.prepare("SELECT id, sheet_no FROM tax_items WHERE engagement_id = ?").all(engagementId);
  const setDoc = database.prepare("UPDATE tax_items SET doc_key = ? WHERE id = ? AND doc_key = ''");
  const setSource = database.prepare("UPDATE tax_items SET source_label = ? WHERE id = ?");
  for (const item of items) {
    const key = docKeyForSheet(item.sheet_no);
    if (key) setDoc.run(key, item.id);
    if (SOURCE_LABELS[item.sheet_no]) setSource.run(SOURCE_LABELS[item.sheet_no], item.id);
  }
  const insertEmail = database.prepare(`
    INSERT INTO tax_emails (
      engagement_id, email_key, sent_on, direction, status, from_name, to_name, subject, body, attachments_json, body_edited
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    ON CONFLICT (engagement_id, email_key) DO NOTHING
  `);
  for (const message of seedEmails()) {
    insertEmail.run(
      engagementId,
      message.key,
      message.sentOn,
      message.direction,
      message.status,
      message.fromName,
      message.toName,
      message.subject,
      message.body,
      JSON.stringify(message.attachments || []),
    );
  }
  const reminder = database.prepare(
    "SELECT id FROM tax_emails WHERE engagement_id = ? AND email_key = ?",
  ).get(engagementId, REMINDER_KEY);
  if (!reminder) {
    const body = reminderBodyFor(database, engagementId);
    insertEmail.run(
      engagementId,
      REMINDER_KEY,
      "",
      "Sent",
      "draft",
      "FinTeam",
      "John Doe and Betty Doe",
      "Your 2026 tax returns - items still needed",
      body,
      "[]",
    );
  }
}

function insertTaxDemo(database, userId) {
  const members = [
    { name: "John Doe", share: "50%" },
    { name: "Betty Doe", share: "50%" },
  ];
  const created = database.prepare(`
    INSERT INTO tax_engagements (
      user_id, tax_year, entity_name, entity_type, region, members_json,
      stage, stage_count, as_of, portal_name, greeting_lead, greeting_emphasis,
      lede, privacy_note, client_tiles_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    userId,
    TAX_YEAR,
    "Purple Hat Demo LLC",
    "Partnership",
    "Florida",
    JSON.stringify(members),
    3,
    STAGES.length,
    AS_OF,
    "John Doe",
    "Hi John and Betty,",
    "here's where your 2026 returns are.",
    "We have about half of what we need. A few items below will keep everything on track.",
    PRIVACY_NOTE,
    JSON.stringify(demoClientTiles()),
  );
  const engagementId = Number(created.lastInsertRowid);
  const insertFiling = database.prepare(`
    INSERT INTO tax_filings (
      engagement_id, sort_order, filing, who, start_collecting, client_info_due,
      file_by, due_date, status, tone, deadline_detail, info_detail
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const row of demoFilings()) {
    insertFiling.run(
      engagementId, row.sortOrder, row.filing, row.who, row.startCollecting, row.clientInfoDue,
      row.fileBy, row.dueDate, row.status, row.tone, row.deadlineDetail, row.infoDetail,
    );
  }
  const insertItem = database.prepare(`
    INSERT INTO tax_items (
      engagement_id, sheet_no, name, client_label, client_note, note_tone, needed_for,
      source_kind, source_label, due_on, received_on, ticked, portal, portal_order,
      highlight, bundle, short_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const row of demoItems()) {
    insertItem.run(
      engagementId, row.sheetNo, row.name, row.clientLabel, row.clientNote, row.noteTone, row.neededFor,
      row.sourceKind, row.sourceLabel, row.dueOn, row.receivedOn, row.ticked ? 1 : 0, row.portal ? 1 : 0,
      row.portalOrder, row.highlight, row.bundle, row.shortName,
    );
  }
  const insertActivity = database.prepare(`
    INSERT INTO tax_activities (engagement_id, sort_order, title, when_label, tone)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const row of demoActivities()) {
    insertActivity.run(engagementId, row.sortOrder, row.title, row.whenLabel, row.tone);
  }
  return engagementId;
}

function presentFiling(row) {
  return {
    id: Number(row.id),
    filing: row.filing,
    who: row.who,
    startCollecting: formatTaxDate(row.start_collecting),
    clientInfoDue: formatTaxDate(row.client_info_due),
    fileBy: formatTaxDate(row.file_by),
    dueDate: formatTaxDate(row.due_date),
    dueOn: row.due_date,
    clientInfoOn: row.client_info_due,
    status: row.status,
    tone: row.tone,
    statusManual: Boolean(row.status_manual),
    deadlineDetail: row.deadline_detail,
    infoDetail: row.info_detail,
    sortOrder: row.sort_order,
  };
}

function reviewSlots(row, received) {
  return REVIEWERS.map((reviewer, index) => {
    const at = row[`review_${reviewer.key}_at`] || "";
    const by = row[`review_${reviewer.key}_by`] || "";
    const previous = index === 0 || Boolean(row[`review_${REVIEWERS[index - 1].key}_at`]);
    let reason = "";
    if (!received) reason = "Mark the item received first.";
    else if (!previous) reason = `${reviewer.label} can tick only after ${REVIEWERS[index - 1].label}.`;
    return {
      key: reviewer.key,
      label: reviewer.label,
      ticked: Boolean(at),
      at,
      by,
      title: at ? `${reviewer.label} · ${by} · ${formatTaxStamp(at)}` : reason,
      enabled: received && previous,
    };
  });
}

function presentItem(row, uploads, asOf, reminderSent) {
  const ticked = Boolean(row.ticked);
  const overdue = Boolean(row.due_on) && row.due_on < asOf && !ticked;
  const manual = Boolean(row.status_manual) && Boolean(row.status_override);
  const slots = reviewSlots(row, ticked);
  return {
    id: Number(row.id),
    sheetNo: row.sheet_no,
    name: row.name,
    clientLabel: row.client_label || row.name,
    clientNote: row.client_note,
    noteTone: row.note_tone,
    neededFor: row.needed_for,
    sourceKind: row.source_kind,
    sourceLabel: row.source_label,
    dueOn: row.due_on,
    dueLabel: overdue ? `Overdue ${formatTaxDate(row.due_on)}` : formatTaxDate(row.due_on),
    fromLabel: row.source_kind === "existing" ? row.source_label : (overdue ? `Overdue ${formatTaxDate(row.due_on)}` : formatTaxDate(row.due_on)),
    receivedOn: row.received_on,
    receivedLabel: row.received_on ? formatTaxDate(row.received_on) : "",
    ticked,
    overdue,
    portal: Boolean(row.portal),
    portalOrder: row.portal_order,
    highlight: row.highlight,
    bundle: row.bundle,
    shortName: row.short_name,
    uploads,
    docKey: row.doc_key || "",
    status: manual ? row.status_override : automaticItemStatus(row, asOf, reminderSent),
    statusManual: manual,
    remindInclude: Number(row.remind_include) !== 0,
    reminderGroup: reminderGroupForSheet(row.sheet_no),
    review: {
      done: slots.filter((slot) => slot.ticked).length,
      total: slots.length,
      slots,
    },
  };
}

function haveLists(items) {
  const ticked = items.filter((item) => item.ticked);
  const featured = [];
  if (ticked.some((item) => item.bundle === "financials")) {
    featured.push({
      key: "financials",
      label: "Your 2026 financial statements (from QuickBooks)",
      status: "Received",
    });
  }
  const highlights = [
    ["engagement", "Signed engagement letter"],
    ["bank", "Bank statements at 31 DEC 2026"],
    ["stock", "Stock count at 31 DEC 2026"],
    ["form1099k", "Form 1099-K from Stripe"],
    ["prior", "Your 2025 returns"],
  ];
  for (const [key, label] of highlights) {
    if (ticked.some((item) => item.highlight === key)) featured.push({ key, label, status: "Received" });
  }
  const covered = new Set(ticked.filter((item) => item.bundle === "financials" || item.highlight).map((item) => item.id));
  const more = ticked.filter((item) => !covered.has(item.id)).map((item) => ({
    key: item.id,
    label: item.name,
    status: "Received",
  }));
  return { done: ticked.length, total: items.length, featured, more };
}

function plannerTiles(items, filings, asOf) {
  const done = items.filter((item) => item.ticked).length;
  const open = filings.filter((row) => row.tone !== "filed");
  const nextDeadline = open
    .filter((row) => row.dueOn && row.dueOn >= asOf)
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.sortOrder - b.sortOrder)[0];
  const nextInfo = open
    .filter((row) => row.clientInfoOn && row.clientInfoOn >= asOf)
    .sort((a, b) => a.clientInfoOn.localeCompare(b.clientInfoOn) || a.sortOrder - b.sortOrder)[0];
  const overdue = items.filter((item) => item.overdue);
  const attention = overdue.map((item) => item.shortName || item.name);
  let attentionDetail = "None";
  if (attention.length === 1) attentionDetail = attention[0];
  else if (attention.length === 2) attentionDetail = `${attention[0]} and ${attention[1]}`;
  else if (attention.length > 2) attentionDetail = `${attention.slice(0, -1).join(", ")} and ${attention[attention.length - 1]}`;
  return {
    itemsIn: { done, total: items.length },
    nextDeadline: nextDeadline ? {
      date: nextDeadline.dueDate,
      detail: nextDeadline.deadlineDetail || nextDeadline.filing,
    } : null,
    clientInfoDue: nextInfo ? {
      date: nextInfo.clientInfoDue,
      detail: nextInfo.infoDetail || `For ${nextInfo.filing}`,
    } : null,
    needsAttention: { count: overdue.length, detail: attentionDetail },
  };
}

export function presentEngagement(database, engagement, actor = { role: "admin" }) {
  const filings = database.prepare(
    "SELECT * FROM tax_filings WHERE engagement_id = ? ORDER BY sort_order, id",
  ).all(engagement.id).map(presentFiling);
  const uploadRows = database.prepare(
    "SELECT id, item_id, original_name, uploaded_at FROM tax_uploads WHERE engagement_id = ? ORDER BY id",
  ).all(engagement.id);
  const uploadsFor = (itemId) => uploadRows
    .filter((row) => row.item_id === itemId)
    .map((row) => ({
      id: Number(row.id),
      name: row.original_name,
      uploadedAt: row.uploaded_at,
    }));
  const reminderSent = Boolean(database.prepare(
    "SELECT id FROM tax_emails WHERE engagement_id = ? AND email_key = ? AND status = 'sent'",
  ).get(engagement.id, REMINDER_KEY));
  const items = database.prepare(
    "SELECT * FROM tax_items WHERE engagement_id = ? ORDER BY sheet_no, id",
  ).all(engagement.id).map((row) => presentItem(row, uploadsFor(Number(row.id)), engagement.as_of, reminderSent));
  const emails = presentEmails(database, engagement.id);
  const admin = actor?.role === "admin";
  const existing = items.filter((item) => item.sourceKind === "existing");
  const requests = items.filter((item) => item.sourceKind === "request");
  const activities = database.prepare(
    "SELECT * FROM tax_activities WHERE engagement_id = ? ORDER BY sort_order, id",
  ).all(engagement.id).map((row) => ({
    id: Number(row.id),
    title: row.title,
    whenLabel: row.when_label,
    tone: row.tone,
  }));
  const tiles = JSON.parse(engagement.client_tiles_json);
  const members = JSON.parse(engagement.members_json);
  return {
    id: Number(engagement.id),
    userId: Number(engagement.user_id),
    taxYear: engagement.tax_year,
    entityName: engagement.entity_name,
    entityType: engagement.entity_type,
    region: engagement.region,
    members,
    memberLine: members.map((member) => member.name).join(" and "),
    shareLine: members.map((member) => member.share.replace("%", "")).join("/"),
    stage: engagement.stage,
    stageCount: engagement.stage_count,
    stageLabel: STAGES.find((stage) => stage.n === engagement.stage)?.label || "",
    stages: STAGES,
    asOf: engagement.as_of,
    asOfLabel: formatTaxDate(engagement.as_of),
    portalName: engagement.portal_name,
    greetingLead: engagement.greeting_lead,
    greetingEmphasis: engagement.greeting_emphasis,
    lede: engagement.lede,
    privacyNote: engagement.privacy_note,
    tiles: plannerTiles(items, filings, engagement.as_of),
    clientTiles: {
      nextDate: { date: formatTaxDate(tiles.nextDate.date), detail: tiles.nextDate.detail },
      businessReturn: { date: formatTaxDate(tiles.businessReturn.date), detail: tiles.businessReturn.detail },
      personalReturns: { date: formatTaxDate(tiles.personalReturns.date), detail: tiles.personalReturns.detail },
    },
    filings,
    existing: {
      ticked: existing.filter((item) => item.ticked).length,
      total: existing.length,
      items: existing,
    },
    requests: {
      received: requests.filter((item) => item.ticked).length,
      total: requests.length,
      items: requests,
    },
    stillNeed: items.filter((item) => item.portal && !item.ticked).sort((a, b) => a.portalOrder - b.portalOrder),
    have: haveLists(items),
    activities,
    looseUploads: uploadRows.filter((row) => !row.item_id).map((row) => ({
      id: Number(row.id),
      name: row.original_name,
      uploadedAt: row.uploaded_at,
    })),
    itemStatuses: ITEM_STATUSES,
    filingStatuses: FILING_STATUSES,
    emails: admin ? emails : emails.filter((message) => message.statusKey === "sent"),
    computation: admin ? taxComputation() : null,
    forms: admin ? presentForms(database, engagement.id) : [],
  };
}

function presentEmails(database, engagementId) {
  const rows = database.prepare(
    "SELECT * FROM tax_emails WHERE engagement_id = ?",
  ).all(engagementId).map(presentEmail);
  rows.sort((a, b) => {
    if (a.statusKey !== b.statusKey) return a.statusKey === "draft" ? -1 : 1;
    if (!a.sentOn) return -1;
    if (!b.sentOn) return 1;
    return b.sentOn.localeCompare(a.sentOn) || a.key.localeCompare(b.key);
  });
  return rows;
}

function presentEmail(row) {
  let attachments = [];
  try {
    attachments = JSON.parse(row.attachments_json || "[]");
  } catch {
    attachments = [];
  }
  const body = row.body || "";
  return {
    id: Number(row.id),
    key: row.email_key,
    sentOn: row.sent_on,
    sentLabel: formatTaxDate(row.sent_on),
    direction: row.direction,
    status: row.status === "sent" ? "Sent" : "Draft",
    statusKey: row.status,
    fromName: row.from_name,
    toName: row.to_name,
    subject: row.subject,
    preview: body.replace(/\s+/g, " ").trim().slice(0, 140),
    body,
    edited: Boolean(row.body_edited),
    attachments: Array.isArray(attachments) ? attachments : [],
  };
}

function presentForms(database, engagementId) {
  const signoffs = database.prepare(
    "SELECT * FROM tax_form_signoffs WHERE engagement_id = ?",
  ).all(engagementId);
  return taxForms().map((form) => {
    const slots = REVIEWERS.map((reviewer, index) => {
      const saved = signoffs.find((item) => item.form_key === form.key && item.slot === reviewer.key && item.ticked_at);
      const previous = index === 0 || Boolean(signoffs.find((item) => item.form_key === form.key && item.slot === REVIEWERS[index - 1].key && item.ticked_at));
      return {
        key: reviewer.key,
        label: reviewer.label,
        ticked: Boolean(saved),
        at: saved?.ticked_at || "",
        by: saved?.ticked_by || "",
        title: saved ? `${reviewer.label} · ${saved.ticked_by} · ${formatTaxStamp(saved.ticked_at)}` : (previous ? "" : `${reviewer.label} can tick only after ${REVIEWERS[index - 1].label}.`),
        enabled: previous,
      };
    });
    return {
      ...form,
      dueLabel: formatTaxDate(form.dueOn),
      review: { done: slots.filter((slot) => slot.ticked).length, total: slots.length, slots },
    };
  });
}

export function loadTaxForActor(database, actor) {
  ensureTaxTables(database);
  if (!actor) return null;
  let engagement;
  if (actor.role === "admin") {
    const userId = findDemoClientId(database);
    if (!userId) return null;
    engagement = database.prepare(
      "SELECT * FROM tax_engagements WHERE user_id = ? AND tax_year = ?",
    ).get(userId, TAX_YEAR);
  } else {
    engagement = database.prepare(
      "SELECT * FROM tax_engagements WHERE user_id = ? AND tax_year = ?",
    ).get(actor.id, TAX_YEAR);
  }
  if (!engagement) return null;
  backfillTaxWorkflow(database, Number(engagement.id));
  return presentEngagement(database, engagement, actor);
}

function engagementForItem(database, itemId) {
  return database.prepare(`
    SELECT e.*, i.id AS item_id, i.source_kind, i.name AS item_name, i.ticked, i.received_on,
           i.review_ben_at, i.review_mone_at, i.review_drake_at
    FROM tax_items i
    JOIN tax_engagements e ON e.id = i.engagement_id
    WHERE i.id = ?
  `).get(itemId);
}

function canTouch(database, actor, engagement) {
  if (!actor || !engagement) return false;
  if (actor.role === "admin") return Number(engagement.user_id) === findDemoClientId(database);
  return Number(engagement.user_id) === Number(actor.id);
}

function result(database, actor, status, extra = {}) {
  return { status, engagement: loadTaxForActor(database, actor), ...extra };
}

export function setItemTicked(database, { actor, itemId, ticked, today }) {
  const row = engagementForItem(database, itemId);
  if (!row) return { status: 404, error: "That item is not on this return." };
  if (actor?.role !== "admin" || !canTouch(database, actor, row)) {
    return { status: 403, error: "Admin access only." };
  }
  if (ticked) {
    database.prepare(`
      UPDATE tax_items
      SET ticked = 1,
          received_on = CASE WHEN received_on = '' THEN ? ELSE received_on END,
          status_manual = 0,
          status_override = ''
      WHERE id = ?
    `).run(today, itemId);
  } else {
    database.prepare(`
      UPDATE tax_items
      SET ticked = 0, received_on = '', status_manual = 0, status_override = '',
          review_ben_at = '', review_mone_at = '', review_drake_at = '',
          review_ben_by = '', review_mone_by = '', review_drake_by = ''
      WHERE id = ?
    `).run(itemId);
  }
  return result(database, actor, 200);
}

export function attachUpload(database, { actor, itemId, originalName, storedName, uploadedAt, receivedOn }) {
  let engagement;
  if (itemId) {
    engagement = engagementForItem(database, itemId);
    if (!engagement) return { status: 404, error: "That item is not on this return." };
    if (!canTouch(database, actor, engagement)) return { status: 403, error: "You can only update your own return." };
    if (actor.role !== "admin" && engagement.source_kind !== "request") {
      return { status: 403, error: "That item is already in our system." };
    }
  } else {
    engagement = actor.role === "admin"
      ? database.prepare("SELECT * FROM tax_engagements WHERE user_id = ? AND tax_year = ?").get(findDemoClientId(database), TAX_YEAR)
      : database.prepare("SELECT * FROM tax_engagements WHERE user_id = ? AND tax_year = ?").get(actor.id, TAX_YEAR);
    if (!engagement || !canTouch(database, actor, engagement)) {
      return { status: 404, error: "No tax return is open for this account." };
    }
  }
  database.prepare(`
    INSERT INTO tax_uploads (engagement_id, item_id, user_id, original_name, stored_name, uploaded_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(engagement.id, itemId || null, actor.id, originalName, storedName, uploadedAt);
  if (itemId) {
    database.prepare(`
      UPDATE tax_items
      SET ticked = 1,
          received_on = CASE WHEN received_on = '' THEN ? ELSE received_on END,
          status_manual = 0,
          status_override = ''
      WHERE id = ?
    `).run(receivedOn, itemId);
  }
  return result(database, actor, 201, { message: itemId ? "File received." : "File received. It is not tied to a checklist line yet." });
}

export function recordTaxEvent(database, { actor, kind, itemId, today }) {
  if (actor?.role !== "admin") return { status: 403, error: "Admin access only." };
  const engagementId = (() => {
    const userId = findDemoClientId(database);
    return database.prepare("SELECT id, user_id FROM tax_engagements WHERE user_id = ? AND tax_year = ?").get(userId, TAX_YEAR);
  })();
  if (!engagementId || !canTouch(database, actor, engagementId)) {
    return { status: 404, error: "No tax return is open for this account." };
  }
  let note = "Purple Hat Demo LLC";
  if (itemId) {
    const item = engagementForItem(database, itemId);
    if (!item || Number(item.id) !== Number(engagementId.id)) return { status: 404, error: "That item is not on this return." };
    note = item.item_name;
  }
  database.prepare(
    "INSERT INTO tax_events (engagement_id, kind, item_id, note, created_at) VALUES (?, ?, ?, ?, ?)",
  ).run(engagementId.id, kind, itemId || null, note, today);
  const message = kind === "remind"
    ? `Reminder noted for ${note}. Email sending is in the next build.`
    : "Update email noted for Purple Hat Demo LLC. Sending is in the next build.";
  return result(database, actor, 200, { message });
}

function reminderBodyFor(database, engagementId) {
  const engagement = database.prepare("SELECT * FROM tax_engagements WHERE id = ?").get(engagementId);
  if (!engagement) return "";
  const reminderSent = Boolean(database.prepare(
    "SELECT id FROM tax_emails WHERE engagement_id = ? AND email_key = ? AND status = 'sent'",
  ).get(engagementId, REMINDER_KEY));
  const items = database.prepare("SELECT * FROM tax_items WHERE engagement_id = ? ORDER BY sheet_no").all(engagementId)
    .map((row) => presentItem(row, [], engagement.as_of, reminderSent));
  return buildReminderBody({
    items,
    portalLine: "Use the Tax tab after you sign in.",
    asOfLabel: formatTaxDate(engagement.as_of),
  });
}

function demoEngagement(database) {
  const userId = findDemoClientId(database);
  if (!userId) return null;
  return database.prepare("SELECT * FROM tax_engagements WHERE user_id = ? AND tax_year = ?").get(userId, TAX_YEAR) || null;
}

function requireAdminEngagement(database, actor) {
  if (actor?.role !== "admin") return { error: { status: 403, error: "Admin access only." } };
  const engagement = demoEngagement(database);
  if (!engagement || !canTouch(database, actor, engagement)) {
    return { error: { status: 404, error: "No tax return is open for this account." } };
  }
  return { engagement };
}

export function setItemStatus(database, { actor, itemId, status, reset, today }) {
  const row = engagementForItem(database, itemId);
  if (!row) return { status: 404, error: "That item is not on this return." };
  if (actor?.role !== "admin" || !canTouch(database, actor, row)) return { status: 403, error: "Admin access only." };
  if (reset) {
    database.prepare("UPDATE tax_items SET status_manual = 0, status_override = '' WHERE id = ?").run(itemId);
    return result(database, actor, 200, { message: "Status reset to automatic." });
  }
  if (!ITEM_STATUSES.includes(status)) return { status: 400, error: "Choose a status from the list." };
  database.prepare("UPDATE tax_items SET status_manual = 1, status_override = ? WHERE id = ?").run(status, itemId);
  if (status === "Received") {
    database.prepare(
      "UPDATE tax_items SET ticked = 1, received_on = CASE WHEN received_on = '' THEN ? ELSE received_on END WHERE id = ?",
    ).run(today, itemId);
  }
  return result(database, actor, 200, { message: "Status saved." });
}

export function setItemReminder(database, { actor, itemId, include }) {
  const row = engagementForItem(database, itemId);
  if (!row) return { status: 404, error: "That item is not on this return." };
  if (actor?.role !== "admin" || !canTouch(database, actor, row)) return { status: 403, error: "Admin access only." };
  database.prepare("UPDATE tax_items SET remind_include = ? WHERE id = ?").run(include ? 1 : 0, itemId);
  return result(database, actor, 200);
}

export function setItemReview(database, { actor, itemId, slot, ticked, stamp }) {
  const row = engagementForItem(database, itemId);
  if (!row) return { status: 404, error: "That item is not on this return." };
  if (actor?.role !== "admin" || !canTouch(database, actor, row)) return { status: 403, error: "Admin access only." };
  const index = REVIEWERS.findIndex((reviewer) => reviewer.key === slot);
  if (index < 0) return { status: 400, error: "Choose Ben, Moné, or Drake." };
  if (!row.ticked) return { status: 400, error: "Mark the item received before a review tick." };
  const reviewer = REVIEWERS[index];
  if (ticked && index > 0) {
    const previous = REVIEWERS[index - 1];
    if (!row[`review_${previous.key}_at`]) {
      return { status: 400, error: `${reviewer.label} can tick only after ${previous.label}.` };
    }
  }
  const names = ticked ? [reviewer] : REVIEWERS.slice(index);
  for (const person of names) {
    database.prepare(`UPDATE tax_items SET review_${person.key}_at = ?, review_${person.key}_by = ? WHERE id = ?`).run(
      ticked && person.key === reviewer.key ? stamp : "",
      ticked && person.key === reviewer.key ? actorName(actor) : "",
      itemId,
    );
  }
  return result(database, actor, 200, { message: "Review saved." });
}

export function setFilingStatus(database, { actor, filingId, status, reset }) {
  const gate = requireAdminEngagement(database, actor);
  if (gate.error) return gate.error;
  const row = database.prepare("SELECT * FROM tax_filings WHERE id = ? AND engagement_id = ?").get(filingId, gate.engagement.id);
  if (!row) return { status: 404, error: "That filing is not on this return." };
  if (reset) {
    database.prepare(
      "UPDATE tax_filings SET status = status_base, tone = tone_base, status_manual = 0 WHERE id = ?",
    ).run(filingId);
    return result(database, actor, 200, { message: "Status reset to automatic." });
  }
  if (!FILING_STATUSES.includes(status)) return { status: 400, error: "Choose a status from the list." };
  database.prepare(
    "UPDATE tax_filings SET status = ?, tone = ?, status_manual = 1 WHERE id = ?",
  ).run(status, filingToneFor(status), filingId);
  return result(database, actor, 200, { message: "Status saved." });
}

export function rebuildReminder(database, { actor }) {
  const gate = requireAdminEngagement(database, actor);
  if (gate.error) return gate.error;
  const body = reminderBodyFor(database, gate.engagement.id);
  database.prepare(`
    UPDATE tax_emails
    SET body = ?, body_edited = 0, status = 'draft', sent_on = ''
    WHERE engagement_id = ? AND email_key = ?
  `).run(body, gate.engagement.id, REMINDER_KEY);
  return result(database, actor, 200, { message: "Reminder draft saved on the Emails tab. Nothing has been sent." });
}

export function saveEmailDraft(database, { actor, emailKey, body }) {
  const gate = requireAdminEngagement(database, actor);
  if (gate.error) return gate.error;
  const row = emailRow(database, gate.engagement.id, emailKey);
  if (!row) return { status: 404, error: "That email is not on this return." };
  if (row.status === "sent") return { status: 400, error: "A sent email stays as it was sent." };
  database.prepare(
    "UPDATE tax_emails SET body = ?, body_edited = 1 WHERE id = ?",
  ).run(String(body || "").slice(0, 20000), row.id);
  return result(database, actor, 200, { message: "Draft saved. Nothing has been sent." });
}

export function sendEmailDraft(database, { actor, emailKey, body, today }) {
  const gate = requireAdminEngagement(database, actor);
  if (gate.error) return gate.error;
  const row = emailRow(database, gate.engagement.id, emailKey);
  if (!row) return { status: 404, error: "That email is not on this return." };
  if (row.status === "sent") return { status: 400, error: "That email is already marked sent." };
  database.prepare(
    "UPDATE tax_emails SET body = ?, status = 'sent', sent_on = ?, body_edited = 1 WHERE id = ?",
  ).run(String(body || row.body).slice(0, 20000), today, row.id);
  return result(database, actor, 200, {
    message: "Marked as sent in this demo. No email was delivered.",
  });
}

export function setFormSignoff(database, { actor, formKey, slot, ticked, stamp }) {
  const gate = requireAdminEngagement(database, actor);
  if (gate.error) return gate.error;
  if (!taxForms().some((form) => form.key === formKey)) return { status: 404, error: "That form is not on this return." };
  const index = REVIEWERS.findIndex((reviewer) => reviewer.key === slot);
  if (index < 0) return { status: 400, error: "Choose Ben, Moné, or Drake." };
  const existing = signoffMap(database, gate.engagement.id, formKey);
  const reviewer = REVIEWERS[index];
  if (ticked && index > 0 && !existing[REVIEWERS[index - 1].key]) {
    return { status: 400, error: `${reviewer.label} can tick only after ${REVIEWERS[index - 1].label}.` };
  }
  const targets = ticked ? [reviewer] : REVIEWERS.slice(index);
  for (const person of targets) {
    const on = ticked && person.key === reviewer.key;
    database.prepare(`
      INSERT INTO tax_form_signoffs (engagement_id, form_key, slot, ticked_at, ticked_by)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (engagement_id, form_key, slot) DO UPDATE SET ticked_at = excluded.ticked_at, ticked_by = excluded.ticked_by
    `).run(gate.engagement.id, formKey, person.key, on ? stamp : "", on ? actorName(actor) : "");
  }
  return result(database, actor, 200, { message: "Sign-off saved. Nothing has been filed." });
}

export function taxDocumentFor(database, actor, key) {
  const document = documentByKey(key);
  if (!document || !/^[a-z0-9-]{1,40}$/.test(key)) return { status: 404, error: "That document was not found." };
  const engagement = actor?.role === "admin"
    ? demoEngagement(database)
    : database.prepare("SELECT * FROM tax_engagements WHERE user_id = ? AND tax_year = ?").get(actor?.id, TAX_YEAR);
  if (!engagement || !canTouch(database, actor, engagement)) return { status: 404, error: "That document was not found." };
  return { status: 200, document };
}

function emailRow(database, engagementId, emailKey) {
  if (!/^[a-z0-9-]{1,40}$/.test(String(emailKey || ""))) return null;
  return database.prepare(
    "SELECT * FROM tax_emails WHERE engagement_id = ? AND email_key = ?",
  ).get(engagementId, emailKey) || null;
}

function signoffMap(database, engagementId, formKey) {
  const rows = database.prepare(
    "SELECT slot, ticked_at FROM tax_form_signoffs WHERE engagement_id = ? AND form_key = ?",
  ).all(engagementId, formKey);
  const map = {};
  for (const row of rows) map[row.slot] = Boolean(row.ticked_at);
  return map;
}

function actorName(actor) {
  return String(actor?.name || actor?.business_name || "FinTeam").slice(0, 80);
}

export function uploadRecord(database, uploadId) {
  return database.prepare("SELECT * FROM tax_uploads WHERE id = ?").get(uploadId) || null;
}

export function collectStrings(value, out = []) {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((entry) => collectStrings(entry, out));
  else if (value && typeof value === "object") Object.values(value).forEach((entry) => collectStrings(entry, out));
  return out;
}
