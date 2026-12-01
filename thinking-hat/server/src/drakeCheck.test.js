import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import {
  bucketAging,
  bucketCoverage,
  bucketDebt,
  bucketDrawings,
  bucketFixed,
  bucketMargin,
  bucketRunway,
  bucketTrend,
  coverageRatio,
  debtRatio,
  drawingsRatio,
  figuresFromPacks,
  fixedShare,
  marginChange,
  optionPoints,
  proposeAnswers,
  ratioSummary,
  roundTo,
  runwayMonths,
  scoreAnswers,
  stressBucket,
  stressTest,
  trailingMargin,
} from "../../client/src/drakeCheckMath.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const serverEntry = path.join(repoRoot, "thinking-hat", "server", "src", "index.js");
const adminPassword = `A${randomBytes(18).toString("base64url")}`;
const demoPassword = `D${randomBytes(18).toString("base64url")}`;
const drakePassword = `K${randomBytes(18).toString("base64url")}`;
const otherPassword = `O${randomBytes(18).toString("base64url")}`;

function line(label, values, kind = "line") {
  return { kind, label, values };
}

function demoPacks() {
  const balance = {
    title: "Balance sheet",
    columns: ["31 Dec 2026", "30 Nov 2026", "31 Oct 2026"],
    rows: [
      line("Cash", [71970, 58210, 59160]),
      line("Accounts receivable", [12500, 14200, 10800]),
      line("Inventory", [54000, 61000, 52000]),
      line("Total current assets", [138470, 133410, 121960], "total"),
      line("Property and equipment, net", [36000, 36000, 36000], "total"),
      line("Total assets", [174470, 169410, 157960], "total"),
      line("Accounts payable", [8400, 9600, 7200]),
      line("Sales tax payable", [1800, 1800, 1800]),
      line("Total current liabilities", [10200, 11400, 9000], "total"),
      line("Long-term liabilities", [0, 0, 0]),
      line("Total liabilities", [10200, 11400, 9000], "total"),
      line("Net income", [19070, -16500, -15000]),
      line("Member drawings", [-18000, -16500, -15000], "total"),
    ],
  };
  const profit = {
    title: "Profit and loss",
    columns: ["Dec 2026", "Nov 2026", "Oct 2026", "Year to date"],
    rows: [
      line("Net revenue", [null, null, null, null], "heading"),
      line("Online product sales", [86000, 98000, 74000, 707000]),
      line("Total net revenue", [86700, 98700, 74600, 712800], "total"),
      line("Total cost of goods sold", [56760, 64680, 48840, 466470], "total"),
      line("Wages", [11000, 11000, 9800, 113700]),
      line("Software and platform fees", [990, 990, 990, 11380]),
      line("Warehouse rent", [2200, 2200, 2200, 26400]),
      line("Insurance", [450, 0, 0, 1800]),
      line("Office and administration", [540, 680, 510, 5080]),
      line("Total operating expenses", [22180, 23470, 20700, 227260], "total"),
      line("Net income", [7760, 10550, 5060, 19070], "total"),
    ],
  };
  const quarterly = {
    title: "Profit and loss quarterly",
    columns: ["Q4", "Q3", "Q2", "Q1"],
    rows: [
      line("Total net revenue", [260000, 170500, 155400, 126900], "total"),
      line("Net income (loss)", [23370, 1690, -1000, -4990], "total"),
    ],
  };
  const aging = {
    title: "Aged Receivable Summary",
    presentation: "aging",
    columns: ["Current", "30 days", "60 days", "90 days", "Total"],
    rows: [
      line("Northwind Buyers", [4200, 800, 0, 0, 5000]),
      line("Total", [10600, 1700, 200, 0, 12500], "total"),
    ],
  };
  const july = {
    title: "Balance sheet",
    columns: ["31 Jul 2026", "30 Jun 2026", "31 May 2026"],
    rows: [line("Cash", [68190, 67410, 69580])],
  };
  return [
    { month: "2026-12", sections: [balance, profit, quarterly, aging], entityName: "PurpleHat Demo, LLC", origin: "user" },
    { month: "2026-07", sections: [july], entityName: "PurpleHat Demo, LLC", origin: "user" },
  ];
}

