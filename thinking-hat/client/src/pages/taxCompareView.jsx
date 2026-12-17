import { useEffect, useState } from "react";
import { api } from "../api";
import { Button } from "../components/ui";
import { TaxPill } from "./taxPills";

const PILL = { match: "received", minor: "wait", differs: "overdue", empty: "na" };
const PILL_LABEL = { match: "Match", minor: "Minor", differs: "Differs", empty: "Not entered" };

function money(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "-";
  const number = Math.round(Number(value));
  const text = Math.abs(number).toLocaleString("en-US");
  return number < 0 ? `(${text})` : text;
}

function allocate(total, shares) {
  const out = [];
  let used = 0;
  shares.forEach((share, index) => {
    if (index === shares.length - 1) out.push(total - used);
    else {
      const part = Math.round((total * share) / 100);
      out.push(part);
      used += part;
    }
  });
  return out;
}

function evaluate(lines, inputs) {
  const values = {};
  for (const line of lines) {
    const formula = line.formula;
    if (!formula) {
      const raw = inputs[line.code];
      values[line.code] = raw === "" || raw === null || raw === undefined ? null : Number(raw);
    } else if (formula.type === "sum") {
      let total = 0;
      let missing = false;
      for (const [code, sign] of formula.parts) {
        if (values[code] === null || values[code] === undefined) missing = true;
        else total += sign * values[code];
      }
      values[line.code] = missing ? null : total;
    } else if (formula.type === "se") {
      const base = values[formula.of];
      values[line.code] = base === null || base === undefined ? null : Math.round(base * 0.9235 * 0.153);
    } else if (formula.type === "half") {
      const base = values[formula.of];
      values[line.code] = base === null || base === undefined ? null : Math.round(base / 2);
    } else if (formula.type === "alloc") {
      const base = values[formula.of];
      values[line.code] = base === null || base === undefined ? null : allocate(base, formula.shares)[formula.index];
    }
  }
  return values;
}

function statusFor(grok, other, tolerances) {
  if (grok === null || grok === undefined || other === null || other === undefined) return "empty";
  const gap = Math.abs(other - grok);
  if (gap <= tolerances.match) return "match";
  if (gap <= tolerances.minor) return "minor";
  return "differs";
}

function worse(left, right) {
  const rank = { empty: 0, match: 1, minor: 2, differs: 3 };
  return (rank[right] || 0) > (rank[left] || 0) ? right : left;
}

function columnKey(source) {
  if (source === "drake") return "drake";
  return "chatgpt";
}

