/**
 * Drake Check Lite formulas, buckets, and scoring.
 * The server score route and the client toggle both use this file.
 *
 * Q6 stress-test thresholds (modelled profit after a 20% sales drop):
 * - Comfortably profitable: modelled profit is above 0 and at least half of
 *   this month's profit. When this month's profit is not positive, that floor
 *   is 10% of monthly revenue.
 * - About breakeven: the absolute modelled profit is within max($500, 1% of
 *   monthly revenue) of zero. Checked before the thin-profit band.
 * - Still profitable, but thin: modelled profit is above 0 and below the
 *   comfortable floor, outside the breakeven band.
 * - A small loss: a loss no deeper than 10% of monthly revenue.
 * - A significant loss: any deeper loss.
 */

export const AUTO_QUESTIONS = ["q2", "q3", "q4", "q5", "q6", "q8", "q9", "q11", "q12", "q13"];
export const REMAINING_QUESTIONS = ["q1", "q7", "q10", "q14", "q15", "q16", "q17", "q18"];

export const QUESTIONS = [
  {
    id: "q1",
    section: "About you",
    number: 1,
    prompt: "Which best describes your business?",
    options: [
      "General Contracting / Construction",
      "Specialty Trade / Plumbing & HVAC",
      "Professional Services / Consulting",
      "Digital Marketing / Advertising Agency",
      "Non-Profit / Faith-Based Organization",
      "Healthcare / Medical Practice",
      "Manufacturing: Job Shop / Custom",
      "E-Commerce / Online Retail",
      "Technology / SaaS / Software",
      "Restaurants / Food Service",
      "Other / Best Practices",
    ],
  },
  {
    id: "q2",
    section: "Financial Leverage",
    number: 2,
    prompt: "Add up your cash, what customers owe you, and inventory. How does that compare with what you owe in the next 12 months?",
    helper: "Bills, credit card balances, and loan payments due within a year.",
    options: ["3 times or more", "2 to 3 times", "1.5 to 2 times", "1 to 1.5 times", "Less than we owe", "Not sure"],
    quantitative: true,
    block: "coverage",
  },
  {
    id: "q3",
    section: "Financial Leverage",
    number: 3,
    prompt: "Total debt compared with the value of everything the business owns:",
    helper: "Debt includes loans, lines of credit, and card balances. You can also add payables and other amounts you owe.",
    options: ["Under 15%", "15% to 30%", "30% to 45%", "45% to 60%", "Over 60%", "Not sure"],
    quantitative: true,
    block: "debt",
  },
  {
    id: "q4",
    section: "Financial Leverage",
    number: 4,
    prompt: "Which best describes how the business uses debt?",
    options: [
      "No debt",
      "Credit cards, paid in full each month",
      "Equipment or term loans, paid on schedule",
      "Card or credit line balances carried month to month",
      "Borrowing to cover payroll or bills",
    ],
  },
  {
    id: "q5",
    section: "Operational Leverage",
    number: 5,
    prompt: "Roughly what share of your monthly costs stay the same even in a slow month?",
    helper: "Rent, salaried staff, software, insurance, loan payments.",
    options: ["Under 15%", "15% to 30%", "30% to 40%", "40% to 50%", "Over 50%", "Not sure"],
    quantitative: true,
    block: "fixed",
  },
  {
    id: "q6",
    section: "Operational Leverage",
    number: 6,
    prompt: "If sales dropped 20% next month, what would happen to profit?",
    options: ["Still comfortably profitable", "Still profitable, but thin", "About breakeven", "A small loss", "A significant loss", "Not sure"],
    quantitative: true,
    block: "stress",
  },
  {
    id: "q7",
    section: "Operational Leverage",
    number: 7,
    prompt: "What share of revenue comes from your single largest customer?",
    options: ["Under 10%", "10% to 20%", "20% to 30%", "30% to 50%", "Over 50%"],
    quantitative: true,
    block: "customer",
  },
  {
    id: "q8",
    section: "Profitability",
    number: 8,
    prompt: "Over the last 12 months, what was your profit as a share of revenue?",
    helper: "After all operating costs and your own salary, before interest, taxes, and depreciation.",
    options: ["We lost money", "0% to 5%", "5% to 10%", "10% to 15%", "15% to 20%", "20% to 30%", "Over 30%", "Not sure"],
    quantitative: true,
    block: "margin",
  },
  {
    id: "q9",
    section: "Profitability",
    number: 9,
    prompt: "Compared with a year ago, your profit margin is:",
    options: ["Up meaningfully", "About the same", "Down a little", "Down sharply, by half or more", "Not sure"],
    quantitative: true,
    block: "trend",
  },
  {
    id: "q10",
    section: "Profitability",
    number: 10,
    prompt: "Counting salary and distributions, how does your total pay compare with what it would cost to hire someone to run the business?",
    options: ["Well above", "About the same", "Somewhat below", "Well below, or I don't pay myself consistently"],
  },
  {
    id: "q11",
    section: "Cash Flow",
    number: 11,
    prompt: "If revenue stopped today, how many months of expenses could your cash cover?",
    options: ["9 months or more", "6 to 9 months", "3 to 6 months", "1 to 3 months", "1 month or less", "Not sure"],
    quantitative: true,
    block: "runway",
  },
  {
    id: "q12",
    section: "Cash Flow",
    number: 12,
    prompt: "How much of what customers owe you is more than 90 days past due?",
    options: ["None, or customers pay upfront", "Under 10%", "10% to 25%", "25% to 50%", "Over 50%", "Not sure"],
    quantitative: true,
    block: "aging",
  },
  {
    id: "q13",
    section: "Cash Flow",
    number: 13,
    prompt: "Over the last year, owner distributions compared with profit were:",
    options: [
      "Well below profit, we kept most of it",
      "Below profit, and cash still grew",
      "About equal to profit",
      "Above profit, and cash went down",
      "Funded with borrowing or new owner money",
    ],
    quantitative: true,
    block: "drawings",
  },
  {
    id: "q14",
    section: "Accounting Processes",
    number: 14,
    prompt: "When were all of your bank and credit card accounts last reconciled?",
    options: ["All within the last month", "All within the last 2 months", "At least one is 3 or more months behind", "Some have never been reconciled", "Not sure"],
  },
  {
    id: "q15",
    section: "Accounting Processes",
    number: 15,
    prompt: "How many transactions are sitting uncategorized or in a catch-all account right now?",
    options: ["None", "Fewer than 10", "10 to 50", "More than 50, or large dollar amounts", "Not sure"],
  },
  {
    id: "q16",
    section: "Accounting Processes",
    number: 16,
    prompt: "Do personal expenses run through the business accounts?",
    options: ["Never", "Rarely, and they are coded to the owner", "Sometimes", "Regularly"],
  },
  {
    id: "q17",
    section: "Accounting Processes",
    number: 17,
    prompt: "How do your books get closed each month?",
    options: [
      "Closed by mid-month and reviewed by a controller or CFO",
      "Closed monthly by a bookkeeper",
      "Usually closed, sometimes a month or two late",
      "Caught up every few months",
      "Mostly at tax time",
    ],
  },
  {
    id: "q18",
    section: "Accounting Processes",
    number: 18,
    prompt: "In the next 3 to 5 years, are you planning to sell, bring in investors, or buy out a partner?",
    options: ["Yes", "Maybe", "No"],
  },
];