test("Demo LLC control totals land in the documented buckets", () => {
  const figures = figuresFromPacks(demoPacks());
  assert.equal(figures.cash, 71970);
  assert.equal(figures.accountsReceivable, 12500);
  assert.equal(figures.inventory, 54000);
  assert.equal(figures.accountsPayable, 8400);
  assert.equal(figures.otherCurrentLiabilities, 1800);
  assert.equal(figures.loansPayable, 0);
  assert.equal(figures.creditCards, 0);
  assert.equal(figures.totalAssets, 174470);
  assert.equal(figures.drawings, 18000);
  assert.equal(figures.profitForDrawings, 19070);
  assert.equal(figures.monthlyRevenue, 86700);
  assert.equal(figures.cogs, 56760);
  assert.equal(figures.opex, 22180);
  assert.equal(figures.trailingRevenue, 430500);
  assert.equal(figures.trailingProfit, 25060);
  assert.equal(figures.arOver90, 0);
  assert.equal(figures.arThirtyToSixty, 1900);
  assert.equal(figures.cashAtPrior, 67410);
  assert.equal(figures.industry, "");

  assert.equal(roundTo(coverageRatio(figures), 1), 13.6);
  assert.equal(bucketCoverage(coverageRatio(figures)), "3 times or more");
  assert.equal(roundTo(debtRatio(figures) * 100, 1), 5.8);
  assert.equal(bucketDebt(debtRatio(figures)), "Under 15%");
  assert.equal(roundTo(fixedShare(figures) * 100, 1), 19.2);
  assert.equal(bucketFixed(fixedShare(figures)), "15% to 30%");
  const stress = stressTest(figures);
  assert.equal(Math.round(stress.modelledProfit), 1772);
  assert.equal(stressBucket(figures), "Still profitable, but thin");
  assert.equal(roundTo(trailingMargin(figures) * 100, 1), 5.8);
  assert.equal(bucketMargin(trailingMargin(figures)), "5% to 10%");
  const change = marginChange(figures);
  assert.equal(roundTo(change.points, 1), 8);
  assert.equal(bucketTrend(change), "Up meaningfully");
  assert.equal(roundTo(runwayMonths(figures.cash, figures.cogs + figures.opex), 1), 0.9);
  assert.equal(bucketRunway(runwayMonths(figures.cash, figures.cogs + figures.opex)), "1 month or less");
  assert.equal(bucketAging(0), "None, or customers pay upfront");
  assert.equal(roundTo(drawingsRatio(figures) * 100, 1), 94.4);
  assert.equal(bucketDrawings(figures), "About equal to profit");

  const ratios = ratioSummary(figures);
  assert.equal(ratios.coverage.display, "13.6×");
  assert.equal(ratios.debtToAssets.display, "5.8%");
  assert.equal(ratios.fixedShare.display, "19.2%");
  assert.equal(ratios.stressProfit.display, "$1,772");
  assert.equal(ratios.trailingMargin.display, "5.8%");
  assert.equal(ratios.marginChange.display, "+8.0 pts");
  assert.equal(ratios.runway.display, "0.9 months");
  assert.equal(ratios.runway.opexMonths, 3.2);
  assert.equal(ratios.arOver90.display, "0.0%");
  assert.equal(ratios.drawingsVsProfit.display, "94.4%");
  assert.equal(ratios.arOver90.value, 0);

  const proposed = proposeAnswers(figures);
  assert.equal(proposed.q1, undefined);
  assert.equal(Object.keys(proposed).length, 10);
  assert.equal(proposed.q2.choice, "3 times or more");
  assert.equal(proposed.q4.choice, "No debt");
  assert.equal(proposed.q6.choice, "Still profitable, but thin");
  assert.equal(proposed.q12.choice, "None, or customers pay upfront");
  assert.equal(proposed.q7, undefined);
  assert.match(figures.notes.join(" "), /1,900/);
  assert.match(figures.notes.join(" "), /not counted as more than 90 days/i);
});

