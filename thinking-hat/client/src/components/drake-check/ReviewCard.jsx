import { questionById } from "../../drakeCheckMath";
import { cardStyle, mint, moneyText, parseMoney, primaryStyle, quietStyle } from "./theme";

const FIELDS = [
  ["cash", "Cash", "Dec BS"],
  ["accountsReceivable", "Accounts receivable", "Dec BS"],
  ["inventory", "Inventory", "Dec BS"],
  ["accountsPayable", "Accounts payable", "Dec BS"],
  ["shortTermLoans", "Loans due in 12 months", "Dec BS"],
  ["creditCards", "Credit cards", "Dec BS"],
  ["otherCurrentLiabilities", "Other current liabilities", "Dec BS"],
  ["loansPayable", "Loans payable", "Dec BS"],
  ["totalAssets", "Total assets", "Dec BS"],
  ["monthlyRevenue", "December revenue", "Dec P&L"],
  ["cogs", "December cost of goods sold", "Dec P&L"],
  ["opex", "December operating expenses", "Dec P&L"],
  ["rent", "Rent", "Dec P&L"],
  ["salariedStaff", "Wages", "Dec P&L"],
  ["software", "Software", "Dec P&L"],
  ["insurance", "Insurance", "Dec P&L"],
  ["office", "Office", "Dec P&L"],
  ["trailingRevenue", "Jul–Dec revenue", "Jul–Dec P&L"],
  ["trailingProfit", "Jul–Dec net profit", "Jul–Dec P&L"],
  ["priorRevenue", "Prior revenue", "Jul–Dec P&L"],
  ["priorProfit", "Prior profit", "Jul–Dec P&L"],
  ["currentRevenue", "Current revenue", "Jul–Dec P&L"],
  ["currentProfit", "Current profit", "Jul–Dec P&L"],
  ["arOver90", "Receivables over 90 days", "AR Aging"],
  ["drawings", "Owner drawings", "Dec BS"],
  ["profitForDrawings", "Net profit for drawings", "Dec BS"],
];

export default function ReviewCard({ figures, proposed, notes, warnings, onFigure, onChoice, onBack, onContinue }) {
  const rows = Object.entries(proposed || {});
  return (
    <article style={cardStyle}>
      <p style={{ margin: 0, color: mint, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", fontSize: 13 }}>Extraction review</p>
      <h2 style={{ margin: "8px 0 0", fontSize: 30, lineHeight: 1.1 }}>Check the figures, then continue</h2>
      <p style={{ color: "#5d6b63" }}>Eleven answers are proposed from these numbers. You can change any figure or any answer before the remaining questions.</p>
      {warnings?.length ? warnings.map((warning) => <p key={warning} style={{ color: "#8a4b12" }}>{warning}</p>) : null}
      {notes?.map((note) => <p key={note} style={{ color: "#3d5c4c", fontSize: 14 }}>{note}</p>)}
      <div style={{ display: "grid", gap: 10, marginTop: 8 }}>
        {FIELDS.map(([key, label]) => (
          <label key={key} style={{ display: "grid", gridTemplateColumns: "1fr 140px", gap: 8, alignItems: "center" }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>
              {label}
              {figures.sources?.[key] ? <span style={{ display: "block", color: mint, fontSize: 12 }}>{figures.sources[key]}</span> : null}
            </span>
            <input
              key={`${key}-${figures[key] ?? "empty"}`}
              inputMode="decimal"
              defaultValue={figures[key] == null ? "" : moneyText(figures[key])}
              onBlur={(event) => onFigure(key, parseMoney(event.target.value))}
              style={{ borderRadius: 12, border: "1.5px solid #d7e4dc", padding: "10px 12px" }}
            />
          </label>
        ))}
      </div>
      <div style={{ display: "grid", gap: 12, marginTop: 22 }}>
        {rows.map(([id, item]) => {
          const question = questionById(id);
          if (!question) return null;
          return (
            <div key={id}>
              <p style={{ margin: "0 0 6px", fontWeight: 750 }}>
                {question.number}. {question.prompt}
                {item.partial ? <span style={{ color: mint }}> · Partial</span> : null}
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {question.options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => onChoice(id, option)}
                    style={{
                      borderRadius: 999,
                      border: `1.5px solid ${item.choice === option ? mint : "#d7e4dc"}`,
                      background: item.choice === option ? "#e8f7ef" : "#fff",
                      padding: "6px 10px",
                      cursor: "pointer",
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 22 }}>
        <button type="button" style={{ ...quietStyle, color: "#14211b" }} onClick={onBack}>Back</button>
        <button type="button" style={primaryStyle} onClick={onContinue}>Continue with 7 remaining questions (~2 mins)</button>
      </div>
    </article>
  );
}
