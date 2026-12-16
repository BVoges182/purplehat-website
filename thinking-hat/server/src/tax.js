import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import db, { localDate, nowIso, uploadsDir } from "./db.js";
import {
  attachUpload,
  loadTaxForActor,
  recordTaxEvent,
  seedTaxDemoOn,
  setItemTicked,
  uploadRecord,
} from "./taxDemo.js";

// Tax files sit beside the public uploads folder, under DATA_DIR. They are not
// served by the public /uploads static route.
const taxDir = path.join(path.dirname(uploadsDir), "tax-uploads");
const ALLOWED = new Set([".pdf", ".png", ".jpg", ".jpeg", ".webp", ".xlsx", ".xls", ".csv", ".doc", ".docx", ".txt", ".heic"]);

function ensureTaxDir() {
  fs.mkdirSync(taxDir, { recursive: true });
}

export function seedTaxDemo() {
  return seedTaxDemoOn(db);
}

function actorFrom(user) {
  return { id: Number(user.id), role: user.role };
}

function sendTax(res, outcome) {
  if (outcome.error) {
    res.status(outcome.status || 400).json({ error: outcome.error });
    return;
  }
  res.status(outcome.status || 200).json({
    role: outcome.role,
    engagement: outcome.engagement,
    message: outcome.message || "",
  });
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
    const actor = actorFrom(req.user);
    res.setHeader("Cache-Control", "no-store");
    res.json({ role: actor.role, engagement: loadTaxForActor(db, actor), message: "" });
  });

  app.patch("/api/tax/items/:id", requireAuth, requireAdmin, (req, res) => {
    const outcome = setItemTicked(db, {
      actor: actorFrom(req.user),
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
    const outcome = saveFiles(actorFrom(req.user), [req.file], Number(req.params.id));
    sendTax(res, { ...outcome, role: req.user.role });
  });

  app.post("/api/tax/uploads", requireAuth, acceptUpload("files"), (req, res) => {
    const files = req.files || [];
    if (!files.length) {
      res.status(400).json({ error: "Choose a file to upload." });
      return;
    }
    const outcome = saveFiles(actorFrom(req.user), files, null);
    sendTax(res, { ...outcome, role: req.user.role });
  });

  app.post("/api/tax/items/:id/remind", requireAuth, requireAdmin, (req, res) => {
    const outcome = recordTaxEvent(db, {
      actor: actorFrom(req.user),
      kind: "remind",
      itemId: Number(req.params.id),
      today: nowIso(),
    });
    sendTax(res, { ...outcome, role: "admin" });
  });

  app.post("/api/tax/update-email", requireAuth, requireAdmin, (req, res) => {
    const outcome = recordTaxEvent(db, {
      actor: actorFrom(req.user),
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
    const actor = actorFrom(req.user);
    const engagement = db.prepare("SELECT * FROM tax_engagements WHERE id = ?").get(row.engagement_id);
    const allowed = actor.role === "admin"
      ? loadTaxForActor(db, actor)?.id === Number(row.engagement_id)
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