export const AREAS = [
  { id: "financial", label: "Financial Leverage", questions: ["q2", "q3", "q4"] },
  { id: "operational", label: "Operational Leverage", questions: ["q5", "q6", "q7"] },
  { id: "profitability", label: "Profitability", questions: ["q8", "q9", "q10"] },
  { id: "cash", label: "Cash Flow", questions: ["q11", "q12", "q13"] },
  { id: "accounting", label: "Accounting Processes", questions: ["q14", "q15", "q16", "q17", "q18"] },
];

export function questionById(id) {
  return QUESTIONS.find((question) => question.id === id) || null;
}

export function emptyFigures() {
  return {
    cash: null,
    accountsReceivable: null,
    inventory: null,
    accountsPayable: null,
    shortTermLoans: null,
    creditCards: null,
    otherCurrentLiabilities: null,
    loansPayable: null,
    totalAssets: null,
    rent: null,
    salariedStaff: null,
    software: null,
    insurance: null,
    office: null,
    cogs: null,
    opex: null,
    monthlyRevenue: null,
    largestCustomerRevenue: null,
    totalRevenue: null,
    trailingRevenue: null,
    trailingProfit: null,
    interest: null,
    tax: null,
    depreciation: null,
    priorRevenue: null,
    priorProfit: null,
    currentRevenue: null,
    currentProfit: null,
    priorLabel: "",
    currentLabel: "",
    arOver90: null,
    drawings: null,
    profitForDrawings: null,
    cashAtPrior: null,
    sources: {},
    notes: [],
    industry: "",
  };
}

