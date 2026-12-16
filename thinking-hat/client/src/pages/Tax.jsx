import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import { Alert, Button } from "../components/ui";
import { ComputationView, DocumentModal, EmailsView, FormsView } from "./taxViews";
import "./tax.css";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.csv,.doc,.docx,.txt,.heic";

const ADMIN_TABS = [
  ["planner", "Planner and checklist"],
  ["client", "Client view"],
  ["computation", "Tax computation"],
  ["forms", "Forms"],
  ["emails", "Emails"],
  ["review", "Review"],
  ["dates", "Due dates"],
];

const CLIENT_TABS = [
  ["overview", "Overview"],
  ["upload", "Upload documents"],
  ["messages", "Messages"],
  ["returns", "Your returns"],
  ["signed", "Signed documents"],
  ["help", "Help"],
];

export default function Tax() {
  const { user } = useAuth();
  const admin = user.role === "admin";
  const [tab, setTab] = useState(admin ? "planner" : "overview");
  const [engagement, setEngagement] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [doc, setDoc] = useState(null);

  useEffect(() => {
    let stop = false;
    api.tax()
      .then((data) => {
        if (!stop) setEngagement(data.engagement || null);
      })
      .catch((err) => {
        if (!stop) setError(err.message || "Could not load the tax return.");
      })
      .finally(() => {
        if (!stop) setLoading(false);
      });
    return () => {
      stop = true;
    };
  }, []);

  function apply(data) {
    if (data && Object.prototype.hasOwnProperty.call(data, "engagement")) setEngagement(data.engagement);
    setNotice(data?.message || "");
    setError("");
  }

  async function run(action) {
    setBusy(true);
    setError("");
    try {
      apply(await action());
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function openDoc(key) {
    setError("");
    setBusy(true);
    api.taxDocument(key)
      .then((data) => setDoc(data.document))
      .catch((err) => setError(err.message || "Could not open that document."))
      .finally(() => setBusy(false));
  }

  function viewItem(item) {
    if (item.docKey) {
      openDoc(item.docKey);
      return;
    }
    const file = item.uploads[item.uploads.length - 1];
    if (!file) {
      const when = item.receivedLabel ? ` on ${item.receivedLabel}` : "";
      setNotice(`${item.name} was received${when}. No dummy document is stored for this item yet.`);
      return;
    }
    setError("");
    api.taxDownload(file.id, file.name).catch((err) => setError(err.message || "Could not open that file."));
  }

  function openReminder() {
    return run(async () => {
      const data = await api.taxBuildReminder();
      setTab("emails");
      return data;
    });
  }

  const tabs = admin ? ADMIN_TABS : CLIENT_TABS;
  const portal = (admin && tab === "client") || (!admin && tab === "overview");
  const planner = admin && tab === "planner";
  const computation = admin && tab === "computation";
  const forms = admin && tab === "forms";
  const emails = admin && tab === "emails";
  const messages = !admin && tab === "messages";
  const placeholder = !planner && !portal && !computation && !forms && !emails && !messages;

  return (
    <div className="tax-page">
      <header className="tax-brand">
        <p className="tax-brand-mark">
          FinTeam <span>Tax</span>
          <span className="tax-powered">powered by FinTeam</span>
        </p>
        <p className="tax-brand-side">{admin ? "FinTeam internal" : `Client portal - ${engagement?.portalName || "John Doe"}`}</p>
      </header>
      <div className="tax-layout">
        <nav className="tax-tabs" aria-label="Tax">
          {admin ? <p className="tax-tabs-label">Clients</p> : null}
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={tab === id ? "tax-tab is-active" : "tax-tab"}
              aria-current={tab === id ? "page" : undefined}
              onClick={() => {
                setTab(id);
                setNotice("");
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="tax-main">
          {error ? <div className="tax-alert"><Alert>{error}</Alert></div> : null}
          {notice ? <p className="tax-notice" role="status">{notice}</p> : null}
          {loading ? <p className="tax-muted">Loading the tax return…</p> : null}
          {!loading && (planner || portal) && !engagement ? <Empty admin={admin} /> : null}
          {!loading && engagement && planner ? (
            <Planner
              engagement={engagement}
              busy={busy}
              onPreview={() => {
                setTab("client");
                setNotice("");
              }}
              onEmail={openReminder}
              onTick={(item, ticked) => run(() => api.taxTick(item.id, ticked))}
              onStatus={(item, status) => run(() => api.taxStatus(item.id, { status }))}
              onResetStatus={(item) => run(() => api.taxStatus(item.id, { reset: true }))}
              onReview={(item, slot, ticked) => run(() => api.taxReview(item.id, slot, ticked))}
              onRemindInclude={(item, include) => run(() => api.taxReminderInclude(item.id, include))}
              onFilingStatus={(filing, status) => run(() => api.taxFilingStatus(filing.id, { status }))}
              onFilingReset={(filing) => run(() => api.taxFilingStatus(filing.id, { reset: true }))}
              onView={viewItem}
            />
          ) : null}
          {!loading && engagement && portal ? (
            <Portal
              engagement={engagement}
              busy={busy}
              onUploadItem={(item, file) => run(() => api.taxUploadItem(item.id, file))}
              onUploadFiles={(files) => run(() => api.taxUploadFiles(files))}
            />
          ) : null}
          {!loading && engagement && computation ? <ComputationView engagement={engagement} /> : null}
          {!loading && engagement && forms ? (
            <FormsView engagement={engagement} busy={busy} onOpenDoc={openDoc} onSignoff={(key, slot, ticked) => run(() => api.taxSignoff(key, slot, ticked))} />
          ) : null}
          {!loading && engagement && (emails || messages) ? (
            <EmailsView
              engagement={engagement}
              busy={busy}
              readOnly={messages}
              onOpenDoc={openDoc}
              onRebuild={openReminder}
              onSave={(key, body) => run(() => api.taxSaveEmail(key, body))}
              onSend={(key, body) => run(() => api.taxSendEmail(key, body))}
            />
          ) : null}
          {!loading && placeholder ? <Coming title={tabs.find(([id]) => id === tab)?.[1] || "Tax"} /> : null}
        </div>
      </div>
      {doc ? <DocumentModal document={doc} onClose={() => setDoc(null)} /> : null}
    </div>
  );
}

function Empty({ admin }) {
  return (
    <section className="tax-card">
      <h2>{admin ? "Purple Hat Demo LLC" : "Your return"}</h2>
      <p className="tax-muted">{admin ? "No tax return is open for Purple Hat Demo LLC yet." : "No tax return is open for this account yet."}</p>
    </section>
  );
}

function Coming({ title }) {
  return (
    <section className="tax-card">
      <h2>{title}</h2>
      <p className="tax-muted">Coming in the next build.</p>
    </section>
  );
}

function Tile({ label, value, detail, meter }) {
  return (
    <article className="tax-tile">
      <p className="tax-tile-label">{label}</p>
      <p className="tax-figure">{value}</p>
      {meter ? (
        <div className="tax-meter" aria-hidden="true">
          <span style={{ width: `${meter}%` }} />
        </div>
      ) : null}
      {detail ? <p className="tax-tile-detail">{detail}</p> : null}
    </article>
  );
}

function Planner({ engagement, busy, onPreview, onEmail, onTick, onStatus, onResetStatus, onReview, onRemindInclude, onFilingStatus, onFilingReset, onView }) {
  const { tiles } = engagement;
  const meter = tiles.itemsIn.total ? Math.round((tiles.itemsIn.done / tiles.itemsIn.total) * 100) : 0;
  return (
    <div>
      <p className="tax-kicker">Planner and checklist - as at {engagement.asOfLabel}</p>
      <div className="tax-title-row">
        <h1>{engagement.entityName} - tax year {engagement.taxYear}</h1>
        <div className="tax-actions">
          <Button type="button" variant="secondary" disabled={busy} onClick={onPreview}>Preview client view</Button>
          <Button type="button" disabled={busy} onClick={onEmail}>Remind client</Button>
        </div>
      </div>
      <p className="tax-sub">
        {engagement.entityType}, {engagement.region}. Members {engagement.memberLine}, {engagement.shareLine}. Stage {engagement.stage} of {engagement.stageCount} - {engagement.stageLabel.toLowerCase()}.
      </p>
      <div className="tax-tiles">
        <Tile label="Items in" value={`${tiles.itemsIn.done} of ${tiles.itemsIn.total}`} meter={meter} />
        <Tile label="Next deadline" value={tiles.nextDeadline?.date || "None"} detail={tiles.nextDeadline?.detail} />
        <Tile label="Client info due" value={tiles.clientInfoDue?.date || "None"} detail={tiles.clientInfoDue?.detail} />
        <Tile label="Needs attention" value={`${tiles.needsAttention.count} overdue`} detail={tiles.needsAttention.detail} />
      </div>
      <section className="tax-card">
        <h2>Filings and dates</h2>
        <div className="tax-scroll">
          <table className="tax-table">
            <thead>
              <tr>
                <th>Filing</th>
                <th>Who</th>
                <th>Start collecting</th>
                <th>Client info due</th>
                <th>File by</th>
                <th>Due date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {engagement.filings.map((row) => (
                <tr key={row.id}>
                  <td>{row.filing}</td>
                  <td>{row.who}</td>
                  <td>{row.startCollecting}</td>
                  <td>{row.clientInfoDue}</td>
                  <td>{row.fileBy}</td>
                  <td className="tax-due">{row.dueDate}</td>
                  <td>
                    <StatusPick
                      value={row.status}
                      options={engagement.filingStatuses}
                      manual={row.statusManual}
                      busy={busy}
                      label={`Status for ${row.filing}`}
                      onChange={(status) => onFilingStatus(row, status)}
                      onReset={() => onFilingReset(row)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="tax-card">
        <div className="tax-card-head">
          <h2>Information checklist</h2>
          <div className="tax-legend">
            <span className="tax-tag">Existing = pulled from QuickBooks</span>
            <span className="tax-tag tax-tag-request">Request = ask the client</span>
            <Button type="button" disabled={busy} onClick={onEmail}>Remind client</Button>
          </div>
        </div>
        <ChecklistTable
          title={`Already in our system - ${engagement.existing.ticked} of ${engagement.existing.total} ticked`}
          items={engagement.existing.items}
          statuses={engagement.itemStatuses}
          busy={busy}
          onTick={onTick}
          onStatus={onStatus}
          onResetStatus={onResetStatus}
          onReview={onReview}
          onRemindInclude={onRemindInclude}
          onView={onView}
        />
        <ChecklistTable
          title={`Request from the client - ${engagement.requests.received} of ${engagement.requests.total} received`}
          items={engagement.requests.items}
          statuses={engagement.itemStatuses}
          busy={busy}
          onTick={onTick}
          onStatus={onStatus}
          onResetStatus={onResetStatus}
          onReview={onReview}
          onRemindInclude={onRemindInclude}
          onView={onView}
        />
        {engagement.looseUploads.length ? (
          <div>
            <h3>Files uploaded without a checklist line</h3>
            <ul className="tax-files">
              {engagement.looseUploads.map((file) => <li key={file.id}>{file.name}</li>)}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function ChecklistTable({ title, items, statuses, busy, onTick, onStatus, onResetStatus, onReview, onRemindInclude, onView }) {
  return (
    <div className="tax-scroll">
      <table className="tax-table tax-table-wide">
        <thead>
          <tr>
            <th>Item</th>
            <th>Needed for</th>
            <th>Source</th>
            <th>Due / from</th>
            <th>Status</th>
            <th>Received</th>
            <th>Reviewed by</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr className="tax-group">
            <td colSpan={8}>{title}</td>
          </tr>
          {items.map((item) => (
            <tr key={item.id}>
              <td>
                <p className="tax-item-name">{item.name}</p>
                {!item.ticked && item.sourceKind === "request" ? (
                  <label className="tax-mini">
                    <input
                      type="checkbox"
                      checked={item.remindInclude}
                      disabled={busy}
                      aria-label={`Add to reminder: ${item.name}`}
                      onChange={(event) => onRemindInclude(item, event.target.checked)}
                    />
                    <span>Add to reminder</span>
                  </label>
                ) : null}
              </td>
              <td>{item.neededFor}</td>
              <td><span className={item.sourceKind === "request" ? "tax-tag tax-tag-request" : "tax-tag"}>{item.sourceKind === "request" ? "Request" : "Existing"}</span></td>
              <td>{item.overdue ? <span className="tax-status tax-overdue">{item.fromLabel}</span> : item.fromLabel}</td>
              <td>
                <StatusPick
                  value={item.status}
                  options={statuses}
                  manual={item.statusManual}
                  busy={busy}
                  label={`Status for ${item.name}`}
                  onChange={(status) => onStatus(item, status)}
                  onReset={() => onResetStatus(item)}
                />
              </td>
              <td>
                <label className="tax-check">
                  <input
                    type="checkbox"
                    checked={item.ticked}
                    disabled={busy}
                    aria-label={`Received: ${item.name}`}
                    onChange={(event) => onTick(item, event.target.checked)}
                  />
                  <span>{item.receivedLabel || "Not yet"}</span>
                </label>
              </td>
              <td>
                <div className="tax-review">
                  {item.review.slots.map((slot) => (
                    <label key={slot.key} className="tax-review-box" title={slot.title || slot.label}>
                      <input
                        type="checkbox"
                        checked={slot.ticked}
                        disabled={busy || (!slot.enabled && !slot.ticked)}
                        aria-label={`${slot.label} reviewed ${item.name}`}
                        onChange={(event) => onReview(item, slot.key, event.target.checked)}
                      />
                      <span>{slot.label}</span>
                    </label>
                  ))}
                  <span className="tax-muted">{item.review.done} of {item.review.total}</span>
                </div>
              </td>
              <td>
                {item.ticked ? (
                  <Button type="button" variant="quiet" className="!min-h-11 !px-3" disabled={busy} onClick={() => onView(item)}>View</Button>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatusPick({ value, options, manual, busy, label, onChange, onReset }) {
  return (
    <div className="tax-status-pick">
      <select className="tax-select" aria-label={label} value={value} disabled={busy} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
      {manual ? (
        <>
          <span className="tax-tag">Manual</span>
          <button type="button" className="tax-link" disabled={busy} onClick={onReset}>Reset to automatic</button>
        </>
      ) : null}
    </div>
  );
}

function Portal({ engagement, busy, onUploadItem, onUploadFiles }) {
  const [showMore, setShowMore] = useState(false);
  const { have } = engagement;
  return (
    <div>
      <p className="tax-kicker">Client view - what John and Betty see - {engagement.asOfLabel}</p>
      <h1 className="tax-greeting">
        {engagement.greetingLead} <em>{engagement.greetingEmphasis}</em>
      </h1>
      <p className="tax-lede">{engagement.lede}</p>
      <section className="tax-card">
        <div className="tax-progress-head">
          <h2>Your progress</h2>
          <p className="tax-badge">Stage {engagement.stage} of {engagement.stageCount} - {engagement.stageLabel}</p>
        </div>
        <div className="tax-stages">
          {engagement.stages.map((stage) => {
            const state = stage.n < engagement.stage ? "is-done" : stage.n === engagement.stage ? "is-current" : "";
            return (
              <div key={stage.n} className={`tax-stage ${state}`}>
                <div className="tax-stage-bar" />
                <p>{stage.n}. {stage.label}</p>
              </div>
            );
          })}
        </div>
      </section>
      <div className="tax-tiles tax-tiles-3">
        <Tile label="Next date" value={engagement.clientTiles.nextDate.date} detail={engagement.clientTiles.nextDate.detail} />
        <Tile label="Business return" value={engagement.clientTiles.businessReturn.date} detail={engagement.clientTiles.businessReturn.detail} />
        <Tile label="Your personal returns" value={engagement.clientTiles.personalReturns.date} detail={engagement.clientTiles.personalReturns.detail} />
      </div>
      <div className="tax-split">
        <section className="tax-card">
          <h2>What we still need from you ({engagement.stillNeed.length})</h2>
          {engagement.stillNeed.map((item) => (
            <div key={item.id} className="tax-need">
              <div className="tax-need-copy">
                <span className="tax-box" aria-hidden="true" />
                <div>
                  <p>{item.clientLabel}</p>
                  {item.clientNote ? <p className={item.noteTone === "soon" ? "tax-soon" : "tax-note"}>{item.clientNote}</p> : null}
                </div>
              </div>
              <UploadButton item={item} busy={busy} onFile={onUploadItem} />
            </div>
          ))}
          <DropZone busy={busy} onFiles={onUploadFiles} />
          {engagement.looseUploads.length ? (
            <ul className="tax-files">
              {engagement.looseUploads.map((file) => <li key={file.id}>{file.name} received</li>)}
            </ul>
          ) : null}
        </section>
        <div>
          <section className="tax-card">
            <h2>What we have ({have.done} of {have.total})</h2>
            {have.featured.map((row) => (
              <div key={row.key} className="tax-have-row">
                <p><span className="tax-tick" aria-hidden="true">✓ </span>{row.label}</p>
                <span>{row.status}</span>
              </div>
            ))}
            {have.more.length ? (
              <button type="button" className="tax-more" aria-expanded={showMore} onClick={() => setShowMore((open) => !open)}>
                {showMore ? "Hide the other items" : `+ ${have.more.length} more items we already hold`}
              </button>
            ) : null}
            {showMore ? have.more.map((row) => (
              <div key={row.key} className="tax-have-row">
                <p><span className="tax-tick" aria-hidden="true">✓ </span>{row.label}</p>
                <span>{row.status}</span>
              </div>
            )) : null}
          </section>
          <section className="tax-card">
            <h2>What we're doing now</h2>
            {engagement.activities.map((row) => (
              <div key={row.id} className="tax-doing-row">
                <p>{row.title}</p>
                <span className={`tax-pill tax-pill-${row.tone === "now" ? "now" : row.tone === "done" ? "done" : ""}`}>{row.whenLabel}</span>
              </div>
            ))}
          </section>
          <p className="tax-privacy">{engagement.privacyNote}</p>
        </div>
      </div>
    </div>
  );
}

function UploadButton({ item, busy, onFile }) {
  const input = useRef(null);
  return (
    <>
      <Button type="button" className="!min-h-11 !px-4" disabled={busy} onClick={() => input.current?.click()}>Upload</Button>
      <input
        ref={input}
        className="tax-file"
        type="file"
        accept={ACCEPT}
        aria-label={`Upload ${item.clientLabel}`}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(item, file);
        }}
      />
    </>
  );
}

function DropZone({ busy, onFiles }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  return (
    <div
      className={over ? "tax-drop is-over" : "tax-drop"}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const files = [...event.dataTransfer.files];
        if (files.length) onFiles(files);
      }}
    >
      <button type="button" className="tax-drop-button" disabled={busy} onClick={() => input.current?.click()}>
        Drag files here or click Upload. PDF, Excel or a phone photo is fine.
      </button>
      <input
        ref={input}
        className="tax-file"
        type="file"
        accept={ACCEPT}
        multiple
        aria-label="Upload files"
        onChange={(event) => {
          const files = [...event.target.files];
          event.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </div>
  );
}