test("scoring is deterministic and skips Not sure and question 1", () => {
  const answers = {
    q1: "E-Commerce / Online Retail",
    q2: "3 times or more",
    q3: "Not sure",
    q4: "No debt",
    q5: "15% to 30%",
    q13: "Funded with borrowing or new owner money",
    q14: "Not sure",
  };
  const first = scoreAnswers(answers);
  const second = scoreAnswers(answers);
  assert.deepEqual(first, second);
  const financial = first.areas.find((area) => area.id === "financial");
  assert.equal(financial.answered, 2);
  assert.equal(financial.score, 100);
  const cash = first.areas.find((area) => area.id === "cash");
  assert.equal(cash.score, optionPoints(["Well below profit, we kept most of it", "Below profit, and cash still grew", "About equal to profit", "Above profit, and cash went down", "Funded with borrowing or new owner money"])["Funded with borrowing or new owner money"]);
  assert.equal(cash.score, 20);
  const withoutQ1 = scoreAnswers({ ...answers, q1: "Restaurants / Food Service" });
  assert.equal(withoutQ1.overall, first.overall);
  const accounting = first.areas.find((area) => area.id === "accounting");
  assert.equal(accounting.score, null);
});

function freePort(start) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", () => {
      if (start > 9400) reject(new Error("No free port for the Drake Check test."));
      else resolve(freePort(start + 1));
    });
    server.listen(start, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function redact(text) {
  return String(text)
    .split(adminPassword).join("[redacted]")
    .split(demoPassword).join("[redacted]")
    .split(drakePassword).join("[redacted]")
    .split(otherPassword).join("[redacted]");
}

function startServer(port, dataDir) {
  const child = spawn(process.execPath, [serverEntry], {
    cwd: path.join(repoRoot, "thinking-hat"),
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(port),
      DATA_DIR: dataDir,
      JWT_SECRET: "drake-check-route-test-secret",
      ADMIN_PASSWORD: adminPassword,
      ADMIN_EMAIL: "probe@example.com",
      DEMO_PASSWORD: demoPassword,
      DEMO_AUTO_RESET: "",
      CHROME_PATH: "",
      PUPPETEER_EXECUTABLE_PATH: "",
      TRADER_WARMUP: "0",
      BASIC_AUTH_PASSWORD: "",
      PURPLEHAT_STAGING: "",
      THINKING_HAT_NO_LISTEN: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  child.stdout.on("data", (chunk) => {
    log = `${log}${chunk}`.slice(-4000);
  });
  child.stderr.on("data", (chunk) => {
    log = `${log}${chunk}`.slice(-4000);
  });
  return { child, log: () => redact(log) };
}

function fetchWithTimeout(url, options = {}, ms = 4000) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(ms) });
}

async function waitHealth(port, child) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (child.exitCode != null) return false;
    try {
      const response = await fetchWithTimeout(`http://127.0.0.1:${port}/api/health`, {}, 1500);
      if (response.status === 200) return true;
    } catch {
      // The process is still opening its port.
    }
    await sleep(250);
  }
  return false;
}

function stop(child) {
  if (!child || child.exitCode != null) return Promise.resolve();
  child.kill();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (process.platform === "win32" && child.pid) {
        spawn("taskkill", ["/F", "/T", "/PID", String(child.pid)], { stdio: "ignore" });
      } else {
        child.kill("SIGKILL");
      }
      setTimeout(resolve, 300);
    }, 4000);
    child.once("exit", () => {
      clearTimeout(timer);
      setTimeout(resolve, 200);
    });
  });
}

function openDb(dataDir) {
  return new DatabaseSync(path.join(dataDir, "data", "thinking-hat.sqlite"));
}

