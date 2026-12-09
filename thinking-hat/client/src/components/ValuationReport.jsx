import { useState } from "react";
import { buildValuationView } from "../valuationView";
import "./valuation-report.css";

const PAGES = [
  ["summary", "Summary"],
  ["cash", "Free Cash Flow"],
  ["multiples", "Earnings Multiple"],
];

function columnClass(header) {
  if (header === "Source") return "source";
  if (/^(Low|Base|High)( value)?$/.test(header)) return "center";
  return "";
}

function Table({ headers, rows }) {
  return (
    <div className="table-scroll">
      <table className="kpis">
        <thead>
          <tr>
            {headers.map((header, index) => (
              <th key={`${header}-${index}`} className={columnClass(header)}>
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr className={row.emphasis ? "emphasis" : ""} key={`${row.label}-${rowIndex}`}>
              {row.cells.map((cell, index) => (
                <td
                  key={`${row.label}-${rowIndex}-${index}`}
                  className={columnClass(headers[index])}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AmountTable({ rows }) {
  return (
    <Table
      headers={["Line", "Amount", "Source"]}
      rows={rows.map((row) => ({
        label: row.label,
        emphasis: row.emphasis,
        cells: [row.label, row.amount, row.source || " - "],
      }))}
    />
  );
}

function Field({ view }) {
  const max = view.scaleMax || 1;
  return (
    <div className="field">
      <div className="field-scale">
        <div />
        <span><em>$0</em><em>{view.methods.length ? view.snapshot[0][1].split(" - ").pop() : ""}</em></span>
        <div />
      </div>
      {view.methods.map((method) => {
        const low = Number(method.lowValue);
        const high = Number(method.highValue);
        const left = Number.isFinite(low) ? (low / max) * 100 : 0;
        const width = Number.isFinite(low) && Number.isFinite(high) ? ((high - low) / max) * 100 : 0;
        return (
          <div className="field-row" key={method.name}>
            <div className="field-name">{method.name}</div>
            <div className="track">
              {view.markerAt != null ? <i className="mark" style={{ left: `${view.markerAt}%` }} /> : null}
              <span className="bar" style={{ left: `${left}%`, width: `${Math.max(width, 0)}%` }} />
            </div>
            <div className="field-nums">{method.low} - {method.high}</div>
          </div>
        );
      })}
      <p className="field-note">
        Each bar runs from that method's low value to its high value. The orange line is the suggested operating value, {view.suggested.text}.
      </p>
    </div>
  );
}

function Summary({ view }) {
  return (
    <section className="section">
      <header className="band"><h2>Suggested value</h2><span>FY2026</span></header>
      <div className="sheet">
        <p className="lede">A small owner-run online shop. The suggested price is the middle of the base cases.</p>
        <div className="split">
          <aside className="snapshot">
            <p className="kicker">Valuation snapshot</p>
            <p className="label">Suggested operating value</p>
            <p className="figure">{view.suggested.text}</p>
            <p className="sub">{view.suggested.note}</p>
            <dl>
              {view.snapshot.map(([label, value]) => (
                <div className="metric" key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </aside>
          <div className="things">
            {view.things.map((item, index) => (
              <div className="thing" key={item.title}>
                <b>{index + 1}</b>
                <div>
                  <strong>{item.title}</strong>
                  {item.body ? <p>{item.body}</p> : null}
                </div>
              </div>
            ))}
          </div>
        </div>
        <h3 className="block-title">Football field</h3>
        <Field view={view} />
        <h3 className="block-title">Every method</h3>
        <Table
          headers={["Method", "Low", "Base", "High"]}
          rows={view.methods.map((method) => ({
            label: method.name,
            emphasis: method.name === "DCF, free cash flow" || method.name === "SDE, research range",
            cells: [method.name, method.low, method.base, method.high],
          }))}
        />
        {view.plain.length ? (
          <div className="analysis">
            <h3>Why this price</h3>
            {view.plain.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Cash({ view }) {
  const cash = view.cash;
  return (
    <>
      <section className="section">
        <header className="band"><h2>Maintenance and growth</h2><span>FY2026</span></header>
        <div className="sheet">
          {cash.assumption ? <p className="lede">{cash.assumption}</p> : null}
          <AmountTable rows={cash.bridge} />
        </div>
      </section>
      <section className="section">
        <header className="band"><h2>Cash flow and the three scenarios</h2><span>5-year DCF</span></header>
        <div className="sheet">
          <AmountTable rows={cash.flow} />
          <h3 className="block-title">Low value, base, and high value</h3>
          <Table
            headers={["", "Low value", "Base", "High value", "Source"]}
            rows={cash.scenarios.map((row) => ({
              label: row.label,
              emphasis: row.emphasis,
              cells: [row.label, ...row.cells, row.source || " - "],
            }))}
          />
        </div>
      </section>
    </>
  );
}

function Multiples({ view }) {
  const multiples = view.multiples;
  function grid(block) {
    return (
      <Table
        headers={["Measure", "Earnings", ...block.headers, "Source"]}
        rows={block.rows.map((row) => ({
          label: row.label,
          emphasis: row.emphasis,
          cells: [row.label, row.earnings, ...row.cells, row.source || " - "],
        }))}
      />
    );
  }
  return (
    <>
      <section className="section">
        <header className="band"><h2>What is being multiplied</h2><span>FY2026</span></header>
        <div className="sheet">
          {multiples.lede ? <p className="lede">{multiples.lede}</p> : null}
          <AmountTable rows={multiples.build} />
        </div>
      </section>
      <section className="section">
        <header className="band"><h2>3x, 4x and 5x</h2><span>Stated set</span></header>
        <div className="sheet">
          {multiples.stated.note ? <p className="lede">{multiples.stated.note}</p> : null}
          {grid(multiples.stated)}
        </div>
      </section>
      <section className="section">
        <header className="band"><h2>Research range</h2><span>{multiples.research.headers.join(", ")}</span></header>
        <div className="sheet">
          {multiples.research.note ? <p className="lede">{multiples.research.note}</p> : null}
          {grid(multiples.research)}
          {multiples.sources.length ? (
            <div className="analysis">
              <h3>Sources</h3>
              <ul className="sources">
                {multiples.sources.map((source) => (
                  <li key={source.text}>
                    {source.text}
                    {source.hrefs.map((href) => (
                      <span key={href}> <a href={href}>Source</a></span>
                    ))}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </section>
    </>
  );
}

export default function ValuationReport({ report }) {
  const [page, setPage] = useState("summary");
  const view = buildValuationView(report?.valuation);
  const executive = (report?.sections || []).find((section) => /executive summary/i.test(section.title || ""));
  if (!view) {
    return (
      <div className="valuation-report">
        <p className="empty">No valuation data for this period.</p>
      </div>
    );
  }
  return (
    <div className="valuation-report">
      <header className="top">
        <div>
          <p className="eyebrow">Thinking Hat · Valuation</p>
          <h1>Valuation</h1>
        </div>
        <p className="period">
          {report?.entityName || ""}
          <br />
          {executive?.note || report?.periodLabel || ""}
        </p>
      </header>
      <nav className="chooser" aria-label="Valuation">
        {PAGES.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-current={page === id ? "page" : undefined}
            onClick={() => setPage(id)}
          >
            {label}
          </button>
        ))}
      </nav>
      {page === "cash" ? <Cash view={view} /> : null}
      {page === "multiples" ? <Multiples view={view} /> : null}
      {page === "summary" ? <Summary view={view} /> : null}
    </div>
  );
}
