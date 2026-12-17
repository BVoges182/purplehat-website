// Dummy FinTeam Tax documents, computation, forms, and emails for Purple Hat Demo LLC.
// Figures are the ones in the 16 DEC 2026 build prompt, which came from the sheet.
// A figure that was not in that prompt is the word "Dummy", not a made-up number.

export const ITEM_STATUSES = ["Not started", "Collecting", "Waiting on client", "Received", "Completed", "Not applicable"];
export const FILING_STATUSES = ["Not started", "Collecting", "Waiting on client", "Waiting on W-9s", "Filed", "Not applicable"];
export const REVIEWERS = [
  { key: "ben", label: "Ben" },
  { key: "mone", label: "Moné" },
  { key: "drake", label: "Drake" },
];

const DOC_BY_SHEET = {
  1: "pnl",
  2: "balance-sheet",
  3: "cash-flow",
  4: "ageing",
  5: "contacts",
  6: "fixed-assets",
  7: "loan",
  8: "sales-tax",
  9: "payroll",
  10: "returns-2025",
  11: "engagement-letter",
  12: "bank-statement",
  13: "lender-statement",
  14: "stock-count",
  16: "form-1099k",
};

const MEMBER_SHEETS = new Set([22, 23, 24, 25, 26, 27]);

export function docKeyForSheet(sheetNo) {
  return DOC_BY_SHEET[sheetNo] || "";
}

export function reminderGroupForSheet(sheetNo) {
  return MEMBER_SHEETS.has(sheetNo) ? "member" : "business";
}

export function money(value) {
  if (value === null || value === undefined || value === "") return "";
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  const text = Math.abs(Math.round(number)).toLocaleString("en-US");
  return number < 0 ? `(${text})` : text;
}

export function automaticItemStatus(row, asOf, reminderSent) {
  if (row.ticked) return "Received";
  if (row.source_kind === "existing") return "Collecting";
  const reminded = reminderSent && Number(row.remind_include) !== 0;
  if ((row.due_on && row.due_on < asOf) || reminded) return "Waiting on client";
  if (!row.due_on) return "Not started";
  return "Collecting";
}

export function filingToneFor(status) {
  if (status === "Filed") return "filed";
  if (status === "Waiting on client" || status === "Waiting on W-9s") return "waiting";
  return "collecting";
}

function row(label, values, extra = {}) {
  return { label, values, ...extra };
}

function note(text, tone = "") {
  return { type: "note", text, tone };
}

function table(columns, rows) {
  return { type: "table", columns, rows };
}

function prose(paragraphs) {
  return { type: "prose", paragraphs };
}

function doc(key, title, parts, extra = {}) {
  return {
    key,
    title,
    subtitle: extra.subtitle || "Purple Hat Demo LLC - tax year 2026",
    banner: "Dummy document",
    marks: extra.marks || [],
    parts,
  };
}

const LOAN_ROWS = [
  ["31 DEC 2025", 55913, 1231, 396, 835, 55078, 10493],
  ["31 JAN 2026", 55078, 1231, 390, 841, 54237, 10567],
  ["28 FEB 2026", 54237, 1231, 384, 847, 53390, 10642],
  ["31 MAR 2026", 53390, 1231, 378, 853, 52537, 10717],
  ["30 APR 2026", 52537, 1231, 372, 859, 51678, 10793],
  ["31 MAY 2026", 51678, 1231, 366, 865, 50813, 10870],
  ["30 JUN 2026", 50813, 1231, 360, 871, 49942, 10947],
  ["31 JUL 2026", 49942, 1231, 354, 877, 49065, 11024],
  ["31 AUG 2026", 49065, 1231, 348, 883, 48182, 11102],
  ["30 SEP 2026", 48182, 1231, 341, 890, 47292, 11181],
  ["31 OCT 2026", 47292, 1231, 335, 896, 46396, 11260],
  ["30 NOV 2026", 46396, 1231, 329, 902, 45494, 11340],
  ["31 DEC 2026", 45494, 1231, 322, 909, 44585, 11420],
];

function loanTable(fromIndex) {
  return table(
    ["Month end", "Opening", "Payment", "Interest", "Principal", "Closing", "Due in next 12 months"],
    LOAN_ROWS.slice(fromIndex).map((line) => row(line[0], line.slice(1).map(money))),
  );
}

const SALES_TAX_ROWS = [
  ["Jan 2026", 36360, 509, -1004, 509],
  ["Feb 2026", 38380, 537, -509, 537],
  ["Mar 2026", 42420, 594, -537, 594],
  ["Apr 2026", 46460, 650, -594, 650],
  ["May 2026", 49490, 693, -650, 693],
  ["Jun 2026", 50500, 707, -693, 707],
  ["Jul 2026", 51500, 721, -707, 721],
  ["Aug 2026", 56500, 791, -721, 791],
  ["Sep 2026", 62500, 875, -791, 875],
  ["Oct 2026", 74600, 1044, -875, 1044],
  ["Nov 2026", 98700, 1382, -1044, 1382],
  ["Dec 2026", 86700, 1214, -1382, 1214],
];