export function roundTo(value, digits) {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function num(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function add(values) {
  const present = values.filter((value) => num(value) != null);
  if (!present.length) return null;
  return present.reduce((sum, value) => sum + value, 0);
}

function sumAll(values) {
  if (values.some((value) => num(value) == null)) return null;
  return values.reduce((sum, value) => sum + value, 0);
}

export function coverageRatio(figures) {
  const quick = sumAll([figures.cash, figures.accountsReceivable, figures.inventory]);
  const due = sumAll([
    figures.accountsPayable,
    figures.shortTermLoans,
    figures.creditCards,
    figures.otherCurrentLiabilities,
  ]);
  if (quick == null || due == null) return null;
  if (due === 0) return quick > 0 ? Infinity : null;
  return quick / due;
}

export function bucketCoverage(ratio) {
  if (ratio == null) return "";
  if (ratio >= 3) return "3 times or more";
  if (ratio >= 2) return "2 to 3 times";
  if (ratio >= 1.5) return "1.5 to 2 times";
  if (ratio >= 1) return "1 to 1.5 times";
  return "Less than we owe";
}

export function debtRatio(figures) {
  const debt = sumAll([
    figures.loansPayable,
    figures.creditCards,
    figures.accountsPayable,
    figures.otherCurrentLiabilities,
  ]);
  const assets = num(figures.totalAssets);
  if (debt == null || assets == null || assets === 0) return null;
  return debt / assets;
}

export function bucketDebt(ratio) {
  if (ratio == null) return "";
  if (ratio < 0.15) return "Under 15%";
  if (ratio < 0.3) return "15% to 30%";
  if (ratio < 0.45) return "30% to 45%";
  if (ratio < 0.6) return "45% to 60%";
  return "Over 60%";
}

export function fixedCosts(figures) {
  return sumAll([figures.rent, figures.salariedStaff, figures.software, figures.insurance, figures.office]);
}

export function totalMonthlyCosts(figures) {
  const cogs = num(figures.cogs);
  const opex = num(figures.opex);
  if (cogs == null || opex == null) return null;
  return cogs + opex;
}

export function fixedShare(figures) {
  const fixed = fixedCosts(figures);
  const total = totalMonthlyCosts(figures);
  if (fixed == null || total == null || total === 0) return null;
  return fixed / total;
}

export function bucketFixed(ratio) {
  if (ratio == null) return "";
  if (ratio < 0.15) return "Under 15%";
  if (ratio < 0.3) return "15% to 30%";
  if (ratio < 0.4) return "30% to 40%";
  if (ratio < 0.5) return "40% to 50%";
  return "Over 50%";
}

export function stressTest(figures) {
  const revenue = num(figures.monthlyRevenue);
  const cogs = num(figures.cogs);
  const opex = num(figures.opex);
  if (revenue == null || cogs == null || opex == null) return null;
  const droppedRevenue = revenue * 0.8;
  const variable = cogs * 0.8;
  const newGrossProfit = droppedRevenue - variable;
  const modelledProfit = newGrossProfit - opex;
  const currentProfit = revenue - cogs - opex;
  const grossMargin = revenue === 0 ? null : (revenue - cogs) / revenue;
  return { droppedRevenue, variable, newGrossProfit, modelledProfit, currentProfit, grossMargin };
}

export function stressBucket(figures) {
  const model = stressTest(figures);
  if (!model) return "";
  const revenue = Math.abs(num(figures.monthlyRevenue) || 0);
  const comfortableFloor = model.currentProfit > 0 ? model.currentProfit * 0.5 : revenue * 0.1;
  const breakevenBand = Math.max(500, revenue * 0.01);
  const smallLossLimit = revenue * 0.1;
  if (model.modelledProfit > 0 && model.modelledProfit >= comfortableFloor) return "Still comfortably profitable";
  if (Math.abs(model.modelledProfit) <= breakevenBand) return "About breakeven";
  if (model.modelledProfit > 0) return "Still profitable, but thin";
  if (Math.abs(model.modelledProfit) <= smallLossLimit) return "A small loss";
  return "A significant loss";
}

export function customerShare(figures) {
  const largest = num(figures.largestCustomerRevenue);
  const total = num(figures.totalRevenue);
  if (largest == null || total == null || total === 0) return null;
  return largest / total;
}

export function bucketCustomer(ratio) {
  if (ratio == null) return "";
  if (ratio < 0.1) return "Under 10%";
  if (ratio < 0.2) return "10% to 20%";
  if (ratio < 0.3) return "20% to 30%";
  if (ratio < 0.5) return "30% to 50%";
  return "Over 50%";
}

export function profitBeforeItd(figures) {
  const profit = num(figures.trailingProfit);
  if (profit == null) return null;
  return profit + (num(figures.interest) || 0) + (num(figures.tax) || 0) + (num(figures.depreciation) || 0);
}

export function trailingMargin(figures) {
  const revenue = num(figures.trailingRevenue);
  const profit = profitBeforeItd(figures);
  if (revenue == null || profit == null || revenue === 0) return null;
  return profit / revenue;
}

export function bucketMargin(ratio) {
  if (ratio == null) return "";
  if (ratio < 0) return "We lost money";
  if (ratio < 0.05) return "0% to 5%";
  if (ratio < 0.1) return "5% to 10%";
  if (ratio < 0.15) return "10% to 15%";
  if (ratio < 0.2) return "15% to 20%";
  if (ratio < 0.3) return "20% to 30%";
  return "Over 30%";
}

export function marginChange(figures) {
  const priorRevenue = num(figures.priorRevenue);
  const currentRevenue = num(figures.currentRevenue);
  const priorProfit = num(figures.priorProfit);
  const currentProfit = num(figures.currentProfit);
  if ([priorRevenue, currentRevenue, priorProfit, currentProfit].some((value) => value == null)) return null;
  if (priorRevenue === 0 || currentRevenue === 0) return null;
  const prior = priorProfit / priorRevenue;
  const current = currentProfit / currentRevenue;
  return { prior, current, points: (current - prior) * 100 };
}

export function bucketTrend(change) {
  if (!change) return "";
  const prior = change.prior;
  const current = change.current;
  const droppedByHalf = prior > 0 && current <= prior / 2;
  if (droppedByHalf) return "Down sharply, by half or more";
  if (change.points >= 2) return "Up meaningfully";
  if (change.points > -2) return "About the same";
  return "Down a little";
}

export function runwayMonths(cash, expenses) {
  const onHand = num(cash);
  const monthly = num(expenses);
  if (onHand == null || monthly == null) return null;
  if (monthly === 0) return onHand > 0 ? Infinity : null;
  return onHand / monthly;
}

export function bucketRunway(months) {
  if (months == null) return "";
  if (months >= 9) return "9 months or more";
  if (months >= 6) return "6 to 9 months";
  if (months >= 3) return "3 to 6 months";
  if (months > 1) return "1 to 3 months";
  return "1 month or less";
}

export function agingShare(figures) {
  const overdue = num(figures.arOver90);
  const total = num(figures.accountsReceivable);
  if (overdue == null || total == null) return null;
  if (total === 0) return 0;
  return overdue / total;
}

export function bucketAging(ratio) {
  if (ratio == null) return "";
  if (ratio <= 0) return "None, or customers pay upfront";
  if (ratio < 0.1) return "Under 10%";
  if (ratio < 0.25) return "10% to 25%";
  if (ratio < 0.5) return "25% to 50%";
  return "Over 50%";
}

export function drawingsRatio(figures) {
  const drawings = num(figures.drawings);
  const profit = num(figures.profitForDrawings);
  if (drawings == null || profit == null) return null;
  if (profit <= 0) return drawings > 0 ? Infinity : 0;
  return drawings / profit;
}

export function bucketDrawings(figures) {
  const drawings = num(figures.drawings);
  const profit = num(figures.profitForDrawings);
  if (drawings == null || profit == null) return "";
  if (profit <= 0) return drawings > 0 ? "Funded with borrowing or new owner money" : "";
  const ratio = drawings / profit;
  if (ratio <= 0.5) return "Well below profit, we kept most of it";
  if (ratio < 0.85) return "Below profit, and cash still grew";
  if (ratio <= 1.15) return "About equal to profit";
  const cashNow = num(figures.cash);
  const cashThen = num(figures.cashAtPrior);
  if (cashNow != null && cashThen != null && cashNow >= cashThen) return "Funded with borrowing or new owner money";
  return "Above profit, and cash went down";
}

export function debtSuggestion(figures) {
  const loans = num(figures.loansPayable);
  const cards = num(figures.creditCards);
  const shortLoans = num(figures.shortTermLoans);
  if (loans == null || cards == null || shortLoans == null) return "";
  if (loans === 0 && cards === 0 && shortLoans === 0) return "No debt";
  return "";
}

export function suggestChoice(id, figures) {
  if (id === "q1") return figures.industry || "";
  if (id === "q2") return bucketCoverage(coverageRatio(figures));
  if (id === "q3") return bucketDebt(debtRatio(figures));
  if (id === "q4") return debtSuggestion(figures);
  if (id === "q5") return bucketFixed(fixedShare(figures));
  if (id === "q6") return stressBucket(figures);
  if (id === "q7") return bucketCustomer(customerShare(figures));
  if (id === "q8") return bucketMargin(trailingMargin(figures));
  if (id === "q9") return bucketTrend(marginChange(figures));
  if (id === "q11") return bucketRunway(runwayMonths(figures.cash, totalMonthlyCosts(figures)));
  if (id === "q12") {
    if (num(figures.arOver90) == null || num(figures.accountsReceivable) == null || figures.accountsReceivable === 0) return "";
    return bucketAging(agingShare(figures));
  }
  if (id === "q13") return bucketDrawings(figures);
  return "";
}

export function proposeAnswers(figures) {
  const proposed = {};
  for (const id of AUTO_QUESTIONS) {
    const choice = suggestChoice(id, figures);
    if (!choice) continue;
    proposed[id] = { choice };
  }
  return proposed;
}

export function reviewMeta(figures) {
  const proposals = proposeAnswers(figures);
  const remainingQuestions = QUESTIONS.filter((question) => !proposals[question.id]).map((question) => question.number);
  return {
    proposals,
    proposed: proposals,
    proposedCount: Object.keys(proposals).length,
    remainingQuestions,
  };
}

const MINUS = "\u2212";

export function moneyWhole(value) {
  if (value == null || !Number.isFinite(Number(value))) return "—";
  const rounded = Math.round(Number(value));
  const body = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.abs(rounded));
  return rounded < 0 ? `${MINUS}$${body}` : `$${body}`;
}

function moneySigned(value) {
  if (value == null || !Number.isFinite(Number(value))) return "—";
  const rounded = Math.round(Number(value));
  const body = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.abs(rounded));
  if (rounded > 0) return `+$${body}`;
  if (rounded < 0) return `${MINUS}$${body}`;
  return "$0";
}

