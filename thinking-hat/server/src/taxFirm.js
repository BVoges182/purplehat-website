// Firm dashboard data for FinTeam Tax.
// Seabreeze Marine Services Inc. and Lena Hart Consulting are fictitious.
// Any figure that was not in the Purple Hat sheet is marked Dummy.

export const ENTITY_TYPES = ["Partnership", "S corporation", "C corporation", "Sole proprietor", "Nonprofit"];

export const CHECKLIST_CATALOG = [
  {
    key: "1065",
    label: "Form 1065",
    dueOn: "2027-02-01",
    items: [
      "Profit and loss - Dummy",
      "Balance sheet - Dummy",
      "Bank statements at year end - Dummy",
      "Accounts receivable and payable - Dummy",
      "Partner capital rollforward - Dummy",
      "Inventory or stock count - Dummy",
      "Fixed asset invoices - Dummy",
      "Engagement letter - Dummy",
    ],
  },
  {
    key: "k1",
    label: "Schedule K-1",
    dueOn: "2027-02-01",
    items: [
      "Ownership percentages - Dummy",
      "Guaranteed payments and distributions - Dummy",
    ],
  },
  {
    key: "1120",
    label: "Form 1120",
    dueOn: "2027-02-01",
    items: [
      "C corporation profit and loss - Dummy",
      "C corporation balance sheet - Dummy",
      "Dividend and distribution list - Dummy",
      "Estimated tax payments - Dummy",
    ],
  },
  {
    key: "1120s",
    label: "Form 1120-S",
    dueOn: "2027-02-01",
    items: [
      "S corporation profit and loss - Dummy",
      "S corporation balance sheet - Dummy",
      "Shareholder stock and loan basis - Dummy",
      "Accumulated adjustments account - Dummy",
      "Officer compensation - Dummy",
    ],
  },
  {
    key: "1040",
    label: "Form 1040",
    dueOn: "2027-03-15",
    items: [
      "W-2 forms - Dummy",
      "1099 income forms - Dummy",
      "Estimated tax payments - Dummy",
      "Dependents and filing status - Dummy",
      "Bank details for a refund or payment - Dummy",
    ],
  },
  {
    key: "schc",
    label: "Schedule C",
    dueOn: "2027-03-15",
    items: [
      "Business income records - Dummy",
      "Business expense list - Dummy",
      "Vehicle mileage - Dummy",
      "Home office details - Dummy",
    ],
  },
  {
    key: "990",
    label: "Form 990",
    dueOn: "2027-03-15",
    items: [
      "Program service revenue - Dummy",
      "Contributor list - Dummy",
      "Governance answers - Dummy",
    ],
  },
  {
    key: "state",
    label: "State returns",
    tickLabel: "State returns (FL F-1065 where relevant)",
    dueOn: "2027-02-01",
    items: [
      { name: "Florida sales tax returns - Dummy", dueOn: "2027-02-01" },
      { name: "Florida annual report - Dummy", dueOn: "2027-05-01" },
    ],
  },
];

export const PURPLE_REVIEW_DEPTH = {
  1: 3, 2: 3, 3: 2, 4: 2, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 3, 11: 2, 12: 1, 14: 1, 16: 1,
};

export const PURPLE_GROUPS = {
  1: "books", 2: "books", 3: "books", 4: "books", 5: "books", 6: "books", 7: "books", 8: "books", 9: "books", 10: "books",
  11: "firm",
  12: "1065", 13: "1065", 14: "1065", 15: "1065", 16: "1065", 17: "1065", 20: "1065",
  18: "payroll",
  19: "state", 28: "state",
  21: "k1",
  22: "1040", 23: "1040", 24: "1040", 25: "1040", 26: "1040", 27: "1040",
};

const RETURN_CODES = ["1065", "1120", "1120-S", "1040", "990"];

export function returnCodeForFiling(name) {
  const text = String(name || "");
  if (/1120-S/i.test(text)) return "1120-S";
  if (/\bForm 1120\b/i.test(text)) return "1120";
  if (/\b1065\b/.test(text)) return "1065";
  if (/\b1040\b/.test(text)) return "1040";
  if (/\b990\b/.test(text)) return "990";
  return "";
}

