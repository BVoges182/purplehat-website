import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import { Alert, Button } from "../components/ui";
import { DocumentModal, EmailsView, FormsView } from "./taxViews";
import { ComparisonView } from "./taxCompareView";
import { ClientForm, DashboardView, GlossaryView } from "./taxFirmViews";
import { ClickUpPanel } from "./taxClickupPanel";
import { StatusPick, TaxPill } from "./taxPills";
import "./tax.css";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.csv,.doc,.docx,.txt,.heic";
const CLIENT_KEY = "finteamTaxClient";

const ADMIN_TABS = [
  ["dashboard", "Dashboard"],
  ["planner", "Planner and checklist"],
  ["client", "Client view"],
  ["clients", "Clients"],
  ["computation", "Tax computation"],
  ["dates", "Due dates"],
  ["emails", "Emails"],
  ["forms", "Forms"],
  ["glossary", "Glossary"],
  ["review", "Review"],
];

const CLIENT_TABS = [
  ["overview", "Overview"],
  ["upload", "Upload documents"],
  ["messages", "Messages"],
  ["returns", "Your returns"],
  ["signed", "Signed documents"],
  ["help", "Help"],
  ["glossary", "Glossary"],
];

export default function Tax() {
  const { user } = useAuth();
  const admin = user.role === "admin" || Boolean(user.taxAccess);
  const [tab, setTab] = useState(admin ? "dashboard" : "overview");
  const [engagement, setEngagement] = useState(null);
  const [firm, setFirm] = useState(null);
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [doc, setDoc] = useState(null);
  const [clickupItem, setClickupItem] = useState(null);
  const [clickupFocus, setClickupFocus] = useState(0);

  useEffect(() => {
    let stop = false;
    const params = new URLSearchParams(window.location.search);
    const fromLink = Number(params.get("engagement") || 0);
    const itemId = Number(params.get("item") || 0);
    const stored = Number(sessionStorage.getItem(CLIENT_KEY) || 0);
    api.tax(admin && (fromLink || stored) ? (fromLink || stored) : undefined)
      .then((data) => {
        if (stop) return;
        setEngagement(data.engagement || null);
        setFirm(data.firm || null);
        if (admin && itemId) {
          setTab("planner");
          setClickupFocus(itemId);
        }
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
  }, [admin]);

  function apply(data) {
    if (data && Object.prototype.hasOwnProperty.call(data, "engagement")) setEngagement(data.engagement);
    if (data?.firm) setFirm(data.firm);
    if (data?.engagement?.id) sessionStorage.setItem(CLIENT_KEY, String(data.engagement.id));
    setNotice(data?.message || "");
    setError("");
  }

  async function selectClient(id, nextTab) {
    setBusy(true);
    setError("");
    try {
      const data = await api.tax(id);
      apply(data);
      setAdding(false);
      if (nextTab) setTab(nextTab);
    } catch (err) {
      setError(err.message || "Could not open that client.");
    } finally {
      setBusy(false);
    }
  }

  async function saveClient(body) {
    setBusy(true);
    setError("");
    try {
      const data = await api.taxSaveClient(body);
      apply(data);
      setAdding(false);
      setTab("planner");
    } catch (err) {
      setError(err.message || "Could not save that client.");
    } finally {
      setBusy(false);
    }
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

  useEffect(() => {
    if (!clickupFocus || tab !== "planner") return;
    document.getElementById(`tax-item-${clickupFocus}`)?.scrollIntoView({ block: "center", inline: "nearest" });
  }, [clickupFocus, tab, engagement]);

  function openClickUp(item) {
    setClickupItem(item);
    setClickupFocus(item.id);
    setTab("planner");
  }

  function saveClickUp(form) {
    const body = {
      name: form.name,
      description: form.description,
      assignees: form.assignees,
      priority: form.priority,
      dueOn: form.dueOn,
      link: form.link,
      engagementId: engagement?.id,
    };
    const action = clickupItem?.clickup
      ? api.taxClickUpUpdate(clickupItem.id, body)
      : api.taxClickUpCreate({ ...body, itemId: clickupItem.id });
    return run(async () => {
      const data = await action;
      setClickupItem(null);
      return data;
    });
  }

  function removeClickUp() {
    return run(async () => {
      const data = await api.taxClickUpRemove(clickupItem.id);
      setClickupItem(null);
      return data;
    });
  }

  function openReminder() {
    return run(async () => {
      const data = await api.taxBuildReminder(engagement?.id);
      setTab("emails");
      return data;
    });
  }

  const portal = (admin && tab === "client") || (!admin && tab === "overview");
  const planner = admin && tab === "planner";
  const computation = admin && tab === "computation";
  const forms = admin && tab === "forms";
  const emails = admin && tab === "emails";
  const messages = !admin && tab === "messages";
  const firmPage = admin && (tab === "dashboard" || tab === "clients");
  const glossary = tab === "glossary";
  const placeholder = !planner && !portal && !computation && !forms && !emails && !messages && !firmPage && !glossary;

  return (
    <div className="tax-page">
      <header className="tax-brand">
        <p className="tax-brand-mark">
          FinTeam <span>Tax</span>
          <span className="tax-powered">powered by FinTeam</span>
        </p>
        {admin && firm ? (
          <label className="tax-switch">
            Client
            <select aria-label="Client" value={engagement?.id || ""} onChange={(event) => selectClient(Number(event.target.value))}>
              {firm.clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
            </select>
          </label>
        ) : null}
        <p className="tax-brand-side">{admin ? `FinTeam internal - ${user.name || "FinTeam"}` : `Client portal - ${engagement?.portalName || "John Doe"}`}</p>
      </header>
      <div className="tax-layout">
        <nav className="tax-tabs" aria-label="Tax">
          {admin ? (
            ADMIN_TABS.map(([id, label]) => (
              <button key={id} type="button" className={tab === id ? "tax-tab is-active" : "tax-tab"} aria-current={tab === id ? "page" : undefined} onClick={() => { setTab(id); setNotice(""); setAdding(false); }}>{label}</button>
            ))
          ) : CLIENT_TABS.map(([id, label]) => (
            <button key={id} type="button" className={tab === id ? "tax-tab is-active" : "tax-tab"} aria-current={tab === id ? "page" : undefined} onClick={() => { setTab(id); setNotice(""); }}>{label}</button>
          ))}
        </nav>
        <div className="tax-main">
          {error ? <div className="tax-alert"><Alert>{error}</Alert></div> : null}
          {notice ? <p className="tax-notice" role="status">{notice}</p> : null}
          {loading ? <p className="tax-muted">Loading the tax return…</p> : null}
          {!loading && admin && tab === "dashboard" && firm ? (
            <DashboardView
              firm={firm}
              onOpen={(id) => selectClient(id, "planner")}
              onEdit={(id) => { setAdding(false); selectClient(id, "clients"); }}
              onAdd={() => { setAdding(true); setTab("clients"); setNotice(""); }}
              onManage={() => { setAdding(false); setTab("clients"); setNotice(""); }}
            />
          ) : null}
          {!loading && admin && tab === "clients" && firm ? (
            <ClientForm
              client={adding ? null : engagement}
              catalog={firm.checklistCatalog}
              entityTypes={firm.entityTypes}
              busy={busy}
              onCancel={() => { setAdding(false); setTab("dashboard"); }}
              onSave={saveClient}
            />
          ) : null}
          {!loading && tab === "glossary" ? <GlossaryView /> : null}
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
              onStage={(stage) => run(() => api.taxStage(engagement.id, { stage }))}
              onStageReset={() => run(() => api.taxStage(engagement.id, { reset: true }))}
              onView={viewItem}
              onClickUp={openClickUp}
              clickupFocus={clickupItem?.id || clickupFocus}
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
          {!loading && engagement && computation && engagement.comparison ? (
            <ComparisonView
              engagement={engagement}
              busy={busy}
              onSave={(source, amounts) => run(() => api.taxCompareSave({ engagementId: engagement.id, source, amounts }))}
              onImport={async (source, csv) => {
                setBusy(true);
                setError("");
                try {
                  apply(await api.taxCompareImport({ engagementId: engagement.id, source, csv }));
                } catch (err) {
                  setError(err.message || "Could not import those figures.");
                  throw err;
                } finally {
                  setBusy(false);
                }
              }}
              onNote={(lineCode, body, reviewedBy) => run(() => api.taxCompareNote({ engagementId: engagement.id, lineCode, body, reviewedBy }))}
              onReview={(source, slot, ticked) => run(() => api.taxCompareReview({ engagementId: engagement.id, source, slot, ticked }))}
              onExport={(kind) => api.taxCompareExport(engagement.id, kind).catch((err) => setError(err.message || "Could not export the comparison."))}
            />
          ) : null}
          {!loading && engagement && computation && !engagement.comparison ? <Plain title="Tax computation" text="No tax computation is stored for this client yet." /> : null}
          {!loading && engagement && forms && engagement.forms.length ? (
            <FormsView
              engagement={engagement}
              busy={busy}
              onOpenDoc={openDoc}
              onSignoff={(key, slot, ticked) => run(() => api.taxSignoff(key, slot, ticked, engagement.id))}
              onOpenPdf={(key) => api.taxFormPdf(key, engagement.id)}
              onDownload={(key, filename) => api.taxFormDownload(key, engagement.id, filename).catch((err) => setError(err.message || "Could not download that PDF."))}
              onRegenerate={(key) => run(() => api.taxFormRegenerate(key, engagement.id))}
              onFlorida={(key) => run(() => api.taxFloridaRetry(key, engagement.id))}
            />
          ) : null}
          {!loading && engagement && forms && !engagement.forms.length ? <Plain title="Forms" text="No forms are stored for this client yet." /> : null}
          {!loading && engagement && (emails || messages) ? (
            <EmailsView
              engagement={engagement}
              busy={busy}
              readOnly={messages}
              onOpenDoc={openDoc}
              onRebuild={openReminder}
              onSave={(key, body) => run(() => api.taxSaveEmail(key, body, engagement.id))}
              onSend={(key, body) => run(() => api.taxSendEmail(key, body, engagement.id))}
            />
          ) : null}
          {!loading && placeholder ? <Coming title={[...ADMIN_TABS, ...CLIENT_TABS].find(([id]) => id === tab)?.[1] || "Tax"} /> : null}
        </div>
      </div>
      {doc ? <DocumentModal document={doc} onClose={() => setDoc(null)} /> : null}
      {clickupItem && engagement?.clickup ? (
        <ClickUpPanel
          engagement={engagement}
          item={clickupItem}
          busy={busy}
          onClose={() => setClickupItem(null)}
          onSave={saveClickUp}
          onRemove={removeClickUp}
        />
      ) : null}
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

function Plain({ title, text }) {
  return (
    <section className="tax-card">
      <h2>{title}</h2>
      <p className="tax-muted">{text}</p>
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

function Planner({ engagement, busy, onPreview, onEmail, onTick, onStatus, onResetStatus, onReview, onRemindInclude, onFilingStatus, onFilingReset, onStage, onStageReset, onView, onClickUp, clickupFocus }) {
  const { tiles, progress } = engagement;
  const reviews = progress?.reviews || { ben: 0, mone: 0, drake: 0 };
  return (
    <div>
      <p className="tax-kicker">Planner and checklist - as at {engagement.asOfLabel}</p>
      <div className="tax-title-row">
        <h1>{engagement.entityName} - tax year {engagement.taxYear}</h1>
        <div className="tax-actions">
          <Button type="button" variant="secondary" disabled={busy} onClick={onPreview}>Preview client view</Button>
          <Button type="button" disabled={busy} onClick={onEmail}>Remind client ({progress.outstanding} outstanding)</Button>
        </div>
      </div>
      <p className="tax-sub">
        {engagement.entityType}, {engagement.region}. {engagement.whoLine}. {engagement.chips?.length ? `Returns: ${engagement.chips.join(", ")}.` : ""}
      </p>
      <section className="tax-card">
        <div className="tax-progress">
          <div>
            <p className="tax-kicker">Overall progress</p>
            <p className="tax-figure">{progress.percent}%</p>
            <div className="tax-meter" aria-hidden="true"><span style={{ width: `${progress.percent}%` }} /></div>
            <p>{progress.received} of {progress.total} items received</p>
            <p>{progress.completed || 0} of {progress.total} completed</p>
            <p className="tax-muted">{progress.fromSystem} from our system, {progress.fromClient} from the client - {progress.outstanding} outstanding, {progress.overdue} overdue</p>
          </div>
          <div>
            <div className="tax-card-head">
              <p className="tax-kicker">Stage {engagement.stage} of {engagement.stageCount} - {engagement.stageFirmLabel}</p>
              <label className="tax-mini">
                Change stage
                <select className="tax-select" aria-label="Change stage" value={String(engagement.stage)} disabled={busy} onChange={(event) => onStage(Number(event.target.value))}>
                  {engagement.stages.map((stage) => <option key={stage.n} value={stage.n}>{stage.n}. {stage.firm}</option>)}
                </select>
              </label>
            </div>
            {engagement.stageManual ? <button type="button" className="tax-link" disabled={busy} onClick={onStageReset}>Reset to automatic</button> : null}
          </div>
        </div>
        <ol className="tax-stage-strip">
          {engagement.stages.map((stage) => (
            <li key={stage.n} className={stage.n < engagement.stage ? "is-done" : stage.n === engagement.stage ? "is-current" : ""}>
              {stage.n}. {stage.firm}
            </li>
          ))}
        </ol>
        <div className="tax-tiles">
          <Tile label="Next deadline" value={tiles.nextDeadline?.date || "None"} detail={tiles.nextDeadline?.detail} />
          <Tile label="Client info due" value={tiles.clientInfoDue?.date || "None"} detail={tiles.clientInfoDue?.detail} />
          <Tile label="Needs attention" value={`${tiles.needsAttention.count} overdue`} detail={tiles.needsAttention.detail} />
          <Tile label="Reviewed by" value={`Ben ${reviews.ben} · Moné ${reviews.mone} · Drake ${reviews.drake}`} detail={`Items signed off, of ${progress.received} received`} />
        </div>
      </section>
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
            <TaxPill tone="books" title="Already in our system - pulled from QuickBooks">QuickBooks</TaxPill>
            <TaxPill tone="ask" title="We need to ask the client for this">Ask client</TaxPill>
            <TaxPill tone="files" title="Already held by FinTeam">FinTeam files</TaxPill>
          </div>
        </div>
        {engagement.clickup && !engagement.clickup.connected ? (
          <p className="tax-clickup-banner">ClickUp connection not set up yet - tasks are saved here only.</p>
        ) : null}
        <ChecklistTable
          title={`Already in our system - ${engagement.existing.ticked} of ${engagement.existing.total} received`}
          items={engagement.existing.items}
          statuses={engagement.itemStatuses}
          busy={busy}
          activeId={clickupFocus}
          onTick={onTick}
          onStatus={onStatus}
          onResetStatus={onResetStatus}
          onReview={onReview}
          onRemindInclude={onRemindInclude}
          onView={onView}
          onClickUp={onClickUp}
        />
        <ChecklistTable
          title={`Request from the client - ${engagement.requests.received} of ${engagement.requests.total} received`}
          items={engagement.requests.items}
          statuses={engagement.itemStatuses}
          busy={busy}
          activeId={clickupFocus}
          onTick={onTick}
          onStatus={onStatus}
          onResetStatus={onResetStatus}
          onReview={onReview}
          onRemindInclude={onRemindInclude}
          onView={onView}
          onClickUp={onClickUp}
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

function ChecklistTable({ title, items, statuses, busy, activeId, onTick, onStatus, onResetStatus, onReview, onRemindInclude, onView, onClickUp }) {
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
            <th>View</th>
            <th>ClickUp</th>
          </tr>
        </thead>
        <tbody>
          <tr className="tax-group">
            <td colSpan={9}>{title}</td>
          </tr>
          {items.map((item) => (
            <tr key={item.id} id={`tax-item-${item.id}`} className={activeId === item.id ? "tax-row-picked" : undefined}>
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
              <td>
                <TaxPill tone={item.sourceTag?.key || (item.sourceKind === "request" ? "ask" : "books")} title={item.sourceTag?.title}>
                  {item.sourceTag?.label || (item.sourceKind === "request" ? "Ask client" : "QuickBooks")}
                </TaxPill>
              </td>
              <td>{item.overdue ? <TaxPill tone="overdue">{item.fromLabel}</TaxPill> : item.fromLabel}</td>
              <td className="tax-nowrap">
                <StatusPick
                  value={item.status}
                  options={statuses}
                  manual={item.statusManual}
                  busy={busy}
                  canComplete={item.review.done === item.review.total}
                  label={`Status for ${item.name}`}
                  onChange={(status) => onStatus(item, status)}
                  onReset={() => onResetStatus(item)}
                />
              </td>
              <td className="tax-nowrap">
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
              <td className="tax-nowrap">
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
                  <TaxPill tone="count">{item.review.done} of {item.review.total}</TaxPill>
                </div>
              </td>
              <td className="tax-nowrap">
                {item.ticked ? (
                  <Button type="button" variant="quiet" className="!min-h-11 !px-3" disabled={busy} onClick={() => onView(item)}>View</Button>
                ) : null}
              </td>
              <td className="tax-nowrap">
                {item.clickup ? (
                  <button type="button" className="tax-clickup-chip" disabled={busy} aria-label={item.clickup.chip} onClick={() => onClickUp(item)}>
                    <span className="tax-clickup-faces" aria-hidden="true">
                      {item.clickup.assigneeLabels.map((name) => <span key={name} className="tax-clickup-face">{name.slice(0, 1).toUpperCase()}</span>)}
                    </span>
                    <span>{item.clickup.assigneeLabels.join(", ")}</span>
                    <span>{item.clickup.chipStatus}</span>
                  </button>
                ) : (
                  <button type="button" className="tax-clickup-add" disabled={busy} aria-label={`Add ClickUp task for ${item.name}`} onClick={() => onClickUp(item)}>+ ClickUp task</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Portal({ engagement, busy, onUploadItem, onUploadFiles }) {
  const [showMore, setShowMore] = useState(false);
  const { have } = engagement;
  return (
    <div>
      <p className="tax-kicker">Client view - {engagement.clientKey === "purple-hat" ? "what John and Betty see" : `what ${engagement.portalName} sees`} - {engagement.asOfLabel}</p>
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
                <TaxPill tone="received">{row.status}</TaxPill>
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
                <TaxPill tone="received">{row.status}</TaxPill>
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