function percent1(ratio) {
  return `${roundTo(ratio * 100, 1).toFixed(1)}%`;
}

function missingBar(formula) {
  return { metric: "—", bucket: "", formula, missing: true };
}

export function calcBar(id, figures) {
  const blank = (value) => num(value) == null;
  if (id === "q2") {
    const quickParts = [figures.cash, figures.accountsReceivable, figures.inventory];
    const dueParts = [figures.accountsPayable, figures.shortTermLoans, figures.creditCards, figures.otherCurrentLiabilities];
    if ([...quickParts, ...dueParts].some(blank)) {
      return missingBar(`${quickParts.some(blank) ? "—" : moneyWhole(sumAll(quickParts))} ÷ ${dueParts.some(blank) ? "—" : moneyWhole(sumAll(dueParts))}`);
    }
    const quick = sumAll(quickParts);
    const due = sumAll(dueParts);
    if (due === 0 && quick > 0) return { metric: "No short-term debts", bucket: "3 times or more", formula: "", missing: false };
    if (due === 0) return missingBar(`${moneyWhole(quick)} ÷ —`);
    const ratio = quick / due;
    return { metric: `${roundTo(ratio, 1).toFixed(1)}×`, bucket: bucketCoverage(ratio), formula: `${moneyWhole(quick)} ÷ ${moneyWhole(due)}`, missing: false };
  }
  if (id === "q3") {
    const parts = [figures.loansPayable, figures.creditCards, figures.accountsPayable, figures.otherCurrentLiabilities];
    if ([...parts, figures.totalAssets].some(blank) || figures.totalAssets === 0) {
      return missingBar(`${parts.some(blank) ? "—" : moneyWhole(sumAll(parts))} ÷ ${blank(figures.totalAssets) || figures.totalAssets === 0 ? "—" : moneyWhole(figures.totalAssets)}`);
    }
    const debt = sumAll(parts);
    const ratio = debt / figures.totalAssets;
    return { metric: percent1(ratio), bucket: bucketDebt(ratio), formula: `${moneyWhole(debt)} ÷ ${moneyWhole(figures.totalAssets)}`, missing: false };
  }
  if (id === "q4") {
    if ([figures.loansPayable, figures.creditCards, figures.shortTermLoans].some(blank)) {
      return missingBar(`Loans ${blank(figures.loansPayable) ? "—" : moneyWhole(figures.loansPayable)} + credit cards ${blank(figures.creditCards) ? "—" : moneyWhole(figures.creditCards)}`);
    }
    const total = figures.loansPayable + figures.creditCards;
    return {
      metric: total === 0 ? "$0 debt" : `${moneyWhole(total)} debt`,
      bucket: debtSuggestion(figures),
      formula: `Loans ${moneyWhole(figures.loansPayable)} + credit cards ${moneyWhole(figures.creditCards)}`,
      missing: false,
    };
  }
  if (id === "q5") {
    const fixedParts = [figures.rent, figures.salariedStaff, figures.software, figures.insurance, figures.office];
    const costParts = [figures.cogs, figures.opex];
    if ([...fixedParts, ...costParts].some(blank)) return missingBar("— ÷ —");
    const fixed = sumAll(fixedParts);
    const total = sumAll(costParts);
    if (total === 0) return missingBar(`${moneyWhole(fixed)} ÷ —`);
    const ratio = fixed / total;
    return { metric: percent1(ratio), bucket: bucketFixed(ratio), formula: `${moneyWhole(fixed)} ÷ ${moneyWhole(total)}`, missing: false };
  }
  if (id === "q6") {
    if ([figures.monthlyRevenue, figures.cogs, figures.opex].some(blank)) return missingBar("— − —");
    const model = stressTest(figures);
    return {
      metric: moneySigned(model.modelledProfit),
      bucket: stressBucket(figures),
      formula: `${moneyWhole(model.newGrossProfit)} ${MINUS} ${moneyWhole(figures.opex)}`,
      missing: false,
    };
  }
  if (id === "q7") {
    if (blank(figures.largestCustomerRevenue) || blank(figures.totalRevenue) || figures.totalRevenue === 0) {
      return missingBar(`${blank(figures.largestCustomerRevenue) ? "—" : moneyWhole(figures.largestCustomerRevenue)} ÷ ${blank(figures.totalRevenue) || figures.totalRevenue === 0 ? "—" : moneyWhole(figures.totalRevenue)}`);
    }
    const ratio = figures.largestCustomerRevenue / figures.totalRevenue;
    return { metric: percent1(ratio), bucket: bucketCustomer(ratio), formula: `${moneyWhole(figures.largestCustomerRevenue)} ÷ ${moneyWhole(figures.totalRevenue)}`, missing: false };
  }
  if (id === "q8") {
    if (blank(figures.trailingProfit) || blank(figures.trailingRevenue) || figures.trailingRevenue === 0) {
      return missingBar(`${blank(figures.trailingProfit) ? "—" : moneyWhole(profitBeforeItd(figures))} ÷ ${blank(figures.trailingRevenue) || figures.trailingRevenue === 0 ? "—" : moneyWhole(figures.trailingRevenue)}`);
    }
    const profit = profitBeforeItd(figures);
    const ratio = profit / figures.trailingRevenue;
    return { metric: percent1(ratio), bucket: bucketMargin(ratio), formula: `${moneyWhole(profit)} ÷ ${moneyWhole(figures.trailingRevenue)}`, missing: false };
  }
  if (id === "q9") {
    const change = marginChange(figures);
    if (!change) return missingBar("— − —");
    const sign = change.points > 0 ? "+" : change.points < 0 ? MINUS : "";
    return {
      metric: `${sign}${Math.abs(roundTo(change.points, 1)).toFixed(1)} pts`,
      bucket: bucketTrend(change),
      formula: `${percent1(change.current)} ${MINUS} ${percent1(change.prior)}`,
      missing: false,
    };
  }
  if (id === "q11") {
    const expenses = totalMonthlyCosts(figures);
    if (blank(figures.cash) || expenses == null) return missingBar(`${blank(figures.cash) ? "—" : moneyWhole(figures.cash)} ÷ —`);
    if (expenses === 0) return missingBar(`${moneyWhole(figures.cash)} ÷ —`);
    const months = figures.cash / expenses;
    return { metric: `${roundTo(months, 1).toFixed(1)} months`, bucket: bucketRunway(months), formula: `${moneyWhole(figures.cash)} ÷ ${moneyWhole(expenses)}`, missing: false };
  }
  if (id === "q12") {
    if (blank(figures.arOver90) || blank(figures.accountsReceivable) || figures.accountsReceivable === 0) {
      return missingBar(`${blank(figures.arOver90) ? "—" : moneyWhole(figures.arOver90)} ÷ ${blank(figures.accountsReceivable) || figures.accountsReceivable === 0 ? "—" : moneyWhole(figures.accountsReceivable)}`);
    }
    const ratio = figures.arOver90 / figures.accountsReceivable;
    return { metric: percent1(ratio), bucket: bucketAging(ratio), formula: `${moneyWhole(figures.arOver90)} ÷ ${moneyWhole(figures.accountsReceivable)}`, missing: false };
  }
  if (id === "q13") {
    if (blank(figures.drawings) || blank(figures.profitForDrawings)) return missingBar("— ÷ —");
    const ratio = drawingsRatio(figures);
    const metric = ratio == null || !Number.isFinite(ratio) ? "—" : percent1(ratio);
    return {
      metric,
      bucket: bucketDrawings(figures),
      formula: `${moneyWhole(figures.drawings)} ÷ ${moneyWhole(figures.profitForDrawings)}`,
      missing: false,
    };
  }
  return { metric: "", bucket: "", formula: "", missing: true };
}