export function checklistPreview(keys) {
  const chosen = new Set(keys || []);
  const groups = CHECKLIST_CATALOG.filter((group) => chosen.has(group.key)).map((group) => ({
    key: group.key,
    label: group.label,
    count: group.items.length,
  }));
  return {
    groups,
    total: groups.reduce((sum, group) => sum + group.count, 0),
  };
}

export function templateLines(key) {
  const group = CHECKLIST_CATALOG.find((item) => item.key === key);
  if (!group) return [];
  return group.items.map((item) => {
    if (typeof item === "string") return { name: item, dueOn: group.dueOn, group: key };
    return { name: item.name, dueOn: item.dueOn || group.dueOn, group: key };
  });
}

export function isApplicableRow(row) {
  return !(Number(row.status_manual) && row.status_override === "Not applicable");
}

export function automaticStage(rows) {
  const applicable = rows.filter(isApplicableRow);
  const received = applicable.filter((row) => Number(row.ticked)).length;
  if (!applicable.length) return 1;
  if (!received) return 2;
  if (received < applicable.length) return 3;
  return 5;
}

export function returnBreakdown(filings) {
  const counts = Object.fromEntries(RETURN_CODES.map((code) => [code, 0]));
  for (const filing of filings) {
    const code = filing.return_code || filing.returnCode || "";
    if (counts[code] !== undefined) counts[code] += 1;
  }
  const count = RETURN_CODES.reduce((sum, code) => sum + counts[code], 0);
  const detail = RETURN_CODES.filter((code) => counts[code]).map((code) => `${counts[code]} x ${code}`).join(", ");
  return { count, detail: detail || "None" };
}

