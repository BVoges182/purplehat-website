import { useState } from "react";
import {
  bucketAging,
  bucketCoverage,
  bucketCustomer,
  bucketDebt,
  bucketDrawings,
  bucketFixed,
  bucketMargin,
  bucketRunway,
  bucketTrend,
  coverageRatio,
  customerShare,
  debtRatio,
  drawingsRatio,
  fixedCosts,
  fixedShare,
  marginChange,
  profitBeforeItd,
  roundTo,
  runwayMonths,
  stressBucket,
  stressTest,
  totalMonthlyCosts,
  trailingMargin,
} from "../../drakeCheckMath";
import { buttonStyle, cardStyle, mint, moneyText, parseMoney, primaryStyle, quietStyle } from "./theme";

const BLOCKS = {
  coverage: {
    groups: [
      {
        title: "What you could collect or sell",
        fields: [
          ["cash", "Cash"],
          ["accountsReceivable", "Accounts receivable"],
          ["inventory", "Inventory"],
        ],
      },
      {
        title: "What you owe in the next 12 months",
        fields: [
          ["accountsPayable", "Accounts payable"],
          ["shortTermLoans", "Loans due in 12 months"],
          ["creditCards", "Credit cards"],
          ["otherCurrentLiabilities", "Other (e.g. sales tax)"],
        ],
      },
    ],
  },
  debt: {
    groups: [
      {
        title: "What the business owes",
        fields: [
          ["loansPayable", "Loans payable"],
          ["creditCards", "Credit cards"],
          ["accountsPayable", "Accounts payable"],
          ["otherCurrentLiabilities", "Other"],
        ],
      },
      { title: "What the business owns", fields: [["totalAssets", "Total assets"]] },
    ],
  },
  fixed: {
    groups: [
      {
        title: "Costs that stay put in a slow month",
        fields: [
          ["rent", "Rent"],
          ["salariedStaff", "Salaried staff"],
          ["software", "Software"],
          ["insurance", "Insurance"],
          ["office", "Office / loans"],
        ],
      },
      { title: "All monthly costs", fields: [["cogs", "Cost of goods sold"], ["opex", "Operating expenses"]] },
    ],
  },
  stress: {
    groups: [
      {
        title: "This month",
        fields: [
          ["monthlyRevenue", "Monthly revenue"],
          ["cogs", "Variable costs / COGS"],
          ["opex", "Fixed monthly costs (OpEx)"],
        ],
      },
    ],
  },
  customer: {
    groups: [
      {
        title: "Largest customer",
        fields: [
          ["largestCustomerRevenue", "Largest customer revenue"],
          ["totalRevenue", "Total revenue"],
        ],
      },
    ],
  },
  margin: {
    groups: [
      {
        title: "Trailing results",
        fields: [
          ["trailingRevenue", "Revenue (Jul–Dec 2026 or last 12 months)"],
          ["trailingProfit", "Net profit"],
          ["interest", "Interest add-back"],
          ["tax", "Tax add-back"],
          ["depreciation", "Depreciation add-back"],
        ],
      },
    ],
  },
  trend: {
    groups: [
      { title: "Prior period", fields: [["priorRevenue", "Prior revenue"], ["priorProfit", "Prior profit"]] },
      { title: "Current period", fields: [["currentRevenue", "Current revenue"], ["currentProfit", "Current profit"]] },
    ],
  },
  runway: {
    groups: [
      {
        title: "Cash cover",
        fields: [
          ["cash", "Cash on hand"],
          ["cogs", "Monthly cost of goods sold"],
          ["opex", "Monthly operating expenses"],
        ],
      },
    ],
  },
  aging: {
    groups: [
      {
        title: "Customers who owe you",
        fields: [
          ["arOver90", "Invoices more than 90 days overdue"],
          ["accountsReceivable", "Total accounts receivable"],
        ],
      },
    ],
  },
  drawings: {
    groups: [
      {
        title: "Same period",
        fields: [
          ["drawings", "Owner drawings / distributions"],
          ["profitForDrawings", "Net profit"],
        ],
      },
    ],
  },
};

