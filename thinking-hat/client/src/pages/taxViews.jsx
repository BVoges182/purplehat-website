import { useEffect, useRef, useState } from "react";
import { Button } from "../components/ui";
import { TaxPill, statusTone } from "./taxPills";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[char]));
}

function FigureTable({ columns, rows }) {
  return (
    <div className="tax-scroll">
      <table className="tax-table tax-figures">
        <thead>
          <tr>
            {columns.map((column) => <th key={column}>{column}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row.label}-${index}`} className={row.total ? "tax-total" : ""}>
              <td>
                {row.label}
                {row.placeholder ? <span className="tax-flag">{row.placeholder}</span> : null}
                {row.dummy ? <TaxPill tone="idle">Dummy</TaxPill> : null}
                {row.note ? <p className="tax-note">{row.note}</p> : null}
              </td>
              {row.values.map((value, valueIndex) => (
                <td key={valueIndex} className="tax-num">{value}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DocumentParts({ document }) {
  return document.parts.map((part, index) => {
    if (part.type === "prose") {
      return part.paragraphs.map((paragraph, paragraphIndex) => (
        <p key={`${index}-${paragraphIndex}`} className="tax-doc-copy">{paragraph}</p>
      ));
    }
    if (part.type === "note") {
      return <p key={index} className={part.tone === "flag" ? "tax-flag" : "tax-note"}>{part.text}</p>;
    }
    if (part.type === "table") return <FigureTable key={index} columns={part.columns} rows={part.rows} />;
    return null;
  });
}

function documentHtml(document) {
  const parts = document.parts.map((part) => {
    if (part.type === "prose") return part.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("");
    if (part.type === "note") return `<p>${escapeHtml(part.text)}</p>`;
    if (part.type !== "table") return "";
    const head = part.columns.map((column) => `<th>${escapeHtml(column)}</th>`).join("");
    const body = part.rows.map((row) => {
      const cells = row.values.map((value) => `<td>${escapeHtml(value)}</td>`).join("");
      return `<tr><td>${escapeHtml(row.label)}</td>${cells}</tr>`;
    }).join("");
    return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }).join("");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(document.title)}</title></head><body><p>${escapeHtml(document.banner)}</p><h1>${escapeHtml(document.title)}</h1><p>${escapeHtml(document.subtitle)}</p>${parts}</body></html>`;
}

export function DocumentModal({ document: doc, onClose }) {
  useEffect(() => {
    function onKey(event) {
      if (event.key === "Escape") onClose();
    }
    window.document.addEventListener("keydown", onKey);
    return () => window.document.removeEventListener("keydown", onKey);
  }, [onClose]);

  function onPrint() {
    window.document.body.classList.add("tax-printing");
    window.print();
    window.document.body.classList.remove("tax-printing");
  }

  function onDownload() {
    const blob = new Blob([documentHtml(doc)], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `${doc.key}.html`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="tax-modal" role="dialog" aria-modal="true" aria-label={doc.title}>
      <div className="tax-doc-sheet">
        <div className="tax-doc-actions">
          <Button type="button" variant="secondary" onClick={onDownload}>Download</Button>
          <Button type="button" variant="secondary" onClick={onPrint}>Print</Button>
          <Button type="button" onClick={onClose}>Close</Button>
        </div>
        <p className="tax-doc-banner">{doc.banner}</p>
        {doc.marks.map((mark) => <p key={mark} className="tax-doc-banner">{mark}</p>)}
        <h2>{doc.title}</h2>
        <p className="tax-muted">{doc.subtitle}</p>
        <DocumentParts document={doc} />
      </div>
    </div>
  );
}

function Signoff({ review, busy, onToggle }) {
  return (
    <div className="tax-review">
      {review.slots.map((slot) => (
        <label key={slot.key} className="tax-review-box" title={slot.title || slot.label}>
          <input
            type="checkbox"
            checked={slot.ticked}
            disabled={busy || (!slot.enabled && !slot.ticked)}
            aria-label={slot.label}
            onChange={(event) => onToggle(slot.key, event.target.checked)}
          />
          <span>{slot.label}</span>
        </label>
      ))}
      <TaxPill tone="count">{review.done} of {review.total}</TaxPill>
    </div>
  );
}

function PdfPanel({ form, busy, onOpenPdf, onDownload, onRegenerate, onFlorida }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState("");
  const pdf = form.pdf;
  const openRef = useRef(onOpenPdf);
  openRef.current = onOpenPdf;
  useEffect(() => {
    if (!pdf?.ready) {
      setUrl("");
      setFailed("");
      return undefined;
    }
    let alive = true;
    let objectUrl = "";
    setFailed("");
    openRef.current(form.key).then((blob) => {
      if (!alive) return;
      objectUrl = URL.createObjectURL(blob);
      const page = pdf.page > 1 ? `#page=${pdf.page}` : "";
      setUrl(`${objectUrl}${page}`);
    }).catch((error) => {
      if (alive) setFailed(error.message || "Could not open the PDF.");
    });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [form.key, pdf?.ready, pdf?.linesFilled, pdf?.page]);
  return (
    <div>
      <p className="tax-muted">{pdf.yearLabel}. Lines filled: {pdf.linesFilled} of {pdf.linesTotal}.</p>
      <div className="tax-pdf-actions">
        <Button type="button" variant="secondary" disabled={!pdf.ready} onClick={() => onDownload(form.key, `${form.key}.pdf`)}>Download</Button>
        {pdf.hold ? (
          <Button type="button" variant="secondary" disabled={busy} onClick={() => onFlorida(form.key)}>Try download again</Button>
        ) : (
          <Button type="button" variant="secondary" disabled={busy || !pdf.ready} onClick={() => onRegenerate(form.key)}>Regenerate</Button>
        )}
      </div>
      {failed ? <p className="tax-flag">{failed}</p> : null}
      {url ? <iframe className="tax-pdf-frame" title={form.name} src={url} /> : null}
      <div className="tax-pdf-report">
        {pdf.problems?.map((item) => (
          <p key={item.line} className="tax-mismatch">{item.line}. {item.detail}</p>
        ))}
        {pdf.filled?.map((item) => (
          <p key={`${item.line}-${item.value}`} className="tax-muted">{item.line}: {item.value}</p>
        ))}
        {pdf.blank?.map((item) => (
          <p key={item.line} className="tax-muted">{item.line}. Blank. {item.reason}</p>
        ))}
        {pdf.notes?.map((item) => (
          <p key={item.line} className="tax-note">{item.line}. {item.reason}</p>
        ))}
      </div>
    </div>
  );
}

export function FormsView({ engagement, busy, onOpenDoc, onSignoff, onOpenPdf, onDownload, onRegenerate, onFlorida }) {
  const [key, setKey] = useState(engagement.forms[0]?.key || "");
  const form = engagement.forms.find((item) => item.key === key) || engagement.forms[0];
  if (!form) return null;
  return (
    <div>
      <p><TaxPill tone="idle">Dummy - draft</TaxPill> Nothing is filed from this tab.</p>
      <h1>Forms - tax year {engagement.taxYear}</h1>
      <div className="tax-forms">
        <section className="tax-card">
          <h2>Form list</h2>
          <div className="tax-scroll">
            <table className="tax-table">
              <thead>
                <tr>
                  <th>Form</th>
                  <th>Who</th>
                  <th>Due</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {engagement.forms.map((item) => (
                  <tr key={item.key} className={item.key === form.key ? "tax-total" : ""}>
                    <td>
                      <button type="button" className="tax-link" onClick={() => setKey(item.key)}>{item.name}</button>
                    </td>
                    <td>{item.who}</td>
                    <td className="tax-nowrap">{item.dueLabel}</td>
                    <td className="tax-nowrap"><TaxPill tone={statusTone(item.status)}>{item.status}</TaxPill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="tax-card">
          <p className="tax-doc-banner"><TaxPill tone="idle">{form.mark}</TaxPill></p>
          <h2>{form.name}</h2>
          <p className="tax-muted">{form.who}. Due {form.dueLabel}. {form.status}.</p>
          {form.waiting ? <p className="tax-flag">{form.waiting}</p> : null}
          {form.pdf ? (
            <PdfPanel form={form} busy={busy} onOpenPdf={onOpenPdf} onDownload={onDownload} onRegenerate={onRegenerate} onFlorida={onFlorida} />
          ) : (
            <>
              {form.lines.length ? <FigureTable columns={form.columns} rows={form.lines} /> : null}
              {form.note ? <p className="tax-note">{form.note}</p> : null}
            </>
          )}
          <h3>Sign-off</h3>
          <p className="tax-muted">Performed by Ben, then reviewed by Moné, then Drake.</p>
          <Signoff review={form.review} busy={busy} onToggle={(slot, ticked) => onSignoff(form.key, slot, ticked)} />
          {form.key === "8879pe" ? (
            <Button type="button" variant="secondary" onClick={() => onOpenDoc("form-8879pe")}>View draft</Button>
          ) : null}
        </section>
      </div>
    </div>
  );
}

export function EmailsView({ engagement, busy, readOnly, onOpenDoc, onSave, onSend, onRebuild }) {
  const first = engagement.emails.find((message) => message.key === "batch-reminder") || engagement.emails[0];
  const [key, setKey] = useState(first?.key || "");
  const message = engagement.emails.find((item) => item.key === key) || engagement.emails[0];
  const [draft, setDraft] = useState(message?.body || "");

  useEffect(() => {
    setDraft(message?.body || "");
  }, [message?.key, message?.body]);

  if (!message) {
    return <section className="tax-card"><h2>Emails</h2><p className="tax-muted">No emails yet.</p></section>;
  }
  return (
    <div>
      <div className="tax-title-row">
        <h1>{readOnly ? "Messages" : "Emails"}</h1>
        {readOnly ? null : (
          <Button type="button" disabled={busy} onClick={onRebuild}>Remind client</Button>
        )}
      </div>
      {readOnly ? null : <p className="tax-note">Remind client rebuilds the draft from the checklist. Nothing is sent until you click Send.</p>}
      {readOnly ? <p className="tax-lede">A reminder lists everything still needed in one message.</p> : null}
      <div className="tax-split">
        <section className="tax-card">
          <h2>{readOnly ? "Your messages" : "All emails"}</h2>
          <ul className="tax-mail-list">
            {engagement.emails.map((item) => (
              <li key={item.key}>
                <button type="button" className={item.key === message.key ? "tax-mail is-active" : "tax-mail"} onClick={() => setKey(item.key)}>
                  <span className="tax-mail-top">
                    <span>{item.sentLabel || "Draft"}</span>
                    <TaxPill tone={statusTone(item.status)}>{item.status}</TaxPill>
                  </span>
                  <strong>{item.subject}</strong>
                  <span className="tax-muted">{item.direction}. {item.fromName} to {item.toName}</span>
                  <span className="tax-muted">{item.preview}</span>
                  {item.attachments.length ? <span className="tax-muted">Attachment: {item.attachments.map((file) => file.name).join(", ")}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="tax-card">
          <p><TaxPill tone={statusTone(message.status)}>{message.status}</TaxPill> <span className="tax-muted">{message.direction}</span></p>
          <h2>{message.subject}</h2>
          <p className="tax-muted">From {message.fromName} to {message.toName}. {message.sentLabel || "Not sent"}.</p>
          {message.attachments.map((file) => (
            <Button key={file.docKey} type="button" variant="secondary" onClick={() => onOpenDoc(file.docKey)}>{file.name}</Button>
          ))}
          {readOnly || message.statusKey === "sent" ? (
            <pre className="tax-letter">{message.body}</pre>
          ) : (
            <>
              <label className="tax-field" htmlFor="tax-email-body">Draft</label>
              <textarea id="tax-email-body" className="tax-letter-edit" value={draft} onChange={(event) => setDraft(event.target.value)} />
              <div className="tax-actions">
                <Button type="button" variant="secondary" disabled={busy} onClick={() => onSave(message.key, draft)}>Save draft</Button>
                <Button type="button" disabled={busy} onClick={() => onSend(message.key, draft)}>Send</Button>
              </div>
              <p className="tax-note">Send marks the email as sent in this demo. It does not deliver an email.</p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