export function taxComputation() {
  return {
    banner: "Preliminary - draft for review",
    entity: "Purple Hat Demo LLC",
    year: 2026,
    company: {
      title: "Company - Purple Hat Demo LLC, Form 1065",
      rows: [
        row("Book net income", [money(14791)]),
        row("Add: book depreciation", [money(6000)]),
        row("Less: tax depreciation - 100% bonus on 2026 additions", [money(-6000)]),
        row("Less: tax depreciation on 2025 additions", ["-"], { note: "Fully deducted in 2025 under 100% bonus - confirm on the 2025 return" }),
        row("Other book-tax differences", ["-"]),
        row("Ordinary business income (1065 line 23)", [money(14791)], { total: true }),
        row("Guaranteed payments to members", ["-"]),
        row("Federal income tax at entity level", ["-"], { note: "Pass-through. Form 1065 is an information return" }),
        row("Florida corporate income tax", ["-"], { note: "Not required. No corporate members" }),
      ],
      allocation: table(
        ["", "John Doe", "Betty Doe", "Total"],
        [
          row("K-1 allocation, 50/50", [money(7396), money(7395), money(14791)], { total: true }),
          row("Self-employment earnings (K-1 box 14)", [money(7396), money(7395), ""]),
          row("Cash distributions (K-1 box 19)", [money(11000), money(11000), money(22000)]),
          row("Qualified business income", [money(7396), money(7395), ""]),
          row("Capital, beginning", [money(78368), money(78367), money(156735)]),
          row("Capital, ending", [money(74763), money(74763), money(149526)], { total: true }),
        ],
      ),
      allocationNote: "Ending capital is the sheet total and ties to members' equity of 149,526. The $1 in the 50/50 income split sits inside that total.",
      otherTaxes: table(
        ["Other business taxes FY2026", "Amount"],
        [
          row("Florida sales tax collected", [money(9717)]),
          row("Florida sales tax remitted", [money(-9507)]),
          row("Sales tax payable at 31 DEC 2026", [money(1214)], { total: true }),
          row("Employer social security and Medicare", [money(7378)]),
          row("FUTA", [money(126)]),
          row("Florida reemployment tax", [money(566)]),
          row("Tangible personal property tax (estimate)", [money(100)]),
          row("Sunbiz annual report fee", [money(139)]),
        ],
      ),
    },
    individuals: {
      title: "Individuals - Form 1040 (Single, assumed)",
      columns: ["", "John Doe", "Betty Doe"],
      rows: [
        row("Business income from K-1", [money(7396), money(7395)]),
        row("Wages", ["-", money(48000)], { placeholder: "Placeholder - awaiting document" }),
        row("Taxable interest", [money(1250), "-"], { placeholder: "Placeholder - awaiting document" }),
        row("Net earnings from self-employment (x 92.35%)", [money(6830), money(6829)]),
        row("Self-employment tax (15.3%)", [money(1045), money(1045)]),
        row("Deduction for half of self-employment tax", [money(523), money(523)]),
        row("Adjusted gross income", [money(8123), money(54872)], { total: true }),
        row("Standard deduction", [money(16100), money(16100)]),
        row("QBI deduction", ["-", money(1374)]),
        row("Taxable income", ["-", money(37398)], { total: true }),
        row("Income tax", ["-", money(4240)]),
        row("Self-employment tax", [money(1045), money(1045)]),
        row("Total federal tax", [money(1045), money(5285)], { total: true, note: "Total both 6,330" }),
        row("Federal tax withheld", ["-", money(4200)]),
        row("2026 estimated tax payments", [money(2000), money(2000)], { placeholder: "Placeholder - awaiting document" }),
        row("Balance due / (refund)", [money(-955), money(-915)], { total: true, note: "Total both (1,870)" }),
      ],
      note: "Florida has no personal income tax, so there is no Florida personal return. Wages, interest, and the estimated payments are placeholders until the W-2, Form 1099-INT, and estimate records arrive.",
    },
  };
}

function formLines(lines) {
  return lines.map((line) => row(line[0], line.slice(1).map((value) => (typeof value === "number" ? money(value) : value))));
}

