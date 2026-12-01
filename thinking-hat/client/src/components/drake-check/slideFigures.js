// Input keys for each Enter My Numbers slide. QuestionCard labels must use these same keys.
const GROUPS = {
  coverage: [
    ["cash", "accountsReceivable", "inventory"],
    ["accountsPayable", "shortTermLoans", "creditCards", "otherCurrentLiabilities"],
  ],
  debt: [
    ["loansPayable", "creditCards", "accountsPayable", "otherCurrentLiabilities"],
    ["totalAssets"],
  ],
  fixed: [
    ["rent", "salariedStaff", "software", "insurance", "office"],
    ["cogs", "opex"],
  ],
  stress: [
    ["monthlyRevenue", "cogs", "opex"],
  ],
  margin: [
    ["trailingRevenue"],
    ["trailingProfit", "interest", "tax", "depreciation"],
  ],
  trend: [
    ["priorRevenue", "priorProfit"],
    ["currentRevenue", "currentProfit"],
  ],
  runway: [
    ["cash"],
    ["cogs", "opex"],
  ],
  aging: [
    ["arOver90"],
    ["accountsReceivable"],
  ],
  drawings: [
    ["drawings"],
    ["profitForDrawings"],
  ],
};

function numeric(value) {
  return typeof value === "number" && Number.isFinite(value);
}

export function figuresForSlide(figures, block) {
  const groups = GROUPS[block];
  if (!groups) return figures;
  const next = { ...figures };
  let changed = false;
  for (const keys of groups) {
    if (!keys.some((key) => numeric(figures[key]))) continue;
    for (const key of keys) {
      if (!numeric(figures[key])) {
        next[key] = 0;
        changed = true;
      }
    }
  }
  return changed ? next : figures;
}
