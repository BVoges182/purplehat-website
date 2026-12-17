import { useEffect, useState } from "react";
import { Button } from "../components/ui";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function formatDay(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!match) return "";
  return `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
}

export function draftClickUpTask(engagement, item) {
  const reviewers = (item.review?.slots || []).filter((slot) => slot.ticked).map((slot) => slot.label);
  const statusLine = item.ticked ? `Received ${item.receivedLabel || ""}`.trim() : (item.status || "Not started");
  const link = `${window.location.origin}/tax?engagement=${engagement.id}&item=${item.id}`;
  const detail = item.neededFor || "Checklist item";
  return {
    name: `${engagement.entityName} - ${item.name} - ${detail}`,
    description: [
      `Checklist item: ${item.name}`,
      `Client: ${engagement.entityName}`,
      `Tax year: ${engagement.taxYear}`,
      `Needed for: ${item.neededFor || "Not set"}`,
      `Status: ${statusLine}`,
      `Reviewed by: ${reviewers.length ? reviewers.join(", ") : "None yet"}`,
      `Open in FinTeam Tax: ${link}`,
    ].join("\n"),
    dueOn: item.dueOn || "",
    priority: "normal",
    assignees: [],
    link,
  };
}

export function ClickUpPanel({ engagement, item, busy, onClose, onSave, onRemove }) {
  const saved = item.clickup;
  const [form, setForm] = useState(() => saved ? savedForm(saved, engagement, item) : draftClickUpTask(engagement, item));
  const [confirmRemove, setConfirmRemove] = useState(false);
  const options = engagement.clickup || { assignees: [], priorities: [], listLabel: "FinTeam Tax FY2026 (dummy)", connected: false };
  useEffect(() => {
    setForm(saved ? savedForm(saved, engagement, item) : draftClickUpTask(engagement, item));
    setConfirmRemove(false);
  }, [item.id]);
  const labels = options.assignees.filter((person) => form.assignees.includes(person.key)).map((person) => person.label);
  const choice = labels.length === 1 ? `One selected: ${labels[0]}` : (labels.length ? `Selected: ${labels.join(", ")}` : "");
  function toggle(key) {
    setForm((current) => ({
      ...current,
      assignees: current.assignees.includes(key) ? current.assignees.filter((itemKey) => itemKey !== key) : [...current.assignees, key],
    }));
  }
  return (
    <div className="tax-modal" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <form
        className="tax-clickup-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="clickup-task-title"
        onSubmit={(event) => {
          event.preventDefault();
          if (!form.assignees.length) return;
          onSave(form);
        }}
      >
        <div className="tax-card-head">
          <div>
            <p className="tax-kicker">Planner and checklist - {engagement.entityName}</p>
            <h2 id="clickup-task-title">{saved ? "Edit ClickUp task" : "Create ClickUp task"}</h2>
          </div>
          <button type="button" className="tax-link" onClick={onClose} aria-label="Close">Close</button>
        </div>
        <label className="tax-field">Task name
          <input className="tax-input" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
        </label>
        <label className="tax-field">Description
          <textarea className="tax-input tax-clickup-text" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} rows={8} />
        </label>
        <div className="tax-clickup-row">
          <label className="tax-field">Due date
            <input className="tax-input" type="date" value={form.dueOn || ""} onChange={(event) => setForm({ ...form, dueOn: event.target.value })} />
            <span className="tax-muted">{formatDay(form.dueOn)}{form.dueOn && form.dueOn === item.dueOn ? " · From checklist" : ""}</span>
          </label>
          <label className="tax-field">Priority
            <select className="tax-select" aria-label="Priority" value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}>
              {options.priorities.map((priority) => <option key={priority.key} value={priority.key}>{priority.label}</option>)}
            </select>
          </label>
        </div>
        <fieldset className="tax-clickup-assign">
          <legend>Assign to</legend>
          {options.assignees.map((person) => (
            <label key={person.key}>
              <input type="checkbox" checked={form.assignees.includes(person.key)} onChange={() => toggle(person.key)} />
              <span>{person.label}</span>
            </label>
          ))}
          <p className="tax-muted">Choose who does this. {choice}</p>
        </fieldset>
        <label className="tax-field">ClickUp list
          <select className="tax-select" aria-label="ClickUp list" value={options.listLabel} onChange={() => {}}>
            <option>{options.listLabel}</option>
          </select>
        </label>
        <p className="tax-clickup-note">The ClickUp connection is not set up yet. The task is saved here and will be sent to ClickUp once connected.</p>
        {confirmRemove ? (
          <div className="tax-actions">
            <p>Remove this task from the checklist?</p>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => setConfirmRemove(false)}>Cancel</Button>
            <Button type="button" disabled={busy} onClick={onRemove}>Remove task</Button>
          </div>
        ) : (
          <div className="tax-actions">
            <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
            {saved ? <Button type="button" variant="secondary" disabled={busy} onClick={() => setConfirmRemove(true)}>Remove task</Button> : null}
            <Button type="submit" disabled={busy || !form.assignees.length}>{saved ? "Save changes" : "Create task"}</Button>
          </div>
        )}
      </form>
    </div>
  );
}

function savedForm(task, engagement, item) {
  const draft = draftClickUpTask(engagement, item);
  return {
    name: task.name,
    description: task.description,
    dueOn: task.dueOn || "",
    priority: task.priority || "normal",
    assignees: task.assignees || [],
    link: draft.link,
  };
}