export function ComparisonView({ engagement, busy, onSave, onImport, onNote, onReview, onExport }) {
  const comparison = engagement.comparison;
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState({});
  const [preview, setPreview] = useState(null);
  const [selected, setSelected] = useState("");
  const [note, setNote] = useState("");
  const [noteBy, setNoteBy] = useState("");
  const [presenting, setPresenting] = useState(false);
  const [importError, setImportError] = useState("");

  useEffect(() => {
    setEditing(null);
    setDraft({});
    setPreview(null);
    setSelected("");
    setPresenting(false);
    setImportError("");
  }, [engagement.id]);

  if (!comparison) return null;

  const selectedLine = comparison.lines.find((line) => line.code === selected) || null;
  const live = liveComparison(comparison, editing, draft);
  const scoreTone = PILL[live.score.tone] || "na";

  function startEdit(source) {
    const key = columnKey(source);
    const values = {};
    for (const line of comparison.lines) {
      if (line.kind !== "input") continue;
      const amount = line[key];
      values[line.code] = amount === null || amount === undefined ? "" : String(amount);
    }
    setEditing(source);
    setDraft(values);
    setPreview(null);
    setPresenting(false);
  }

  function saveEdit() {
    const amounts = {};
    for (const [code, raw] of Object.entries(draft)) {
      amounts[code] = raw === "" ? null : Number(raw);
    }
    onSave(editing, amounts);
    setEditing(null);
  }

  async function onFile(source, file) {
    setImportError("");
    const csv = await file.text();
    try {
      const data = await api.taxComparePreview({ engagementId: engagement.id, source, csv });
      setPreview({ source, csv, ...data.preview });
      setEditing(null);
    } catch (error) {
      setImportError(error.message || "Could not read that CSV.");
    }
  }

  function openNote(line) {
    setSelected(line.code);
    setNote(line.note || "");
    setNoteBy(line.noteBy || "");
  }

  return (
    <div className={presenting ? "tax-compare tax-compare-present" : "tax-compare"}>
      <div className="tax-compare-toolbar">
        <p className="tax-kicker">{comparison.banner}</p>
        <div className="tax-compare-actions">
          <Button type="button" variant="secondary" onClick={() => setPresenting((current) => !current)}>
            {presenting ? "Working view" : "Presentation view"}
          </Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={() => onExport("pdf")}>Export comparison</Button>
          <Button type="button" variant="quiet" disabled={busy} onClick={() => onExport("csv")}>Export CSV</Button>
        </div>
      </div>
      <h1>Tax computation - {engagement.entityName}</h1>
      <p className="tax-note">{comparison.profileNote}</p>
      {presenting ? <p className="tax-compare-pitch">{live.pitch}</p> : null}

      <div className="tax-tiles tax-compare-cards">
        <article className="tax-tile">
          <p className="tax-tile-label">{comparison.labels.grok}</p>
          <p className="tax-figure">{money(live.final.grok)}</p>
          <p className="tax-tile-detail">{live.final.label}</p>
        </article>
        <article className="tax-tile">
          <p className="tax-tile-label">{comparison.labels.drake}</p>
          <p className="tax-figure">{money(live.final.drake)}</p>
          <p className="tax-tile-detail">{diffText(live.final.drakeDiff)}</p>
        </article>
        <article className="tax-tile">
          <p className="tax-tile-label">{comparison.labels.third}</p>
          <p className="tax-figure">{money(live.final.chatgpt)}</p>
          <p className="tax-tile-detail">{diffText(live.final.chatgptDiff)}</p>
        </article>
        <article className="tax-tile">
          <p className="tax-tile-label">Match score</p>
          <p className="tax-figure tax-compare-score"><TaxPill tone={scoreTone}>{live.score.label}</TaxPill></p>
          <p className="tax-tile-detail">Within ${comparison.tolerances.match} counts as a match</p>
        </article>
      </div>

      <section className="tax-card">
        <div className="tax-scroll">
          <table className="tax-table tax-compare-table">
            <thead>
              <tr>
                <th>Line</th>
                <th>{comparison.labels.grok}</th>
                <th>{comparison.labels.drake}</th>
                <th>{comparison.labels.third}</th>
                <th>{comparison.labels.diffDrake}</th>
                <th>{comparison.labels.diffThird}</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {live.lines.map((line) => (
                <tr key={line.code} className={selected === line.code ? "tax-row-picked" : undefined}>
                  <td className={line.total ? "tax-compare-total" : undefined}>
                    <button type="button" className="tax-compare-line" onClick={() => openNote(line)}>{line.label}</button>
                  </td>
                  <td className={line.total ? "tax-compare-total" : undefined}>{money(line.grok)}</td>
                  <td className={line.total ? "tax-compare-total" : undefined}>{cell(line, "drake", editing, draft, setDraft)}</td>
                  <td className={line.total ? "tax-compare-total" : undefined}>{cell(line, "chatgpt", editing, draft, setDraft)}</td>
                  <td>{money(line.drakeDiff)}</td>
                  <td>{money(line.chatgptDiff)}</td>
                  <td className="tax-nowrap"><TaxPill tone={PILL[line.status] || "na"}>{PILL_LABEL[line.status] || "Not entered"}</TaxPill></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {presenting ? null : (
          <div className="tax-compare-edits">
            {["drake", "chatgpt"].map((source) => {
              const label = source === "drake" ? comparison.labels.drake : comparison.labels.third;
              const editingThis = editing === source;
              return (
                <div key={source} className="tax-compare-edit">
                  <span className="tax-compare-edit-label">{label}</span>
                  {editingThis ? (
                    <>
                      <Button type="button" disabled={busy} onClick={saveEdit}>Save figures</Button>
                      <Button type="button" variant="secondary" disabled={busy} onClick={() => setEditing(null)}>Cancel</Button>
                    </>
                  ) : (
                    <>
                      <Button type="button" variant="secondary" disabled={busy} aria-label={`Edit figures for ${label}`} onClick={() => startEdit(source)}>Edit figures</Button>
                      <label className="tax-compare-file">
                        Import CSV
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          aria-label={`Import CSV for ${label}`}
                          disabled={busy}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = "";
                            if (file) onFile(source, file);
                          }}
                        />
                      </label>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {importError ? <p className="tax-note">{importError}</p> : null}
        {preview && !presenting ? (
          <div className="tax-compare-preview">
            <h2>Import preview - {preview.source === "drake" ? comparison.labels.drake : comparison.labels.third}</h2>
            <p className="tax-muted">{preview.ready} rows ready. {preview.skipped} rows will not be saved.</p>
            <ul className="tax-compare-flags">
              {preview.rows.map((row, index) => (
                <li key={`${row.lineCode}-${index}`}>
                  <span>{row.lineCode || "(blank)"}</span>
                  <span>{row.label || "Unknown line code"}</span>
                  <span>{row.amount || "-"}</span>
                  <TaxPill tone={row.flag === "ok" ? "received" : "overdue"}>{flagLabel(row.flag)}</TaxPill>
                </li>
              ))}
            </ul>
            <Button type="button" disabled={busy || !preview.ready} onClick={() => onImport(preview.source, preview.csv)}>Save import</Button>
            <Button type="button" variant="secondary" onClick={() => setPreview(null)}>Cancel</Button>
          </div>
        ) : null}
      </section>

      {presenting ? null : (
        <section className="tax-card">
          <h2>Differences</h2>
          {live.differences.length ? (
            <ul className="tax-compare-diffs">
              {live.differences.map((line) => (
                <li key={line.code}>
                  <button type="button" className="tax-compare-line" onClick={() => openNote(line)}>{line.label}</button>
                  <span>{comparison.labels.drake}: {money(line.drakeDiff)}</span>
                  <span>{comparison.labels.third}: {money(line.chatgptDiff)}</span>
                  <TaxPill tone={PILL[line.status]}>{PILL_LABEL[line.status]}</TaxPill>
                  <p>{line.note || "No note yet."}</p>
                </li>
              ))}
            </ul>
          ) : <p className="tax-muted">No minor or differing lines.</p>}
        </section>
      )}

      {presenting || !selectedLine ? null : (
        <section className="tax-card">
          <h2>Why it differs - {selectedLine.label}</h2>
          <label className="tax-compare-label">
            Why it differs
            <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={4} />
          </label>
          <label className="tax-compare-label">
            Reviewed by
            <input value={noteBy} onChange={(event) => setNoteBy(event.target.value)} />
          </label>
          <p className="tax-muted">{noteBy ? `Reviewed by ${noteBy}` : "Not reviewed yet."}</p>
          <Button type="button" disabled={busy} onClick={() => onNote(selectedLine.code, note, noteBy)}>Save note</Button>
        </section>
      )}

      <div className="tax-compare-sources">
        {comparison.columns.map((column) => (
          <section key={column.key} className="tax-card tax-compare-source">
            <h2>{column.label}</h2>
            <p>{column.source}</p>
            <p className="tax-muted">Entered {column.enteredAt || "-"} by {column.enteredBy}</p>
            {presenting ? (
              <p>{column.review.slots.filter((slot) => slot.ticked).map((slot) => slot.label).join(", ") || "Not signed off"}</p>
            ) : (
              <div className="tax-review">
                {column.review.slots.map((slot) => (
                  <label key={slot.key} className="tax-review-box" title={slot.title || slot.label}>
                    <input
                      type="checkbox"
                      checked={slot.ticked}
                      disabled={busy || (!slot.enabled && !slot.ticked)}
                      aria-label={`${slot.label} reviewed ${column.label}`}
                      onChange={(event) => onReview(column.key, slot.key, event.target.checked)}
                    />
                    <span>{slot.label}</span>
                  </label>
                ))}
                <TaxPill tone="count">{column.review.done} of {column.total}</TaxPill>
              </div>
            )}
          </section>
        ))}
      </div>

      {presenting ? null : (
        <section className="tax-card">
          <h2>Changes</h2>
          {comparison.history.length ? (
            <ul className="tax-compare-history">
              {comparison.history.map((row) => (
                <li key={row.id}>{row.actor} changed {row.line} on {row.source} from {row.previous || "-"} to {row.next || "-"} · {row.when}</li>
              ))}
            </ul>
          ) : <p className="tax-muted">No changes yet.</p>}
        </section>
      )}
    </div>
  );
}

function diffText(diff) {
  if (diff === null || diff === undefined) return "Not entered";
  if (diff === 0) return "Same as Grok";
  return `Difference ${money(diff)}`;
}

function flagLabel(flag) {
  if (flag === "ok") return "Ready";
  if (flag === "unknown") return "Unknown line code";
  if (flag === "calculated") return "Calculated";
  return "Check the amount";
}

function cell(line, source, editing, draft, setDraft) {
  if (editing !== source || line.kind !== "input") return money(line[source]);
  return (
    <input
      className="tax-compare-input"
      inputMode="numeric"
      aria-label={`${line.label} ${source === "drake" ? "Drake Tax" : "third column"}`}
      value={draft[line.code] ?? ""}
      onChange={(event) => setDraft((current) => ({ ...current, [line.code]: event.target.value.replace(/[^0-9-]/g, "") }))}
    />
  );
}

function liveComparison(comparison, editing, draft) {
  if (!editing) return comparison;
  const key = columnKey(editing);
  const inputs = {};
  for (const line of comparison.lines) {
    if (line.kind !== "input") continue;
    inputs[line.code] = Object.prototype.hasOwnProperty.call(draft, line.code) ? draft[line.code] : line[key];
  }
  const values = evaluate(comparison.lines, inputs);
  const lines = comparison.lines.map((line) => {
    const next = { ...line, [key]: values[line.code] ?? null };
    next.drakeDiff = gap(next.grok, next.drake);
    next.chatgptDiff = gap(next.grok, next.chatgpt);
    next.drakeStatus = statusFor(next.grok, next.drake, comparison.tolerances);
    next.chatgptStatus = statusFor(next.grok, next.chatgpt, comparison.tolerances);
    const entered = [next.drakeStatus, next.chatgptStatus].filter((state) => state !== "empty");
    next.status = entered.length ? entered.reduce((current, state) => worse(current, state), "match") : "empty";
    return next;
  });
  const score = scoreLines(lines);
  const drakeScore = scoreSource(lines, "drakeStatus");
  const chatScore = scoreSource(lines, "chatgptStatus");
  const finalLine = lines.find((line) => line.code === comparison.final.code) || lines[lines.length - 1];
  return {
    ...comparison,
    lines,
    differences: lines.filter((line) => line.status === "minor" || line.status === "differs"),
    score,
    pitch: `Grok matched Drake Tax on ${drakeScore.matches} of ${drakeScore.total} lines and ${comparison.labels.thirdShort} on ${chatScore.matches} of ${chatScore.total} lines.`,
    final: {
      ...comparison.final,
      drake: key === "drake" ? finalLine.drake : comparison.final.drake,
      chatgpt: key === "chatgpt" ? finalLine.chatgpt : comparison.final.chatgpt,
      drakeDiff: gap(finalLine.grok, key === "drake" ? finalLine.drake : comparison.final.drake),
      chatgptDiff: gap(finalLine.grok, key === "chatgpt" ? finalLine.chatgpt : comparison.final.chatgpt),
    },
  };
}

function gap(grok, other) {
  if (grok === null || grok === undefined || other === null || other === undefined) return null;
  return other - grok;
}

function scoreLines(lines) {
  let total = 0;
  let matches = 0;
  let tone = "empty";
  for (const line of lines) {
    if (line.status === "empty") continue;
    total += 1;
    if (line.status === "match") matches += 1;
    tone = worse(tone, line.status);
  }
  return { matches, total, tone: total ? tone : "empty", label: total ? `${matches} of ${total} lines match` : "Not entered" };
}

function scoreSource(lines, field) {
  let total = 0;
  let matches = 0;
  for (const line of lines) {
    if (line[field] === "empty") continue;
    total += 1;
    if (line[field] === "match") matches += 1;
  }
  return { matches, total };
}