export function taxForms() {
  const shared = "Purple Hat Demo LLC";
  const due1065 = "2027-03-15";
  const due1040 = "2027-04-15";
  const duePayroll = "2027-02-01";
  return [
    form("1065", "Form 1065", shared, due1065, "draft", formLines([
      ["Gross receipts (net revenue)", 694110],
      ["Ordinary business income, line 23", 14791],
      ["Guaranteed payments", "-"],
    ])),
    form("k1-john", "Schedule K-1 - John Doe", "John Doe", due1065, "draft", formLines([
      ["Ordinary business income", 7396],
      ["Self-employment earnings, box 14", 7396],
      ["Distributions, box 19", 11000],
      ["Capital, beginning", 78368],
      ["Capital, ending", 74763],
    ])),
    form("k1-betty", "Schedule K-1 - Betty Doe", "Betty Doe", due1065, "draft", formLines([
      ["Ordinary business income", 7395],
      ["Self-employment earnings, box 14", 7395],
      ["Distributions, box 19", 11000],
      ["Capital, beginning", 78367],
      ["Capital, ending", 74763],
    ])),
    form("b1", "Schedule B-1", shared, due1065, "draft", [], {
      note: "Attached because each member owns 50% of profit, loss, and capital.",
    }),
    form("fl-f1065", "Florida F-1065", shared, due1065, "draft", [], {
      note: "The official Florida blank could not be downloaded, so this form is not generated.",
    }),
    form("sch-b", "Schedule B", shared, due1065, "draft", formLines([
      ["Gross receipts", 694110],
      ["Cost of goods sold", 454030],
    ])),
    form("sch-k", "Schedule K", shared, due1065, "draft", formLines([
      ["Ordinary business income", 14791],
      ["Distributions", 22000],
    ])),
    form("sch-l", "Schedule L", shared, due1065, "draft", [
      row("Cash", [money(132586), money(102007)]),
      row("Accounts receivable", [money(10000), money(12500)]),
      row("Inventory", [money(42000), money(54000)]),
      row("Total assets", [money(220586), money(204507)], { total: true }),
      row("Total liabilities", [money(63851), money(54981)], { total: true }),
      row("Total members' equity", [money(156735), money(149526)], { total: true }),
    ], { columns: ["", "31 DEC 2025", "31 DEC 2026"] }),
    form("m1", "Schedule M-1", shared, due1065, "draft", formLines([
      ["Book net income", 14791],
      ["Book depreciation", 6000],
      ["Tax depreciation, 100% bonus on 2026 additions", -6000],
      ["Income per return", 14791],
    ])),
    form("m2", "Schedule M-2", shared, due1065, "draft", formLines([
      ["Balance at 1 JAN 2026", 156735],
      ["Ordinary income", 14791],
      ["Distributions", -22000],
      ["Balance at 31 DEC 2026", 149526],
    ])),
    form("1125a", "Form 1125-A", shared, due1065, "draft", formLines([
      ["Inventory at 1 JAN 2026", 42000],
      ["Product purchases", 309600],
      ["Inventory at 31 DEC 2026", 54000],
    ]), { note: "The stock count ties to closing inventory of 54,000. Profit and loss cost of goods sold is 454,030 and also includes fulfilment, payment fees, and packaging." }),
    form("4562", "Form 4562", shared, due1065, "draft", formLines([
      ["2026 additions", 6000],
      ["Bonus depreciation, 100%", 6000],
      ["Book depreciation", 6000],
    ])),
    form("8879pe", "Form 8879-PE", shared, due1065, "signature", formLines([
      ["Ordinary business income", 14791],
      ["E-file signature", "Not signed"],
    ]), { note: "John Doe and Betty Doe sign before the return is e-filed. Nothing is filed from this screen." }),
    form("1040-john", "Form 1040 - John Doe", "John Doe", due1040, "draft", formLines([
      ["Business income from K-1", 7396],
      ["Taxable interest", "1,250"],
      ["Adjusted gross income", 8123],
      ["Taxable income", "-"],
      ["Total federal tax", 1045],
      ["Balance due / (refund)", -955],
    ]), { note: "Interest and estimated payments are Placeholder - awaiting document." }),
    form("1040-betty", "Form 1040 - Betty Doe", "Betty Doe", due1040, "draft", formLines([
      ["Wages", "48,000"],
      ["Business income from K-1", 7395],
      ["Adjusted gross income", 54872],
      ["Taxable income", 37398],
      ["Total federal tax", 5285],
      ["Balance due / (refund)", -915],
    ]), { note: "Wages are Placeholder - awaiting document." }),
    form("sch-1", "Schedule 1", "John Doe and Betty Doe", due1040, "draft", [
      row("Business income", [money(7396), money(7395)]),
    ], { columns: ["", "John Doe", "Betty Doe"] }),
    form("sch-2", "Schedule 2", "John Doe and Betty Doe", due1040, "draft", [
      row("Self-employment tax", [money(1045), money(1045)]),
    ], { columns: ["", "John Doe", "Betty Doe"] }),
    form("sch-e", "Schedule E, Part II", "John Doe and Betty Doe", due1040, "draft", [
      row("Partnership income", [money(7396), money(7395)]),
    ], { columns: ["", "John Doe", "Betty Doe"] }),
    form("sch-se", "Schedule SE", "John Doe and Betty Doe", due1040, "draft", [
      row("Net earnings", [money(6830), money(6829)]),
      row("Self-employment tax", [money(1045), money(1045)]),
    ], { columns: ["", "John Doe", "Betty Doe"] }),
    form("8995", "Form 8995", "John Doe and Betty Doe", due1040, "draft", [
      row("Qualified business income", [money(7396), money(7395)]),
      row("QBI deduction", ["-", money(1374)]),
    ], { columns: ["", "John Doe", "Betty Doe"] }),
    form("8879-john", "Form 8879 - John Doe", "John Doe", due1040, "signature", formLines([
      ["Adjusted gross income", 8123],
      ["E-file signature", "Not signed"],
    ])),
    form("8879-betty", "Form 8879 - Betty Doe", "Betty Doe", due1040, "signature", formLines([
      ["Adjusted gross income", 54872],
      ["E-file signature", "Not signed"],
    ])),
    form("1040es-q4", "Form 1040-ES - 2026 Q4", "John Doe and Betty Doe", "2027-01-15", "draft", [
      row("Estimated payment recorded", [money(2000), money(2000)], { placeholder: "Placeholder - awaiting document" }),
    ], { columns: ["", "John Doe", "Betty Doe"], note: "The voucher date is the usual Q4 date. The amount is a placeholder." }),
    form("1040es-2027", "Form 1040-ES - 2027", "John Doe and Betty Doe", "2027-04-15", "draft", [
      row("First 2027 voucher", ["Dummy", "Dummy"], { dummy: true }),
    ], { columns: ["", "John Doe", "Betty Doe"], note: "The 2027 voucher amount is not in the sheet, so it is marked Dummy." }),
    form("941-q4", "Form 941 Q4", shared, duePayroll, "draft", formLines([
      ["Gross wages, October to December", 29540],
      ["Employer social security and Medicare, full year", 7378],
    ]), { note: "October to December wages are 9,104 + 10,218 + 10,218 from the monthly payroll list." }),
    form("940", "Form 940", shared, duePayroll, "draft", formLines([
      ["FUTA", 126],
      ["Gross wages FY2026", 96450],
    ])),
    form("w2", "Forms W-2", shared, duePayroll, "waiting", formLines([
      ["Gross wages FY2026, firm total", 96450],
      ["Employee lines", "Waiting on employee details"],
    ]), { waiting: "Waiting on the payroll register and employee details." }),
    form("w3", "Form W-3", shared, duePayroll, "waiting", formLines([
      ["Gross wages FY2026", 96450],
    ]), { waiting: "Waiting on employee details." }),
    form("1099nec", "Form 1099-NEC", shared, duePayroll, "waiting", [], { waiting: "Waiting on W-9s from the contractor and landlord." }),
    form("1099misc", "Form 1099-MISC", shared, duePayroll, "waiting", [], { waiting: "Waiting on W-9s from the contractor and landlord." }),
    form("dr15", "Florida DR-15", shared, "2027-01-20", "filed", formLines([
      ["December net revenue", 86700],
      ["December sales tax collected", 1214],
      ["December sales tax remitted", -1382],
      ["Payable at 31 DEC 2026", 1214],
    ]), { note: "The December return was filed on 15 JAN 2027." }),
    form("rt6", "Florida RT-6", shared, duePayroll, "draft", formLines([
      ["Florida reemployment tax FY2026", 566],
      ["Gross wages FY2026", 96450],
    ])),
    form("dr405", "Florida DR-405", shared, "2027-04-01", "waiting", formLines([
      ["Property and equipment, cost at 31 DEC 2026", 42000],
      ["Tangible personal property tax (estimate)", 100],
    ]), { waiting: "Waiting on the last DR-405 or property appraiser waiver notice." }),
    form("sunbiz", "Florida LLC annual report (Sunbiz)", shared, "2027-05-01", "draft", formLines([
      ["Annual report fee", 139],
      ["Members", "John Doe and Betty Doe, 50/50"],
    ])),
  ];
}

