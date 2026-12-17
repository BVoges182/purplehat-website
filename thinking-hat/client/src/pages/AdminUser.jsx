import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../api";
import { useAuth } from "../auth";
import { Alert, Badge, Button, Card, Field, PageIntro, formatDate, inputClass, invoiceLabel, money } from "../components/ui";
import AdminReportList from "../components/AdminReportList";
import { reportMonthLabel } from "../reportMoney";

function figureValue(value) {
  return value === null || value === undefined ? "" : value;
}

function figuresFrom(finances) {
  return {
    cash: figureValue(finances?.cash),
    revenue: figureValue(finances?.revenue),
    expenses: figureValue(finances?.expenses),
    receivables: figureValue(finances?.receivables),
    payables: figureValue(finances?.payables),
    months: (finances?.months || []).map((month) => ({
      month: month.month,
      revenue: figureValue(month.revenue),
      expenses: figureValue(month.expenses),
    })),
  };
}

const blankInvoice = () => ({
  number: "",
  description: "",
  amount: "",
  status: "sent",
  issuedOn: new Date().toISOString().slice(0, 10),
  dueOn: "",
});

export default function AdminUser() {
  const { id } = useParams();
  const { user: me } = useAuth();
  const [record, setRecord] = useState(null);
  const [details, setDetails] = useState(null);
  const [access, setAccess] = useState(null);
  const [password, setPassword] = useState("");
  const [figures, setFigures] = useState(null);
  const [invoice, setInvoice] = useState(blankInvoice);
  const [editing, setEditing] = useState(null);
  const [removingId, setRemovingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [toast, setToast] = useState("");
  const [issued, setIssued] = useState(null);
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState(false);
  const [drakeOn, setDrakeOn] = useState(false);
  const [taxOn, setTaxOn] = useState(false);

  useEffect(() => {
    let stop = false;
    api.user(id)
      .then((data) => {
        if (stop) return;
        setRecord(data);
        setDetails({
          name: data.user.name,
          email: data.user.email,
          businessName: data.user.businessName,
          phone: data.user.phone,
        });
        setAccess({ role: data.user.role, status: data.user.status });
        setDrakeOn(Boolean(data.user.drakeCheckEnabled));
        setTaxOn(Boolean(data.user.taxAccess));
        setFigures(figuresFrom(data.finances));
      })
      .catch((err) => { if (!stop) setError(err.message); });
    return () => { stop = true; };
  }, [id]);

  useEffect(() => {
    if (!record || String(record.user?.id) !== String(id)) return;
    const target = window.location.hash.replace("#", "");
    if (!target) return;
    document.getElementById(target)?.scrollIntoView({ block: "start" });
  }, [id, record?.user?.id]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  function note(text) {
    setError("");
    setMessage(text);
  }

  async function copyIssued(value, which) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(which);
    } catch {
      setCopied("");
    }
  }

  async function resendInvite() {
    if (!record?.invite) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await api.resendInvite(record.invite.id);
      setIssued(data);
      setCopied("");
      setRecord((current) => ({
        ...current,
        invite: data.invite,
        user: { ...current.user, invite: data.invite },
      }));
      if (data.emailSent) setToast(`Invite emailed to ${data.invite.email}.`);
      if (data.emailError) setError(data.emailError);
    } catch (err) {
      setError(err.message);
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  async function saveDetails(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api.updateUser(id, { ...details, ...access, password });
      setRecord((current) => ({ ...current, user: data.user }));
      setPassword("");
      note("Details saved.");
    } catch (err) {
      setError(err.message);
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  async function saveTaxAccess(next) {
    const email = record?.user?.email || "this user";
    const question = next
      ? `Give ${email} access to FinTeam Tax?`
      : `Remove FinTeam Tax access for ${email}?`;
    if (!window.confirm(question)) return;
    setBusy(true);
    try {
      const data = await api.setTaxAccess(id, next);
      setTaxOn(Boolean(data.user.taxAccess));
      setRecord((current) => ({ ...current, user: { ...current.user, ...data.user } }));
      note(data.user.taxAccess ? "FinTeam Tax access on." : "FinTeam Tax access off.");
    } catch (err) {
      setError(err.message);
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  async function saveDrakeCheck() {
    setBusy(true);
    try {
      const data = await api.enableDrakeCheck(id, drakeOn);
      setDrakeOn(Boolean(data.user.drakeCheckEnabled));
      setRecord((current) => ({ ...current, user: { ...current.user, ...data.user } }));
      note(data.user.drakeCheckEnabled ? "Drake Check Lite tab enabled." : "Drake Check Lite tab hidden.");
    } catch (err) {
      setError(err.message);
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  async function saveAccess(next) {
    setBusy(true);
    try {
      const data = await api.updateUser(id, { ...details, ...next });
      setAccess({ role: data.user.role, status: data.user.status });
      setRecord((current) => ({ ...current, user: data.user }));
      note("Access saved.");
    } catch (err) {
      setError(err.message);
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  async function onPhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const data = await api.uploadUserPhoto(id, file);
      setRecord((current) => ({ ...current, user: data.user }));
      note("Photo saved.");
    } catch (err) {
      setError(err.message);
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  async function saveFigures(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api.saveFinances(id, figures);
      setRecord((current) => ({ ...current, finances: data }));
      setFigures(figuresFrom(data));
      note("Figures saved. The client dashboard will refresh.");
    } catch (err) {
      setError(err.message);
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  function setMonth(index, key, value) {
    setFigures((current) => {
      const months = current.months.map((month, i) => (i === index ? { ...month, [key]: value } : month));
      return { ...current, months };
    });
  }

  async function addInvoice(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api.addInvoice(id, invoice);
      setRecord((current) => ({ ...current, invoices: [data.invoice, ...current.invoices] }));
      setInvoice(blankInvoice());
      note("Invoice added.");
    } catch (err) {
      setError(err.message);
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  async function setInvoiceStatus(invoiceId, status) {
    try {
      const data = await api.updateInvoice(invoiceId, { status });
      setRecord((current) => ({
        ...current,
        invoices: current.invoices.map((item) => (item.id === invoiceId ? data.invoice : item)),
      }));
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(item) {
    setRemovingId(null);
    setEditing({
      id: item.id,
      number: item.number,
      description: item.description,
      amount: item.amount,
      status: item.status,
      issuedOn: String(item.issuedOn || "").slice(0, 10),
      dueOn: String(item.dueOn || "").slice(0, 10),
    });
  }

  async function saveInvoice(event) {
    event.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      const data = await api.updateInvoice(editing.id, editing);
      setRecord((current) => ({
        ...current,
        invoices: current.invoices.map((item) => (item.id === editing.id ? data.invoice : item)),
      }));
      setEditing(null);
      note("Invoice saved.");
    } catch (err) {
      setError(err.message);
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  async function removeInvoice(invoiceId) {
    setBusy(true);
    try {
      await api.deleteInvoice(invoiceId);
      setRecord((current) => ({
        ...current,
        invoices: current.invoices.filter((item) => item.id !== invoiceId),
      }));
      setRemovingId(null);
      if (editing?.id === invoiceId) setEditing(null);
      note("Invoice removed.");
    } catch (err) {
      setError(err.message);
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  if (!record || !details || !figures) {
    return error ? <Alert>{error}</Alert> : <p className="text-mute">Loading…</p>;
  }

  const self = Number(me.id) === Number(record.user.id);
  const locked = record.bootstrap || self;

  return (
    <div className="space-y-4">
      <Link className="text-sm font-semibold text-plum" to="/admin">Back to people</Link>
      <PageIntro title={record.user.name} lede={`${record.user.businessName || "No business name"} · ${record.user.email}${record.user.needsTemplate ? " · New template to build" : ""}`}>
        <div className="flex gap-2">
          <Badge status={record.user.role} />
          <Badge status={record.user.status} />
        </div>
      </PageIntro>
      {error ? <Alert>{error}</Alert> : null}
      {message ? <Alert tone="ok">{message}</Alert> : null}

      {record.user.role === "client" ? (
        <Card>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h2 className="font-display text-xl font-extrabold text-heading">Invite</h2>
              {record.invite ? (
                <>
                  <div className="mt-3"><Badge status={record.invite.inviteStatus} /></div>
                  <p className="mt-2 text-sm text-mute">
                    {record.invite.email || "No email"} · {record.invite.codeHint}
                    {record.invite.expiresAt ? ` · Expires ${formatDate(record.invite.expiresAt)}` : " · No expiry"}
                  </p>
                  {record.invite.emailError && record.invite.inviteStatus === "pending" ? <p className="mt-2 text-sm text-ink">{record.invite.emailError}</p> : null}
                </>
              ) : <p className="mt-2 text-sm text-mute">No invite on file for this email.</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              {record.invite && (record.invite.inviteStatus === "pending" || record.invite.inviteStatus === "sent") ? (
                <Button type="button" disabled={busy} onClick={resendInvite}>Resend invite</Button>
              ) : null}
              <Link className="inline-flex min-h-11 items-center justify-center rounded-full border border-hairline bg-white px-5 font-display text-sm font-extrabold text-heading" to="/admin/invites">New invite key</Link>
            </div>
          </div>
          {issued?.code ? (
            <div className="mt-4 rounded-3xl bg-band p-4">
              <p className="text-sm font-semibold text-ink">
                {issued.emailSent ? `Emailed to ${issued.invite.email}. The key is shown once.` : "The key is saved. Copy it or the invite link if the email did not arrive."}
              </p>
              <p className="mt-2 text-sm text-ink">This replaces the previous key. The earlier key no longer works.</p>
              <p className="mt-2 break-all font-mono text-2xl font-bold tracking-wide text-plum">{issued.code}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="ghost" type="button" onClick={() => copyIssued(issued.code, "key")}>{copied === "key" ? "Copied" : "Copy key"}</Button>
                <Button variant="ghost" type="button" onClick={() => copyIssued(issued.inviteLink, "link")}>{copied === "link" ? "Copied" : "Copy invite link"}</Button>
              </div>
            </div>
          ) : null}
        </Card>
      ) : null}

      {record.user.role === "client" ? (
        <Card>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-xl font-extrabold text-heading">Management Reports</h2>
            <Link className="inline-flex min-h-11 items-center justify-center rounded-full border border-hairline bg-white px-5 font-display text-sm font-extrabold text-heading" to={`/admin/reports?client=${id}`}>Upload Excel</Link>
          </div>
          <AdminReportList
            reports={(record.reports || []).map((report) => ({
              ...report,
              userId: record.user.id,
              businessName: record.user.businessName,
              name: record.user.name,
            }))}
            onDeleted={(report) => {
              setMessage(`${reportMonthLabel(report.month)} deleted for ${report.businessName || record.user.businessName || record.user.name}.`);
              setError("");
              api.user(id).then((data) => {
                setRecord((current) => ({ ...current, reports: data.reports, finances: data.finances }));
                setFigures(figuresFrom(data.finances));
              }).catch((err) => setError(err.message));
            }}
          />
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0">
          <h2 className="font-display text-xl font-extrabold text-heading">Details</h2>
          <form className="mt-4 space-y-4" onSubmit={saveDetails}>
            <Field label="Name"><input className={inputClass} value={details.name} onChange={(event) => setDetails({ ...details, name: event.target.value })} /></Field>
            <Field label="Email"><input className={inputClass} type="email" value={details.email} disabled={record.bootstrap} onChange={(event) => setDetails({ ...details, email: event.target.value })} /></Field>
            <Field label="Business"><input className={inputClass} value={details.businessName} onChange={(event) => setDetails({ ...details, businessName: event.target.value })} /></Field>
            <Field label="Phone"><input className={inputClass} value={details.phone} onChange={(event) => setDetails({ ...details, phone: event.target.value })} /></Field>
            <Field label="New password" hint={record.bootstrap ? "Change ADMIN_PASSWORD in server/.env and restart." : "Leave blank to keep the current password."}>
              <input className={inputClass} type="password" name="new-password" autoComplete="new-password" value={password} disabled={record.bootstrap} onChange={(event) => setPassword(event.target.value)} />
            </Field>
            <Button type="submit" disabled={busy}>Save details</Button>
          </form>
        </Card>

        <div className="min-w-0 space-y-4">
          <Card>
            <h2 className="font-display text-xl font-extrabold text-heading">Access</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Role">
                <select className={inputClass} value={access.role} disabled={locked} onChange={(event) => setAccess({ ...access, role: event.target.value })}>
                  <option value="client">Client</option>
                  <option value="admin">Admin</option>
                </select>
              </Field>
              <Field label="Status">
                <select className={inputClass} value={access.status} disabled={locked} onChange={(event) => setAccess({ ...access, status: event.target.value })}>
                  <option value="pending">Pending</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </Field>
            </div>
            <div className="mt-5 border-t border-hairline pt-4">
              <label className="flex items-start gap-3 text-sm text-ink">
                <input
                  type="checkbox"
                  role="switch"
                  aria-label="Tax access"
                  className="mt-1 h-4 w-4"
                  checked={taxOn}
                  disabled={busy}
                  onChange={(event) => saveTaxAccess(event.target.checked)}
                />
                <span>
                  <span className="font-semibold">Tax access</span>
                  <span className="mt-1 block text-mute">FinTeam Tax shows in that user's menu after they sign out and sign in again.</span>
                </span>
              </label>
            </div>
            {record.user.role === "client" ? (
              <div className="mt-5 border-t border-hairline pt-4">
                <label className="flex items-start gap-3 text-sm text-ink">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4"
                    checked={drakeOn}
                    onChange={(event) => setDrakeOn(event.target.checked)}
                  />
                  <span>
                    <span className="font-semibold">Enable Drake Check Lite tab</span>
                    <span className="mt-1 block text-mute">The tab will appear in that user’s nav, just before Billing.</span>
                  </span>
                </label>
                <Button className="mt-3" type="button" disabled={busy} onClick={saveDrakeCheck}>Save tab</Button>
              </div>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              {!locked && access.status !== "active" ? <Button type="button" disabled={busy} onClick={() => saveAccess({ ...access, status: "active" })}>Approve</Button> : null}
              {!locked && access.status === "active" ? <Button variant="quiet" type="button" disabled={busy} onClick={() => saveAccess({ ...access, status: "suspended" })}>Suspend access</Button> : null}
              {!locked ? <Button variant="ghost" type="button" disabled={busy} onClick={() => saveAccess(access)}>Save access</Button> : null}
              {locked ? <p className="text-sm text-mute">This account stays active.</p> : null}
            </div>
          </Card>
          <Card>
            <h2 className="font-display text-xl font-extrabold text-heading">Business photo</h2>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              {record.user.photoUrl ? (
                <img src={record.user.photoUrl} alt="" className="h-24 w-24 rounded-3xl object-cover" />
              ) : (
                <div className="grid h-24 w-24 place-items-center rounded-3xl bg-band font-display text-2xl font-extrabold text-plum">
                  {(record.user.businessName || record.user.name).slice(0, 1).toUpperCase()}
                </div>
              )}
              <Field label="Replace photo" hint="JPG, PNG, or WebP. Under 2 MB.">
                <input className="max-w-full" type="file" accept="image/jpeg,image/png,image/webp" onChange={onPhoto} />
              </Field>
            </div>
          </Card>
        </div>
      </div>

      <Card>
        <div id="financial-figures">
          <h2 className="font-display text-xl font-extrabold text-heading">Financial figures</h2>
          <p className="mt-1 text-sm text-mute">Saved figures show on the client dashboard within a few seconds. Amounts are in ZAR.</p>
          <form className="mt-4 space-y-4" onSubmit={saveFigures}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[["cash", "Cash"], ["revenue", "Revenue"], ["expenses", "Expenses"], ["receivables", "Receivable"], ["payables", "Payable"]].map(([key, label]) => (
                <Field key={key} label={label}>
                  <input className={inputClass} type="number" min="0" step="0.01" value={figures[key]} onChange={(event) => setFigures({ ...figures, [key]: event.target.value })} />
                </Field>
              ))}
            </div>
            <div className="space-y-2">
              {figures.months.map((month, index) => (
                <div key={month.month} className="grid gap-2 sm:grid-cols-[8rem_1fr_1fr] sm:items-center">
                  <p className="text-sm font-semibold text-ink">{month.month}</p>
                  <input className={inputClass} type="number" min="0" step="0.01" aria-label={`Revenue ${month.month}`} value={month.revenue} onChange={(event) => setMonth(index, "revenue", event.target.value)} />
                  <input className={inputClass} type="number" min="0" step="0.01" aria-label={`Expenses ${month.month}`} value={month.expenses} onChange={(event) => setMonth(index, "expenses", event.target.value)} />
                </div>
              ))}
            </div>
            <Button type="submit" disabled={busy}>Save figures</Button>
          </form>
        </div>
      </Card>

      <Card>
        <div id="invoices">
        <h2 className="font-display text-xl font-extrabold text-heading">Invoices</h2>
        <div className="mt-4 space-y-3">
          {record.invoices.map((item) => (
            <div key={item.id} className="rounded-2xl border border-hairline px-4 py-3">
              {editing?.id === item.id ? (
                <form className="grid gap-3 sm:grid-cols-2" onSubmit={saveInvoice}>
                  <Field label="Number"><input className={inputClass} value={editing.number} onChange={(event) => setEditing({ ...editing, number: event.target.value })} required /></Field>
                  <Field label="Description"><input className={inputClass} value={editing.description} onChange={(event) => setEditing({ ...editing, description: event.target.value })} required /></Field>
                  <Field label="Amount"><input className={inputClass} type="number" min="0" step="0.01" value={editing.amount} onChange={(event) => setEditing({ ...editing, amount: event.target.value })} required /></Field>
                  <Field label="Status">
                    <select className={inputClass} value={editing.status} onChange={(event) => setEditing({ ...editing, status: event.target.value })}>
                      {Object.entries(invoiceLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </Field>
                  <Field label="Issued"><input className={inputClass} type="date" value={editing.issuedOn} onChange={(event) => setEditing({ ...editing, issuedOn: event.target.value })} required /></Field>
                  <Field label="Due"><input className={inputClass} type="date" value={editing.dueOn} onChange={(event) => setEditing({ ...editing, dueOn: event.target.value })} required /></Field>
                  <div className="flex flex-wrap gap-2 sm:col-span-2">
                    <Button type="submit" disabled={busy}>Save invoice</Button>
                    <Button type="button" variant="ghost" disabled={busy} onClick={() => setEditing(null)}>Cancel</Button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-ink">{item.number} · {money(item.amount)}</p>
                    <p className="text-sm text-mute">{item.description} · Due {formatDate(item.dueOn)}</p>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <select className={`${inputClass} sm:max-w-[10rem]`} value={item.status} aria-label={`Status ${item.number}`} onChange={(event) => setInvoiceStatus(item.id, event.target.value)}>
                      {Object.entries(invoiceLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    <Button type="button" variant="ghost" onClick={() => startEdit(item)}>Edit</Button>
                    <Button type="button" variant="ghost" onClick={() => { setEditing(null); setRemovingId(item.id); }}>Remove</Button>
                  </div>
                </div>
              )}
              {removingId === item.id ? (
                <div className="mt-3 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3">
                  <p className="text-sm text-rose-900">Remove invoice {item.number} for this client?</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button type="button" disabled={busy} onClick={() => removeInvoice(item.id)}>Remove invoice</Button>
                    <Button type="button" variant="ghost" disabled={busy} onClick={() => setRemovingId(null)}>Cancel</Button>
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
        <form className="mt-5 grid gap-3 sm:grid-cols-2" onSubmit={addInvoice}>
          <Field label="Number"><input className={inputClass} value={invoice.number} onChange={(event) => setInvoice({ ...invoice, number: event.target.value })} required /></Field>
          <Field label="Description"><input className={inputClass} value={invoice.description} onChange={(event) => setInvoice({ ...invoice, description: event.target.value })} required /></Field>
          <Field label="Amount"><input className={inputClass} type="number" min="0" step="0.01" value={invoice.amount} onChange={(event) => setInvoice({ ...invoice, amount: event.target.value })} required /></Field>
          <Field label="Status">
            <select className={inputClass} value={invoice.status} onChange={(event) => setInvoice({ ...invoice, status: event.target.value })}>
              {Object.entries(invoiceLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          <Field label="Issued"><input className={inputClass} type="date" value={invoice.issuedOn} onChange={(event) => setInvoice({ ...invoice, issuedOn: event.target.value })} required /></Field>
          <Field label="Due"><input className={inputClass} type="date" value={invoice.dueOn} onChange={(event) => setInvoice({ ...invoice, dueOn: event.target.value })} required /></Field>
          <Button type="submit" disabled={busy}>Add invoice</Button>
        </form>
        </div>
      </Card>
      {toast ? (
        <p role="status" className="fixed bottom-4 left-1/2 z-50 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-2xl bg-[#1F3864] px-4 py-3 text-sm font-semibold text-white">
          {toast}
        </p>
      ) : null}
    </div>
  );
}
