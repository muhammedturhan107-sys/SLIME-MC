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
const ADMIN_CODE_HASH = String(process.env.SLIME_ADMIN_CODE_SHA256 || "").trim().toLowerCase();
const CURSEFORGE_KEY = String(process.env.CURSEFORGE_API_KEY || "");
const SESSION_TTL_MS = 4 * 60 * 60 * 1000;
const sessions = new Map();
const dataDir = path.join(__dirname, "data");
const announcementsFile = path.join(dataDir, "announcements.json");
const updatesFile = path.join(dataDir, "updates.json");
const staffFile = path.join(dataDir, "staff.json");
const crashFile = path.join(dataDir, "crash-reports.json");
const serversFile = path.join(dataDir, "servers.json");

fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(announcementsFile)) fs.writeFileSync(announcementsFile, "[]\n");
if (!fs.existsSync(staffFile)) fs.writeFileSync(staffFile, "[]\n");
if (!fs.existsSync(crashFile)) fs.writeFileSync(crashFile, "[]\n");
if (!fs.existsSync(updatesFile)) fs.writeFileSync(updatesFile, JSON.stringify({
  product: "SLIME MC", channel: "stable", version: "3.0.0", build: 30000,
  minimumLauncherVersion: "3.0.0", publishedAt: null,
  releaseNotes: "SLIME MC V3.0.0: yönetici/sunucu kısayolları ve akıllı renderer yedekleme.", patches: [],
  fullApk: { required: true, url: null, sha256: null }
}, null, 2) + "\n");

app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "64kb" }));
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
  if (!session || session.role !== "owner" || session.expiresAt < Date.now()) {
    if (sid) sessions.delete(sid);
    return res.status(401).json({ error: "Admin oturumu gerekli." });
  }
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  next();
}



function readServers() {
  const value = readJson(serversFile, []);
  return Array.isArray(value) ? value : [];
}
const PTERO_URL = String(process.env.PTERO_URL || "").trim().replace(/\/$/, "");
const PTERO_KEY = String(process.env.PTERO_APPLICATION_KEY || "").trim();
const PTERO_USER_ID = Number(process.env.PTERO_USER_ID || 0);
const PTERO_LOCATION_ID = Number(process.env.PTERO_LOCATION_ID || 0);
const PTERO_EGG_ID = Number(process.env.PTERO_EGG_ID || 0);
const PTERO_NEST_ID = Number(process.env.PTERO_NEST_ID || 0);
const PTERO_DOCKER_IMAGE = String(process.env.PTERO_DOCKER_IMAGE || "ghcr.io/pterodactyl/yolks:java_21");
const PTERO_STARTUP = String(process.env.PTERO_STARTUP || "java -Xms128M -XX:MaxRAMPercentage=90.0 -jar server.jar");
const PTERO_DOMAIN = String(process.env.SLIMC_DOMAIN || "").trim().replace(/^\.+|\.+$/g, "");
const CF_TOKEN = String(process.env.CLOUDFLARE_API_TOKEN || "").trim();
const CF_ZONE = String(process.env.CLOUDFLARE_ZONE_ID || "").trim();