function form(key, name, who, dueOn, state, lines, extra = {}) {
  const labels = {
    draft: "Filled - draft",
    waiting: "Waiting on documents",
    signature: "Needs signature",
    filed: "Filed",
  };
  return {
    key,
    name,
    year: 2026,
    who,
    dueOn,
    state,
    status: labels[state] || "Filled - draft",
    waiting: extra.waiting || "",
    note: extra.note || "",
    columns: extra.columns || ["Line", "Amount"],
    lines,
    mark: "Dummy - draft",
  };
}

export function taxFormsFor(clientKey) {
  if (clientKey === "seabreeze") return seaForms();
  if (clientKey === "lena-hart") return lenaForms();
  if (clientKey === "purple-hat") return taxForms();
  return [];
}

function seaForms() {
  const who = "Seabreeze Marine Services Inc.";
  const due = "2027-03-15";
  const shared = { note: "Filled from the Per Grok column. Schedules B, K, L, M-1, and M-2 are pages of Form 1120-S." };
  return [
    form("1120s", "Form 1120-S", who, due, "draft", [], shared),
    form("k1-carlos", "Schedule K-1 - Carlos Reyes", "Carlos Reyes", due, "draft", []),
    form("sch-b", "Schedule B", who, due, "draft", []),
    form("sch-k", "Schedule K", who, due, "draft", []),
    form("sch-l", "Schedule L", who, due, "draft", []),
    form("m1", "Schedule M-1", who, due, "draft", []),
    form("m2", "Schedule M-2", who, due, "draft", []),
    form("fl-f1120", "Florida F-1120", who, "2027-05-01", "draft", [], {
      note: "The official Florida blank could not be downloaded, so this form is not generated.",
    }),
  ];
}

function lenaForms() {
  const who = "Lena Hart";
  const due = "2027-04-15";
  return [
    form("1040", "Form 1040", who, due, "draft", []),
    form("sch-c", "Schedule C", "Lena Hart Consulting", due, "draft", []),
    form("sch-se", "Schedule SE", who, due, "draft", []),
    form("sch-1", "Schedule 1", who, due, "draft", []),
    form("sch-2", "Schedule 2", who, due, "draft", []),
  ];
}