function money(value, digits = 0) {
  if (value == null || !Number.isFinite(value)) return "";
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
  return formatted;
}

function pct(ratio, digits = 1) {
  if (ratio == null || !Number.isFinite(ratio)) return "";
  return `${roundTo(ratio * 100, digits).toFixed(digits)}%`;
}

export function ratioSummary(figures) {
  const ratios = {};
  const coverage = coverageRatio(figures);
  if (coverage != null && Number.isFinite(coverage)) {
    ratios.coverage = {
      label: "Current coverage",
      display: `${roundTo(coverage, 1).toFixed(1)}×`,
      value: coverage,
    };
  }
  const debt = debtRatio(figures);
  if (debt != null) {
    ratios.debtToAssets = { label: "Debt to assets", display: pct(debt), value: debt };
  }
  const fixed = fixedShare(figures);
  if (fixed != null) {
    ratios.fixedShare = { label: "Fixed-cost share", display: pct(fixed), value: fixed };
  }
  const stress = stressTest(figures);
  if (stress) {
    ratios.stressProfit = {
      label: "Modelled profit if sales drop 20%",
      display: money(Math.round(stress.modelledProfit)),
      value: stress.modelledProfit,
      detail: stress,
    };
  }
  const margin = trailingMargin(figures);
  if (margin != null) {
    ratios.trailingMargin = { label: "Trailing profit margin", display: pct(margin), value: margin };
  }
  const trend = marginChange(figures);
  if (trend) {
    const sign = trend.points > 0 ? "+" : "";
    ratios.marginChange = {
      label: "Profit-margin change",
      display: `${sign}${roundTo(trend.points, 1).toFixed(1)} pts`,
      value: trend.points,
      detail: trend,
    };
  }
  const runway = runwayMonths(figures.cash, totalMonthlyCosts(figures));
  if (runway != null && Number.isFinite(runway)) {
    const opexRunway = runwayMonths(figures.cash, figures.opex);
    ratios.runway = {
      label: "Cash runway",
      display: `${roundTo(runway, 1).toFixed(1)} months`,
      value: runway,
      opexMonths: opexRunway != null && Number.isFinite(opexRunway) ? roundTo(opexRunway, 1) : null,
    };
  }
  const aging = agingShare(figures);
  if (aging != null) {
    ratios.arOver90 = { label: "Receivables over 90 days", display: pct(aging), value: aging };
  }
  const drawings = drawingsRatio(figures);
  if (drawings != null && Number.isFinite(drawings)) {
    ratios.drawingsVsProfit = { label: "Drawings compared with profit", display: pct(drawings), value: drawings };
  }
  return ratios;
}