function clean(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function normaliseClientInput(body) {
  const legalName = clean(body?.legalName, 160);
  if (!legalName) return { error: "Enter the legal name." };
  const taxYear = Number(body?.taxYear) || 2026;
  if (!Number.isInteger(taxYear) || taxYear < 2000 || taxYear > 2100) return { error: "Enter a tax year." };
  const allowed = new Set(CHECKLIST_CATALOG.map((group) => group.key));
  const returns = Array.isArray(body?.returns)
    ? [...new Set(body.returns.map((key) => String(key)))].filter((key) => allowed.has(key))
    : [];
  const members = (Array.isArray(body?.members) ? body.members : []).map((member) => ({
    name: clean(member?.name, 120),
    role: clean(member?.role, 80),
    share: clean(member?.share, 20),
  })).filter((member) => member.name).slice(0, 12);
  let accountingSystem = clean(body?.accountingSystem, 80) || "QuickBooks";
  if (/xero/i.test(accountingSystem)) accountingSystem = "QuickBooks";
  const entityType = clean(body?.entityType, 80) || "Partnership";
  return {
    value: {
      legalName,
      tradingName: clean(body?.tradingName, 160),
      entityType,
      state: clean(body?.state, 80) || "Florida",
      city: clean(body?.city, 120),
      ein: clean(body?.ein, 40) || "Dummy",
      taxYear,
      contact: clean(body?.contact, 120),
      contactEmail: clean(body?.contactEmail, 160),
      accountingSystem,
      preparer: clean(body?.preparer, 160) || "Ben, Moné, Drake",
      members,
      returns,
    },
  };
}

function line(sheetNo, name, group, depth, received, dueOn) {
  return {
    sheetNo,
    name,
    neededFor: "Dummy",
    sourceKind: group === "books" ? "existing" : "request",
    sourceLabel: group === "books" ? "QuickBooks - Dummy" : "Client - Dummy",
    dueOn: received ? "" : dueOn,
    receivedOn: received ? "2026-12-16" : "",
    ticked: received,
    reviewDepth: received ? depth : 0,
    checklistGroup: group,
    portal: !received,
    portalOrder: received ? 0 : sheetNo,
    shortName: "",
  };
}

function filing(sortOrder, row) {
  return {
    sortOrder,
    startCollecting: "2027-01-04",
    clientInfoDue: "2027-02-01",
    fileBy: row.dueDate,
    status: "Collecting",
    tone: "collecting",
    deadlineDetail: "",
    infoDetail: "",
    returnCode: "",
    ...row,
  };
}

export function extraClients() {
  const seaReceived = [
    ["Profit and loss FY2026 - Dummy", "books", 3],
    ["Balance sheet at 31 DEC 2026 - Dummy", "books", 3],
    ["Cash flow FY2026 - Dummy", "books", 3],
    ["Shareholder basis workpaper - Dummy", "1120s", 3],
    ["Officer wages - Dummy", "1120s", 3],
    ["Payroll summaries - Dummy", "1120s", 3],
    ["Prior-year Form 1120-S - Dummy", "1120s", 3],
    ["Bank statements at 31 DEC 2026 - Dummy", "1120s", 2],
    ["Merchant card deposits - Dummy", "1120s", 2],
    ["Fixed asset additions - Dummy", "1120s", 2],
    ["Signed engagement letter - Dummy", "firm", 1],
    ["Sales tax returns filed in 2026 - Dummy", "state", 1],
    ["Inventory of parts at 31 DEC 2026 - Dummy", "1120s", 0],
    ["Accounts receivable listing - Dummy", "1120s", 0],
    ["Accounts payable listing - Dummy", "1120s", 0],
  ];
  const seaOpen = [
    ["W-9s for subcontractors - Dummy", "1120s", "2027-01-08"],
    ["Repair invoices for December - Dummy", "1120s", "2027-02-01"],
    ["Loan or line of credit statement - Dummy", "1120s", "2027-02-01"],
    ["Shareholder health insurance - Dummy", "1040", "2027-03-15"],
    ["Carlos Reyes estimated tax payments - Dummy", "1040", "2027-03-15"],
    ["Form 1099-NEC drafts - Dummy", "1120s", "2027-02-01"],
    ["Florida F-1120 account details - Dummy", "state", "2027-03-15"],
    ["Changes in shareholders - Dummy", "k1", "2027-02-01"],
    ["Vehicle and tool list - Dummy", "1120s", "2027-02-01"],
    ["Bank details for a refund - Dummy", "1040", "2027-03-15"],
  ];
  const lenaReceived = [
    ["Profit and loss FY2026 - Dummy", "books", 3],
    ["Business income deposits - Dummy", "schc", 3],
    ["Business expense list - Dummy", "schc", 3],
    ["Bank statements - Dummy", "schc", 3],
    ["Prior-year Form 1040 - Dummy", "1040", 3],
    ["1099-NEC forms received - Dummy", "1040", 3],
    ["Health insurance form 1095 - Dummy", "1040", 3],
    ["Retirement contributions - Dummy", "1040", 3],
    ["Signed engagement letter - Dummy", "firm", 3],
    ["Mileage log - Dummy", "schc", 2],
    ["Home office details - Dummy", "schc", 2],
    ["Estimated tax payments - Dummy", "1040", 2],
    ["Quarterly bookkeeping file - Dummy", "books", 2],
    ["Asset purchases - Dummy", "schc", 2],
    ["Accounts receivable - Dummy", "schc", 2],
    ["Software subscriptions list - Dummy", "schc", 1],
    ["Client invoices for December - Dummy", "schc", 1],
  ];
  const lenaOpen = [
    ["W-2 if any - Dummy", "1040", "2027-03-15"],
    ["Dependents and filing status - Dummy", "1040", "2027-03-15"],
    ["Bank details for a refund - Dummy", "1040", "2027-03-15"],
  ];
  return [
    {
      userId: -2,
      clientKey: "seabreeze",
      legalName: "Seabreeze Marine Services Inc.",
      tradingName: "Seabreeze Marine",
      entityType: "S corporation",
      state: "Florida",
      city: "Fort Lauderdale, FL 33301",
      ein: "Dummy",
      description: "S corporation - Florida boat repair",
      shortName: "Seabreeze",
      contact: "Carlos Reyes",
      contactEmail: "carlos.reyes@example.com",
      accountingSystem: "QuickBooks",
      preparer: "Ben, Moné, Drake",
      stage: 4,
      stageManual: 1,
      returns: ["1120s", "k1", "1040", "state"],
      chips: ["1120-S", "K-1", "1040", "FL F-1120"],
      members: [{ name: "Carlos Reyes", role: "Shareholder", share: "100%" }],
      portalName: "Carlos Reyes",
      greetingLead: "Hi Carlos,",
      greetingEmphasis: "here's where your 2026 returns are.",
      lede: "Dummy - we are waiting on a few items before the S corporation return can move on.",
      tiles: {
        nextDate: { date: "2027-02-01", detail: "Please send the subcontractor W-9s - Dummy" },
        businessReturn: { date: "2027-03-15", detail: "Form 1120-S" },
        personalReturns: { date: "2027-04-15", detail: "Carlos Reyes - Form 1040" },
      },
      filings: [
        filing(1, { filing: "Form 1120-S", who: "Seabreeze Marine Services Inc.", clientInfoDue: "2027-02-01", fileBy: "2027-03-08", dueDate: "2027-03-15", returnCode: "1120-S", deadlineDetail: "Form 1120-S", infoDetail: "For Form 1120-S" }),
        filing(2, { filing: "Schedule K-1", who: "Carlos Reyes", dueDate: "2027-03-15", infoDetail: "For Schedule K-1" }),
        filing(3, { filing: "Form 1040", who: "Carlos Reyes", clientInfoDue: "2027-03-15", fileBy: "2027-04-09", dueDate: "2027-04-15", returnCode: "1040", deadlineDetail: "Form 1040", infoDetail: "For Form 1040" }),
        filing(4, { filing: "Florida F-1120", who: "Seabreeze Marine Services Inc.", clientInfoDue: "2027-03-15", fileBy: "2027-04-15", dueDate: "2027-05-01", deadlineDetail: "Florida F-1120" }),
      ],
      items: [
        ...seaReceived.map((row, index) => line(index + 1, row[0], row[1], row[2], true, "")),
        ...seaOpen.map((row, index) => line(index + 16, row[0], row[1], 0, false, row[2])),
      ],
      activities: [
        { sortOrder: 1, title: "Waiting on subcontractor W-9s - Dummy", whenLabel: "Overdue 8 JAN 2027", tone: "now" },
        { sortOrder: 2, title: "Form 1120-S preparation - Dummy", whenLabel: "By 8 MAR 2027", tone: "upcoming" },
      ],
    },
    {
      userId: -3,
      clientKey: "lena-hart",
      legalName: "Lena Hart Consulting",
      tradingName: "Lena Hart Consulting",
      entityType: "Sole proprietor",
      state: "Florida",
      city: "Tampa, FL 33602",
      ein: "Dummy",
      description: "Sole proprietor - Florida consultant",
      shortName: "Lena",
      contact: "Lena Hart",
      contactEmail: "lena.hart@example.com",
      accountingSystem: "QuickBooks",
      preparer: "Ben, Moné, Drake",
      stage: 7,
      stageManual: 1,
      returns: ["1040", "schc"],
      chips: ["1040", "Schedule C", "Schedule SE"],
      members: [{ name: "Lena Hart", role: "Owner", share: "100%" }],
      portalName: "Lena Hart",
      greetingLead: "Hi Lena,",
      greetingEmphasis: "here's where your 2026 return is.",
      lede: "Dummy - the return is in review. A few personal items are still open.",
      tiles: {
        nextDate: { date: "2027-03-15", detail: "A few personal items are still open - Dummy" },
        businessReturn: { date: "2027-04-15", detail: "Schedule C, filed with Form 1040" },
        personalReturns: { date: "2027-04-15", detail: "Form 1040" },
      },
      filings: [
        filing(1, { filing: "Form 1040", who: "Lena Hart", clientInfoDue: "2027-03-15", fileBy: "2027-04-09", dueDate: "2027-04-15", returnCode: "1040", deadlineDetail: "Form 1040", infoDetail: "For Form 1040" }),
        filing(2, { filing: "Schedule C", who: "Lena Hart Consulting", clientInfoDue: "2027-03-15", dueDate: "2027-04-15", infoDetail: "Filed with Form 1040" }),
        filing(3, { filing: "Schedule SE", who: "Lena Hart", clientInfoDue: "2027-03-15", dueDate: "2027-04-15", infoDetail: "Filed with Form 1040" }),
      ],
      items: [
        ...lenaReceived.map((row, index) => line(index + 1, row[0], row[1], row[2], true, "")),
        ...lenaOpen.map((row, index) => line(index + 18, row[0], row[1], 0, false, row[2])),
      ],
      activities: [
        { sortOrder: 1, title: "Return is in review - Dummy", whenLabel: "This week", tone: "now" },
        { sortOrder: 2, title: "Form 1040 file by 9 APR 2027 - Dummy", whenLabel: "By 9 APR 2027", tone: "upcoming" },
      ],
    },
  ];
}