export function taxDocuments() {
  return {
    pnl: doc("pnl", "Profit and loss FY2026", [
      table(["", "FY2026", "FY2025"], [
        row("Online product sales", [money(688000), ""]),
        row("Shipping income", [money(34350), ""]),
        row("Returns and refunds", [money(-28240), ""]),
        row("Total net revenue", [money(694110), money(553480)], { total: true }),
        row("Product purchases", [money(309600), ""]),
        row("Fulfilment and courier", [money(103150), ""]),
        row("Payment processing fees", [money(27520), ""]),
        row("Packaging", [money(13760), ""]),
        row("Total cost of goods sold", [money(454030), ""], { total: true }),
        row("Gross profit", [money(240080), money(191800)], { total: true }),
        row("Marketing and advertising", [money(66200), ""]),
        row("Software and platform fees", [money(11250), ""]),
        row("Wages (gross)", [money(96450), ""]),
        row("Payroll taxes (employer)", [money(8070), ""]),
        row("Warehouse rent", [money(26400), ""]),
        row("Insurance", [money(1800), ""]),
        row("Office and administration", [money(4840), ""]),
        row("Depreciation", [money(6000), ""]),
        row("Total operating expenses", [money(221010), ""], { total: true }),
        row("Operating income", [money(19070), money(10789)], { total: true }),
        row("Interest expense - term loan", [money(4279), money(2464)]),
        row("Net income before income tax", [money(14791), ""], { total: true }),
        row("Income tax expense", ["-", ""], { note: "Nil. Partnership, taxed on the members' returns" }),
        row("Net income", [money(14791), money(8325)], { total: true }),
      ]),
      note("Revenue is shown net of Florida sales tax. Sales tax collected is a liability (sales tax payable), not income. FY2025 is shown only on the totals that are in the sheet. Source: QuickBooks."),
    ], { subtitle: "QuickBooks - year to date" }),
    "balance-sheet": doc("balance-sheet", "Balance sheet", [
      table(["", "31 DEC 2025", "31 DEC 2026"], [
        row("Website and software", [money(15000), money(18000)]),
        row("Warehouse equipment", [money(21000), money(24000)]),
        row("Accumulated depreciation", ["-", money(-6000)]),
        row("Property and equipment, net", [money(36000), money(36000)], { total: true }),
        row("Cash", [money(132586), money(102007)]),
        row("Accounts receivable", [money(10000), money(12500)]),
        row("Inventory", [money(42000), money(54000)]),
        row("Total current assets", [money(184586), money(168507)], { total: true }),
        row("Total assets", [money(220586), money(204507)], { total: true }),
        row("Accounts payable", [money(7200), money(8400)]),
        row("Sales tax payable", [money(1004), money(1214)]),
        row("Payroll taxes payable", [money(569), money(782)]),
        row("Term loan - current portion", [money(10493), money(11420)]),
        row("Total current liabilities", [money(19266), money(21816)], { total: true }),
        row("Term loan - non-current portion", [money(44585), money(33165)]),
        row("Total liabilities", [money(63851), money(54981)], { total: true }),
        row("Member capital", [money(10000), money(10000)]),
        row("Retained earnings", [money(146735), money(146735)]),
        row("Net income (year to date)", [money(8325), money(14791)]),
        row("Member drawings", [money(-18000), money(-18000)]),
        row("Member tax distributions", [money(-4000), money(-4000)]),
        row("Total members' equity", [money(156735), money(149526)], { total: true }),
        row("Total liabilities and equity", [money(220586), money(204507)], { total: true }),
      ]),
      note("FY2026 opening retained earnings of 146,735 = FY2025 retained earnings 160,410 + FY2025 net income 8,325 - drawings 18,000 - tax distributions 4,000. The FY2025 equity total of 156,735 is member capital plus retained earnings. Source: QuickBooks."),
    ]),
    "cash-flow": doc("cash-flow", "Cash flow FY2026", [
      table(["", "Year to date"], [
        row("Receipts from customers (incl. sales tax collected)", [money(701327)]),
        row("Payments to suppliers and employees", [money(-671770)]),
        row("Employer payroll taxes paid", [money(-7857)]),
        row("Sales tax remitted to Florida DOR", [money(-9507)]),
        row("Interest paid - term loan", [money(-4279)]),
        row("Net cash from operating activities", [money(7914)], { total: true }),
        row("Payment for property and equipment", [money(-6000)]),
        row("Net cash used in investing activities", [money(-6000)], { total: true }),
        row("Term loan proceeds", ["-"]),
        row("Term loan principal repaid", [money(-10493)]),
        row("Member drawings", [money(-18000)]),
        row("Member tax distributions", [money(-4000)]),
        row("Net cash from financing activities", [money(-32493)], { total: true }),
        row("Net change in cash", [money(-30579)], { total: true }),
        row("Cash, beginning of period", [money(132586)]),
        row("Cash, end of period", [money(102007)], { total: true }),
      ]),
      note("Source: QuickBooks."),
    ]),
    ageing: doc("ageing", "AR and AP ageing at 31 DEC 2026", [
      table(["Contact", "Current", "30 days", "60 days", "90 days", "Total"], [
        row("Northwind Buyers", [money(4200), money(800), money(0), money(0), money(5000)]),
        row("Harbour & Co", [money(2600), money(400), money(0), money(0), money(3000)]),
        row("Lumen Retail", [money(1800), money(300), money(200), money(0), money(2300)]),
        row("Maple Street Shop", [money(1100), money(0), money(0), money(0), money(1100)]),
        row("Kite & Parcel", [money(900), money(200), money(0), money(0), money(1100)]),
        row("Accounts receivable", [money(10600), money(1700), money(200), money(0), money(12500)], { total: true }),
        row("Summit Supplies", [money(3100), money(600), money(0), money(0), money(3700)]),
        row("Bright Courier", [money(1800), money(200), money(0), money(0), money(2000)]),
        row("Packright Ltd", [money(700), money(100), money(0), money(0), money(800)]),
        row("Adstream Media", [money(900), money(200), money(0), money(0), money(1100)]),
        row("Stripe Fees", [money(600), money(200), money(0), money(0), money(800)]),
        row("Accounts payable", [money(7100), money(1300), money(0), money(0), money(8400)], { total: true }),
      ]),
      note("Accounts receivable of 12,500 and accounts payable of 8,400 tie to the balance sheet. Source: QuickBooks."),
    ]),
    contacts: doc("contacts", "Income and expenses by contact FY2026", [
      table(["Contact", "Year to date"], [
        row("Northwind Buyers", [money(114048)]),
        row("Harbour & Co", [money(92664)]),
        row("Lumen Retail", [money(78408)]),
        row("Maple Street Shop", [money(71280)]),
        row("Kite & Parcel", [money(64152)]),
        row("Orchard Online", [money(64152)]),
        row("Sable Goods", [money(57024)]),
        row("Field & Form", [money(57024)]),
        row("Copper Lane", [money(57024)]),
        row("Westmill Collective", [money(57024)]),
        row("Summit Supplies", [money(-197253)]),
        row("Loom Wholesale", [money(-120897)]),
        row("Bright Courier", [money(-74130)]),
        row("Parcel North", [money(-31770)]),
        row("Packright Ltd", [money(-14140)]),
        row("Stripe Fees", [money(-28280)]),
        row("Adstream Media", [money(-41340)]),
        row("Pineclick Ads", [money(-27560)]),
        row("Nimbus Software", [money(-11380)]),
        row("Harbour Wages", [money(-113700)]),
        row("Unit 4 Rent", [money(-26400)]),
        row("Oak Insurance", [money(-1800)]),
        row("Paperclip Admin", [money(-5080)]),
        row("IRS - employer social security, Medicare and FUTA", [money(-7504)]),
        row("Florida Department of Revenue - reemployment tax", [money(-566)]),
        row("Gulf Coast Bank - loan interest", [money(-4279)]),
      ]),
      note("Balance sheet only, not in the profit and loss: Florida Department of Revenue sales tax remitted 9,507. Gulf Coast Bank loan principal repaid 10,493."),
      note("Flagged for review. Some contact rows do not tie exactly to the profit and loss. Harbour Wages is 113,700 against wages plus employer taxes of 104,520.", "flag"),
    ], { subtitle: "QuickBooks - year to date" }),
    "fixed-assets": doc("fixed-assets", "Fixed asset additions", [
      table(["", "Website and software", "Warehouse equipment", "Total"], [
        row("Cost at 1 JAN 2026", [money(15000), money(21000), money(36000)]),
        row("Accumulated depreciation at 1 JAN 2026", [money(0), money(0), money(0)]),
        row("Additions, JUN 2026", [money(3000), money(3000), money(6000)]),
        row("Cost at 31 DEC 2026", [money(18000), money(24000), money(42000)], { total: true }),
        row("Accumulated depreciation at 31 DEC 2026", ["", "", money(-6000)]),
        row("Net book value at 31 DEC 2026", ["", "", money(36000)], { total: true }),
      ]),
      note("The cash-flow payment for property and equipment is 6,000 in JUN 2026. Tax: 100% bonus depreciation on the 2026 additions of 6,000. Book depreciation FY2026 is 6,000."),
      note("Flagged for review. Assets bought in MAR 2025 (website and software 15,000) and JUN 2025 (warehouse equipment 21,000) show no book depreciation in FY2025.", "flag"),
      note("The individual purchase invoices are not in the sheet. Invoice detail is not shown. If a single invoice is added later, label it Dummy."),
    ]),
    loan: doc("loan", "Term loan schedule - Gulf Coast Bank", [
      prose([
        "Gulf Coast Bank, a fictitious lender. Term loan of 60,000 drawn on 30 JUN 2025. Interest 8.5% fixed. Term 60 months. Monthly payment 1,231.",
      ]),
      loanTable(0),
      note("FY2026 interest 4,279. Principal repaid 10,493. Closing balance 44,585 = current 11,420 + non-current 33,165 on the balance sheet."),
    ]),
    "sales-tax": doc("sales-tax", "Sales tax collected and remitted FY2026", [
      table(["Month", "Net revenue", "Collected", "Remitted to Florida DOR", "Payable closing"], SALES_TAX_ROWS.map((line) => row(line[0], line.slice(1).map(money))).concat([
        row("FY2026", [money(694110), money(9717), money(-9507), money(1214)], { total: true }),
      ])),
      note("Florida share of taxable sales 20%. Florida rate 7.0% (6% state + 1% Miami-Dade). Opening payable on 1 JAN 2026 was 1,004. The December DR-15 is due 20 JAN 2027. Source: QuickBooks tax schedules."),
    ]),
    payroll: doc("payroll", "Payroll totals and employer taxes FY2026", [
      table(["", "Amount"], [
        row("Gross wages (3 employees, assumed)", [money(96450)], { total: true }),
        row("Employer social security and Medicare (7.7%)", [money(7378)]),
        row("FUTA (0.6%)", [money(126)]),
        row("Florida reemployment tax (2.7%)", [money(566)]),
        row("Total employer payroll taxes", [money(8070)], { total: true }),
        row("Employer payroll taxes paid", [money(-7857)]),
        row("Payroll taxes payable at 31 DEC 2026", [money(782)], { total: true }),
      ]),
      table(["Month", "Gross wages"], [
        ["Jan", 6129], ["Feb", 6219], ["Mar", 6490], ["Apr", 6808], ["May", 7153], ["Jun", 7357],
        ["Jul", 8546], ["Aug", 9104], ["Sep", 9104], ["Oct", 9104], ["Nov", 10218], ["Dec", 10218],
      ].map((line) => row(`${line[0]} 2026`, [money(line[1])])).concat([
        row("FY2026", [money(96450)], { total: true }),
      ])),
      note("Payable of 782 = opening payroll taxes payable 569 + employer taxes 8,070 - paid 7,857. Employee-level detail is not in the sheet. A split by employee would be marked Dummy, so it is not shown. Source: QuickBooks."),
    ]),
    "returns-2025": doc("returns-2025", "2025 returns", [
      prose([
        "Dummy - prior-year return. The 2025 returns themselves are not in the sheet. The partnership totals below are the FY2025 figures that are in the sheet. The 50/50 split and the personal return lines are Dummy.",
      ]),
      table(["2025 Form 1065", "Amount"], [
        row("Total net revenue", [money(553480)]),
        row("Net income", [money(8325)]),
        row("Members' equity at 31 DEC 2025", [money(156735)]),
      ]),
      table(["2025 Schedule K-1", "John Doe", "Betty Doe"], [
        row("Ordinary income, 50/50", ["Dummy 4,163", "Dummy 4,162"], { dummy: true }),
        row("Capital at 1 JAN 2026, from the sheet", [money(78368), money(78367)]),
      ]),
      note("Personal income, wages, and tax on the 2025 Forms 1040 for John Doe and Betty Doe are not in the sheet. Those lines are Dummy and no amount is shown."),
    ], { marks: ["Dummy - prior-year return"] }),
    "engagement-letter": doc("engagement-letter", "Engagement letter - 2026 tax preparation", [
      prose([
        "Dummy - for demo only.",
        "FinTeam",
        "powered by FinTeam",
        "[FinTeam address]",
        "[FinTeam phone]",
        "[FinTeam email]",
        "4 JAN 2027",
        "John Doe and Betty Doe, Members",
        "Purple Hat Demo LLC",
        "750 Jefferson Ave",
        "Miami Beach, FL 33139",
        "Engagement letter - 2026 tax preparation",
        "This letter is between FinTeam and Purple Hat Demo LLC. It sets out the terms for the 2026 tax work.",
        "Scope of services. We will prepare the 2026 Form 1065 and two Schedules K-1, the two Forms 1040, the payroll year-end forms (Form 941 for the fourth quarter, Form 940, and Forms W-2 and W-3), Forms 1099-NEC and 1099-MISC, and the Florida DR-15, RT-6, DR-405, and the Sunbiz annual report.",
        "Services not included. This engagement does not include an audit or a review, bookkeeping, tax notices, amended returns, or tax planning, unless we agree that in writing.",
        "Our responsibilities. We will prepare the returns from the information you provide. We do not audit that information and we do not verify it.",
        "Your responsibilities. Please give us complete and accurate information by the agreed dates. Business items are due by 1 FEB 2027. Personal items are due by 15 MAR 2027. Share Social Security numbers and bank details only through the FinTeam Tax page, never by email.",
        "Timing, deadlines, and extensions. An extension gives more time to file. It does not give more time to pay. If information arrives late, we may need to file on extension.",
        "Fees and billing. [Fee - to be confirmed].",
        "Records and confidentiality. We keep our working papers for the period our records policy requires. Please keep your own copies of what you send us.",
        "Electronic filing and signatures. The members sign Form 8879-PE and Form 8879 before we e-file. We do not file until those forms are signed.",
        "Ending the engagement. Either of us can end this engagement in writing. We will return papers that belong to you. Our working papers stay with us.",
        "Acceptance. Please sign and return this letter.",
        "For FinTeam: [Name], [Title], [Date].",
        "For the client: John Doe, Member. Signed 6 JAN 2027. Dummy signature.",
        "For the client: Betty Doe, Member. Signed 6 JAN 2027. Dummy signature.",
      ]),
    ], { subtitle: "FinTeam - powered by FinTeam", marks: ["Dummy - for demo only"] }),
    "bank-statement": doc("bank-statement", "Bank statement at 31 DEC 2026", [
      prose([
        "[Bank name]. Account ****[account]. The bank name and the account number are not in the sheet.",
      ]),
      table(["", "Amount"], [
        row("Opening balance, 1 DEC 2026", [money(89646)]),
        row("Receipts from customers", [money(89614)]),
        row("Payments to suppliers and employees", [money(-72358)]),
        row("Employer payroll taxes paid", [money(-782)]),
        row("Sales tax remitted", [money(-1382)]),
        row("Interest paid", [money(-322)]),
        row("Loan principal repaid", [money(-909)]),
        row("Member drawings", [money(-1500)]),
        row("Net change", [money(12361)], { total: true }),
        row("Closing balance, 31 DEC 2026", [money(102007)], { total: true }),
      ]),
      note("These are the December cash totals from the books. A split into single transactions is not in the sheet. Any such split would be marked Dummy, so it is not shown. The closing balance ties to cash on the balance sheet."),
    ]),
    "lender-statement": doc("lender-statement", "Lender year-end loan statement", [
      prose([
        "Gulf Coast Bank (fictitious). Term loan, 8.5% fixed, 60 months, drawn 30 JUN 2025.",
      ]),
      table(["", "Amount"], [
        row("Balance at 1 JAN 2026", [money(55078)]),
        row("Payments in 2026, 12 x 1,231", [money(14772)]),
        row("Interest paid in 2026", [money(4279)]),
        row("Principal paid in 2026", [money(10493)]),
        row("Balance at 31 DEC 2026", [money(44585)], { total: true }),
        row("Of which due within 12 months", [money(11420)]),
      ]),
      loanTable(1),
    ]),
    "stock-count": doc("stock-count", "Stock count at 31 DEC 2026", [
      table(["", "Amount"], [
        row("Inventory per the count", [money(54000)], { total: true }),
      ]),
      note("The total of 54,000 is the inventory on the balance sheet. A split by product is not in the sheet. Any product lines would be marked Dummy, so they are not shown."),
    ]),
    "form-1099k": doc("form-1099k", "Form 1099-K from Stripe", [
      table(["", ""], [
        row("Filer", ["Stripe"]),
        row("Payee", ["Purple Hat Demo LLC"]),
        row("Tax year", ["2026"]),
        row("Gross amount", ["Dummy"], { dummy: true }),
      ]),
      note("The gross amount is not in the sheet, so it is marked Dummy."),
    ], { marks: ["Dummy"] }),
    "form-8879pe": doc("form-8879pe", "Form 8879-PE", [
      table(["", ""], [
        row("Entity", ["Purple Hat Demo LLC"]),
        row("Form", ["1065"]),
        row("Tax year", ["2026"]),
        row("Ordinary business income", [money(14791)]),
        row("Signature", ["Not signed"]),
      ]),
      note("Dummy - draft. The members sign before e-filing. Nothing is filed from this screen."),
    ], { marks: ["Dummy - draft"] }),
    k1s: doc("k1s", "Schedules K-1 - 2026", [
      table(["", "John Doe", "Betty Doe"], [
        row("Ordinary business income", [money(7396), money(7395)]),
        row("Self-employment earnings", [money(7396), money(7395)]),
        row("Distributions", [money(11000), money(11000)]),
        row("Capital, ending", [money(74763), money(74763)], { total: true }),
      ]),
      note("Dummy - draft. These are the preliminary K-1 figures. Nothing has been filed."),
    ], { marks: ["Dummy - draft"] }),
  };
}

