import CalcBar from "./CalcBar";
import MoneyField from "./MoneyField";
import { figuresForSlide } from "./slideFigures";
import { calcBar, marginChange, moneyWhole, profitBeforeItd, roundTo, stressTest } from "../../drakeCheckMath";

function sumText(values) {
  if (values.some((value) => typeof value !== "number" || !Number.isFinite(value))) return "—";
  return moneyWhole(values.reduce((total, value) => total + value, 0));
}

function percentText(ratio) {
  if (ratio == null || !Number.isFinite(ratio)) return "—";
  return `${roundTo(ratio * 100, 1).toFixed(1)}%`;
}

function signedMoney(value) {
  if (value == null || !Number.isFinite(Number(value))) return "—";
  const rounded = Math.round(Number(value));
  if (rounded > 0) return `+${moneyWhole(rounded)}`;
  return moneyWhole(rounded);
}

function Readout({ label, value }) {
  const shown = value == null || !Number.isFinite(Number(value)) ? "—" : moneyWhole(value);
  return (
    <div className="row">
      <label>{label}</label>
      <div className="field"><b>{shown}</b></div>
    </div>
  );
}

const GROUPS = {
  coverage: [
    {
      title: "What you have",
      rows: [
        ["cash", "Cash"],
        ["accountsReceivable", "Accounts receivable"],
        ["inventory", "Inventory"],
      ],
      totalLabel: "Total",
      total: (figures) => sumText([figures.cash, figures.accountsReceivable, figures.inventory]),
    },
    {
      title: "What you owe in the next 12 months",
      rows: [
        ["accountsPayable", "Accounts payable"],
        ["shortTermLoans", "Loans due in 12 months"],
        ["creditCards", "Credit cards"],
        ["otherCurrentLiabilities", "Other (e.g. sales tax)"],
      ],
      totalLabel: "Total",
      total: (figures) => sumText([
        figures.accountsPayable,
        figures.shortTermLoans,
        figures.creditCards,
        figures.otherCurrentLiabilities,
      ]),
    },
  ],
  debt: [
    {
      title: "Total debt",
      rows: [
        ["loansPayable", "Loans payable"],
        ["creditCards", "Credit cards"],
        ["accountsPayable", "Accounts payable"],
        ["otherCurrentLiabilities", "Other"],
      ],
      totalLabel: "Total debt",
      total: (figures) => sumText([
        figures.loansPayable,
        figures.creditCards,
        figures.accountsPayable,
        figures.otherCurrentLiabilities,
      ]),
    },
    {
      title: "Everything the business owns",
      rows: [["totalAssets", "Total assets"]],
      totalLabel: "Total assets",
      total: (figures) => sumText([figures.totalAssets]),
    },
  ],
  fixed: [
    {
      title: "Costs that stay the same",
      rows: [
        ["rent", "Rent"],
        ["salariedStaff", "Salaried staff"],
        ["software", "Software"],
        ["insurance", "Insurance"],
        ["office", "Office / loans"],
      ],
      totalLabel: "Fixed costs",
      total: (figures) => sumText([figures.rent, figures.salariedStaff, figures.software, figures.insurance, figures.office]),
    },
    {
      title: "Total monthly costs",
      rows: [
        ["cogs", "COGS (variable)"],
        ["opex", "Operating expenses"],
      ],
      totalLabel: "Total costs",
      total: (figures) => sumText([figures.cogs, figures.opex]),
    },
  ],
  stress: [
    {
      title: "This month",
      rows: [
        ["monthlyRevenue", "Monthly revenue"],
        ["cogs", "Variable costs / COGS"],
        ["opex", "Fixed monthly costs (OpEx)"],
      ],
      totalLabel: "Current gross margin",
      total: (figures) => percentText(stressTest(figures)?.grossMargin),
    },
    {
      title: "If sales dropped 20%",
      readOnly: true,
      rows: [
        { label: "Revenue at −20%", value: (figures) => stressTest(figures)?.droppedRevenue },
        { label: "New gross profit", value: (figures) => stressTest(figures)?.newGrossProfit },
        { label: "Minus fixed costs", value: (figures) => figures.opex },
      ],
      totalLabel: "Modelled net profit",
      total: (figures) => signedMoney(stressTest(figures)?.modelledProfit),
    },
  ],
  customer: [
    {
      title: "Largest customer",
      rows: [["largestCustomerRevenue", "Largest customer revenue"]],
      totalLabel: "Largest customer",
      total: (figures) => sumText([figures.largestCustomerRevenue]),
    },
    {
      title: "Total revenue",
      rows: [["totalRevenue", "Total revenue"]],
      totalLabel: "Total revenue",
      total: (figures) => sumText([figures.totalRevenue]),
    },
  ],
  margin: [
    {
      title: "Revenue",
      rows: [["trailingRevenue", "Revenue"]],
      totalLabel: "Revenue",
      total: (figures) => sumText([figures.trailingRevenue]),
    },
    {
      title: "Profit before interest, tax & depreciation",
      rows: [
        ["trailingProfit", "Net profit"],
        ["interest", "Interest (add back)"],
        ["tax", "Tax (add back)"],
        ["depreciation", "Depreciation (add back)"],
      ],
      totalLabel: "Profit (before I, T & D)",
      total: (figures) => {
        const profit = profitBeforeItd(figures);
        return profit == null ? "—" : moneyWhole(profit);
      },
    },
  ],
  trend: [
    {
      title: "Prior period",
      rows: [
        ["priorRevenue", "Revenue"],
        ["priorProfit", "Profit"],
      ],
      totalLabel: "Prior margin",
      total: (figures) => percentText(marginChange(figures)?.prior),
    },
    {
      title: "Current period",
      rows: [
        ["currentRevenue", "Revenue"],
        ["currentProfit", "Profit"],
      ],
      totalLabel: "Current margin",
      total: (figures) => percentText(marginChange(figures)?.current),
    },
  ],
  runway: [
    {
      title: "Cash on hand",
      rows: [["cash", "Cash"]],
      totalLabel: "Cash",
      total: (figures) => sumText([figures.cash]),
    },
    {
      title: "Monthly expenses",
      rows: [
        ["cogs", "COGS"],
        ["opex", "Operating expenses"],
      ],
      totalLabel: "Monthly expenses",
      total: (figures) => sumText([figures.cogs, figures.opex]),
    },
  ],
  aging: [
    {
      title: "Overdue more than 90 days",
      rows: [["arOver90", "Invoices more than 90 days overdue"]],
      totalLabel: "AR > 90 days",
      total: (figures) => sumText([figures.arOver90]),
    },
    {
      title: "Total accounts receivable",
      rows: [["accountsReceivable", "Total accounts receivable"]],
      totalLabel: "Total AR",
      total: (figures) => sumText([figures.accountsReceivable]),
    },
  ],
  drawings: [
    {
      title: "What the owner took out",
      rows: [["drawings", "Owner drawings / distributions"]],
      totalLabel: "Drawings",
      total: (figures) => sumText([figures.drawings]),
    },
    {
      title: "Profit for the same period",
      rows: [["profitForDrawings", "Net profit"]],
      totalLabel: "Net profit",
      total: (figures) => sumText([figures.profitForDrawings]),
    },
  ],
};

