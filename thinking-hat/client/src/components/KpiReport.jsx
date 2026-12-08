import {
  briefFor,
  columnHeading,
  formatValue,
  sliceLabel,
  threeThings,
  yearLabels,
} from "../kpiBriefs";
import "./kpi-report.css";

function Legend({ items }) {
  return (
    <ul className="legend">
      {items.map(([tone, label]) => (
        <li key={tone}><i className={`swatch-${tone}`} />{label}</li>
      ))}
    </ul>
  );
}

function amountLabel(part) {
  return String(part.display || "").split(" ")[0];
}

function placedSegments(segments) {
  let offset = 0;
  return segments.map((part) => {
    const start = offset;
    offset += part.width;
    return { ...part, start };
  });
}

function Bars({ brief }) {
  if (brief.kind === "funding") {
    const total = (brief.donut.owner || 0) + (brief.donut.third || 0);
    const ownerPct = total > 0 ? (brief.donut.owner / total) * 100 : 0;
    return (
      <>
        <div className="donut-row">
          {total > 0 ? (
            <div className="donut" style={{ background: `conic-gradient(#1f3864 0 ${ownerPct}%, #8aa0b8 ${ownerPct}% 100%)` }}>
              <span>{`${Math.round((brief.donut.owner / total) * 100)}¢`}<small>from the owner</small></span>
            </div>
          ) : (
            <div className="donut" style={{ background: "#d5dde6" }}>
              <span>No debt<small>nothing borrowed</small></span>
            </div>
          )}
          <div>
            {brief.groups.map((group) => (
              <div key={group.name}>
                <strong className="group-name">{group.name}</strong>
                {group.bars.map((bar) => (
                  <div className="hbar" key={bar.label}>
                    <span>{bar.label}</span>
                    <div className={`fill ${bar.tone}`} style={{ width: `${Math.max(bar.width, 2)}%` }}>
                      {bar.width >= 16 ? bar.display : ""}
                    </div>
                    {bar.width < 16 ? <em>{bar.display}</em> : null}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        <p className="caption">{brief.caption}</p>
      </>
    );
  }
  return (
    <>
      <Legend items={brief.legend} />
      {brief.rows.map((row) => {
        const marker = row.marker || brief.marker;
        const segments = placedSegments(row.segments);
        return (
          <div className="year-row" key={row.name}>
            <div>
              <div className="year-name">{row.name}</div>
              <span className="year-note">{row.note || ""}</span>
            </div>
            <div className="track">
              <div className="bar">
                {segments.map((part) => (
                  <span className={`seg ${part.tone}`} key={part.tone} style={{ width: `${part.width}%`, flex: `0 0 ${part.width}%` }}>
                    {part.width >= 8 ? sliceLabel(part) : ""}
                  </span>
                ))}
              </div>
              {segments.filter((part) => part.width < 8).map((part) => {
                const center = part.start + part.width / 2;
                const atEnd = center > 90;
                return (
                  <span
                    className={`seg-callout${atEnd ? " end" : ""}`}
                    key={part.tone}
                    style={{ left: `${atEnd ? part.start + part.width : center}%` }}
                  >
                    {amountLabel(part)}
                  </span>
                );
              })}
              {marker ? (
                <i className="marker" style={{ left: `${marker.at}%` }}>
                  <span className={marker.at > 72 ? "end" : ""}>{marker.label}</span>
                </i>
              ) : null}
            </div>
          </div>
        );
      })}
      <p className="caption">{brief.caption}</p>
    </>
  );
}

function Snapshot({ snapshot, things }) {
  return (
    <div className="split">
      <aside className="snapshot">
        <p className="kicker">{snapshot.kicker}</p>
        <p className="label">{snapshot.label}</p>
        <p className="figure">{snapshot.figure}</p>
        <p className="sub">{snapshot.sub || ""}</p>
        <dl>
          {snapshot.rows.map(([label, value]) => (
            <div className="metric" key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </aside>
      <div className="things">
        {things.map((item, index) => (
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
  );
}

function KpiTable({ block }) {
  return (
    <>
      <h3 className="block-title">{block.label || "Figures"}</h3>
      <table className="kpis">
        <thead>
          <tr>
            <th>KPI</th>
            {block.columns.map((column) => <th key={column.key}>{columnHeading(column)}</th>)}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row) => (
            <tr className={row.emphasis ? "emphasis" : ""} key={row.address || row.label}>
              <td>{row.label}</td>
              {block.columns.map((column) => (
                <td key={column.key} title={row.cells?.[column.key] || undefined}>
                  {formatValue(row.values[column.key], row.formats[column.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Analysis({ text }) {
  const paragraphs = String(text || "").split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  if (!paragraphs.length) return null;
  return (
    <div className="analysis">
      <h3>Analysis</h3>
      {paragraphs.map((part) => <p key={part.slice(0, 40)}>{part}</p>)}
    </div>
  );
}

export default function KpiReport({ pack }) {
  if (!pack?.kpis?.sections?.length) {
    return (
      <div className="kpi-report">
        <p className="empty">This report has no KPI Summary sheet. Upload a workbook that includes one.</p>
      </div>
    );
  }
  return (
    <div className="kpi-report">
      <header className="top">
        <div>
          <p className="eyebrow">Thinking Hat · Key Ratios</p>
          <h1>{pack.entity || "Key Ratios"}</h1>
        </div>
        <p className="period">{pack.period || ""}</p>
      </header>
      {pack.kpis.sections.map((section) => {
        const brief = briefFor(pack, section);
        const things = threeThings(section.commentary);
        const years = yearLabels(section, pack);
        const snapshot = brief ? brief.snapshot : {
          kicker: "Accounting snapshot",
          label: section.title,
          figure: "Reviewed",
          sub: years.current,
          rows: [["Source", pack.kpis.sheet || "KPI Summary"]],
        };
        return (
          <section className="section" key={section.key}>
            <header className="band">
              <h2>{brief?.title || section.title}</h2>
              <span>{years.current} · {years.prior}</span>
            </header>
            <div className="sheet">
              {brief ? <p className="lede">{brief.lede}</p> : null}
              {brief ? <Bars brief={brief} /> : null}
              <Snapshot snapshot={snapshot} things={things} />
              {section.blocks.map((block) => <KpiTable block={block} key={block.address || block.label} />)}
              <Analysis text={section.commentary} />
            </div>
          </section>
        );
      })}
      <p className="foot">Figures are read from the uploaded workbook. Hover a number to see its cell.</p>
    </div>
  );
}