export function documentByKey(key) {
  return taxDocuments()[key] || null;
}

const REMINDER_NAMES = {
  13: "Lender year-end loan statement",
  15: "Invoices for 2026 asset purchases",
  17: "W-9s for contractors and landlord",
  18: "Employee details and payroll register",
  19: "Florida DOR account numbers and filed DR-15 / RT-6 confirmations",
  20: "Sales shipped to other states, by state",
  21: "Changes in ownership or capital contributions",
  22: "Member personal details: SSN, address, filing status, and dependents",
  23: "W-2s",
  24: "1099-INT, 1099-DIV, 1099-B, and other income",
  25: "2026 estimated tax payments",
  26: "Health insurance forms (1095), retirement, and HSA contributions",
  27: "Bank details for refunds or payments",
  28: "Last DR-405 or property appraiser waiver notice",
};

export function reminderLabel(sheetNo, fallback) {
  return REMINDER_NAMES[sheetNo] || fallback;
}

export function buildReminderBody({ items, portalLine, asOfLabel }) {
  const outstanding = items
    .filter((item) => item.sourceKind === "request" && !item.ticked && item.remindInclude !== false)
    .map((item) => ({
      group: reminderGroupForSheet(item.sheetNo),
      label: reminderLabel(item.sheetNo, item.name),
      due: item.dueLabel || "the date on your Tax tab",
      overdue: Boolean(item.overdue),
    }));
  const writeGroup = (title, group) => {
    const rows = outstanding.filter((item) => item.group === group);
    if (!rows.length) return `${title}\nNone selected.`;
    return `${title}\n${rows.map((item) => `- ${item.label}. Needed by ${item.due}${item.overdue ? " (overdue)" : ""}.`).join("\n")}`;
  };
  return [
    "Hello John and Betty,",
    "",
    "Situation",
    `We are preparing the 2026 tax returns for Purple Hat Demo LLC. As at ${asOfLabel} we have part of what we need, and some items are still open.`,
    "",
    "Task",
    "Please send the items still outstanding. They are listed below, with the date each one is needed.",
    "",
    writeGroup("Business items", "business"),
    "",
    writeGroup("Member items", "member"),
    "",
    "Action",
    `Sign in and open the Tax tab. Upload each item there. ${portalLine} Business items are needed by 1 FEB 2027, except the W-9s and the payroll register, which were due on 8 JAN 2027. Personal items are needed by 15 MAR 2027. Please share Social Security numbers and bank details only through that page, never by email.`,
    "",
    "Result",
    "When these are in, we can finish the payroll forms and keep the partnership return moving toward the March filing date.",
    "",
    "Kind regards,",
  ].join("\n");
}

