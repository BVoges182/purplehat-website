// Local ClickUp tasks for the FinTeam Tax planner.
// TODO: replace the placeholder ClickUp user IDs below with the real FinTeam user IDs.
// The API token is read from the server environment only. Never log it or send it to the browser.

export const CLICKUP_LIST_LABEL = "FinTeam Tax FY2026 (dummy)";
export const CLICKUP_PENDING = "Pending - not sent to ClickUp";

export const CLICKUP_ASSIGNEES = [
  { key: "ben", label: "Ben", clickupUserId: 900001 },
  { key: "mone", label: "Moné", clickupUserId: 900002 },
  { key: "drake", label: "Drake", clickupUserId: 900003 },
];

export const CLICKUP_PRIORITIES = [
  { key: "urgent", label: "Urgent", clickup: 1 },
  { key: "high", label: "High", clickup: 2 },
  { key: "normal", label: "Normal", clickup: 3 },
  { key: "low", label: "Low", clickup: 4 },
];

export function clickupConnected(env = process.env) {
  return Boolean(String(env.CLICKUP_API_TOKEN || "").trim() && String(env.CLICKUP_LIST_ID || "").trim());
}

export function clickupClientConfig(env = process.env) {
  return {
    connected: clickupConnected(env),
    listLabel: CLICKUP_LIST_LABEL,
    assignees: CLICKUP_ASSIGNEES.map(({ key, label }) => ({ key, label })),
    priorities: CLICKUP_PRIORITIES.map(({ key, label }) => ({ key, label })),
  };
}

export function normaliseClickUpInput(body) {
  const name = clean(body?.name, 180);
  if (!name) return { error: "Enter a task name." };
  const priority = CLICKUP_PRIORITIES.some((item) => item.key === body?.priority) ? body.priority : "";
  if (!priority) return { error: "Choose a priority." };
  const dueOn = cleanDate(body?.dueOn);
  if (dueOn === null) return { error: "Enter the due date as a calendar date." };
  const wanted = new Set(Array.isArray(body?.assignees) ? body.assignees : []);
  const assignees = CLICKUP_ASSIGNEES.map((item) => item.key).filter((key) => wanted.has(key));
  if (!assignees.length) return { error: "Choose at least one person." };
  let description = clean(body?.description, 4000);
  const link = cleanLink(body?.link);
  if (link && !description.includes(link)) {
    description = `${description}\nOpen in FinTeam Tax: ${link}`.trim();
  }
  return {
    value: {
      name,
      description,
      assignees,
      priority,
      dueOn,
      listLabel: CLICKUP_LIST_LABEL,
      link,
    },
  };
}

export function buildClickUpPayload(task) {
  const priority = CLICKUP_PRIORITIES.find((item) => item.key === task.priority);
  const due = task.dueOn ? Date.parse(`${task.dueOn}T00:00:00Z`) : null;
  return {
    name: task.name,
    description: task.description,
    assignees: CLICKUP_ASSIGNEES.filter((item) => task.assignees.includes(item.key)).map((item) => item.clickupUserId),
    due_date: Number.isFinite(due) ? due : null,
    priority: priority ? priority.clickup : 3,
  };
}

export function chipFor(task) {
  const labels = CLICKUP_ASSIGNEES.filter((item) => task.assignees.includes(item.key)).map((item) => item.label);
  const chipStatus = task.url ? (task.remoteStatus || "Open") : "Pending";
  return {
    assigneeLabels: labels,
    chipStatus,
    chip: `ClickUp · Assigned ${labels.join(", ")} · ${chipStatus}`,
  };
}

export async function postClickUpTask(task, env = process.env, fetchImpl = globalThis.fetch) {
  const token = String(env.CLICKUP_API_TOKEN || "").trim();
  const listId = String(env.CLICKUP_LIST_ID || "").trim();
  if (!token || !listId) return { connected: false };
  const response = await fetchImpl(`https://api.clickup.com/api/v2/list/${encodeURIComponent(listId)}/task`, {
    method: "POST",
    headers: {
      Authorization: token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(buildClickUpPayload(task)),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return { connected: true, error: "ClickUp did not accept the task." };
  return {
    connected: true,
    id: String(data.id || ""),
    url: typeof data.url === "string" ? data.url : "",
    remoteStatus: typeof data.status?.status === "string" ? data.status.status : "Open",
  };
}

function clean(value, max) {
  return String(value || "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]+/g, " ")
    .replace(/[^\S\n]+/g, " ")
    .trim()
    .slice(0, max);
}

function cleanDate(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

function cleanLink(value) {
  const text = String(value || "").trim();
  if (!/^https?:\/\/\S+$/i.test(text) || text.length > 300) return "";
  return text;
}
