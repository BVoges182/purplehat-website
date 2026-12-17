import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import db, { localDate, nowIso, uploadsDir } from "./db.js";
import {
  attachUpload,
  loadFirm,
  loadTaxForActor,
  rebuildReminder,
  recordTaxEvent,
  saveEmailDraft,
  removeClickUpTask,
  saveClickUpTask,
  saveTaxClient,
  seedTaxDemoOn,
  sendEmailDraft,
  setEngagementStage,
  setFilingStatus,
  setFormSignoff,
  setItemReminder,
  setItemReview,
  setItemStatus,
  setItemTicked,
  isTaxAdmin,
  taxDocumentFor,
  updateClickUpTask,
  uploadRecord,
} from "./taxDemo.js";
import { ensureFormPdfs, formPdfPath, tryFloridaDownload } from "./taxFormFill.js";
import {
  commitCompareImport,
  comparisonCsv,
  comparisonFileName,
  comparisonPdf,
  previewCompareImport,
  saveCompareAmounts,
  saveCompareNote,
  setCompareReview,
} from "./taxCompare.js";

// Tax files sit beside the public uploads folder, under DATA_DIR. They are not
// served by the public /uploads static route.
const taxDir = path.join(path.dirname(uploadsDir), "tax-uploads");
const ALLOWED = new Set([".pdf", ".png", ".jpg", ".jpeg", ".webp", ".xlsx", ".xls", ".csv", ".doc", ".docx", ".txt", ".heic"]);

function ensureTaxDir() {
  fs.mkdirSync(taxDir, { recursive: true });
}

export function seedTaxDemo() {
  const id = seedTaxDemoOn(db);
  ensureFormPdfs().catch((error) => {
    console.error(error && error.message ? error.message : error);
  });
  return id;
}

function actorFrom(user, req) {
  const raw = req?.body?.engagementId ?? req?.query?.engagement;
  const engagementId = Number(raw);
  return {
    id: Number(user.id),
    role: user.role,
    name: user.name || user.business_name || "",
    business_name: user.business_name || "",
    taxAccess: Number(user.tax_access) === 1 ? 1 : 0,
    engagementId: Number.isInteger(engagementId) && engagementId > 0 ? engagementId : null,
  };
}

