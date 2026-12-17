export const TOKEN_KEY = "thinkingHatToken";

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data || null;
  }
}

let onUnauthorized = () => {};

function plainError(status) {
  if (status === 413) return "That upload is too large. Each file must be under 10 MB.";
  if (status === 400) return "Could not read that file.";
  if (status >= 500) return "The server could not read that file. Try again.";
  if (status) return `The request failed (${status}).`;
  return "Something went wrong.";
}

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

async function request(path, { method = "GET", body, cache } = {}) {
  const headers = {};
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch(path, { method, headers, body: payload, cache });
  } catch {
    throw new ApiError("Cannot reach Thinking Hat. Start the server and try again.", 0);
  }
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && !path.startsWith("/api/auth/")) {
    onUnauthorized();
  }
  if (!response.ok) throw new ApiError(data.error || plainError(response.status), response.status, data);
  return data;
}

function photoBody(file) {
  const body = new FormData();
  body.append("photo", file);
  return body;
}

export async function fetchAuthorizedBlob(path) {
  const headers = {};
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;
  let response;
  try {
    response = await fetch(path, { headers });
  } catch {
    throw new ApiError("Cannot reach Thinking Hat. Start the server and try again.", 0);
  }
  if (response.status === 401) onUnauthorized();
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new ApiError(data.error || "Could not open that PDF.", response.status);
  }
  return response.blob();
}