function email(key, row) {
  return {
    key,
    sentOn: row.sentOn,
    direction: row.direction,
    status: row.status,
    fromName: row.fromName,
    toName: row.toName,
    subject: row.subject,
    body: row.body,
    attachments: row.attachments || [],
  };
}

const FINTEAM = "FinTeam";
const CLIENTS = "John Doe and Betty Doe";

function letter(paragraphs) {
  return [...paragraphs, "", "Kind regards,"].join("\n");
}

export function seedEmails() {
  return [
    email("info-request", {
      sentOn: "2027-01-04",
      direction: "Sent",
      status: "sent",
      fromName: FINTEAM,
      toName: CLIENTS,
      subject: "Your 2026 tax returns - information we need",
      attachments: [{ docKey: "engagement-letter", name: "Engagement letter" }],
      body: letter([
        "Hello John and Betty,",
        "",
        "Situation",
        "We have started the 2026 tax returns for Purple Hat Demo LLC. The financial statements already in our file were pulled from QuickBooks.",
        "",
        "Task",
        "We need the signed engagement letter, and then the rest of the items on your Tax tab.",
        "",
        "Action",
        "The engagement letter is attached. Please sign it and upload it on the Tax tab after you sign in. Please do not send Social Security numbers or bank details by email.",
        "",
        "Result",
        "Once the letter is signed, we will work through the rest of the checklist with you.",
      ]),
    }),
    email("engagement-returned", {
      sentOn: "2027-01-06",
      direction: "Received",
      status: "sent",
      fromName: CLIENTS,
      toName: FINTEAM,
      subject: "Signed engagement letter",
      attachments: [{ docKey: "engagement-letter", name: "Signed engagement letter" }],
      body: letter([
        "Hello,",
        "",
        "We have signed the engagement letter. It is uploaded on the Tax tab. This reply is a dummy.",
      ]),
    }),
    email("form-1099k", {
      sentOn: "2027-01-15",
      direction: "Received",
      status: "sent",
      fromName: CLIENTS,
      toName: FINTEAM,
      subject: "Form 1099-K uploaded",
      attachments: [{ docKey: "form-1099k", name: "Form 1099-K" }],
      body: letter([
        "Hello,",
        "",
        "The Form 1099-K from Stripe is uploaded on the Tax tab. This reply is a dummy.",
      ]),
    }),
    email("thank-you", {
      sentOn: "2027-01-18",
      direction: "Sent",
      status: "sent",
      fromName: FINTEAM,
      toName: CLIENTS,
      subject: "Your 2026 tax returns - thank you, a few items to go",
      body: letter([
        "Hello John and Betty,",
        "",
        "Situation",
        "Thank you. We now have the signed engagement letter, the Form 1099-K from Stripe, the bank statement at 31 DEC 2026, and the stock count. The statements in our file came from QuickBooks.",
        "",
        "Task",
        "A few items are still outstanding. The W-9s and the payroll register were due on 8 JAN 2027.",
        "",
        "Action",
        "Please upload what is left on the Tax tab. Business items are needed by 1 FEB 2027. Personal items are needed by 15 MAR 2027.",
        "",
        "Result",
        "That keeps the January payroll forms and the partnership return on track.",
      ]),
    }),
    email("bank-and-stock", {
      sentOn: "2027-01-18",
      direction: "Received",
      status: "sent",
      fromName: CLIENTS,
      toName: FINTEAM,
      subject: "Bank statement and stock count uploaded",
      attachments: [
        { docKey: "bank-statement", name: "Bank statement 31 DEC 2026" },
        { docKey: "stock-count", name: "Stock count" },
      ],
      body: letter([
        "Hello,",
        "",
        "The bank statement at 31 DEC 2026 and the stock count are uploaded on the Tax tab. This reply is a dummy.",
      ]),
    }),
    email("one-item", {
      sentOn: "2027-02-02",
      direction: "Sent",
      status: "draft",
      fromName: FINTEAM,
      toName: CLIENTS,
      subject: "Your 2026 tax returns - one item outstanding",
      body: letter([
        "Hello John and Betty,",
        "",
        "Situation",
        "This is a later-stage draft. It has not been sent.",
        "",
        "Task",
        "One item would still be outstanding at this date.",
        "",
        "Action",
        "Upload that item on the Tax tab.",
        "",
        "Result",
        "We can then close the information list.",
      ]),
    }),
    email("preparing", {
      sentOn: "2027-02-10",
      direction: "Sent",
      status: "draft",
      fromName: FINTEAM,
      toName: CLIENTS,
      subject: "Your 2026 tax returns - now being prepared",
      body: letter([
        "Hello John and Betty,",
        "",
        "Situation",
        "This is a later-stage draft. It has not been sent.",
        "",
        "Task",
        "The return would be in preparation.",
        "",
        "Action",
        "No action is needed unless we write with a question.",
        "",
        "Result",
        "We will tell you when it is ready for review.",
      ]),
    }),
    email("in-review", {
      sentOn: "2027-02-17",
      direction: "Sent",
      status: "draft",
      fromName: FINTEAM,
      toName: CLIENTS,
      subject: "Your 2026 tax returns - in review, two quick questions",
      body: letter([
        "Hello John and Betty,",
        "",
        "Situation",
        "This is a later-stage draft. It has not been sent.",
        "",
        "Task",
        "The return would be in review, with two questions still to ask.",
        "",
        "Action",
        "Reply on the Tax tab when we send the questions.",
        "",
        "Result",
        "Your answers let us finish the review.",
      ]),
    }),
    email("ready-to-sign", {
      sentOn: "2027-03-01",
      direction: "Sent",
      status: "draft",
      fromName: FINTEAM,
      toName: CLIENTS,
      subject: "Your 2026 tax returns - ready to sign",
      attachments: [{ docKey: "form-8879pe", name: "Form 8879-PE" }],
      body: letter([
        "Hello John and Betty,",
        "",
        "Situation",
        "This is a later-stage draft. It has not been sent.",
        "",
        "Task",
        "The return would be ready for signature.",
        "",
        "Action",
        "Sign Form 8879-PE on the Tax tab. The draft form is attached.",
        "",
        "Result",
        "We e-file only after both members have signed.",
      ]),
    }),
    email("has-been-filed", {
      sentOn: "2027-03-08",
      direction: "Sent",
      status: "draft",
      fromName: FINTEAM,
      toName: CLIENTS,
      subject: "Your 2026 tax returns - has been filed",
      attachments: [{ docKey: "k1s", name: "Schedules K-1" }],
      body: letter([
        "Hello John and Betty,",
        "",
        "Situation",
        "This is a later-stage draft. It has not been sent. Nothing has been filed.",
        "",
        "Task",
        "This note would confirm the filing.",
        "",
        "Action",
        "Keep the K-1s with your records. The draft K-1s are attached.",
        "",
        "Result",
        "The engagement for this return would then be complete.",
      ]),
    }),
  ];
}

export const REMINDER_KEY = "batch-reminder";
