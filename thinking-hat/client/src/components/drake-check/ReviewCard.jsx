import CalcBar from "./CalcBar";
import MoneyField from "./MoneyField";
import { AUTO_QUESTIONS, calcBar, proposeAnswers, questionById } from "../../drakeCheckMath";

const FIELDS = [
  ["cash", "Cash"],
  ["accountsReceivable", "Accounts receivable"],
  ["inventory", "Inventory"],
  ["accountsPayable", "Accounts payable"],
  ["shortTermLoans", "Loans due in 12 months"],
  ["creditCards", "Credit cards"],
  ["otherCurrentLiabilities", "Other current liabilities"],
  ["loansPayable", "Loans payable"],
  ["totalAssets", "Total assets"],
  ["monthlyRevenue", "Monthly revenue"],
  ["cogs", "Cost of goods sold"],
  ["opex", "Operating expenses"],
  ["rent", "Rent"],
  ["salariedStaff", "Salaried staff"],
  ["software", "Software"],
  ["insurance", "Insurance"],
  ["office", "Office"],
  ["trailingRevenue", "Trailing revenue"],
  ["trailingProfit", "Trailing net profit"],
  ["interest", "Interest"],
  ["tax", "Tax"],
  ["depreciation", "Depreciation"],
  ["priorRevenue", "Prior revenue"],
  ["priorProfit", "Prior profit"],
  ["currentRevenue", "Current revenue"],
  ["currentProfit", "Current profit"],
  ["arOver90", "Receivables over 90 days"],
  ["drawings", "Owner drawings"],
  ["profitForDrawings", "Net profit for drawings"],
];

function sourceBadge(source) {
  if (!source) return "";
  if (typeof source === "string") return source;
  return source.badge || "";
}

export default function ReviewCard({
  figures,
  answers,
  overrides,
  warnings,
  files,
  entity,
  periodLabel,
  onFigure,
  onChoice,
  onUseCalculated,
  onBack,
  onContinue,
}) {
  const proposals = proposeAnswers(figures);
  const proposedCount = Object.keys(proposals).length;
  const rows = AUTO_QUESTIONS
    .map((id) => questionById(id))
    .filter((question) => question && (proposals[question.id] || overrides.has(question.id)));

  return (
    <article className="card review-card">
      <div className="review-head">
        <div>
          <p className="kicker-green">Extraction review</p>
          <h2>Check the figures, then continue</h2>
          <p className="sub">{proposedCount} answers are ready from your numbers. Edit any figure or answer before continuing.</p>
        </div>
        {entity || periodLabel ? (
          <p className="review-meta">
            Worked with {entity ? <b>{entity}</b> : null}
            {entity && periodLabel ? " · " : null}
            {periodLabel || ""}
          </p>
        ) : null}
      </div>
      {files?.length ? (
        <div className="file-chips">
          {files.map((file, index) => {
            const unreadable = file.detected === "unreadable_pdf";
            const count = Array.isArray(file.fieldsFound) ? file.fieldsFound.length : 0;
            return (
              <span key={`${file.name}-${index}`}>
                {unreadable ? `⚠ ${file.name} · no text found` : `✓ ${file.name} · ${count} figures`}
              </span>
            );
          })}
        </div>
      ) : null}
      {warnings?.length ? warnings.map((warning) => <p key={warning} className="form-error">{warning}</p>) : null}
      <div className="fig-grid">
        {FIELDS.map(([key, label]) => {
          const badge = sourceBadge(figures.sources?.[key]);
          return (
            <div className="fig" key={key}>
              <span className="lbl">
                {label}
                {badge ? <i className="badge">{badge}</i> : null}
              </span>
              <MoneyField label={label} value={figures[key]} onChange={(value) => onFigure(key, value)} />
            </div>
          );
        })}
      </div>
      {rows.map((question) => {
        const bar = calcBar(question.id, figures);
        const overridden = overrides.has(question.id);
        const choice = overridden ? (answers[question.id] || "") : (proposals[question.id]?.choice || "");
        return (
          <section className="qblock" key={question.id}>
            <p className="qtext"><span className="qn">{question.number}.</span>{question.prompt}</p>
            <CalcBar
              metric={bar.metric}
              bucket={bar.bucket}
              formula={bar.formula}
              missing={bar.missing}
              overridden={overridden}
              choice={choice}
            />
            {overridden ? (
              <button type="button" className="use-calc" onClick={() => onUseCalculated(question.id)}>Use calculated answer</button>
            ) : null}
            <div className="pills">
              {question.options.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={choice === option ? "pill selected" : "pill"}
                  onClick={() => onChoice(question.id, option)}
                >
                  {option}
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <div className="review-foot">
        <button type="button" className="cta-start" onClick={onContinue}>
          Continue with {18 - proposedCount} remaining questions
        </button>
        <button type="button" className="back-quiet" onClick={onBack}>Back</button>
      </div>
    </article>
  );
}