function hashRows(database) {
  return database.prepare("SELECT email, password_hash FROM users ORDER BY email").all().map((row) => ({
    email: row.email,
    digest: createHash("sha256").update(row.password_hash).digest("hex"),
  }));
}

function sameHashes(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

async function login(port, email, password) {
  const response = await fetchWithTimeout(`http://127.0.0.1:${port}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const body = await response.json().catch(() => ({}));
  return {
    status: response.status,
    token: body.token || "",
    id: body.user?.id,
    drake: body.user?.drakeCheckEnabled,
  };
}

async function waitPublishedAnnual(port) {
  const fixture = path.join(repoRoot, "thinking-hat", "server", "src", "fixtures", "PurpleHatDemo_Audited_FS_FY2026.xlsx");
  if (!fs.existsSync(fixture)) return;
  let signedIn;
  try {
    signedIn = await login(port, "demo@purplehat.fun", demoPassword);
  } catch {
    return;
  }
  if (signedIn.status !== 200) return;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetchWithTimeout(`http://127.0.0.1:${port}/api/me/annual-statements`, {
        headers: { Authorization: `Bearer ${signedIn.token}` },
      });
      if (response.status === 200) {
        const body = await response.json();
        if ((body.years || []).some((year) => year.yearEnd === "2026-12-31")) return;
      }
    } catch {
      // The workbook publish is still running.
    }
    await sleep(250);
  }
}