function localStamp() {
  const date = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function sendTax(res, outcome) {
  if (outcome.error) {
    res.status(outcome.status || 400).json({ error: outcome.error });
    return;
  }
  const body = {
    role: outcome.role,
    engagement: outcome.engagement,
    message: outcome.message || "",
  };
  if (outcome.firm) body.firm = outcome.firm;
  if (outcome.preview) body.preview = outcome.preview;
  res.status(outcome.status || 200).json(body);
}

function safeOriginalName(name) {
  const base = path.basename(String(name || "upload")).replace(/[^\w.\- ()]+/g, "_").slice(0, 120);
  return base || "upload";
}

function storedNameFor(original) {
  const ext = path.extname(original).toLowerCase();
  return `${crypto.randomBytes(16).toString("hex")}${ALLOWED.has(ext) ? ext : ""}`;
}

function rejectType(file) {
  const ext = path.extname(file.originalname || "").toLowerCase();
  return ALLOWED.has(ext) ? "" : "Upload a PDF, Excel file, photo, or CSV.";
}

const taxUpload = multer({
  storage: multer.diskStorage({
    destination(req, file, callback) {
      try {
        ensureTaxDir();
        callback(null, taxDir);
      } catch (error) {
        callback(error);
      }
    },
    filename(req, file, callback) {
      callback(null, storedNameFor(safeOriginalName(file.originalname)));
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 10 },
  fileFilter(req, file, callback) {
    const problem = rejectType(file);
    if (problem) {
      callback(new Error(problem));
      return;
    }
    callback(null, true);
  },
});

function acceptUpload(field) {
  const handler = field === "files" ? taxUpload.array("files", 10) : taxUpload.single("file");
  return (req, res, next) => {
    handler(req, res, (error) => {
      if (!error) {
        next();
        return;
      }
      const message = error.code === "LIMIT_FILE_SIZE"
        ? "Each file must be under 10 MB."
        : (error.message || "Could not store that file.");
      res.status(400).json({ error: message });
    });
  };
}

function saveFiles(actor, files, itemId) {
  const uploadedAt = nowIso();
  const receivedOn = localDate();
  let last = null;
  for (const file of files) {
    last = attachUpload(db, {
      actor,
      itemId,
      originalName: safeOriginalName(file.originalname),
      storedName: path.basename(file.filename),
      uploadedAt,
      receivedOn,
    });
    if (last.error) {
      fs.rmSync(file.path, { force: true });
      return last;
    }
  }
  return last || { status: 400, error: "Choose a file to upload." };
}

const CONTENT_TYPES = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".xls": "application/vnd.ms-excel",
  ".csv": "text/csv",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain",
  ".heic": "image/heic",
};

export function registerTaxRoutes(app, { requireAuth, requireAdmin }) {
  app.get("/api/tax", requireAuth, (req, res) => {
    const actor = actorFrom(req.user, req);
    const engagementId = isTaxAdmin(actor) ? Number(req.query.engagement) || null : null;
    res.setHeader("Cache-Control", "no-store");
    const body = { role: actor.role, engagement: loadTaxForActor(db, actor, engagementId), message: "" };
    if (isTaxAdmin(actor)) body.firm = loadFirm(db);
    res.json(body);
  });

  app.post("/api/tax/clickup/tasks", requireAuth, requireAdmin, (req, res) => {
    saveClickUpTask(db, {
      actor: actorFrom(req.user, req),
      itemId: Number(req.body?.itemId),
      body: req.body,
      stamp: localStamp(),
    }).then((outcome) => sendTax(res, { ...outcome, role: "admin" })).catch(() => {
      res.status(500).json({ error: "Could not save that task." });
    });
  });

  app.patch("/api/tax/clickup/tasks/:itemId", requireAuth, requireAdmin, (req, res) => {
    updateClickUpTask(db, {
      actor: actorFrom(req.user, req),
      itemId: Number(req.params.itemId),
      body: req.body,
    }).then((outcome) => sendTax(res, { ...outcome, role: "admin" })).catch(() => {
      res.status(500).json({ error: "Could not save that task." });
    });
  });

  app.delete("/api/tax/clickup/tasks/:itemId", requireAuth, requireAdmin, (req, res) => {
    const outcome = removeClickUpTask(db, {
      actor: actorFrom(req.user, req),
      itemId: Number(req.params.itemId),
    });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.post("/api/tax/clients", requireAuth, requireAdmin, (req, res) => {
    const outcome = saveTaxClient(db, { actor: actorFrom(req.user, req), body: req.body });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.patch("/api/tax/clients/:id", requireAuth, requireAdmin, (req, res) => {
    const outcome = saveTaxClient(db, {
      actor: actorFrom(req.user, req),
      clientId: Number(req.params.id),
      body: req.body,
    });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.patch("/api/tax/stage", requireAuth, requireAdmin, (req, res) => {
    const outcome = setEngagementStage(db, {
      actor: actorFrom(req.user, req),
      stage: req.body?.stage,
      reset: Boolean(req.body?.reset),
    });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.get("/api/tax/documents/:key", requireAuth, (req, res) => {
    const outcome = taxDocumentFor(db, actorFrom(req.user, req), String(req.params.key || ""));
    if (outcome.error) {
      res.status(outcome.status || 404).json({ error: outcome.error });
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.json({ document: outcome.document });
  });

  app.patch("/api/tax/items/:id", requireAuth, requireAdmin, (req, res) => {
    const outcome = setItemTicked(db, {
      actor: actorFrom(req.user, req),
      itemId: Number(req.params.id),
      ticked: Boolean(req.body?.ticked),
      today: localDate(),
    });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.post("/api/tax/items/:id/upload", requireAuth, acceptUpload("file"), (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: "Choose a file to upload." });
      return;
    }
    const outcome = saveFiles(actorFrom(req.user, req), [req.file], Number(req.params.id));
    sendTax(res, { ...outcome, role: req.user.role });
  });

  app.post("/api/tax/uploads", requireAuth, acceptUpload("files"), (req, res) => {
    const files = req.files || [];
    if (!files.length) {
      res.status(400).json({ error: "Choose a file to upload." });
      return;
    }
    const outcome = saveFiles(actorFrom(req.user, req), files, null);
    sendTax(res, { ...outcome, role: req.user.role });
  });

  app.patch("/api/tax/items/:id/status", requireAuth, requireAdmin, (req, res) => {
    const outcome = setItemStatus(db, {
      actor: actorFrom(req.user, req),
      itemId: Number(req.params.id),
      status: req.body?.status,
      reset: Boolean(req.body?.reset),
      today: localDate(),
    });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.patch("/api/tax/items/:id/review", requireAuth, requireAdmin, (req, res) => {
    const outcome = setItemReview(db, {
      actor: actorFrom(req.user, req),
      itemId: Number(req.params.id),
      slot: req.body?.slot,
      ticked: Boolean(req.body?.ticked),
      stamp: localStamp(),
    });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.patch("/api/tax/items/:id/reminder", requireAuth, requireAdmin, (req, res) => {
    const outcome = setItemReminder(db, {
      actor: actorFrom(req.user, req),
      itemId: Number(req.params.id),
      include: Boolean(req.body?.include),
    });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.patch("/api/tax/filings/:id/status", requireAuth, requireAdmin, (req, res) => {
    const outcome = setFilingStatus(db, {
      actor: actorFrom(req.user, req),
      filingId: Number(req.params.id),
      status: req.body?.status,
      reset: Boolean(req.body?.reset),
    });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.post("/api/tax/reminder", requireAuth, requireAdmin, (req, res) => {
    const outcome = rebuildReminder(db, { actor: actorFrom(req.user, req) });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.patch("/api/tax/emails/:key", requireAuth, requireAdmin, (req, res) => {
    const outcome = saveEmailDraft(db, {
      actor: actorFrom(req.user, req),
      emailKey: req.params.key,
      body: req.body?.body,
    });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.post("/api/tax/emails/:key/send", requireAuth, requireAdmin, (req, res) => {
    const outcome = sendEmailDraft(db, {
      actor: actorFrom(req.user, req),
      emailKey: req.params.key,
      body: req.body?.body,
      today: localDate(),
    });
    sendTax(res, { ...outcome, role: "admin" });
  });

  function sendCompare(res, actor, outcome) {
    if (outcome.error) {
      res.status(outcome.status || 400).json({ error: outcome.error });
      return;
    }
    sendTax(res, {
      status: outcome.status || 200,
      role: "admin",
      engagement: loadTaxForActor(db, actor, outcome.engagementId),
      firm: loadFirm(db),
      message: outcome.message || "",
      preview: outcome.preview,
    });
  }

  app.post("/api/tax/compare/amounts", requireAuth, requireAdmin, (req, res) => {
    sendCompare(res, actorFrom(req.user, req), saveCompareAmounts(db, {
      actor: actorFrom(req.user, req),
      engagementId: req.body?.engagementId,
      source: req.body?.source,
      amounts: req.body?.amounts,
      stamp: localStamp(),
    }));
  });

  app.post("/api/tax/compare/import/preview", requireAuth, requireAdmin, (req, res) => {
    const outcome = previewCompareImport(db, {
      actor: actorFrom(req.user, req),
      engagementId: req.body?.engagementId,
      source: req.body?.source,
      csv: req.body?.csv,
    });
    if (outcome.error) {
      res.status(outcome.status || 400).json({ error: outcome.error });
      return;
    }
    res.json({ preview: outcome.preview });
  });

  app.post("/api/tax/compare/import", requireAuth, requireAdmin, (req, res) => {
    sendCompare(res, actorFrom(req.user, req), commitCompareImport(db, {
      actor: actorFrom(req.user, req),
      engagementId: req.body?.engagementId,
      source: req.body?.source,
      csv: req.body?.csv,
      stamp: localStamp(),
    }));
  });

  app.patch("/api/tax/compare/notes", requireAuth, requireAdmin, (req, res) => {
    sendCompare(res, actorFrom(req.user, req), saveCompareNote(db, {
      actor: actorFrom(req.user, req),
      engagementId: req.body?.engagementId,
      lineCode: req.body?.lineCode,
      body: req.body?.body,
      reviewedBy: req.body?.reviewedBy,
      stamp: localStamp(),
    }));
  });

  app.patch("/api/tax/compare/review", requireAuth, requireAdmin, (req, res) => {
    sendCompare(res, actorFrom(req.user, req), setCompareReview(db, {
      actor: actorFrom(req.user, req),
      engagementId: req.body?.engagementId,
      source: req.body?.source,
      slot: req.body?.slot,
      ticked: Boolean(req.body?.ticked),
      stamp: localStamp(),
    }));
  });

  app.get("/api/tax/compare/export.csv", requireAuth, requireAdmin, (req, res) => {
    const actor = actorFrom(req.user, req);
    const engagement = loadTaxForActor(db, actor, Number(req.query.engagement) || null);
    if (!engagement?.comparison) {
      res.status(404).json({ error: "No comparison is stored for this client." });
      return;
    }
    const name = comparisonFileName(engagement.entityName, engagement.taxYear, "csv");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
    res.send(`\uFEFF${comparisonCsv(engagement.comparison)}`);
  });

  app.get("/api/tax/compare/export.pdf", requireAuth, requireAdmin, async (req, res) => {
    const actor = actorFrom(req.user, req);
    const engagement = loadTaxForActor(db, actor, Number(req.query.engagement) || null);
    if (!engagement?.comparison) {
      res.status(404).json({ error: "No comparison is stored for this client." });
      return;
    }
    const name = comparisonFileName(engagement.entityName, engagement.taxYear, "pdf");
    const bytes = await comparisonPdf(engagement.comparison, engagement.entityName, engagement.taxYear);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
    res.send(bytes);
  });

  app.get("/api/tax/forms/:key/pdf", requireAuth, requireAdmin, (req, res) => {
    const actor = actorFrom(req.user, req);
    const engagement = loadTaxForActor(db, actor, Number(req.query.engagement) || null);
    const file = engagement ? formPdfPath(req.params.key, engagement.clientKey) : "";
    if (!file) {
      res.status(404).json({ error: "That form has not been generated." });
      return;
    }
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${path.basename(file)}"`);
    res.setHeader("Cache-Control", "no-store");
    res.sendFile(file);
  });

  app.post("/api/tax/forms/:key/regenerate", requireAuth, requireAdmin, (req, res) => {
    const actor = actorFrom(req.user, req);
    const engagementId = Number(req.body?.engagementId) || actor.engagementId;
    const engagement = loadTaxForActor(db, actor, engagementId);
    if (!engagement || !formPdfPath(req.params.key, engagement.clientKey)) {
      res.status(404).json({ error: "No filled PDF is stored for this return." });
      return;
    }
    ensureFormPdfs({ force: true, clientKey: engagement.clientKey }).then(() => {
      sendTax(res, { status: 200, role: actor.role, engagement: loadTaxForActor(db, actor, engagement.id), message: "Draft PDFs rebuilt from the latest figures. Nothing has been filed." });
    }).catch(() => {
      res.status(500).json({ error: "Could not rebuild the draft PDF." });
    });
  });

  app.post("/api/tax/forms/:key/florida", requireAuth, requireAdmin, (req, res) => {
    const actor = actorFrom(req.user, req);
    const engagementId = Number(req.body?.engagementId) || actor.engagementId;
    const engagement = loadTaxForActor(db, actor, engagementId);
    if (!engagement || (req.params.key !== "fl-f1065" && req.params.key !== "fl-f1120")) {
      res.status(404).json({ error: "That Florida form is not on this return." });
      return;
    }
    tryFloridaDownload(req.params.key).then((result) => {
      sendTax(res, {
        status: 200,
        role: actor.role,
        engagement: loadTaxForActor(db, actor, engagement.id),
        message: result.reason,
      });
    }).catch(() => {
      res.status(500).json({ error: "The Florida download did not finish." });
    });
  });

  app.patch("/api/tax/forms/:key/signoff", requireAuth, requireAdmin, (req, res) => {
    const outcome = setFormSignoff(db, {
      actor: actorFrom(req.user, req),
      formKey: req.params.key,
      slot: req.body?.slot,
      ticked: Boolean(req.body?.ticked),
      stamp: localStamp(),
    });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.post("/api/tax/items/:id/remind", requireAuth, requireAdmin, (req, res) => {
    const outcome = recordTaxEvent(db, {
      actor: actorFrom(req.user, req),
      kind: "remind",
      itemId: Number(req.params.id),
      today: nowIso(),
    });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.post("/api/tax/update-email", requireAuth, requireAdmin, (req, res) => {
    const outcome = recordTaxEvent(db, {
      actor: actorFrom(req.user, req),
      kind: "update-email",
      itemId: null,
      today: nowIso(),
    });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.get("/api/tax/uploads/:id", requireAuth, (req, res) => {
    const row = uploadRecord(db, Number(req.params.id));
    if (!row || !/^[a-f0-9]{32}(\.[a-z0-9]+)?$/.test(row.stored_name)) {
      res.status(404).json({ error: "That file was not found." });
      return;
    }
    const actor = actorFrom(req.user, req);
    const engagement = db.prepare("SELECT * FROM tax_engagements WHERE id = ?").get(row.engagement_id);
    const allowed = isTaxAdmin(actor)
      ? Boolean(engagement)
      : engagement && Number(engagement.user_id) === actor.id;
    if (!allowed) {
      res.status(404).json({ error: "That file was not found." });
      return;
    }
    const filePath = path.join(taxDir, row.stored_name);
    if (!filePath.startsWith(taxDir) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: "That file was not found." });
      return;
    }
    const ext = path.extname(row.stored_name).toLowerCase();
    res.setHeader("Content-Type", CONTENT_TYPES[ext] || "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${safeOriginalName(row.original_name).replace(/"/g, "")}"`);
    res.sendFile(filePath);
  });
}
