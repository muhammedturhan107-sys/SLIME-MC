import express from "express";
import helmet from "helmet";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);
const ADMIN_HASH = String(process.env.SLIME_ADMIN_TOKEN_SHA256 || "").trim().toLowerCase();
const CURSEFORGE_KEY = String(process.env.CURSEFORGE_API_KEY || "");
const SESSION_TTL_MS = 4 * 60 * 60 * 1000;
const sessions = new Map();
const dataDir = path.join(__dirname, "data");
const announcementsFile = path.join(dataDir, "announcements.json");
const updatesFile = path.join(dataDir, "updates.json");

fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(announcementsFile)) fs.writeFileSync(announcementsFile, "[]\n");
if (!fs.existsSync(updatesFile)) fs.writeFileSync(updatesFile, JSON.stringify({
  product: "SLIME MC", channel: "stable", version: "1.0.0", build: 1,
  minimumLauncherVersion: "1.0.0", publishedAt: null,
  releaseNotes: "İlk SLIME MC özel sürümü.", patches: [],
  fullApk: { required: true, url: null, sha256: null }
}, null, 2) + "\n");

app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public"), { extensions: ["html"] }));

const hits = new Map();
function rateLimit({ windowMs = 60000, max = 30 } = {}) {
  return (req, res, next) => {
    const key = req.ip || "unknown";
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || now - entry.start > windowMs) hits.set(key, { start: now, count: 1 });
    else if (++entry.count > max) return res.status(429).json({ error: "Çok fazla istek. Biraz bekleyin." });
    next();
  };
}
function safeEqualHex(a, b) {
  if (!/^[a-f0-9]{64}$/.test(a) || !/^[a-f0-9]{64}$/.test(b)) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}
function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return fallback; }
}
function writeJson(file, value) {
  const temp = file + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(value, null, 2) + "\n", { mode: 0o600 });
  fs.renameSync(temp, file);
}
function readAnnouncements() {
  const value = readJson(announcementsFile, []);
  return Array.isArray(value) ? value : [];
}
function readUpdates() {
  const value = readJson(updatesFile, null);
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}
function requireAdmin(req, res, next) {
  const sid = req.headers["x-slime-session"];
  const session = typeof sid === "string" ? sessions.get(sid) : null;
  if (!session || session.expiresAt < Date.now()) {
    if (sid) sessions.delete(sid);
    return res.status(401).json({ error: "Admin oturumu gerekli." });
  }
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  next();
}