test("the flag, copy, and Drake Check routes stay off the password hash", { timeout: 120000 }, async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ph-drake-"));
  const port = await freePort(8971);
  let server = startServer(port, dataDir);
  try {
    assert.equal(await waitHealth(port, server.child), true, server.log());
    await waitPublishedAnnual(port);
    await stop(server.child);
    const database = openDb(dataDir);
    const columns = database.prepare("PRAGMA table_info(users)").all().map((column) => column.name);
    assert.equal(columns.includes("drake_check_enabled"), true);
    assert.equal(columns.includes("password_hash"), true);
    const now = new Date().toISOString();
    database.prepare(
      `INSERT INTO users (email, password_hash, name, business_name, phone, role, status, created_at, updated_at)
       VALUES (?, ?, 'Drake Gens', 'FinTeam Business Consulting', '', 'client', 'active', ?, ?)`,
    ).run("dgens@thefinteam.com", bcrypt.hashSync(drakePassword, 10), now, now);
    database.prepare(
      `INSERT INTO users (email, password_hash, name, business_name, phone, role, status, created_at, updated_at)
       VALUES (?, ?, 'Other Client', 'Other Co', '', 'client', 'active', ?, ?)`,
    ).run("other@example.com", bcrypt.hashSync(otherPassword, 10), now, now);
    const demo = database.prepare("SELECT id FROM users WHERE lower(trim(email)) = 'demo@purplehat.fun'").get();
    assert.ok(demo);
    const content = JSON.stringify({ sections: demoPacks()[0].sections });
    database.prepare(
      `INSERT INTO management_reports (user_id, month, title, period_label, entity_name, content_json, created_at)
       VALUES (?, '2026-12', 'December marker', 'December 2026', 'PurpleHat Demo, LLC', ?, ?)`,
    ).run(demo.id, content, now);
    database.prepare(
      `INSERT INTO management_reports (user_id, month, title, period_label, entity_name, content_json, created_at)
       VALUES (?, '2026-11', 'keep-me', 'November 2026', 'FinTeam', ?, ?)`,
    ).run(
      database.prepare("SELECT id FROM users WHERE email = 'dgens@thefinteam.com'").get().id,
      JSON.stringify({ sections: [] }),
      now,
    );
    const demoAnnualBefore = database.prepare(
      "SELECT id, content_json, status FROM annual_statements WHERE user_id = ? ORDER BY id",
    ).all(demo.id).map((row) => ({ id: row.id, content_json: row.content_json, status: row.status }));
    const seeded = hashRows(database);
    database.close();

    server = startServer(port, dataDir);
    assert.equal(await waitHealth(port, server.child), true, server.log());
    await stop(server.child);
    const after = openDb(dataDir);
    assert.equal(sameHashes(seeded, hashRows(after)), true, "a password hash changed");
    const flags = after.prepare("SELECT email, drake_check_enabled FROM users ORDER BY email").all();
    assert.deepEqual(
      flags.filter((row) => Number(row.drake_check_enabled) === 1).map((row) => row.email),
      ["dgens@thefinteam.com"],
    );
    assert.equal(flags.find((row) => row.email === "demo@purplehat.fun").drake_check_enabled, 0);
    const drake = after.prepare("SELECT id FROM users WHERE email = 'dgens@thefinteam.com'").get();
    const months = after.prepare("SELECT month, title FROM management_reports WHERE user_id = ? ORDER BY month").all(drake.id)
      .map((row) => ({ month: row.month, title: row.title }));
    assert.deepEqual(months, [
      { month: "2026-11", title: "keep-me" },
      { month: "2026-12", title: "December marker" },
    ]);
    const demoReport = after.prepare(
      "SELECT title, content_json FROM management_reports WHERE user_id = ? AND month = '2026-12'",
    ).get(demo.id);
    assert.equal(demoReport.title, "December marker");
    assert.equal(demoReport.content_json, content);
    const demoAnnualAfter = after.prepare(
      "SELECT id, content_json, status FROM annual_statements WHERE user_id = ? ORDER BY id",
    ).all(demo.id).map((row) => ({ id: row.id, content_json: row.content_json, status: row.status }));
    assert.deepEqual(demoAnnualAfter, demoAnnualBefore);
    after.close();

    server = startServer(port, dataDir);
    assert.equal(await waitHealth(port, server.child), true, server.log());
    const anon = await fetchWithTimeout(`http://127.0.0.1:${port}/api/me/drake-check/prefill`);
    assert.equal(anon.status, 401);
    const drakeLogin = await login(port, "dgens@thefinteam.com", drakePassword);
    assert.equal(drakeLogin.status, 200, "enabled client did not sign in");
    assert.equal(drakeLogin.drake, true);
    const otherLogin = await login(port, "other@example.com", otherPassword);
    assert.equal(otherLogin.status, 200, "other client did not sign in");
    assert.equal(otherLogin.drake, false);
    const adminLogin = await login(port, "probe@example.com", adminPassword);
    assert.equal(adminLogin.status, 200, "admin did not sign in");
    const prefill = await fetchWithTimeout(`http://127.0.0.1:${port}/api/me/drake-check/prefill`, {
      headers: { Authorization: `Bearer ${drakeLogin.token}` },
    });
    assert.equal(prefill.status, 200);
    const prefillBody = await prefill.json();
    assert.equal(prefillBody.figures.cash, 71970);
    assert.equal(prefillBody.figures.arOver90, 0);
    assert.equal(prefillBody.proposed.q12.choice, "None, or customers pay upfront");
    assert.equal(prefillBody.proposed.q1, undefined);
    assert.equal(prefillBody.proposedCount, 10);
    const reportPdf = fs.readFileSync(path.join(
      repoRoot,
      "thinking-hat",
      "server",
      "src",
      "fixtures",
      "drake-check",
      "thinking-hat-management-report-dec-2026.pdf",
    ));
    const uploadForm = new FormData();
    uploadForm.append(
      "files",
      new Blob([reportPdf], { type: "application/pdf" }),
      "thinking-hat-management-report-dec-2026.pdf",
    );
    const uploaded = await fetchWithTimeout(`http://127.0.0.1:${port}/api/me/drake-check/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${drakeLogin.token}` },
      body: uploadForm,
    }, 60000);
    assert.equal(uploaded.status, 200);
    const uploadedBody = await uploaded.json();
    assert.equal(uploadedBody.files[0].detected, "management_report_pdf");
    assert.equal(uploadedBody.entity, "PurpleHat Demo, LLC");
    assert.equal(uploadedBody.periodLabel, "Dec 2026");
    assert.equal(uploadedBody.proposedCount, 10);
    assert.equal(uploadedBody.proposals.q1, undefined);
    assert.deepEqual(Object.keys(uploadedBody.proposals), ["q2", "q3", "q4", "q5", "q6", "q8", "q9", "q11", "q12", "q13"]);
    assert.deepEqual(uploadedBody.remainingQuestions, [1, 7, 10, 14, 15, 16, 17, 18]);
    assert.equal(uploadedBody.figures.cash, 71970);
    assert.equal(uploadedBody.figures.monthlyRevenue, 86700);
    assert.equal(uploadedBody.figures.arOver90, 0);
    assert.equal(uploadedBody.figures.trailingRevenue, 712800);
    assert.equal(uploadedBody.figures.trailingProfit, 19070);
    assert.equal(uploadedBody.proposals.q2.choice, "3 times or more");
    assert.equal(uploadedBody.proposals.q4.choice, "No debt");
    assert.equal(uploadedBody.proposals.q8.choice, "0% to 5%");
    assert.equal(uploadedBody.proposals.q9.choice, "Up meaningfully");
    assert.equal(uploadedBody.warnings.length, 0);
    const hiddenUpload = await fetchWithTimeout(`http://127.0.0.1:${port}/api/me/drake-check/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${otherLogin.token}` },
    });
    assert.equal(hiddenUpload.status, 404);
    const hidden = await fetchWithTimeout(`http://127.0.0.1:${port}/api/me/drake-check/prefill`, {
      headers: { Authorization: `Bearer ${otherLogin.token}` },
    });
    assert.equal(hidden.status, 404);
    const adminHidden = await fetchWithTimeout(`http://127.0.0.1:${port}/api/me/drake-check/prefill`, {
      headers: { Authorization: `Bearer ${adminLogin.token}` },
    });
    assert.equal(adminHidden.status, 404);
    const toggled = await fetchWithTimeout(`http://127.0.0.1:${port}/api/admin/users/${otherLogin.id}/drake-check`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${adminLogin.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: true, password: "not-used" }),
    });
    assert.equal(toggled.status, 200);
    const toggledBody = await toggled.json();
    assert.equal(toggledBody.user.drakeCheckEnabled, true);
    assert.equal("password" in toggledBody.user, false);
    const turnedOff = await fetchWithTimeout(`http://127.0.0.1:${port}/api/admin/users/${drakeLogin.id}/drake-check`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${adminLogin.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: false }),
    });
    assert.equal(turnedOff.status, 200);
    const turnedOffBody = await turnedOff.json();
    assert.equal(turnedOffBody.user.drakeCheckEnabled, false);
    await stop(server.child);
    const toggleDb = openDb(dataDir);
    const hashesAfterToggle = hashRows(toggleDb);
    toggleDb.close();
    assert.equal(sameHashes(seeded, hashesAfterToggle), true, "the admin route changed a password hash");

    server = startServer(port, dataDir);
    assert.equal(await waitHealth(port, server.child), true, server.log());
    await stop(server.child);
    const finalDb = openDb(dataDir);
    assert.equal(sameHashes(seeded, hashRows(finalDb)), true, "a later startup changed a password hash");
    const drakeFlag = finalDb.prepare("SELECT drake_check_enabled FROM users WHERE email = 'dgens@thefinteam.com'").get();
    assert.equal(drakeFlag.drake_check_enabled, 0);
    const otherFlag = finalDb.prepare("SELECT drake_check_enabled FROM users WHERE email = 'other@example.com'").get();
    assert.equal(otherFlag.drake_check_enabled, 1);
    const columnCount = finalDb.prepare("PRAGMA table_info(users)").all().filter((column) => column.name === "drake_check_enabled").length;
    assert.equal(columnCount, 1);
    finalDb.close();
  } finally {
    await stop(server.child);
    for (let attempt = 0; attempt < 8; attempt += 1) {
      try {
        fs.rmSync(dataDir, { recursive: true, force: true });
        break;
      } catch {
        await sleep(250);
      }
    }
  }
});