function OptionButton({ option, answer, onAnswer }) {
  const selected = answer === option;
  const className = `opt${selected ? " selected" : ""}${answer && !selected ? " dim" : ""}`;
  return (
    <button type="button" className={className} onClick={() => onAnswer(option)}>
      {option === "Not sure" ? <em>Not sure</em> : option}
    </button>
  );
}

export default function QuestionCard({
  question,
  figures,
  answer,
  mode,
  overridden,
  error,
  onMode,
  onAnswer,
  onFigure,
  onUseCalculated,
  onBack,
  onNext,
  nextLabel,
}) {
  const groups = GROUPS[question.block] || [];
  const filled = question.quantitative ? figuresForSlide(figures, question.block) : figures;
  const bar = question.quantitative ? calcBar(question.id, filled) : null;
  const showNumbers = question.quantitative && mode === "numbers";

  return (
    <article className="card">
      <div className="progress" aria-hidden="true">
        <i style={{ width: `${(question.number / 18) * 100}%` }} />
      </div>
      <div className="meta">
        <span className="section">{question.section}</span>
        <span className="count">{question.number} of 18</span>
      </div>
      <h2 className="q">{question.prompt}</h2>
      {question.helper ? <p className="help">{question.helper}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
      {question.quantitative ? (
        <div className="toggle" role="tablist" aria-label="Answer style">
          {[["estimate", "Quick Estimate"], ["numbers", "Enter My Numbers"]].map(([id, label]) => (
            <button key={id} type="button" className={mode === id ? "on" : ""} onClick={() => onMode(id)}>
              {label}
            </button>
          ))}
        </div>
      ) : null}
      {showNumbers ? (
        <div className="groups">
          {groups.map((group) => (
            <section className="box" key={group.title}>
              <h3>{group.title}</h3>
              {group.rows.map((row) => {
                if (group.readOnly) {
                  return <Readout key={row.label} label={row.label} value={row.value(filled)} />;
                }
                const [key, label] = row;
                return (
                  <div className="row" key={key}>
                    <label htmlFor={`${question.id}-${key}`}>{label}</label>
                    <MoneyField id={`${question.id}-${key}`} label={label} value={figures[key]} onChange={(value) => onFigure(key, value)} />
                  </div>
                );
              })}
              <div className="total"><span>{group.totalLabel}</span><b>{group.total(filled)}</b></div>
            </section>
          ))}
        </div>
      ) : null}
      {showNumbers && bar ? (
        <CalcBar
          metric={bar.metric}
          bucket={bar.bucket}
          formula={bar.formula}
          missing={bar.missing}
          overridden={overridden}
          choice={answer}
        />
      ) : null}
      {overridden && (question.quantitative || question.id === "q4") ? (
        <button type="button" className="use-calc" onClick={onUseCalculated}>Use calculated answer</button>
      ) : null}
      <div className="options">
        {question.options.map((option) => (
          <OptionButton key={option} option={option} answer={answer} onAnswer={onAnswer} />
        ))}
      </div>
      <div className="nav">
        <button type="button" onClick={onBack}>Back</button>
        <button type="button" className="next" disabled={!answer} onClick={onNext}>{nextLabel}</button>
      </div>
    </article>
  );
}
