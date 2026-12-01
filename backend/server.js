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

fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(announcementsFile)) fs.writeFileSync(announcementsFile, "[]\n");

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
function readAnnouncements() {
  try {
    const value = JSON.parse(fs.readFileSync(announcementsFile, "utf8"));
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}
function writeAnnouncements(items) {
  const temp = announcementsFile + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(items, null, 2) + "\n", { mode: 0o600 });
  fs.renameSync(temp, announcementsFile);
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
app.get("/api/announcements", (_req, res) => res.json(readAnnouncements()));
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
  writeAnnouncements(items.slice(0, 100));
  res.status(201).json(item);
});
app.delete("/api/admin/announcements/:id", requireAdmin, (req, res) => {
  const items = readAnnouncements();
  const next = items.filter(item => item.id !== req.params.id);
  if (next.length === items.length) return res.status(404).json({ error: "Duyuru bulunamadı." });
  writeAnnouncements(next);
  res.json({ ok: true });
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