function metricFor(block, figures) {
  if (block === "coverage") {
    const ratio = coverageRatio(figures);
    if (ratio == null) return "";
    const text = Number.isFinite(ratio) ? `${roundTo(ratio, 1).toFixed(1)}×` : "No short-term bills";
    return `${text} · ${bucketCoverage(ratio)}`;
  }
  if (block === "debt") {
    const ratio = debtRatio(figures);
    if (ratio == null) return "";
    return `${roundTo(ratio * 100, 1).toFixed(1)}% · ${bucketDebt(ratio)}`;
  }
  if (block === "fixed") {
    const fixed = fixedCosts(figures);
    const total = totalMonthlyCosts(figures);
    const ratio = fixedShare(figures);
    if (ratio == null) return "";
    return `${moneyText(fixed)} of ${moneyText(total)} · ${roundTo(ratio * 100, 1).toFixed(1)}% · ${bucketFixed(ratio)}`;
  }
  if (block === "stress") {
    const model = stressTest(figures);
    if (!model) return "";
    return `Margin ${model.grossMargin == null ? "—" : `${roundTo(model.grossMargin * 100, 1).toFixed(1)}%`} · sales ${moneyText(Math.round(model.droppedRevenue))} · profit ${moneyText(Math.round(model.modelledProfit))} · ${stressBucket(figures)}`;
  }
  if (block === "customer") {
    const ratio = customerShare(figures);
    if (ratio == null) return "";
    return `${roundTo(ratio * 100, 1).toFixed(1)}% · ${bucketCustomer(ratio)}`;
  }
  if (block === "margin") {
    const ratio = trailingMargin(figures);
    const profit = profitBeforeItd(figures);
    if (ratio == null) return "";
    return `${moneyText(profit)} · ${roundTo(ratio * 100, 1).toFixed(1)}% · ${bucketMargin(ratio)}`;
  }
  if (block === "trend") {
    const change = marginChange(figures);
    if (!change) return "";
    const sign = change.points > 0 ? "+" : "";
    return `${roundTo(change.prior * 100, 1).toFixed(1)}% to ${roundTo(change.current * 100, 1).toFixed(1)}% · ${sign}${roundTo(change.points, 1).toFixed(1)} pts · ${bucketTrend(change)}`;
  }
  if (block === "runway") {
    const months = runwayMonths(figures.cash, totalMonthlyCosts(figures));
    const opex = runwayMonths(figures.cash, figures.opex);
    if (months == null) return "";
    const main = Number.isFinite(months) ? `${roundTo(months, 1).toFixed(1)} months` : "Expenses are zero";
    const extra = opex != null && Number.isFinite(opex) ? ` · ${roundTo(opex, 1).toFixed(1)} months of operating expenses only` : "";
    return `${main}${extra} · ${bucketRunway(months)}`;
  }
  if (block === "aging") {
    const overdue = figures.arOver90;
    const total = figures.accountsReceivable;
    if (overdue == null || total == null) return "";
    const ratio = total === 0 ? 0 : overdue / total;
    return `${moneyText(overdue)} of ${moneyText(total)} · ${roundTo(ratio * 100, 1).toFixed(1)}% · ${bucketAging(ratio)}`;
  }
  if (block === "drawings") {
    const ratio = drawingsRatio(figures);
    if (ratio == null) return "";
    const text = Number.isFinite(ratio) ? `${roundTo(ratio * 100, 1).toFixed(1)}%` : "Above a loss";
    return `${text} · ${bucketDrawings(figures)}`;
  }
  return "";
}

function MoneyField({ label, value, source, onChange }) {
  const [text, setText] = useState(value == null ? "" : String(value));
  const [focused, setFocused] = useState(false);
  const shown = focused ? text : (value == null ? "" : moneyText(value));
  return (
    <label style={{ display: "block" }}>
      <span style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, fontWeight: 700 }}>
        {label}
        {source ? <span style={{ color: mint, fontWeight: 750 }}>{source}</span> : null}
      </span>
      <input
        inputMode="decimal"
        value={shown}
        onFocus={() => {
          setFocused(true);
          setText(value == null ? "" : String(value));
        }}
        onBlur={() => setFocused(false)}
        onChange={(event) => {
          setText(event.target.value);
          onChange(parseMoney(event.target.value));
        }}
        style={{
          marginTop: 6,
          width: "100%",
          borderRadius: 12,
          border: "1.5px solid #d7e4dc",
          padding: "12px 14px",
          fontSize: 16,
        }}
      />
    </label>
  );
}

export default function QuestionCard({ question, figures, answer, mode, note, onMode, onAnswer, onFigure, onBack, onNext, nextLabel }) {
  const block = BLOCKS[question.block];
  const metric = question.block ? metricFor(question.block, figures) : "";
  return (
    <div>
      <article style={cardStyle}>
        <p style={{ margin: 0, color: mint, fontSize: 13, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase" }}>
          {question.section} · {question.number} of 18
        </p>
        <h2 style={{ margin: "10px 0 0", fontSize: 28, lineHeight: 1.15 }}>{question.prompt}</h2>
        {question.helper ? <p style={{ margin: "10px 0 0", color: "#5d6b63" }}>{question.helper}</p> : null}
        {note ? <p style={{ margin: "10px 0 0", color: "#3d5c4c", fontSize: 14 }}>{note}</p> : null}
        {question.quantitative ? (
          <div style={{ display: "flex", gap: 6, marginTop: 18, padding: 4, borderRadius: 999, background: "#eef3f0" }}>
            {[["estimate", "Quick Estimate"], ["numbers", "Enter My Numbers"]].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onMode(id)}
                style={{
                  flex: 1,
                  border: "none",
                  borderRadius: 999,
                  padding: "10px 8px",
                  fontWeight: 750,
                  cursor: "pointer",
                  background: mode === id ? mint : "transparent",
                  color: mode === id ? "#072116" : inkColor,
                }}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
        {question.quantitative && mode === "numbers" && block ? (
          <div style={{ display: "grid", gap: 16, marginTop: 18 }}>
            {block.groups.map((group) => (
              <div key={group.title}>
                <p style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 800, letterSpacing: "0.04em", textTransform: "uppercase" }}>{group.title}</p>
                <div style={{ display: "grid", gap: 10 }}>
                  {group.fields.map(([key, label]) => (
                    <MoneyField
                      key={`${question.id}-${key}`}
                      label={label}
                      value={figures[key]}
                      source={figures.sources?.[key]}
                      onChange={(value) => onFigure(key, value)}
                    />
                  ))}
                </div>
              </div>
            ))}
            {metric ? (
              <p style={{ margin: 0, display: "inline-flex", alignSelf: "start", borderRadius: 999, background: "#e8f7ef", color: "#0d5b38", fontWeight: 750, padding: "8px 12px" }}>
                {metric}
              </p>
            ) : null}
          </div>
        ) : null}
        <div style={{ display: "grid", gap: 10, marginTop: 18 }}>
          {question.options.map((option) => (
            <button key={option} type="button" style={buttonStyle(answer === option)} onClick={() => onAnswer(option)}>
              {option}
            </button>
          ))}
        </div>
      </article>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 18 }}>
        <button type="button" style={quietStyle} onClick={onBack}>Back</button>
        <button type="button" style={primaryStyle} disabled={!answer} onClick={onNext}>{nextLabel}</button>
      </div>
    </div>
  );
}

const inkColor = "#14211b";
