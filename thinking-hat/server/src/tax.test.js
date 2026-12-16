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
  loadTaxForActor,
  rebuildReminder,
  saveEmailDraft,
  seedTaxDemoOn,
  sendEmailDraft,
  setFormSignoff,
  setItemReview,
  setItemStatus,
  setItemTicked,
} from "./taxDemo.js";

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
    assert.equal(database.prepare("SELECT COUNT(*) AS n FROM tax_items").get().n, 28);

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
    assert.equal(pnl.status, "Received");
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

    const early = setItemReview(database, { actor: admin, itemId: pnl.id, slot: "mone", ticked: true, stamp: "2027-01-18T09:00" });
    assert.equal(early.status, 400);
    const ben = setItemReview(database, { actor: admin, itemId: pnl.id, slot: "ben", ticked: true, stamp: "2027-01-18T09:00" });
    assert.equal(ben.engagement.existing.items.find((item) => item.id === pnl.id).review.done, 1);
    const drake = setItemReview(database, { actor: admin, itemId: pnl.id, slot: "drake", ticked: true, stamp: "2027-01-18T09:05" });
    assert.equal(drake.status, 400);
    const mone = setItemReview(database, { actor: admin, itemId: pnl.id, slot: "mone", ticked: true, stamp: "2027-01-18T09:10" });
    assert.equal(mone.engagement.existing.items.find((item) => item.id === pnl.id).review.done, 2);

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