function serverProviderReady() {
  return Boolean(PTERO_URL && PTERO_KEY && PTERO_USER_ID > 0 && PTERO_LOCATION_ID > 0 && PTERO_EGG_ID > 0 && PTERO_NEST_ID > 0);
}
async function pteroRequest(route, options = {}) {
  const response = await fetch(PTERO_URL + route, {
    ...options,
    headers: {
      "Authorization": "Bearer " + PTERO_KEY,
      "Accept": "Application/vnd.pterodactyl.v1+json",
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    signal: AbortSignal.timeout(20000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload.errors?.map(item => item.detail || item.code).filter(Boolean).join("; ");
    throw new Error(detail || ("Hosting panel HTTP " + response.status));
  }
  return payload;
}
async function publishServerDns(subdomain, ip) {
  if (!PTERO_DOMAIN || !CF_TOKEN || !CF_ZONE || !ip) return null;
  const name = subdomain + "." + PTERO_DOMAIN;
  const response = await fetch("https://api.cloudflare.com/client/v4/zones/" + encodeURIComponent(CF_ZONE) + "/dns_records", {
    method: "POST",
    headers: { "Authorization": "Bearer " + CF_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "A", name, content: ip, ttl: 120, proxied: false }),
    signal: AbortSignal.timeout(12000)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) throw new Error("DNS kaydı oluşturulamadı: " + (result.errors?.[0]?.message || response.status));
  return name;
}

function readStaff() {
  const value = readJson(staffFile, []);
  return Array.isArray(value) ? value : [];
}
function readCrashReports() {
  const value = readJson(crashFile, []);
  return Array.isArray(value) ? value : [];
}
function requireStaffPermission(permission) {
  return (req, res, next) => {
    const sid = req.headers["x-slime-session"];
    const session = typeof sid === "string" ? sessions.get(sid) : null;
    if (!session || session.expiresAt < Date.now() ||
        (session.role !== "staff" && session.role !== "owner") ||
        (session.role === "staff" && !session.permissions?.includes(permission))) {
      return res.status(403).json({ error: "Bu işlem için yetkin yok." });
    }
    session.expiresAt = Date.now() + SESSION_TTL_MS;
    req.slimeSession = session;
    next();
  };
}
function redactSensitive(text) {
  return String(text || "")
    .replace(/(access[_ -]?token|refresh[_ -]?token|client[_ -]?secret|password|authorization)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]")
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]");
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
  if (!ADMIN_HASH && !ADMIN_CODE_HASH) {
    return res.status(503).json({ error: "Admin girişi yapılandırılmamış. Render ortamına SLIME_ADMIN_TOKEN_SHA256 veya SLIME_ADMIN_CODE_SHA256 eklenmeli." });
  }
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
  if (token && (token.length < 32 || token.length > 4096)) return res.status(401).json({ error: "admin.txt dosyasının içeriği geçersiz." });
  if (code && (code.length < 48 || code.length > 256)) return res.status(401).json({ error: "Yönetici kodu biçimi geçersiz." });
  if (!token && !code) return res.status(401).json({ error: "admin.txt dosyası seç veya uzun yönetici kodunu gir." });
  const tokenHash = token ? crypto.createHash("sha256").update(token, "utf8").digest("hex") : "";
  const codeHash = code ? crypto.createHash("sha256").update(code, "utf8").digest("hex") : "";
  const validToken = Boolean(token && ADMIN_HASH && safeEqualHex(tokenHash, ADMIN_HASH));
  const validCode = Boolean(code && ADMIN_CODE_HASH && safeEqualHex(codeHash, ADMIN_CODE_HASH));
  if (!validToken && !validCode) return res.status(401).json({ error: "Dosya veya yönetici kodu doğrulanamadı. Diğer giriş yöntemini deneyebilirsin." });
  const sessionId = crypto.randomBytes(32).toString("base64url");
  sessions.set(sessionId, { role: "owner", expiresAt: Date.now() + SESSION_TTL_MS });
  res.set("Cache-Control", "no-store");
  res.json({ ok: true, session: sessionId, expiresInSeconds: SESSION_TTL_MS / 1000, method: validToken ? "file" : "code" });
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
  const allowedClasses = new Set([5, 6, 12, 4471, 6552]);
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

app.post("/api/admin/staff", requireAdmin, (req, res) => {
  const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
  const permissions = Array.isArray(req.body?.permissions)
    ? [...new Set(req.body.permissions.filter(p => ["view_crashes", "view_servers"].includes(p)))]
    : ["view_crashes"];
  if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) {
    return res.status(400).json({ error: "Minecraft kullanıcı adı 3-16 karakter olmalı." });
  }
  const staff = readStaff();
  if (staff.some(item => item.username.toLowerCase() === username.toLowerCase())) {
    return res.status(409).json({ error: "Bu kullanıcı zaten yetkili." });
  }
  const accessCode = crypto.randomBytes(18).toString("base64url");
  staff.push({
    id: crypto.randomUUID(), username, codeHash: crypto.createHash("sha256").update(accessCode).digest("hex"),
    permissions, createdAt: new Date().toISOString()
  });
  writeJson(staffFile, staff);
  res.status(201).json({ ok: true, username, accessCode, permissions,
    warning: "Bu kod yalnızca şimdi gösterilir. Güvenli kanaldan ilet." });
});
app.get("/api/admin/staff", requireAdmin, (_req, res) => {
  res.json(readStaff().map(({ id, username, permissions, createdAt }) => ({ id, username, permissions, createdAt })));
});
app.delete("/api/admin/staff/:id", requireAdmin, (req, res) => {
  const staff = readStaff();
  const next = staff.filter(item => item.id !== req.params.id);
  if (next.length === staff.length) return res.status(404).json({ error: "Yetkili bulunamadı." });
  writeJson(staffFile, next);
  res.json({ ok: true });
});
app.post("/api/staff/auth", rateLimit({ windowMs: 60000, max: 8 }), (req, res) => {
  const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
  const accessCode = typeof req.body?.accessCode === "string" ? req.body.accessCode.trim() : "";
  if (!username || accessCode.length < 20 || accessCode.length > 128) {
    return res.status(401).json({ error: "Yetkili bilgileri geçersiz." });
  }
  const hash = crypto.createHash("sha256").update(accessCode).digest("hex");
  const member = readStaff().find(item => item.username.toLowerCase() === username.toLowerCase() &&
    safeEqualHex(item.codeHash, hash));
  if (!member) return res.status(401).json({ error: "Yetkili bilgileri doğrulanamadı." });
  const sessionId = crypto.randomBytes(32).toString("base64url");
  sessions.set(sessionId, { role: "staff", username: member.username,
    permissions: member.permissions, expiresAt: Date.now() + SESSION_TTL_MS });
  res.json({ ok: true, session: sessionId, username: member.username,
    permissions: member.permissions, expiresInSeconds: SESSION_TTL_MS / 1000 });
});
app.get("/api/staff/me", requireStaffPermission("view_crashes"), (req, res) => {
  res.json({ ok: true, role: req.slimeSession.role, username: req.slimeSession.username || "owner",
    permissions: req.slimeSession.permissions || ["*"] });
});
app.post("/api/crash-reports", rateLimit({ windowMs: 60000, max: 8 }), (req, res) => {
  const body = req.body || {};
  const log = redactSensitive(typeof body.log === "string" ? body.log : "").slice(0, 48000);
  if (!log.trim()) return res.status(400).json({ error: "Çökme günlüğü boş." });
  const report = {
    id: crypto.randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase(),
    createdAt: new Date().toISOString(),
    launcherVersion: String(body.launcherVersion || "unknown").slice(0, 32),
    minecraftVersion: String(body.minecraftVersion || "unknown").slice(0, 32),
    device: String(body.device || "unknown").slice(0, 80),
    log
  };
  const reports = readCrashReports();
  reports.unshift(report);
  writeJson(crashFile, reports.slice(0, 100));
  res.status(201).json({ ok: true, reportId: report.id,
    message: "Rapor alındı. Bu kodu SLIME MC desteğine ilet." });
});
app.get("/api/admin/crashes", requireAdmin, (_req, res) => {
  res.json(readCrashReports().map(({ id, createdAt, launcherVersion, minecraftVersion, device }) =>
    ({ id, createdAt, launcherVersion, minecraftVersion, device })));
});
app.get("/api/admin/crashes/:id", requireAdmin, (req, res) => {
  const report = readCrashReports().find(item => item.id === req.params.id);
  if (!report) return res.status(404).json({ error: "Çökme raporu bulunamadı." });
  res.json(report);
});


app.get("/api/admin/servers/config", requireAdmin, (_req, res) => {
  res.json({
    providerConfigured: serverProviderReady(),
    domainConfigured: Boolean(PTERO_DOMAIN && CF_TOKEN && CF_ZONE),
    addressMode: PTERO_DOMAIN && CF_TOKEN && CF_ZONE ? "domain-with-ip-fallback" : "ip-port",
    message: serverProviderReady()
      ? "Sunucu sağlayıcısı bağlı."
      : "Gerçek sunucu oluşturmak için Pterodactyl panel API bilgileri sunucu ortam değişkenlerine eklenmeli."
  });
});
app.get("/api/admin/servers", requireAdmin, (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(readServers().map(({ id, identifier, name, software, memory, disk, cpu, address, allocation, createdAt, status }) =>
    ({ id, identifier, name, software, memory, disk, cpu, address, allocation, createdAt, status })));
});
app.post("/api/admin/servers", requireAdmin, rateLimit({ windowMs: 60000, max: 3 }), async (req, res) => {
  if (!serverProviderReady()) return res.status(503).json({
    error: "Sunucu oluşturma altyapısı henüz bağlanmadı. Hosting panelinin Pterodactyl API adresi, Application API key, kullanıcı, konum, nest ve egg bilgileri sunucu ortam değişkenlerine eklenmeli. Bu ayar olmadan sahte sunucu/IP üretmiyoruz."
  });
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const slug = name.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 24);
  const software = String(req.body?.software || "paper").toLowerCase();
  const allowedSoftware = new Set(["vanilla", "paper", "purpur", "fabric", "forge"]);
  if (!/^[A-Za-z0-9 _-]{3,32}$/.test(name) || !slug) return res.status(400).json({ error: "Sunucu adı 3-32 karakter olmalı." });
  if (!allowedSoftware.has(software)) return res.status(400).json({ error: "Desteklenmeyen sunucu yazılımı." });
  const memory = Math.max(1024, Math.min(Number(req.body?.memory) || 2048, 16384));
  const disk = Math.max(2048, Math.min(Number(req.body?.disk) || 5120, 51200));
  const cpu = Math.max(50, Math.min(Number(req.body?.cpu) || 100, 400));
  const existing = readServers();
  if (existing.some(item => item.slug === slug)) return res.status(409).json({ error: "Bu sunucu adı zaten kayıtlı." });
  let eggId = PTERO_EGG_ID, nestId = PTERO_NEST_ID, dockerImage = PTERO_DOCKER_IMAGE, startup = PTERO_STARTUP;
  try {
    const map = process.env.PTERO_EGG_MAP_JSON ? JSON.parse(process.env.PTERO_EGG_MAP_JSON) : {};
    if (map[software]) {
      eggId = Number(map[software].eggId || eggId);
      nestId = Number(map[software].nestId || nestId);
      dockerImage = String(map[software].dockerImage || dockerImage);
      startup = String(map[software].startup || startup);
    } else if (software !== "paper") {
      return res.status(400).json({ error: software + " için PTERO_EGG_MAP_JSON içinde egg tanımı yapılandırılmalı." });
    }
    const egg = await pteroRequest("/api/application/nests/" + nestId + "/eggs/" + eggId + "?include=variables");
    const environment = {};
    for (const variable of (egg.attributes?.relationships?.variables?.data || [])) {
      const attr = variable.attributes || {};
      environment[attr.env_variable] = attr.default_value ?? "";
    }
    if ("SERVER_JARFILE" in environment) environment.SERVER_JARFILE = "server.jar";
    if ("SERVER_MEMORY" in environment) environment.SERVER_MEMORY = String(memory);
    const created = await pteroRequest("/api/application/servers", {
      method: "POST",
      body: JSON.stringify({
        name: "SLIME MC • " + name,
        user: PTERO_USER_ID,
        egg: eggId,
        docker_image: dockerImage,
        startup,
        environment,
        limits: { memory, swap: 0, disk, io: 500, cpu },
        feature_limits: { databases: 1, backups: 1, allocations: 1 },
        deploy: { locations: [PTERO_LOCATION_ID], dedicated_ip: false, port_range: [] },
        start_on_completion: false
      })
    });
    const attr = created.attributes || {};
    let allocations = attr.relationships?.allocations?.data || [];
    if (!allocations.length && attr.id) {
      try {
        const detail = await pteroRequest("/api/application/servers/" + Number(attr.id) + "?include=allocations");
        allocations = detail.attributes?.relationships?.allocations?.data || [];
      } catch (allocationError) {
        console.warn("SLIME MC allocation lookup:", allocationError.message);
      }
    }
    const primary = allocations.find(item => item.attributes?.is_default) || allocations[0];
    const alloc = primary?.attributes || {};
    const ip = alloc.ip_alias || alloc.ip || "";
    const port = Number(alloc.port || 0);
    let address = ip && port ? ip + ":" + port : "Panelde ayrılmış IP/port bekleniyor";
    let domain = null;
    if (PTERO_DOMAIN && CF_TOKEN && CF_ZONE && ip) {
      try {
        domain = await publishServerDns(slug, ip);
        if (domain) address = domain + (port && port !== 25565 ? ":" + port : "");
      } catch (dnsError) {
        console.warn("SLIME MC DNS fallback:", dnsError.message);
      }
    }
    const item = {
      id: crypto.randomUUID(), panelId: attr.id, identifier: attr.identifier,
      slug, name, software, memory, disk, cpu, address, domain,
      allocation: ip && port ? { ip, port } : null,
      createdAt: new Date().toISOString(), status: "created"
    };
    existing.unshift(item);
    writeJson(serversFile, existing.slice(0, 200));
    res.status(201).json({ ok: true, server: item, note: domain ? "Sunucu oluşturuldu ve alan adı bağlandı." : "Sunucu oluşturuldu. Panelin IP/port adresi kullanılıyor." });
  } catch (error) {
    console.error("SLIME MC server provisioning failed:", error.message);
    res.status(502).json({ error: "Hosting panelinde sunucu oluşturulamadı: " + error.message.slice(0, 240) });
  }
});
app.post("/api/admin/servers/:id/power", requireAdmin, async (req, res) => {
  const action = String(req.body?.action || "").toLowerCase();
  if (!["start", "stop", "restart", "kill"].includes(action)) return res.status(400).json({ error: "Geçersiz sunucu işlemi." });
  const item = readServers().find(server => server.id === req.params.id);
  if (!item) return res.status(404).json({ error: "Sunucu bulunamadı." });
  if (!serverProviderReady()) return res.status(503).json({ error: "Hosting sağlayıcısı yapılandırılmamış." });
  try {
    await pteroRequest("/api/client/servers/" + encodeURIComponent(item.identifier) + "/power", {
      method: "POST", body: JSON.stringify({ signal: action })
    });
    res.json({ ok: true, action, serverId: item.id });
  } catch (error) {
    res.status(502).json({ error: "Sunucu komutu gönderilemedi: " + error.message.slice(0, 200) });
  }
});
app.delete("/api/admin/servers/:id", requireAdmin, async (req, res) => {
  const items = readServers();
  const item = items.find(server => server.id === req.params.id);
  if (!item) return res.status(404).json({ error: "Sunucu bulunamadı." });
  if (!serverProviderReady()) return res.status(503).json({ error: "Hosting sağlayıcısı yapılandırılmamış." });
  try {
    await pteroRequest("/api/application/servers/" + Number(item.panelId), { method: "DELETE" });
    writeJson(serversFile, items.filter(server => server.id !== item.id));
    res.json({ ok: true });
  } catch (error) {
    res.status(502).json({ error: "Sunucu silinemedi: " + error.message.slice(0, 200) });
  }
});

app.listen(PORT, "0.0.0.0", () => console.log("SLIME MC backend listening on port " + PORT));