export function optionPoints(options) {
  const scored = options.filter((option) => option !== "Not sure");
  const count = scored.length;
  const map = {};
  scored.forEach((option, index) => {
    map[option] = count <= 1 ? 100 : Math.round(100 - (index * 80) / (count - 1));
  });
  return map;
}

export function scoreAnswers(answers = {}) {
  const areas = AREAS.map((area) => {
    const points = [];
    for (const id of area.questions) {
      const choice = answers[id];
      if (!choice || choice === "Not sure") continue;
      const question = questionById(id);
      const map = optionPoints(question.options);
      if (map[choice] == null) continue;
      points.push(map[choice]);
    }
    const score = points.length ? Math.round(points.reduce((sum, value) => sum + value, 0) / points.length) : null;
    return { id: area.id, label: area.label, score, answered: points.length };
  });
  const used = areas.filter((area) => area.score != null);
  const overall = used.length ? Math.round(used.reduce((sum, area) => sum + area.score, 0) / used.length) : null;
  return { areas, overall };
}

function normalLabel(label) {
  return String(label || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function findLine(rows, patterns) {
  return (rows || []).find((row) => {
    const text = normalLabel(row.label);
    return patterns.some((pattern) => pattern.test(text));
  }) || null;
}

function findAmount(rows, patterns, index) {
  for (const row of rows || []) {
    const text = normalLabel(row.label);
    if (!patterns.some((pattern) => pattern.test(text))) continue;
    const value = cellAmount(row, index);
    if (value != null) return value;
  }
  return null;
}

function columnIndex(columns, pattern) {
  return (columns || []).findIndex((column) => pattern.test(String(column || "")));
}

function cellAmount(row, index) {
  if (!row || index < 0) return null;
  const value = Array.isArray(row.values) ? row.values[index] : row.value;
  return num(value);
}

function section(sections, pattern) {
  return (sections || []).find((item) => pattern.test(normalLabel(item.title))) || null;
}

function put(target, key, value, source) {
  if (value == null || !Number.isFinite(value)) return;
  if (target[key] != null) return;
  target[key] = value;
  target.sources[key] = source;
}

function readStatement(target, packSections, sourcePrefix) {
  const balance = section(packSections, /^balance sheet$/);
  const profit = (packSections || []).find((item) => {
    const title = normalLabel(item.title);
    return title === "profit and loss" || title === "profit and loss statement";
  });
  const executive = section(packSections, /executive summary/);
  const quarterly = (packSections || []).find((item) => /quarterly/.test(normalLabel(item.title)));
  const aging = (packSections || []).find((item) => /receivable/.test(normalLabel(item.title)) && (item.columns || []).some((column) => /90/.test(String(column))));

  if (balance) {
    const dec = columnIndex(balance.columns, /\bdec\b/i);
    const index = dec >= 0 ? dec : 0;
    const rows = balance.rows || [];
    put(target, "cash", findAmount(rows, [/^(cash|closing bank balance)$/], index), `${sourcePrefix} BS`);
    put(target, "accountsReceivable", findAmount(rows, [/^(accounts receivable|trade debtors|trade receivables)$/], index), `${sourcePrefix} BS`);
    put(target, "inventory", findAmount(rows, [/^(inventory|inventories|merchandise inventory|stock)$/], index), `${sourcePrefix} BS`);
    put(target, "accountsPayable", findAmount(rows, [/^(accounts payable|trade creditors)$/], index), `${sourcePrefix} BS`);
    put(target, "otherCurrentLiabilities", findAmount(rows, [/^(sales tax payable|vat|other current liabilities)$/], index), `${sourcePrefix} BS`);
    put(target, "shortTermLoans", findAmount(rows, [/^(loans due in 12 months|short term loans|current portion of long term debt)$/], index), `${sourcePrefix} BS`);
    put(target, "loansPayable", findAmount(rows, [/^(loans payable|long term liabilities)$/], index), `${sourcePrefix} BS`);
    put(target, "creditCards", findAmount(rows, [/^(credit cards|credit card balances|credit card)$/], index), `${sourcePrefix} BS`);
    put(target, "totalAssets", findAmount(rows, [/^total assets$/], index), `${sourcePrefix} BS`);
    const drawings = findAmount(rows, [/^(member drawings|members drawings|owner drawings|distributions|partners drawings)$/], index);
    put(target, "drawings", drawings == null ? null : Math.abs(drawings), `${sourcePrefix} BS`);
    put(target, "profitForDrawings", findAmount(rows, [/^(net income|net profit)$/], index), `${sourcePrefix} BS`);
  }

  const profitRows = profit?.rows || executive?.rows || [];
  const profitColumns = profit?.columns || executive?.columns || [];
  if (profitRows.length) {
    const dec = columnIndex(profitColumns, /\bdec\b/i);
    const index = dec >= 0 ? dec : 0;
    const ytd = columnIndex(profitColumns, /year to date/i);
    const badge = profit ? `${sourcePrefix} P&L` : `${sourcePrefix} P&L`;
    put(target, "monthlyRevenue", findAmount(profitRows, [/^(total net revenue|revenue|net revenue|income)$/], index), badge);
    put(target, "cogs", findAmount(profitRows, [/^(total cost of goods sold|cost of goods sold|cost of sales)$/], index), badge);
    put(target, "opex", findAmount(profitRows, [/^(total operating expenses|operating expenses|expenses)$/], index), badge);
    put(target, "salariedStaff", findAmount(profitRows, [/^(wages|salaries|salaried staff)$/], index), badge);
    put(target, "software", findAmount(profitRows, [/^(software and platform fees|software)$/], index), badge);
    put(target, "rent", findAmount(profitRows, [/^(warehouse rent|rent)$/], index), badge);
    put(target, "insurance", findAmount(profitRows, [/^insurance$/], index), badge);
    put(target, "office", findAmount(profitRows, [/^(office and administration|office expenses|office)$/], index), badge);
    if (ytd >= 0 && target.profitForDrawings == null) {
      put(target, "profitForDrawings", findAmount(profitRows, [/^(net income|net profit|net profit loss|net income loss)$/], ytd), badge);
    }
    if (ytd >= 0 && target.drawings == null && executive) {
      const drawn = findAmount(executive.rows || [], [/^(member drawings|members drawings|owner drawings|distributions)$/], ytd);
      put(target, "drawings", drawn == null ? null : Math.abs(drawn), `${sourcePrefix} P&L`);
    }
  }

  if (quarterly) {
    const q4 = columnIndex(quarterly.columns, /^q4\b/i);
    const q3 = columnIndex(quarterly.columns, /^q3\b/i);
    const rows = quarterly.rows || [];
    const revenue = findLine(rows, [/^(total net revenue|revenue|net revenue)$/]);
    const profitLine = findLine(rows, [/^(net income loss|net income|net profit loss|net profit)$/]);
    if (q3 >= 0 && q4 >= 0 && revenue && profitLine) {
      put(target, "priorRevenue", cellAmount(revenue, q3) ?? findAmount(rows, [/^(total net revenue|revenue|net revenue)$/], q3), "Jul–Dec P&L");
      put(target, "priorProfit", cellAmount(profitLine, q3) ?? findAmount(rows, [/^(net income loss|net income|net profit loss|net profit)$/], q3), "Jul–Dec P&L");
      put(target, "currentRevenue", cellAmount(revenue, q4) ?? findAmount(rows, [/^(total net revenue|revenue|net revenue)$/], q4), "Jul–Dec P&L");
      put(target, "currentProfit", cellAmount(profitLine, q4) ?? findAmount(rows, [/^(net income loss|net income|net profit loss|net profit)$/], q4), "Jul–Dec P&L");
      target.priorLabel = target.priorLabel || "Q3 2026";
      target.currentLabel = target.currentLabel || "Q4 2026";
      const prior = num(target.priorRevenue);
      const current = num(target.currentRevenue);
      const priorProfit = num(target.priorProfit);
      const currentProfit = num(target.currentProfit);
      if ([prior, current, priorProfit, currentProfit].every((value) => value != null)) {
        put(target, "trailingRevenue", prior + current, "Jul–Dec P&L");
        put(target, "trailingProfit", priorProfit + currentProfit, "Jul–Dec P&L");
      }
    }
  }

  if (aging) {
    const columns = aging.columns || [];
    const over90 = columns.findIndex((column) => /90/.test(String(column)) && !/30/.test(String(column)) && !/total/i.test(String(column)));
    const days30 = columns.findIndex((column) => /^30\b/.test(String(column).trim()) || /30 days/i.test(String(column)));
    const days60 = columns.findIndex((column) => (/^60\b/.test(String(column).trim()) || /60 days/i.test(String(column))) && !/90/.test(String(column)));
    const total = [...(aging.rows || [])].reverse().find((row) => row.kind === "total") || findLine(aging.rows, [/^total$/]);
    if (target.arOver90 == null && total && over90 >= 0) {
      const overdue = cellAmount(total, over90);
      put(target, "arOver90", overdue, "AR Aging");
      const thirty = days30 >= 0 ? cellAmount(total, days30) : null;
      const sixty = days60 >= 0 ? cellAmount(total, days60) : null;
      if (thirty != null || sixty != null) target.arThirtyToSixty = (thirty || 0) + (sixty || 0);
    }
  }
}

function readJuneCash(target, pack) {
  const balance = section(pack.sections, /^balance sheet$/);
  if (!balance) return;
  const june = columnIndex(balance.columns, /\bjun\b/i);
  if (june < 0) return;
  const cash = cellAmount(findLine(balance.rows, [/^(cash|closing bank balance)$/]), june);
  if (cash == null || target.cashAtPrior != null) return;
  target.cashAtPrior = cash;
  target.sources.cashAtPrior = "Jun BS";
}

export function figuresFromPacks(packs = [], { businessName = "" } = {}) {
  const figures = emptyFigures();
  const ordered = [...packs].sort((left, right) => (left.origin === "user" ? 0 : 1) - (right.origin === "user" ? 0 : 1));
  const december = ordered.filter((pack) => pack.month === "2026-12");
  for (const pack of december) {
    const prefix = pack.origin === "template" ? "Dec" : "Dec";
    readStatement(figures, pack.sections, prefix);
  }
  for (const pack of ordered) {
    if (pack.month === "2026-07") readJuneCash(figures, pack);
  }
  const named = december.find((pack) => pack.entityName);
  figures.entityName = named?.entityName || businessName || "";
  if (figures.cash != null || figures.monthlyRevenue != null) figures.periodLabel = "Dec 2026";
  if (figures.creditCards == null && figures.accountsPayable != null) {
    const explained = (figures.loansPayable || 0) + (figures.accountsPayable || 0) + (figures.otherCurrentLiabilities || 0) + (figures.shortTermLoans || 0);
    const balancePack = december.map((pack) => section(pack.sections, /^balance sheet$/)).find(Boolean);
    const index = balancePack && columnIndex(balancePack.columns, /\bdec\b/i) >= 0 ? columnIndex(balancePack.columns, /\bdec\b/i) : 0;
    const totalLiabilities = balancePack ? findAmount(balancePack.rows, [/^total liabilities$/], index) : null;
    if (totalLiabilities != null && Math.abs(totalLiabilities - explained) < 1) {
      if (figures.loansPayable == null) {
        figures.loansPayable = 0;
        figures.sources.loansPayable = "Dec BS";
      }
      figures.creditCards = 0;
      figures.shortTermLoans = figures.shortTermLoans ?? 0;
      figures.sources.creditCards = "Dec BS";
    }
  }
  if (figures.shortTermLoans == null && figures.loansPayable === 0) figures.shortTermLoans = 0;
  if (figures.interest == null) figures.interest = 0;
  if (figures.tax == null && figures.trailingProfit != null) figures.tax = 0;
  if (figures.depreciation == null && figures.trailingProfit != null) figures.depreciation = 0;
  const notes = [];
  if (figures.trailingRevenue != null) {
    notes.push("Profit margin uses July to December 2026. This pack has no interest, tax, or depreciation in that window.");
  }
  if (figures.priorLabel === "Q3 2026" && figures.currentLabel === "Q4 2026") {
    notes.push("Using Q3 vs Q4 2026 from the demo pack. A true year-on-year comparison would use the same months last year, if you have them.");
  }
  if (figures.arThirtyToSixty) {
    const amount = money(figures.arThirtyToSixty);
    notes.push(`${amount} that is 30–60 days overdue is not counted as more than 90 days past due.`);
  }
  if (figures.cashAtPrior != null && figures.cash != null && figures.cash > figures.cashAtPrior) {
    notes.push(`Cash grew from ${money(figures.cashAtPrior)} at 30 June 2026 to ${money(figures.cash)} at 31 December 2026.`);
  }
  figures.notes = notes;
  return figures;
}

export function prefillAvailable(figures) {
  return figures?.cash != null || figures?.monthlyRevenue != null || figures?.totalAssets != null;
}
