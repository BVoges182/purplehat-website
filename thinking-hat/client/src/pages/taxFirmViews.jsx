import { useEffect, useMemo, useState } from "react";
import { Button } from "../components/ui";
import { GLOSSARY, GLOSSARY_FILTERS } from "./taxGlossary";
import { TaxPill } from "./taxPills";

const EMPTY_CLIENT = {
  legalName: "",
  tradingName: "",
  entityType: "Partnership",
  state: "Florida",
  city: "",
  ein: "Dummy",
  taxYear: 2026,
  contact: "",
  contactEmail: "",
  accountingSystem: "QuickBooks",
  preparer: "Ben, Moné, Drake",
  members: [{ name: "", role: "Member", share: "" }],
  returns: [],
};

function stageTone(label) {
  if (label === "Waiting on client") return "wait";
  if (label === "In review") return "review";
  if (label === "All received") return "received";
  return "navy";
}

export function DashboardView({ firm, onOpen, onEdit, onAdd, onManage }) {
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("all");
  const clients = firm.clients.filter((client) => {
    const hay = `${client.name} ${client.description} ${client.shortName}`.toLowerCase();
    const matchesQuery = hay.includes(query.trim().toLowerCase());
    const matchesStage = stage === "all" || String(client.stage) === stage;
    return matchesQuery && matchesStage;
  });
  const tiles = [
    ["Clients", firm.tiles.clients.count, firm.tiles.clients.detail],
    ["Returns", firm.tiles.returns.count, firm.tiles.returns.detail],
    ["Items received", `${firm.tiles.items.done} of ${firm.tiles.items.total}`, `${firm.tiles.items.percent}% across all clients, ${firm.tiles.items.completed || 0} completed`, firm.tiles.items.percent],
    ["In review", firm.tiles.inReview.count, firm.tiles.inReview.detail],
    ["Filed", firm.tiles.filed.count, firm.tiles.filed.detail],
    ["Overdue items", firm.tiles.overdue.count, firm.tiles.overdue.detail, null, true],
  ];
  return (
    <div>
      <p className="tax-kicker">Dashboard - tax year {firm.taxYear} - as at {firm.asOfLabel}</p>
      <div className="tax-title-row">
        <h1>All clients</h1>
        <div className="tax-actions">
          <Button type="button" variant="secondary" onClick={onManage}>Manage clients</Button>
          <Button type="button" onClick={onAdd}>+ Add client</Button>
        </div>
      </div>
      <p className="tax-sub">Progress across every tax client. Click Open to go to a client's planner.</p>
      <div className="tax-firm-tiles">
        {tiles.map(([label, value, detail, meter, alert]) => (
          <article key={label} className="tax-tile">
            <p className="tax-tile-label">{label}</p>
            <p className={alert ? "tax-figure tax-figure-alert" : "tax-figure"}>{value}</p>
            {meter ? <div className="tax-meter" aria-hidden="true"><span style={{ width: `${meter}%` }} /></div> : null}
            <p className="tax-tile-detail">{detail}</p>
          </article>
        ))}
      </div>
      <section className="tax-card">
        <div className="tax-card-head">
          <h2>Firm progress by stage</h2>
          <p className="tax-muted">Where each client is in the 10 stages</p>
        </div>
        <ol className="tax-firm-stages">
          {firm.stages.map((item) => (
            <li key={item.n} className={item.clients.length ? "is-on" : ""}>
              <span className="tax-firm-bar" />
              <span className="tax-firm-stage-name">{item.n}. {item.label}</span>
              {item.clients.map((name) => <TaxPill key={name} tone="navy">{name}</TaxPill>)}
            </li>
          ))}
        </ol>
      </section>
      <section className="tax-card">
        <div className="tax-card-head">
          <h2>Clients</h2>
          <div className="tax-legend">
            <input className="tax-input" value={query} placeholder="Search clients" aria-label="Search clients" onChange={(event) => setQuery(event.target.value)} />
            <select className="tax-select" aria-label="All stages" value={stage} onChange={(event) => setStage(event.target.value)}>
              <option value="all">All stages</option>
              {firm.stages.map((item) => <option key={item.n} value={item.n}>{item.n}. {item.label}</option>)}
            </select>
          </div>
        </div>
        <div className="tax-scroll">
          <table className="tax-table tax-client-table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Returns</th>
                <th>Progress</th>
                <th>Stage</th>
                <th>Next due</th>
                <th>Outstanding</th>
                <th>Reviewed by (items)</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {clients.map((client) => (
                <tr key={client.id} onClick={() => onOpen(client.id)}>
                  <td>
                    <strong>{client.name}</strong>
                    <p className="tax-muted">{client.description}</p>
                  </td>
                  <td>
                    <div className="tax-chips">
                      {client.chips.map((chip) => <TaxPill key={chip} tone="files">{chip}</TaxPill>)}
                    </div>
                  </td>
                  <td>
                    <div className="tax-meter" aria-hidden="true"><span style={{ width: `${client.progress.percent}%` }} /></div>
                    <p>{client.progress.percent}%</p>
                    <p className="tax-muted">{client.progress.received} of {client.progress.total} received</p>
                    <p className="tax-muted">{client.progress.completed || 0} of {client.progress.total} completed</p>
                  </td>
                  <td>
                    <TaxPill tone={stageTone(client.stageLabel)}>{client.stageLabel}</TaxPill>
                    <p className="tax-muted">{client.stage} of 10</p>
                  </td>
                  <td>
                    <strong>{client.nextDue?.date || "None"}</strong>
                    <p className="tax-muted">{client.nextDue?.detail}</p>
                  </td>
                  <td>
                    <strong>{client.outstanding}</strong>
                    <p className={client.overdue ? "tax-overdue" : "tax-muted"}>{client.overdue ? `${client.overdue} overdue` : "None overdue"}</p>
                  </td>
                  <td>Ben {client.reviews.ben} · Moné {client.reviews.mone} · Drake {client.reviews.drake}</td>
                  <td>
                    <div className="tax-actions">
                      <Button type="button" variant="quiet" className="!min-h-11 !px-3" onClick={(event) => { event.stopPropagation(); onEdit(client.id); }}>Edit</Button>
                      <Button type="button" className="!min-h-11 !px-3" onClick={(event) => { event.stopPropagation(); onOpen(client.id); }}>Open</Button>
                    </div>
                  </td>
                </tr>
              ))}
              {!clients.length ? <tr><td colSpan={8}>No clients match that search.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function GlossaryView() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const counts = useMemo(() => {
    const tally = { All: GLOSSARY.length };
    for (const form of GLOSSARY) tally[form.category] = (tally[form.category] || 0) + 1;
    return tally;
  }, []);
  const forms = GLOSSARY.filter((form) => {
    const matchesFilter = filter === "All" || form.category === filter;
    const hay = `${form.name} ${form.title} ${form.what} ${form.category}`.toLowerCase();
    return matchesFilter && hay.includes(query.trim().toLowerCase());
  });
  return (
    <div>
      <p className="tax-kicker">Glossary - tax year 2026</p>
      <h1>Tax forms glossary</h1>
      <p className="tax-sub">A plain-language guide to the forms we use. Download a blank copy of any form.</p>
      <div className="tax-glossary-tools">
        <input className="tax-input" value={query} placeholder="Search forms, e.g. 1065, K-1, payroll" aria-label="Search forms" onChange={(event) => setQuery(event.target.value)} />
        <div className="tax-filters" role="group" aria-label="Form category">
          {GLOSSARY_FILTERS.map((name) => (
            <button key={name} type="button" className={filter === name ? "tax-filter is-active" : "tax-filter"} onClick={() => setFilter(name)}>
              {name} ({counts[name] || 0})
            </button>
          ))}
        </div>
        <p className="tax-muted">{forms.length} forms</p>
      </div>
      <div className="tax-glossary">
        {forms.map((form) => (
          <article key={form.key} className="tax-card tax-glossary-card">
            <div className="tax-card-head">
              <h2>{form.name}</h2>
              <TaxPill tone={form.category === "Payroll" ? "wait" : form.category === "State" ? "review" : "navy"}>{form.category}</TaxPill>
            </div>
            <p className="tax-muted">{form.title}</p>
            <p><strong>What it is: </strong>{form.what}</p>
            <p><strong>Who files it: </strong>{form.who}</p>
            <p><strong>When it is due: </strong>{form.when}</p>
            <p className="tax-glossary-download">
              <a className="tax-download" href={form.pdf} target="_blank" rel="noopener noreferrer">Download blank form</a>
              <span className="tax-muted">{form.about}</span>
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}

export function ClientForm({ client, catalog, entityTypes, busy, onSave, onCancel }) {
  const [form, setForm] = useState(EMPTY_CLIENT);
  useEffect(() => {
    if (!client) {
      setForm(EMPTY_CLIENT);
      return;
    }
    setForm({
      legalName: client.entityName || "",
      tradingName: client.tradingName || "",
      entityType: client.entityType || "Partnership",
      state: client.region || "Florida",
      city: client.city || "",
      ein: client.ein || "Dummy",
      taxYear: client.taxYear || 2026,
      contact: client.contactName || "",
      contactEmail: client.contactEmail || "",
      accountingSystem: client.accountingSystem || "QuickBooks",
      preparer: client.preparer || "Ben, Moné, Drake",
      members: client.members?.length ? client.members.map((member) => ({ ...member })) : [{ name: "", role: "", share: "" }],
      returns: client.returns || [],
    });
  }, [client]);
  const groups = (catalog || []).filter((group) => form.returns.includes(group.key));
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  function setField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  function setMember(index, key, value) {
    setForm((current) => ({
      ...current,
      members: current.members.map((member, item) => (item === index ? { ...member, [key]: value } : member)),
    }));
  }
  return (
    <form className="tax-form" onSubmit={(event) => { event.preventDefault(); onSave(client?.id ? { ...form, id: client.id } : form); }}>
      <div className="tax-title-row">
        <h1>{client ? `Edit ${client.entityName}` : "Add client"}</h1>
        <div className="tax-actions">
          <Button type="button" variant="secondary" disabled={busy} onClick={onCancel}>Back</Button>
          <Button type="submit" disabled={busy}>Save client</Button>
        </div>
      </div>
      <div className="tax-form-grid">
        <label>Legal name<input className="tax-input" value={form.legalName} onChange={(event) => setField("legalName", event.target.value)} required /></label>
        <label>Trading name<input className="tax-input" value={form.tradingName} onChange={(event) => setField("tradingName", event.target.value)} /></label>
        <label>Entity type
          <select className="tax-select" value={form.entityType} onChange={(event) => setField("entityType", event.target.value)}>
            {(entityTypes || []).map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <label>State<input className="tax-input" value={form.state} onChange={(event) => setField("state", event.target.value)} /></label>
        <label>City<input className="tax-input" value={form.city} onChange={(event) => setField("city", event.target.value)} /></label>
        <label>EIN<input className="tax-input" value={form.ein} onChange={(event) => setField("ein", event.target.value)} /></label>
        <label>Tax year<input className="tax-input" type="number" value={form.taxYear} onChange={(event) => setField("taxYear", Number(event.target.value))} /></label>
        <label>Contact<input className="tax-input" value={form.contact} onChange={(event) => setField("contact", event.target.value)} /></label>
        <label>Contact email<input className="tax-input" type="email" value={form.contactEmail} onChange={(event) => setField("contactEmail", event.target.value)} /></label>
        <label>Accounting system<input className="tax-input" value={form.accountingSystem} onChange={(event) => setField("accountingSystem", event.target.value)} /></label>
        <label>Preparer / reviewers<input className="tax-input" value={form.preparer} onChange={(event) => setField("preparer", event.target.value)} /></label>
      </div>
      <section className="tax-card">
        <div className="tax-card-head">
          <h2>Members / shareholders</h2>
          <Button type="button" variant="secondary" onClick={() => setForm((current) => ({ ...current, members: [...current.members, { name: "", role: "", share: "" }] }))}>Add member</Button>
        </div>
        {form.members.map((member, index) => (
          <div key={index} className="tax-member">
            <label>Name<input className="tax-input" value={member.name} onChange={(event) => setMember(index, "name", event.target.value)} /></label>
            <label>Role<input className="tax-input" value={member.role} onChange={(event) => setMember(index, "role", event.target.value)} /></label>
            <label>Share %<input className="tax-input" value={member.share} onChange={(event) => setMember(index, "share", event.target.value)} /></label>
            <button type="button" className="tax-link" onClick={() => setForm((current) => ({ ...current, members: current.members.filter((_, item) => item !== index) }))}>Remove</button>
          </div>
        ))}
      </section>
      <section className="tax-card">
        <h2>Return types for {form.taxYear}</h2>
        <div className="tax-checks">
          {(catalog || []).map((group) => (
            <label key={group.key}>
              <input
                type="checkbox"
                checked={form.returns.includes(group.key)}
                onChange={(event) => setForm((current) => ({
                  ...current,
                  returns: event.target.checked ? [...current.returns, group.key] : current.returns.filter((key) => key !== group.key),
                }))}
              />
              <span>{group.label}</span>
            </label>
          ))}
        </div>
      </section>
      <section className="tax-card">
        <h2>Checklist built automatically</h2>
        <p className="tax-muted">Ticking a return adds these lines. Unticking removes only lines that have not been received. Lines already on the checklist stay.</p>
        {groups.length ? (
          <ul className="tax-files">
            {groups.map((group) => <li key={group.key}>{group.label} - {group.count} items</li>)}
          </ul>
        ) : <p className="tax-muted">Tick a return type to see its checklist.</p>}
        <p><strong>Total {total}</strong></p>
      </section>
    </form>
  );
}