export async function downloadAuthorized(path, filename) {
  const headers = {};
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;
  let response;
  try {
    response = await fetch(path, { headers });
  } catch {
    throw new ApiError("Cannot reach Thinking Hat. Start the server and try again.", 0);
  }
  if (response.status === 401) onUnauthorized();
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new ApiError(data.error || "Could not download the report.", response.status);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const disposition = response.headers.get("Content-Disposition") || "";
  const named = disposition.match(/filename\*=UTF-8''([^;]+)|filename="([^"]+)"|filename=([^;]+)/i);
  const headerName = named ? decodeURIComponent((named[1] || named[2] || named[3] || "").trim()) : "";
  const link = document.createElement("a");
  link.href = url;
  link.download = headerName || filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const api = {
  login: (body) => request("/api/auth/login", { method: "POST", body }),
  annualStatements: () => request("/api/me/annual-statements"),
  annualStatement: (year) => request(`/api/me/annual-statements/${year}`),
  adminAnnualStatement: (id) => request(`/api/admin/annual-statements/${id}`),
  uploadAnnualStatement: (userId, yearEnd, file) => {
    const body = new FormData();
    body.append("userId", String(userId));
    body.append("yearEnd", yearEnd);
    body.append("file", file);
    return request("/api/admin/annual-statements", { method: "POST", body });
  },
  publishAnnualStatement: (id) => request(`/api/admin/annual-statements/${id}/publish`, { method: "POST" }),
  saveAnnualProfile: (clientId, templateId, body) => request(
    `/api/admin/template-builder/clients/${clientId}/templates/${templateId}/annual`,
    { method: "PATCH", body },
  ),
  register: (body) => request("/api/auth/register", { method: "POST", body }),
  forgotPassword: (body) => request("/api/auth/forgot-password", { method: "POST", body }),
  resetPasswordStatus: (token) => request(`/api/auth/reset-password?token=${encodeURIComponent(token)}`),
  resetPassword: (body) => request("/api/auth/reset-password", { method: "POST", body }),
  me: () => request("/api/auth/me"),
  updateMe: (body) => request("/api/me", { method: "PATCH", body }),
  uploadPhoto: (file) => request("/api/me/photo", { method: "POST", body: photoBody(file) }),
  finances: () => request("/api/me/finances"),
  insights: () => request(`/api/me/insights?cb=${Date.now()}`, { cache: "no-store" }),
  reports: () => request("/api/me/reports"),
  report: (month) => request(`/api/me/reports/${month}`),
  userReport: (id, month) => request(`/api/admin/users/${id}/reports/${month}`),
  adminReports: () => request("/api/admin/reports"),
  uploadReport: (userId, month, file, replace) => {
    const body = new FormData();
    body.append("userId", String(userId));
    body.append("month", month);
    body.append("file", file);
    if (replace) body.append("replace", "1");
    return request("/api/admin/reports", { method: "POST", body });
  },
  deleteReport: (userId, month) => request(`/api/admin/users/${userId}/reports/${month}`, { method: "DELETE" }),
  invoices: () => request("/api/me/invoices"),
  requests: () => request("/api/me/requests"),
  createRequest: (body) => request("/api/me/requests", { method: "POST", body }),
  users: () => request("/api/admin/users"),
  user: (id) => request(`/api/admin/users/${id}`),
  updateUser: (id, body) => request(`/api/admin/users/${id}`, { method: "PATCH", body }),
  assignUserTemplate: (id, templateId) => request(`/api/admin/users/${id}/template`, { method: "PATCH", body: { templateId } }),
  enableDrakeCheck: (id, enabled) => request(`/api/admin/users/${id}/drake-check`, { method: "PATCH", body: { enabled } }),
  setTaxAccess: (id, enabled) => request(`/api/admin/users/${id}/tax-access`, { method: "PATCH", body: { enabled } }),
  drakeCheckStatus: () => request("/api/me/drake-check/status"),
  drakeCheckPrefill: () => request("/api/me/drake-check/prefill"),
  drakeCheckUpload: (files) => {
    const body = new FormData();
    for (const file of files) body.append("files", file);
    return request("/api/me/drake-check/upload", { method: "POST", body });
  },
  drakeCheckScore: (body) => request("/api/me/drake-check/score", { method: "POST", body }),
  deleteUser: (id) => request(`/api/admin/users/${id}`, { method: "DELETE" }),
  uploadUserPhoto: (id, file) => request(`/api/admin/users/${id}/photo`, { method: "POST", body: photoBody(file) }),
  saveFinances: (id, body) => request(`/api/admin/users/${id}/finances`, { method: "PUT", body }),
  addInvoice: (id, body) => request(`/api/admin/users/${id}/invoices`, { method: "POST", body }),
  updateInvoice: (id, body) => request(`/api/admin/invoices/${id}`, { method: "PATCH", body }),
  deleteInvoice: (id) => request(`/api/admin/invoices/${id}`, { method: "DELETE" }),
  templates: () => request("/api/admin/templates"),
  renameTemplate: (id, body) => request(`/api/admin/templates/${id}`, { method: "PATCH", body }),
  deleteTemplate: (id) => request(`/api/admin/templates/${id}`, { method: "DELETE" }),
  downloadTemplate: (id, format, filename) => downloadAuthorized(
    `/api/admin/templates/${id}/file?format=${format === "csv" ? "csv" : "text"}`,
    filename,
  ),
  uploadTemplate: (file) => {
    const body = new FormData();
    body.append("file", file);
    return request("/api/admin/templates/upload", { method: "POST", body });
  },
  templateBuilder: () => request("/api/admin/template-builder"),
  createGrokBot: (body) => request("/api/admin/grok-bots", { method: "POST", body }),
  updateGrokBot: (id, body) => request(`/api/admin/grok-bots/${id}`, { method: "PATCH", body }),
  deleteGrokBot: (id) => request(`/api/admin/grok-bots/${id}`, { method: "DELETE" }),
  assignBuilderBot: (clientId, botId) => request(
    `/api/admin/template-builder/clients/${clientId}/bot`,
    { method: "PATCH", body: { botId } },
  ),
  templateBuilderTemplate: (clientId, templateId) => request(`/api/admin/template-builder/clients/${clientId}/templates/${templateId}`),
  createBuilderClient: (body) => request("/api/admin/template-builder/clients", { method: "POST", body }),
  deleteBuilderClient: (clientId) => request(`/api/admin/template-builder/clients/${clientId}`, { method: "DELETE" }),
  createBuilderTemplate: (clientId, body) => request(`/api/admin/template-builder/clients/${clientId}/templates`, { method: "POST", body }),
  copyBuilderTemplate: (clientId, sourceId) => request(`/api/admin/template-builder/clients/${clientId}/templates/copy`, { method: "POST", body: { sourceId } }),
  importBuilderTemplate: (clientId, file) => {
    const body = new FormData();
    body.append("file", file);
    return request(`/api/admin/template-builder/clients/${clientId}/templates/import`, { method: "POST", body });
  },
  saveTemplateSections: (clientId, templateId, body) => request(
    `/api/admin/template-builder/clients/${clientId}/templates/${templateId}/sections`,
    { method: "POST", body },
  ),
  previewTemplateExcel: (clientId, templateId, file) => {
    const body = new FormData();
    body.append("file", file);
    return request(`/api/admin/template-builder/clients/${clientId}/templates/${templateId}/excel`, { method: "POST", body });
  },
  importTemplateExcel: (clientId, templateId, file, mapping) => {
    const body = new FormData();
    body.append("file", file);
    body.append("mapping", JSON.stringify(mapping));
    return request(`/api/admin/template-builder/clients/${clientId}/templates/${templateId}/excel`, { method: "POST", body });
  },
  renameBuilderTemplate: (clientId, templateId, name) => request(
    `/api/admin/template-builder/clients/${clientId}/templates/${templateId}`,
    { method: "PATCH", body: { name } },
  ),
  builderTemplateUsage: (clientId, templateId) => request(
    `/api/admin/template-builder/clients/${clientId}/templates/${templateId}/usage`,
  ),
  archiveBuilderTemplate: (clientId, templateId) => request(
    `/api/admin/template-builder/clients/${clientId}/templates/${templateId}`,
    { method: "DELETE" },
  ),
  planningStatus: () => request("/api/me/planning/status"),
  planningBudgets: () => request("/api/me/planning/budgets/2027"),
  planningVariance: () => request("/api/me/planning/budget-vs-actual/2026-12"),
  planningCashWeek: (scenario) => request(`/api/me/planning/cash/13-week?scenario=${encodeURIComponent(scenario)}`),
  planningCashMonth: () => request("/api/me/planning/cash/monthly/2027"),
  planningCommentary: () => request("/api/me/planning/commentary/2026-12"),
  savePlanningCommentary: (body) => request("/api/me/planning/commentary/2026-12", { method: "PUT", body }),
  approvePlanningCommentary: () => request("/api/me/planning/commentary/2026-12/approve", { method: "POST" }),
  downloadPlanning: (path, filename) => downloadAuthorized(path, filename),
  previewPlanningBudget: (file) => {
    const body = new FormData();
    body.append("file", file);
    return request("/api/admin/planning/budget/preview", { method: "POST", body });
  },
  savePlanningBudget: (file, versionName) => {
    const body = new FormData();
    body.append("file", file);
    body.append("versionName", versionName);
    return request("/api/admin/planning/budget", { method: "POST", body });
  },
  previewPlanningCash: (file) => {
    const body = new FormData();
    body.append("file", file);
    return request("/api/admin/planning/cash/preview", { method: "POST", body });
  },
  savePlanningCash: (file, versionName) => {
    const body = new FormData();
    body.append("file", file);
    body.append("versionName", versionName);
    return request("/api/admin/planning/cash", { method: "POST", body });
  },
  mailStatus: () => request("/api/admin/mail"),
  invites: () => request("/api/admin/invites"),
  createInvite: (body) => request("/api/admin/invites", { method: "POST", body }),
  resendInvite: (id) => request(`/api/admin/invites/${id}/resend`, { method: "POST" }),
  revokeInvite: (id) => request(`/api/admin/invites/${id}/revoke`, { method: "POST" }),
  adminRequests: () => request("/api/admin/requests"),
  updateRequest: (id, body) => request(`/api/admin/requests/${id}`, { method: "PATCH", body }),
  tax: (engagementId) => request(engagementId ? `/api/tax?engagement=${encodeURIComponent(engagementId)}` : "/api/tax"),
  taxTick: (id, ticked) => request(`/api/tax/items/${id}`, { method: "PATCH", body: { ticked } }),
  taxUploadItem: (id, file) => {
    const body = new FormData();
    body.append("file", file);
    return request(`/api/tax/items/${id}/upload`, { method: "POST", body });
  },
  taxUploadFiles: (files) => {
    const body = new FormData();
    for (const file of files) body.append("files", file);
    return request("/api/tax/uploads", { method: "POST", body });
  },
  taxRemind: (id) => request(`/api/tax/items/${id}/remind`, { method: "POST" }),
  taxUpdateEmail: () => request("/api/tax/update-email", { method: "POST" }),
  taxDownload: (id, filename) => downloadAuthorized(`/api/tax/uploads/${id}`, filename),
  taxDocument: (key) => request(`/api/tax/documents/${key}`),
  taxStatus: (id, body) => request(`/api/tax/items/${id}/status`, { method: "PATCH", body }),
  taxReview: (id, slot, ticked) => request(`/api/tax/items/${id}/review`, { method: "PATCH", body: { slot, ticked } }),
  taxReminderInclude: (id, include) => request(`/api/tax/items/${id}/reminder`, { method: "PATCH", body: { include } }),
  taxFilingStatus: (id, body) => request(`/api/tax/filings/${id}/status`, { method: "PATCH", body }),
  taxBuildReminder: (engagementId) => request("/api/tax/reminder", { method: "POST", body: { engagementId } }),
  taxSaveEmail: (key, body, engagementId) => request(`/api/tax/emails/${key}`, { method: "PATCH", body: { body, engagementId } }),
  taxSendEmail: (key, body, engagementId) => request(`/api/tax/emails/${key}/send`, { method: "POST", body: { body, engagementId } }),
  taxSignoff: (key, slot, ticked, engagementId) => request(`/api/tax/forms/${key}/signoff`, { method: "PATCH", body: { slot, ticked, engagementId } }),
  taxFormPdf: (key, engagementId) => fetchAuthorizedBlob(`/api/tax/forms/${encodeURIComponent(key)}/pdf?engagement=${encodeURIComponent(engagementId)}`),
  taxFormDownload: (key, engagementId, filename) => downloadAuthorized(
    `/api/tax/forms/${encodeURIComponent(key)}/pdf?engagement=${encodeURIComponent(engagementId)}`,
    filename,
  ),
  taxFormRegenerate: (key, engagementId) => request(`/api/tax/forms/${encodeURIComponent(key)}/regenerate`, { method: "POST", body: { engagementId } }),
  taxFloridaRetry: (key, engagementId) => request(`/api/tax/forms/${encodeURIComponent(key)}/florida`, { method: "POST", body: { engagementId } }),
  taxStage: (engagementId, body) => request("/api/tax/stage", { method: "PATCH", body: { engagementId, ...body } }),
  taxSaveClient: (body) => request(body.id ? `/api/tax/clients/${body.id}` : "/api/tax/clients", { method: body.id ? "PATCH" : "POST", body }),
  taxClickUpCreate: (body) => request("/api/tax/clickup/tasks", { method: "POST", body }),
  taxClickUpUpdate: (itemId, body) => request(`/api/tax/clickup/tasks/${itemId}`, { method: "PATCH", body }),
  taxClickUpRemove: (itemId) => request(`/api/tax/clickup/tasks/${itemId}`, { method: "DELETE" }),
  taxCompareSave: (body) => request("/api/tax/compare/amounts", { method: "POST", body }),
  taxComparePreview: (body) => request("/api/tax/compare/import/preview", { method: "POST", body }),
  taxCompareImport: (body) => request("/api/tax/compare/import", { method: "POST", body }),
  taxCompareNote: (body) => request("/api/tax/compare/notes", { method: "PATCH", body }),
  taxCompareReview: (body) => request("/api/tax/compare/review", { method: "PATCH", body }),
  taxCompareExport: (engagementId, kind) => downloadAuthorized(
    `/api/tax/compare/export.${kind}?engagement=${encodeURIComponent(engagementId)}`,
    `finteam-tax-comparison.${kind}`,
  ),
};
