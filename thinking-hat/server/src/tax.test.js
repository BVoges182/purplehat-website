import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { documentByKey, taxDocuments } from "./taxContent.js";
import {
  attachUpload,
  collectStrings,
  loadFirm,
  loadTaxForActor,
  rebuildReminder,
  saveEmailDraft,
  saveTaxClient,
  seedTaxDemoOn,
  sendEmailDraft,
  setEngagementStage,
  setFormSignoff,
  setItemReview,
  removeClickUpTask,
  saveClickUpTask,
  setItemStatus,
  setItemTicked,
  updateClickUpTask,
} from "./taxDemo.js";
import { buildClickUpPayload, postClickUpTask } from "./taxClickup.js";
import {
  commitCompareImport,
  comparisonCsv,
  previewCompareImport,
  saveCompareAmounts,
} from "./taxCompare.js";
import { PDFDocument } from "pdf-lib";
import { fillLenaReturn, fillPurpleReturn, fillSeabreezeReturn, pdfViewFor } from "./taxFormFill.js";
import { grantDrakeTaxAccess } from "./taxAccessGrant.js";

function openTemp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "finteam-tax-"));
  const database = new DatabaseSync(path.join(dir, "tax.sqlite"));
  database.exec("PRAGMA foreign_keys = ON");
  database.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY,
      email TEXT,
      password_hash TEXT,
      business_name TEXT,
      role TEXT,
      status TEXT
    );
  `);
  return { database, dir };
}

function addUser(database, { id, email, role, business }) {
  database.prepare(
    "INSERT INTO users (id, email, password_hash, business_name, role, status) VALUES (?, ?, 'hash-stay', ?, ?, 'active')",
  ).run(id, email, business, role);
}

function seedDemo(database) {
  addUser(database, { id: 2, email: "info@purplehat.fun", role: "admin", business: "Purple Hat" });
  addUser(database, { id: 6, email: "demo@purplehat.fun", role: "client", business: "PurpleHat Demo, LLC" });
  addUser(database, { id: 24, email: "other@example.com", role: "client", business: "Plas-Yn-Grove Farm" });
  return seedTaxDemoOn(database);
}

test("demo pack matches the 18 JAN 2027 snapshot and never names another ledger", () => {
  const { database, dir } = openTemp();
  try {
    const id = seedDemo(database);
    assert.equal(seedTaxDemoOn(database), id);
    const hash = database.prepare("SELECT password_hash FROM users WHERE id = 6").get().password_hash;
    assert.equal(hash, "hash-stay");
    assert.equal(database.prepare("SELECT COUNT(*) AS n FROM tax_items WHERE engagement_id = ?").get(id).n, 28);
    assert.equal(database.prepare("SELECT COUNT(*) AS n FROM tax_items").get().n, 73);

    const pack = loadTaxForActor(database, { id: 6, role: "client" });
    assert.equal(pack.entityName, "Purple Hat Demo LLC");
    assert.equal(pack.entityType, "Partnership");
    assert.equal(pack.region, "Florida");
    assert.equal(pack.memberLine, "John Doe and Betty Doe");
    assert.equal(pack.shareLine, "50/50");
    assert.equal(pack.stage, 3);
    assert.equal(pack.stageLabel, "Partly received");
    assert.equal(pack.stages.length, 10);
    assert.equal(pack.greetingLead, "Hi John and Betty,");
    assert.equal(pack.greetingEmphasis, "here's where your 2026 returns are.");
    assert.match(pack.privacyNote, /never by email/);
    assert.equal(pack.tiles.itemsIn.done, 14);
    assert.equal(pack.tiles.itemsIn.total, 28);
    assert.equal(pack.tiles.nextDeadline.date, "1 FEB 2027");
    assert.equal(pack.tiles.nextDeadline.detail, "941 Q4, 940, W-2, 1099-NEC, RT-6");
    assert.equal(pack.tiles.clientInfoDue.date, "1 FEB 2027");
    assert.equal(pack.tiles.clientInfoDue.detail, "For Form 1065 (due 15 MAR 2027)");
    assert.equal(pack.tiles.needsAttention.count, 2);
    assert.equal(pack.tiles.needsAttention.detail, "W-9s and payroll register");
    assert.equal(pack.clientTiles.nextDate.date, "22 JAN 2027");
    assert.equal(pack.clientTiles.businessReturn.date, "15 MAR 2027");
    assert.equal(pack.clientTiles.personalReturns.date, "15 APR 2027");
    assert.equal(pack.existing.ticked, 10);
    assert.equal(pack.existing.total, 10);
    assert.equal(pack.requests.received, 4);
    assert.equal(pack.requests.total, 18);
    assert.deepEqual(pack.stillNeed.map((item) => item.clientLabel), [
      "W-9s from your contractor and landlord",
      "Year-end loan statement from Gulf Coast Bank",
      "Invoices for the website and equipment bought in 2026",
      "Payroll register for 2026",
      "Sales shipped to other states, by state",
      "Betty - your W-2",
      "John - your 1099-INT from the bank",
    ]);
    assert.equal(pack.have.done, 14);
    assert.equal(pack.have.featured[0].label, "Your 2026 financial statements (from QuickBooks)");
    assert.equal(pack.filings.filter((row) => row.tone !== "filed").length >= 5, true);
    for (const name of ["Form 1065 and K-1s", "Form 1040", "941 Q4, 940, W-2, 1099s, RT-6", "Florida DR-405"]) {
      assert.equal(pack.filings.some((row) => row.filing === name), true, name);
    }
    assert.equal(pack.filings.filter((row) => row.filing === "Form 1040").map((row) => row.who).join(","), "John Doe,Betty Doe");
    const text = collectStrings(pack).join("\n");
    assert.equal(/xero/i.test(text), false);
    assert.equal(text.includes("QuickBooks"), true);
    assert.equal(loadTaxForActor(database, { id: 2, role: "admin" }).id, pack.id);
    assert.equal(loadTaxForActor(database, { id: 24, role: "client" }), null);
  } finally {
    database.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a client cannot tick another return, and an upload marks only their item received", () => {
  const { database, dir } = openTemp();
  try {
    seedDemo(database);
    const pack = loadTaxForActor(database, { id: 6, role: "client" });
    const w9 = pack.stillNeed[0];
    const refused = setItemTicked(database, {
      actor: { id: 6, role: "client" },
      itemId: w9.id,
      ticked: true,
      today: "2026-12-16",
    });
    assert.equal(refused.status, 403);
    assert.equal(loadTaxForActor(database, { id: 6, role: "client" }).tiles.itemsIn.done, 14);
    const other = setItemTicked(database, {
      actor: { id: 24, role: "client" },
      itemId: w9.id,
      ticked: true,
      today: "2026-12-16",
    });
    assert.equal(other.status, 403);

    const saved = attachUpload(database, {
      actor: { id: 6, role: "client" },
      itemId: w9.id,
      originalName: "w9.pdf",
      storedName: "abc",
      uploadedAt: "2026-12-16T12:00:00.000Z",
      receivedOn: "2026-12-16",
    });
    assert.equal(saved.status, 201);
    const next = saved.engagement;
    assert.equal(next.stillNeed.some((item) => item.id === w9.id), false);
    assert.equal(next.tiles.itemsIn.done, 15);
    assert.equal(next.requests.received, 5);
    assert.equal(loadTaxForActor(database, { id: 24, role: "client" }), null);
    assert.equal(database.prepare("SELECT password_hash FROM users WHERE id = 6").get().password_hash, "hash-stay");
    const received = next.requests.items.find((item) => item.id === w9.id);
    assert.equal(received.status, "Received");
    assert.equal(received.statusManual, false);
  } finally {
    database.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("status, review order, reminder draft, and documents stay on this demo return", () => {
  const { database, dir } = openTemp();
  try {
    seedDemo(database);
    const admin = { id: 2, role: "admin", name: "Purple Hat" };
    const client = { id: 6, role: "client" };
    const pack = loadTaxForActor(database, admin);
    const pnl = pack.existing.items.find((item) => item.sheetNo === 1);
    const w9 = pack.requests.items.find((item) => item.sheetNo === 17);
    const loan = pack.requests.items.find((item) => item.sheetNo === 13);
    assert.equal(pnl.status, "Completed");
    assert.equal(pnl.statusManual, false);
    assert.equal(pnl.sourceTag.label, "QuickBooks");
    assert.equal(pnl.sourceTag.title, "Already in our system - pulled from QuickBooks");
    const prior = pack.existing.items.find((item) => item.sheetNo === 10);
    assert.equal(prior.status, "Completed");
    assert.equal(prior.sourceTag.label, "FinTeam files");
    assert.equal(prior.sourceTag.title, "Already held by FinTeam");
    assert.equal(w9.sourceTag.label, "Ask client");
    assert.equal(w9.sourceTag.title, "We need to ask the client for this");
    assert.equal(pnl.docKey, "pnl");
    assert.equal(w9.status, "Waiting on client");
    assert.equal(loan.status, "Collecting");
    assert.equal(pack.computation.company.rows.some((row) => row.values[0] === "14,791"), true);
    assert.equal(pack.forms.some((form) => form.key === "1099nec" && form.status === "Waiting on documents"), true);
    assert.equal(pack.emails.some((message) => message.key === "batch-reminder" && message.status === "Draft"), true);
    assert.equal(loadTaxForActor(database, client).emails.some((message) => message.status === "Draft"), false);
    assert.equal(/xero/i.test(collectStrings(taxDocuments()).join("\n")), false);
    assert.equal(/xero/i.test(collectStrings(pack.emails).join("\n")), false);
    assert.equal(collectStrings(pack.emails).join("\n").includes("QuickBooks"), true);

    const refused = setItemStatus(database, { actor: client, itemId: loan.id, status: "Received", today: "2027-01-18" });
    assert.equal(refused.status, 403);
    const manual = setItemStatus(database, { actor: admin, itemId: loan.id, status: "Not applicable", today: "2027-01-18" });
    assert.equal(manual.engagement.requests.items.find((item) => item.id === loan.id).status, "Not applicable");
    assert.equal(manual.engagement.requests.items.find((item) => item.id === loan.id).statusManual, true);
    const reset = setItemStatus(database, { actor: admin, itemId: loan.id, reset: true, today: "2027-01-18" });
    assert.equal(reset.engagement.requests.items.find((item) => item.id === loan.id).status, "Collecting");

    setItemReview(database, { actor: admin, itemId: pnl.id, slot: "ben", ticked: false, stamp: "2027-01-18T08:00" });
    const early = setItemReview(database, { actor: admin, itemId: pnl.id, slot: "mone", ticked: true, stamp: "2027-01-18T09:00" });
    assert.equal(early.status, 400);
    const ben = setItemReview(database, { actor: admin, itemId: pnl.id, slot: "ben", ticked: true, stamp: "2027-01-18T09:00" });
    assert.equal(ben.engagement.existing.items.find((item) => item.id === pnl.id).review.done, 1);
    const drake = setItemReview(database, { actor: admin, itemId: pnl.id, slot: "drake", ticked: true, stamp: "2027-01-18T09:05" });
    assert.equal(drake.status, 400);
    const mone = setItemReview(database, { actor: admin, itemId: pnl.id, slot: "mone", ticked: true, stamp: "2027-01-18T09:10" });
    assert.equal(mone.engagement.existing.items.find((item) => item.id === pnl.id).review.done, 2);
    assert.equal(mone.engagement.existing.items.find((item) => item.id === pnl.id).status, "Received");
    const signed = setItemReview(database, { actor: admin, itemId: pnl.id, slot: "drake", ticked: true, stamp: "2027-01-18T09:15" });
    const signedRow = signed.engagement.existing.items.find((item) => item.id === pnl.id);
    assert.equal(signedRow.review.done, 3);
    assert.equal(signedRow.status, "Completed");
    assert.equal(signedRow.statusManual, false);
    const unsigned = setItemReview(database, { actor: admin, itemId: pnl.id, slot: "drake", ticked: false, stamp: "2027-01-18T09:20" });
    const unsignedRow = unsigned.engagement.existing.items.find((item) => item.id === pnl.id);
    assert.equal(unsignedRow.review.done, 2);
    assert.equal(unsignedRow.status, "Received");
    const locked = setItemStatus(database, { actor: admin, itemId: loan.id, status: "Completed", today: "2027-01-18" });
    assert.equal(locked.status, 400);
    assert.equal(locked.error, "Needs Ben, Moné and Drake sign-off.");

    const formEarly = setFormSignoff(database, { actor: admin, formKey: "1065", slot: "drake", ticked: true, stamp: "2027-01-18T10:00" });
    assert.equal(formEarly.status, 400);
    const formBen = setFormSignoff(database, { actor: admin, formKey: "1065", slot: "ben", ticked: true, stamp: "2027-01-18T10:00" });
    assert.equal(formBen.engagement.forms.find((form) => form.key === "1065").review.done, 1);

    const otherDoc = documentByKey("pnl");
    assert.equal(otherDoc.title.includes("Profit and loss"), true);
    const draft = rebuildReminder(database, { actor: admin });
    assert.match(draft.message, /Nothing has been sent/);
    assert.equal(draft.engagement.emails.find((message) => message.key === "batch-reminder").body.includes("W-9s for contractors and landlord"), true);
    assert.equal(loadTaxForActor(database, client).emails.some((message) => message.key === "batch-reminder"), false);
    const saved = saveEmailDraft(database, { actor: admin, emailKey: "batch-reminder", body: "Hello John and Betty,\n\nKind regards," });
    assert.match(saved.message, /Nothing has been sent/);
    const sent = sendEmailDraft(database, {
      actor: admin,
      emailKey: "batch-reminder",
      body: "Hello John and Betty,\n\nKind regards,",
      today: "2027-01-18",
    });
    assert.match(sent.message, /No email was delivered/);
    const clientPack = loadTaxForActor(database, client);
    assert.equal(clientPack.emails.filter((message) => message.key === "batch-reminder").length, 1);
    assert.equal(clientPack.computation, null);
    assert.equal(clientPack.requests.items.find((item) => item.sheetNo === 13).status, "Waiting on client");
    assert.equal(database.prepare("SELECT password_hash FROM users WHERE id = 6").get().password_hash, "hash-stay");
  } finally {
    database.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("firm dashboard is live across three clients and a client cannot see the others", () => {
  const { database, dir } = openTemp();
  try {
    seedDemo(database);
    const firm = loadFirm(database);
    assert.equal(firm.clients.length, 3);
    assert.equal(firm.tiles.clients.detail, "All active for 2026");
    assert.equal(firm.tiles.returns.count, 6);
    assert.equal(firm.tiles.returns.detail, "1 x 1065, 1 x 1120-S, 4 x 1040");
    assert.equal(firm.tiles.items.done, 46);
    assert.equal(firm.tiles.items.total, 73);
    assert.equal(firm.tiles.items.percent, 63);
    assert.equal(firm.tiles.items.completed, 19);
    assert.equal(firm.tiles.inReview.count, 1);
    assert.equal(firm.tiles.inReview.detail, "Lena Hart Consulting");
    assert.equal(firm.tiles.filed.count, 0);
    assert.equal(firm.tiles.overdue.count, 3);
    const purple = firm.clients.find((client) => client.clientKey === "purple-hat");
    const sea = firm.clients.find((client) => client.clientKey === "seabreeze");
    const lena = firm.clients.find((client) => client.clientKey === "lena-hart");
    assert.equal(purple.progress.received, 14);
    assert.equal(purple.progress.total, 28);
    assert.equal(purple.progress.percent, 50);
    assert.equal(purple.progress.completed, 3);
    assert.equal(purple.reviews.ben, 14);
    assert.equal(purple.reviews.mone, 6);
    assert.equal(purple.reviews.drake, 3);
    assert.equal(purple.overdue, 2);
    assert.equal(purple.stage, 3);
    assert.equal(purple.nextDue.date, "1 FEB 2027");
    assert.equal(purple.nextDue.detail, "Payroll filings, 941 Q4 / 940 / W-2");
    assert.equal(sea.progress.received, 15);
    assert.equal(sea.progress.total, 25);
    assert.equal(sea.progress.completed, 7);
    assert.equal(sea.stage, 4);
    assert.equal(sea.overdue, 1);
    assert.equal(sea.reviews.ben, 12);
    assert.equal(sea.reviews.mone, 10);
    assert.equal(sea.reviews.drake, 7);
    assert.equal(sea.nextDue.date, "15 MAR 2027");
    assert.equal(lena.progress.received, 17);
    assert.equal(lena.progress.completed, 9);
    assert.equal(lena.stage, 7);
    assert.equal(lena.overdue, 0);
    assert.equal(lena.reviews.ben, 17);
    assert.equal(lena.reviews.mone, 15);
    assert.equal(lena.reviews.drake, 9);
    assert.equal(lena.nextDue.date, "15 APR 2027");
    assert.equal(firm.stages.find((stage) => stage.n === 3).clients.join(","), "Purple Hat");
    assert.equal(firm.stages.find((stage) => stage.n === 4).clients.join(","), "Seabreeze");
    assert.equal(firm.stages.find((stage) => stage.n === 7).clients.join(","), "Lena");

    const client = loadTaxForActor(database, { id: 6, role: "client" });
    const clientText = collectStrings(client).join("\n");
    assert.equal(clientText.includes("Seabreeze"), false);
    assert.equal(clientText.includes("Lena Hart"), false);
    assert.equal(clientText.includes("ClickUp"), false);
    assert.equal(Object.hasOwn(client, "clickup"), false);
    assert.equal(client.computation, null);

    const admin = { id: 2, role: "admin", name: "Purple Hat" };
    const opened = loadTaxForActor(database, admin, sea.id);
    assert.equal(opened.entityName, "Seabreeze Marine Services Inc.");
    assert.equal(opened.computation, null);
    assert.equal(opened.forms.length, 8);
    assert.equal(opened.forms.some((form) => form.key === "1120s"), true);
    assert.equal(opened.forms.some((form) => form.key === "fl-f1120" && form.status === "On hold - FL DOR site down"), true);
    const afterOpen = loadFirm(database);
    assert.equal(afterOpen.tiles.returns.count, 6);
    assert.equal(afterOpen.tiles.returns.detail, "1 x 1065, 1 x 1120-S, 4 x 1040");
    const loan = loadTaxForActor(database, admin).requests.items.find((item) => item.sheetNo === 13);
    const marked = setItemStatus(database, { actor: admin, itemId: loan.id, status: "Not applicable", today: "2027-01-18" });
    assert.equal(marked.firm.clients.find((row) => row.clientKey === "purple-hat").progress.total, 27);
    assert.equal(marked.engagement.progress.total, 27);
    assert.equal(marked.engagement.progress.received, 14);
    assert.equal(marked.engagement.progress.completed, 3);

    const kept = setEngagementStage(database, { actor: { ...admin, engagementId: sea.id }, stage: 6 });
    assert.equal(kept.engagement.stage, 6);
    assert.equal(kept.engagement.stageManual, true);
    const reset = setEngagementStage(database, { actor: { ...admin, engagementId: sea.id }, reset: true });
    assert.equal(reset.engagement.stage, 3);
    assert.equal(reset.engagement.stageManual, false);

    const created = saveTaxClient(database, {
      actor: admin,
      body: {
        legalName: "Harbour Test LLC",
        entityType: "Partnership",
        state: "Florida",
        taxYear: 2026,
        contact: "Alex Example",
        contactEmail: "alex@example.com",
        accountingSystem: "Xero",
        members: [{ name: "Alex Example", role: "Member", share: "100%" }],
        returns: ["1065", "1040"],
      },
    });
    assert.equal(created.status, 200);
    assert.equal(created.engagement.accountingSystem, "QuickBooks");
    const before = created.engagement.requests.total + created.engagement.existing.total;
    const dropped = saveTaxClient(database, {
      actor: admin,
      clientId: created.engagement.id,
      body: {
        legalName: "Harbour Test LLC",
        entityType: "Partnership",
        state: "Florida",
        taxYear: 2026,
        members: [{ name: "Alex Example", role: "Member", share: "100%" }],
        returns: ["1065"],
      },
    });
    const after = dropped.engagement.requests.total + dropped.engagement.existing.total;
    assert.equal(after < before, true);
    assert.equal(dropped.firm.clients.some((row) => row.name === "Harbour Test LLC"), true);
    assert.equal(database.prepare("SELECT password_hash FROM users WHERE id = 6").get().password_hash, "hash-stay");
    assert.equal(database.prepare("SELECT COUNT(*) AS n FROM users").get().n, 3);
  } finally {
    database.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a ClickUp task is stored on the checklist row and is not sent", async () => {
  const { database, dir } = openTemp();
  try {
    seedDemo(database);
    const admin = { id: 2, role: "admin", name: "Purple Hat" };
    const pack = loadTaxForActor(database, admin);
    const item = [...pack.existing.items, ...pack.requests.items].find((row) => row.name.startsWith("W-9s"));
    assert.equal(item.clickup, null);
    assert.equal(JSON.stringify(pack.clickup).includes("90000"), false);
    let calls = 0;
    const created = await saveClickUpTask(database, {
      actor: admin,
      itemId: item.id,
      stamp: "2027-01-18T09:00",
      env: {},
      fetchImpl: () => { calls += 1; throw new Error("ClickUp was called"); },
      body: {
        name: "Purple Hat Demo LLC - W-9s - 1099-NEC, 1099-MISC",
        description: "Checklist item: W-9s for contractor and landlord",
        assignees: ["drake"],
        priority: "normal",
        dueOn: "2027-01-08",
        link: "http://localhost:5173/tax?engagement=1&item=17",
      },
    });
    assert.equal(calls, 0);
    assert.equal(created.status, 200);
    assert.match(created.message, /Nothing was sent to ClickUp/);
    const saved = loadTaxForActor(database, admin).requests.items.find((row) => row.id === item.id).clickup;
    assert.equal(saved.chip, "ClickUp · Assigned Drake · Pending");
    assert.equal(saved.status, "Pending - not sent to ClickUp");
    assert.equal(saved.createdBy, "Purple Hat");
    assert.equal(saved.description.includes("http://localhost:5173/tax?engagement=1&item=17"), true);
    const again = await saveClickUpTask(database, {
      actor: admin,
      itemId: item.id,
      stamp: "2027-01-18T09:10",
      env: {},
      body: { name: "Second", assignees: ["ben"], priority: "low", dueOn: "" },
    });
    assert.equal(again.status, 409);
    const edited = await updateClickUpTask(database, {
      actor: admin,
      itemId: item.id,
      env: {},
      fetchImpl: () => { calls += 1; throw new Error("ClickUp was called"); },
      body: {
        name: saved.name,
        description: saved.description,
        assignees: ["mone", "ben"],
        priority: "high",
        dueOn: "2027-01-08",
      },
    });
    assert.equal(calls, 0);
    assert.equal(edited.status, 200);
    const chip = loadTaxForActor(database, admin).requests.items.find((row) => row.id === item.id).clickup.chip;
    assert.equal(chip, "ClickUp · Assigned Ben, Moné · Pending");
    const client = loadTaxForActor(database, { id: 6, role: "client" });
    assert.equal(collectStrings(client).join("\n").includes("ClickUp"), false);
    assert.equal(client.requests.items.some((row) => Object.hasOwn(row, "clickup")), false);
    const blocked = await saveClickUpTask(database, {
      actor: { id: 6, role: "client", name: "John Doe" },
      itemId: item.id,
      stamp: "2027-01-18T09:20",
      env: {},
      body: { name: "Nope", assignees: ["ben"], priority: "normal", dueOn: "" },
    });
    assert.equal(blocked.status, 403);
    const removed = removeClickUpTask(database, { actor: admin, itemId: item.id });
    assert.equal(removed.status, 200);
    assert.equal(loadTaxForActor(database, admin).requests.items.find((row) => row.id === item.id).clickup, null);
    const task = {
      name: "Task",
      description: "Open in FinTeam Tax: http://localhost:5173/tax?item=1",
      assignees: ["drake"],
      priority: "normal",
      dueOn: "2027-02-01",
    };
    const payload = buildClickUpPayload(task);
    assert.deepEqual(payload.assignees, [900003]);
    assert.equal(payload.priority, 3);
    assert.equal(payload.due_date, Date.parse("2027-02-01T00:00:00Z"));
    const sent = await postClickUpTask(task, { CLICKUP_API_TOKEN: "local-test-token", CLICKUP_LIST_ID: "list-1" }, async (url, options) => {
      calls += 1;
      assert.equal(url, "https://api.clickup.com/api/v2/list/list-1/task");
      assert.equal(options.headers.Authorization, "local-test-token");
      const body = JSON.parse(options.body);
      assert.deepEqual(body.assignees, [900003]);
      assert.equal(body.priority, 3);
      return { ok: true, json: async () => ({ id: "cu-1", url: "https://app.clickup.com/t/cu-1", status: { status: "Open" } }) };
    });
    assert.equal(calls, 1);
    assert.equal(sent.id, "cu-1");
    assert.equal(sent.remoteStatus, "Open");
    assert.equal(database.prepare("SELECT password_hash FROM users WHERE id = 6").get().password_hash, "hash-stay");
  } finally {
    database.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a tax access flag opens the admin panel without changing the client role", () => {
  const { database, dir } = openTemp();
  try {
    seedDemo(database);
    const drake = { id: 27, role: "client", taxAccess: 1, name: "Drake Gens" };
    const pack = loadTaxForActor(database, drake);
    assert.equal(pack.entityName, "Purple Hat Demo LLC");
    assert.equal(pack.clickup.connected, false);
    const cash = pack.existing.items.find((item) => item.sheetNo === 3);
    assert.equal(cash.review.done, 2);
    const signed = setItemReview(database, {
      actor: drake,
      itemId: cash.id,
      slot: "drake",
      ticked: true,
      stamp: "2027-01-18T11:00",
    });
    const row = signed.engagement.existing.items.find((item) => item.id === cash.id);
    assert.equal(signed.status, 200);
    assert.equal(row.review.done, 3);
    assert.equal(row.status, "Completed");
    assert.equal(row.review.slots.find((slot) => slot.key === "drake").by, "Drake Gens");
    const client = { id: 6, role: "client", name: "John Doe" };
    const refused = setItemReview(database, {
      actor: client,
      itemId: cash.id,
      slot: "drake",
      ticked: false,
      stamp: "2027-01-18T11:05",
    });
    assert.equal(refused.status, 403);
    const hidden = loadTaxForActor(database, client);
    assert.equal(hidden.requests.items.some((item) => Object.hasOwn(item, "clickup")), false);
    assert.equal(collectStrings(hidden).join("\n").includes("Seabreeze"), false);
    assert.equal(database.prepare("SELECT password_hash FROM users WHERE id = 6").get().password_hash, "hash-stay");
    assert.equal(database.prepare("SELECT role FROM users WHERE id = 6").get().role, "client");
  } finally {
    database.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("three computations stay on the selected return and the demo client cannot see them", () => {
  const { database, dir } = openTemp();
  try {
    seedDemo(database);
    const admin = { id: 2, role: "admin", name: "Purple Hat" };
    const pack = loadTaxForActor(database, admin);
    const comparison = pack.comparison;
    assert.equal(comparison.profile, "1065");
    assert.equal(comparison.profileNote, "Partnership - no entity-level federal tax; income passes to members via K-1.");
    assert.equal(comparison.labels.thirdShort, "ChatGPT");
    assert.equal(comparison.final.grok, 14791);
    assert.equal(comparison.final.label, "Ordinary business income");
    const john = comparison.lines.find((line) => line.label.startsWith("K-1 John Doe"));
    const betty = comparison.lines.find((line) => line.label.startsWith("K-1 Betty Doe"));
    assert.equal(john.grok, 7396);
    assert.equal(betty.grok, 7395);
    assert.equal(comparison.drakeScore.matches, comparison.drakeScore.total);
    const depreciation = comparison.lines.find((line) => line.code === "depreciation");
    assert.equal(depreciation.chatgpt - depreciation.grok, 250);
    assert.equal(depreciation.chatgptStatus, "differs");
    assert.equal(comparison.differences.some((line) => line.code === "depreciation"), true);
    assert.equal(comparison.lines.find((line) => line.code === "fl-f1065").drakeStatus, "match");
    assert.equal(comparisonCsv(comparison).includes("14791"), true);
    const client = loadTaxForActor(database, { id: 6, role: "client", name: "John Doe" });
    assert.equal(client.comparison, null);
    assert.equal(collectStrings(client).join("\n").includes("ChatGPT"), false);

    const firm = loadFirm(database);
    const sea = loadTaxForActor(database, admin, firm.clients.find((row) => row.clientKey === "seabreeze").id);
    const lena = loadTaxForActor(database, admin, firm.clients.find((row) => row.clientKey === "lena-hart").id);
    assert.equal(sea.comparison.profile, "1120s");
    assert.equal(sea.comparison.lines.some((line) => line.code === "officer-compensation"), true);
    assert.equal(sea.comparison.lines.some((line) => line.code === "fl-f1120"), true);
    assert.equal(lena.comparison.profile, "1040");
    assert.equal(lena.comparison.final.label, "Balance due / refund");
    assert.equal(lena.comparison.final.grok > 0, true);

    const edited = saveCompareAmounts(database, {
      actor: admin,
      engagementId: pack.id,
      source: "drake",
      amounts: { depreciation: depreciation.drake + 300 },
      stamp: "2027-01-18T12:00",
    });
    assert.equal(edited.status, 200);
    const next = edited.engagementId
      ? loadTaxForActor(database, admin, edited.engagementId).comparison
      : null;
    const nextDep = next.lines.find((line) => line.code === "depreciation");
    assert.equal(nextDep.drakeStatus, "differs");
    assert.equal(next.final.drake, 14791 - 300);
    assert.equal(next.history[0].actor, "Purple Hat");
    saveCompareAmounts(database, {
      actor: admin,
      engagementId: pack.id,
      source: "drake",
      amounts: { depreciation: depreciation.drake },
      stamp: "2027-01-18T12:05",
    });
    const restored = loadTaxForActor(database, admin).comparison;
    assert.equal(restored.final.drake, 14791);
    assert.equal(restored.drakeScore.matches, restored.drakeScore.total);

    const preview = previewCompareImport(database, {
      actor: admin,
      engagementId: pack.id,
      source: "chatgpt",
      csv: "line_code,amount\ndepreciation,6100\nnot-a-line,10\ntotal-deductions,1\n",
    });
    assert.equal(preview.preview.rows.find((row) => row.lineCode === "not-a-line").flag, "unknown");
    assert.equal(preview.preview.rows.find((row) => row.lineCode === "total-deductions").flag, "calculated");
    const imported = commitCompareImport(database, {
      actor: admin,
      engagementId: pack.id,
      source: "chatgpt",
      csv: "line_code,amount\ndepreciation,6100\nnot-a-line,10\n",
      stamp: "2027-01-18T12:10",
    });
    assert.equal(imported.status, 200);
    const afterImport = loadTaxForActor(database, admin).comparison;
    assert.equal(afterImport.lines.find((line) => line.code === "depreciation").chatgpt, 6100);
    assert.equal(afterImport.final.chatgpt, 14791 - 100);
    saveCompareAmounts(database, {
      actor: admin,
      engagementId: pack.id,
      source: "chatgpt",
      amounts: { depreciation: 6250 },
      stamp: "2027-01-18T12:15",
    });
    const clientSave = saveCompareAmounts(database, {
      actor: { id: 6, role: "client", name: "John Doe" },
      engagementId: pack.id,
      source: "drake",
      amounts: { depreciation: 1 },
      stamp: "2027-01-18T12:20",
    });
    assert.equal(clientSave.status, 403);
    assert.equal(loadTaxForActor(database, admin).comparison.final.grok, 14791);
    assert.equal(database.prepare("SELECT password_hash FROM users WHERE id = 6").get().password_hash, "hash-stay");
  } finally {
    database.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("filled Form 1065 and K-1s keep the Per Grok income", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "finteam-1065-"));
  try {
    const report = await fillPurpleReturn(dir);
    assert.equal(report.ordinaryIncome, 14791);
    const read = async (name, field) => {
      const pdf = await PDFDocument.load(fs.readFileSync(path.join(dir, name)), { ignoreEncryption: true });
      return pdf.getForm().getTextField(field).getText();
    };
    const line23 = "topmostSubform[0].Page1[0].f1_45[0]";
    const box1 = "topmostSubform[0].Page1[0].RightCol[0].RightCol1[0].f1_34[0]";
    assert.equal(await read("f1065_filled.pdf", line23), "14791");
    assert.equal(await read("f1065_filled.pdf", "topmostSubform[0].Page1[0].f1_19[0]"), "720000");
    assert.equal(await read("f1065_filled.pdf", "topmostSubform[0].Page1[0].f1_44[0]"), "270209");
    assert.equal(await read("f1065sk1_john_doe.pdf", box1), "7396");
    assert.equal(await read("f1065sk1_betty_doe.pdf", box1), "7395");
    const raw = fs.readFileSync(path.join(dir, "f1065_filled.pdf"));
    assert.equal(raw.includes(Buffer.from("/XFA")), false);
    assert.equal(pdfViewFor("1099nec", report.forms), null);
    const waiting = pdfViewFor("fl-f1065", report.forms);
    assert.equal(waiting.status, "On hold - FL DOR site down");
    assert.match(waiting.pdf.blank[0].reason, /floridarevenue/);
    assert.equal(report.forms["1065"].filledCount > 0, true);
    const seaDir = fs.mkdtempSync(path.join(os.tmpdir(), "finteam-1120s-"));
    const lenaDir = fs.mkdtempSync(path.join(os.tmpdir(), "finteam-1040-"));
    try {
      const sea = await fillSeabreezeReturn(seaDir);
      const lena = await fillLenaReturn(lenaDir);
      const readAt = async (folder, name, field) => {
        const pdf = await PDFDocument.load(fs.readFileSync(path.join(folder, name)), { ignoreEncryption: true });
        return pdf.getForm().getTextField(field).getText();
      };
      assert.equal(sea.ordinaryIncome, 117900);
      assert.equal(await readAt(seaDir, "f1120s_filled.pdf", "topmostSubform[0].Page1[0].f1_40[0]"), "117900");
      assert.equal(await readAt(seaDir, "f1120ssk_carlos_reyes.pdf", "topmostSubform[0].Page1[0].RightCol[0].Lines1-12[0].f1_21[0]"), "117900");
      assert.equal(lena.ordinaryIncome, 3097);
      const readLena = async (name, field) => {
        const pdf = await PDFDocument.load(fs.readFileSync(path.join(lenaDir, name)), { ignoreEncryption: true });
        return pdf.getForm().getTextField(field).getText();
      };
      assert.equal(await readLena("f1040_lena_hart.pdf", "topmostSubform[0].Page2[0].f2_07[0]"), "62601");
      assert.equal(await readLena("f1040_lena_hart.pdf", "topmostSubform[0].Page2[0].f2_40[0]"), "3097");
      assert.equal(await readLena("f1040sc_lena_hart.pdf", "topmostSubform[0].Page1[0].f1_51[0]"), "84200");
      assert.equal(await readLena("f1040s1_lena_hart.pdf", "topmostSubform[0].Page1[0].f1_07[0]"), "84200");
      assert.equal(await readLena("f1040s1_lena_hart.pdf", "topmostSubform[0].Page2[0].f2_30[0]"), "5949");
      assert.equal(await readLena("f1040sse_lena_hart.pdf", "topmostSubform[0].Page1[0].f1_21[0]"), "11897");
      assert.equal(await readLena("f1040s2_lena_hart.pdf", "form1[0].Page1[0].f1_15[0]"), "11897");
      assert.equal(await readLena("f1040s2_lena_hart.pdf", "form1[0].Page2[0].f2_20[0]"), "11897");
    } finally {
      fs.rmSync(seaDir, { recursive: true, force: true });
      fs.rmSync(lenaDir, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Drake tax access is granted by email only and leaves every other column alone", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "finteam-tax-grant-"));
  const database = new DatabaseSync(path.join(dir, "tax.sqlite"));
  const lines = [];
  const original = console.log;
  console.log = (...args) => { lines.push(args.join(" ")); };
  try {
    database.exec(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY,
        email TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL,
        tax_access INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      )
    `);
    database.prepare(
      "INSERT INTO users (id, email, password_hash, role, tax_access, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(4, "  DGens@thefinteam.com ", "hash-stay", "admin", 0, "2026-01-01T00:00:00.000Z");
    database.prepare(
      "INSERT INTO users (id, email, password_hash, role, tax_access, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(6, "demo@purplehat.fun", "demo-hash", "client", 0, "2026-01-01T00:00:00.000Z");
    assert.equal(grantDrakeTaxAccess(database), 1);
    assert.deepEqual(lines, ["tax_access granted to dgens@thefinteam.com"]);
    const drake = database.prepare("SELECT * FROM users WHERE id = 4").get();
    assert.equal(drake.tax_access, 1);
    assert.equal(drake.role, "admin");
    assert.equal(drake.password_hash, "hash-stay");
    assert.equal(drake.updated_at, "2026-01-01T00:00:00.000Z");
    const demo = database.prepare("SELECT tax_access, role, password_hash FROM users WHERE id = 6").get();
    assert.equal(demo.tax_access, 0);
    assert.equal(demo.role, "client");
    assert.equal(demo.password_hash, "demo-hash");
    assert.equal(grantDrakeTaxAccess(database), 0);
    assert.equal(lines.length, 1);
    assert.equal(database.prepare("SELECT tax_access FROM users WHERE id = 4").get().tax_access, 1);
  } finally {
    console.log = original;
    database.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