app.get("/health", (_req, res) => res.json({ ok: true, service: "SLIME MC Backend" }));
app.get("/api/announcements", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(readAnnouncements());
});
app.get("/api/updates/manifest", (_req, res) => {
  const manifest = readUpdates();
  if (!manifest) return res.status(500).json({ error: "Güncelleme manifesti okunamadı." });
  res.set("Cache-Control", "no-store");
  res.json(manifest);
});
app.post("/api/admin/auth", rateLimit({ windowMs: 60000, max: 5 }), (req, res) => {
  if (!ADMIN_HASH) return res.status(503).json({ error: "Admin doğrulaması henüz yapılandırılmadı." });
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  if (token.length < 32 || token.length > 4096) return res.status(401).json({ error: "Admin dosyası geçersiz." });
  const suppliedHash = crypto.createHash("sha256").update(token, "utf8").digest("hex");
  if (!safeEqualHex(suppliedHash, ADMIN_HASH)) return res.status(401).json({ error: "Admin dosyası doğrulanamadı." });
  const sessionId = crypto.randomBytes(32).toString("base64url");
  sessions.set(sessionId, { expiresAt: Date.now() + SESSION_TTL_MS });
  res.json({ ok: true, session: sessionId, expiresInSeconds: SESSION_TTL_MS / 1000 });
});
app.post("/api/admin/logout", requireAdmin, (req, res) => {
  sessions.delete(req.headers["x-slime-session"]);
  res.json({ ok: true });
});
app.get("/api/admin/announcements", requireAdmin, (_req, res) => res.json(readAnnouncements()));
app.post("/api/admin/announcements", requireAdmin, (req, res) => {
  const title = typeof req.body?.title === "string" ? req.body.title.trim().slice(0, 100) : "";
  const body = typeof req.body?.body === "string" ? req.body.body.trim().slice(0, 2000) : "";
  if (!title || !body) return res.status(400).json({ error: "Başlık ve duyuru metni gerekli." });
  const items = readAnnouncements();
  const item = { id: crypto.randomUUID(), title, body, createdAt: new Date().toISOString() };
  items.unshift(item);
  writeJson(announcementsFile, items.slice(0, 100));
  res.status(201).json(item);
});
app.delete("/api/admin/announcements/:id", requireAdmin, (req, res) => {
  const items = readAnnouncements();
  const next = items.filter(item => item.id !== req.params.id);
  if (next.length === items.length) return res.status(404).json({ error: "Duyuru bulunamadı." });
  writeJson(announcementsFile, next);
  res.json({ ok: true });
});
app.get("/api/admin/updates/manifest", requireAdmin, (_req, res) => res.json(readUpdates()));
app.put("/api/admin/updates/manifest", requireAdmin, (req, res) => {
  const body = req.body || {};
  const version = typeof body.version === "string" ? body.version.trim().slice(0, 32) : "";
  const notes = typeof body.releaseNotes === "string" ? body.releaseNotes.trim().slice(0, 3000) : "";
  const apkUrl = body.fullApk?.url == null || body.fullApk.url === "" ? null : String(body.fullApk.url).trim();
  const sha256 = body.fullApk?.sha256 == null || body.fullApk.sha256 === "" ? null : String(body.fullApk.sha256).trim().toLowerCase();
  if (!/^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(version)) return res.status(400).json({ error: "Sürüm biçimi 1.2.3 şeklinde olmalı." });
  if (!notes) return res.status(400).json({ error: "Sürüm notları gerekli." });
  if (apkUrl && (!apkUrl.startsWith("https://") || apkUrl.length > 2048)) return res.status(400).json({ error: "APK bağlantısı HTTPS olmalı." });
  if (sha256 && !/^[a-f0-9]{64}$/.test(sha256)) return res.status(400).json({ error: "SHA-256 64 karakterlik hex değer olmalı." });
  if (apkUrl && !sha256) return res.status(400).json({ error: "APK bağlantısı verdiğinde SHA-256 da gerekli." });
  const previous = readUpdates() || {};
  const manifest = {
    product: "SLIME MC", channel: "stable", version,
    build: Math.max(1, Number(body.build) || 1),
    minimumLauncherVersion: typeof body.minimumLauncherVersion === "string" ? body.minimumLauncherVersion.slice(0, 32) : "1.0.0",
    publishedAt: new Date().toISOString(), releaseNotes: notes, patches: [],
    fullApk: { required: true, url: apkUrl, sha256 }
  };
  writeJson(updatesFile, manifest);
  res.json({ ok: true, manifest, previousVersion: previous.version || null });
});
app.get("/api/catalog/curseforge/search", rateLimit({ windowMs: 60000, max: 60 }), async (req, res) => {
  if (!CURSEFORGE_KEY) return res.status(503).json({ error: "CurseForge API anahtarı sunucuda yapılandırılmadı." });
  const classId = Number(req.query.classId);
  const allowedClasses = new Set([6, 12, 4471, 6552]);
  if (!allowedClasses.has(classId)) return res.status(400).json({ error: "Desteklenmeyen içerik kategorisi." });
  const params = new URLSearchParams({
    gameId: "432", classId: String(classId),
    pageSize: String(Math.max(1, Math.min(Number(req.query.pageSize) || 20, 50))),
    searchFilter: String(req.query.searchFilter || "").slice(0, 100)
  });
  try {
    const upstream = await fetch("https://api.curseforge.com/v1/mods/search?" + params, {
      headers: { "Accept": "application/json", "x-api-key": CURSEFORGE_KEY },
      signal: AbortSignal.timeout(15000)
    });
    const payload = await upstream.json().catch(() => ({}));
    res.status(upstream.status).json(payload);
  } catch {
    res.status(502).json({ error: "CurseForge servisine şu anda ulaşılamıyor." });
  }
});
app.listen(PORT, "0.0.0.0", () => console.log("SLIME MC backend listening on port " + PORT));
