"use strict";

const { app, BrowserWindow, ipcMain, safeStorage, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const { Readable, Transform } = require("node:stream");
const { pipeline } = require("node:stream/promises");
const extractZip = require("extract-zip");
const { Client } = require("minecraft-launcher-core");

const SITE_URL = "https://slime-mc-backend.onrender.com";
const SITE_ORIGIN = new URL(SITE_URL).origin;
let mainWindow;
let gameProcess = null;
let launching = false;

const accountFile = () => path.join(app.getPath("userData"), "account.bin");
const gameRoot = () => path.join(app.getPath("userData"), "minecraft");
const runtimeRoot = () => path.join(app.getPath("userData"), "runtimes");

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function fetchJsonWithRetry(url, timeoutMs = 20000, attempts = 3) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { "User-Agent": "SLIME-MC-Windows/1.1" }
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      return await response.json();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await sleep(700 * attempt);
    }
  }
  throw new Error("Bağlantı kurulamadı: " + (lastError?.message || "bilinmeyen ağ hatası"));
}

function readAccount() {
  try {
    if (!safeStorage.isEncryptionAvailable() || !fs.existsSync(accountFile())) return null;
    return JSON.parse(safeStorage.decryptString(fs.readFileSync(accountFile())));
  } catch {
    return null;
  }
}

function saveAccount(token) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("Windows güvenli hesap depolaması kullanılamıyor. Windows hesabını kontrol edip tekrar dene.");
  }
  fs.mkdirSync(path.dirname(accountFile()), { recursive: true });
  fs.writeFileSync(accountFile(), safeStorage.encryptString(JSON.stringify(token)));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 900,
    minHeight: 650,
    backgroundColor: "#07110e",
    title: "SLIME MC",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  mainWindow.loadFile(path.join(__dirname, "index.html"));
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

ipcMain.handle("app:status", () => {
  const account = readAccount();
  return {
    appVersion: app.getVersion(),
    signedIn: Boolean(account && account.access_token && account.name),
    username: account?.name || null,
    gameRoot: gameRoot(),
    running: Boolean(gameProcess)
  };
});

ipcMain.handle("site:overview", async () => {
  const [health, news] = await Promise.allSettled([
    fetchJsonWithRetry(SITE_URL + "/health", 15000, 2),
    fetchJsonWithRetry(SITE_URL + "/api/announcements", 15000, 2)
  ]);
  return {
    online: health.status === "fulfilled" && health.value?.ok === true,
    announcements: news.status === "fulfilled" && Array.isArray(news.value) ? news.value.slice(0, 5) : [],
    newsAvailable: news.status === "fulfilled",
    siteUrl: SITE_URL
  };
});

ipcMain.handle("account:login", async () => {
  try {
    const { Auth } = await import("msmc");
    const authManager = new Auth("select_account");
    send("launcher:log", "Microsoft giriş penceresi açılıyor…");
    const xboxManager = await authManager.launch("electron");
    const token = await xboxManager.getMinecraft();
    if (!token || typeof token.mclc !== "function") {
      throw new Error("Microsoft oturumu oyun başlatıcı biçimine dönüştürülemedi.");
    }
    const authorization = token.mclc();
    if (!authorization || !authorization.access_token || !authorization.name || !authorization.uuid) {
      throw new Error("Bu Microsoft hesabında Minecraft Java Edition lisansı veya geçerli profil bulunamadı.");
    }
    saveAccount(authorization);
    send("launcher:log", authorization.name + " hesabıyla giriş başarılı.");
    return { ok: true, username: authorization.name, uuid: authorization.uuid };
  } catch (error) {
    return { ok: false, error: error?.message || "Microsoft hesabı doğrulanamadı." };
  }
});

ipcMain.handle("account:logout", async () => {
  try {
    if (fs.existsSync(accountFile())) await fsp.unlink(accountFile());
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});

ipcMain.handle("game:versions", async () => {
  const manifest = await fetchJsonWithRetry(
    "https://launchermeta.mojang.com/mc/game/version_manifest_v2.json",
    25000,
    3
  );
  const releases = (manifest.versions || [])
    .filter(item => item.type === "release")
    .slice(0, 100)
    .map(item => ({ id: item.id, type: item.type }));
  return { latest: manifest.latest?.release || releases[0]?.id || "", releases };
});

function requiredJavaMajor(version) {
  const match = /^(?:1\.)?(\d+)(?:\.(\d+))?/.exec(version);
  if (!match) return 21;
  const first = Number(match[1]);
  const second = Number(match[2] || 0);
  if (first >= 26) return 25;
  if (first >= 21) return 21;
  if (first === 20) return second >= 5 ? 21 : 17;
  if (first >= 18) return 17;
  if (first === 17) return 16;
  return 8;
}

async function findJavaw(directory, depth = 0) {
  if (depth > 5) return null;
  let entries;
  try { entries = await fsp.readdir(directory, { withFileTypes: true }); } catch { return null; }
  for (const entry of entries) {
    if (entry.isFile() && entry.name.toLowerCase() === "javaw.exe") {
      return path.join(directory, entry.name);
    }
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const found = await findJavaw(path.join(directory, entry.name), depth + 1);
      if (found) return found;
    }
  }
  return null;
}

async function downloadJavaRuntime(major) {
  const target = path.join(runtimeRoot(), "temurin-" + major);
  const alreadyInstalled = await findJavaw(target);
  if (alreadyInstalled) return alreadyInstalled;

  const staging = target + ".installing";
  const archive = path.join(runtimeRoot(), "temurin-" + major + ".zip");
  const url = "https://api.adoptium.net/v3/binary/latest/" + major + "/ga/windows/x64/jre/hotspot/normal/eclipse";
  await fsp.mkdir(runtimeRoot(), { recursive: true });
  await fsp.rm(staging, { recursive: true, force: true });
  await fsp.mkdir(staging, { recursive: true });

  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      send("launcher:log", "Java " + major + " indiriliyor (deneme " + attempt + "/3)…");
      const response = await fetch(url, {
        redirect: "follow",
        signal: AbortSignal.timeout(240000),
        headers: { "User-Agent": "SLIME-MC-Windows/1.1" }
      });
      if (!response.ok || !response.body) throw new Error("Java sunucusu HTTP " + response.status);
      const total = Number(response.headers.get("content-length")) || 0;
      let downloaded = 0;
      const meter = new Transform({
        transform(chunk, encoding, callback) {
          downloaded += chunk.length;
          send("launcher:progress", { type: "Java " + major + " indiriliyor", current: downloaded, total });
          callback(null, chunk);
        }
      });
      await pipeline(Readable.fromWeb(response.body), meter, fs.createWriteStream(archive));
      const stat = await fsp.stat(archive);
      if (stat.size < 5 * 1024 * 1024) throw new Error("Java arşivi eksik veya bozuk görünüyor.");
      await extractZip(archive, { dir: staging });
      if (!(await findJavaw(staging))) throw new Error("Java arşivinde javaw.exe bulunamadı.");
      await fsp.rm(target, { recursive: true, force: true });
      await fsp.rename(staging, target);
      await fsp.rm(archive, { force: true });
      const installed = await findJavaw(target);
      if (!installed) throw new Error("Java kurulumu doğrulanamadı.");
      send("launcher:log", "Java " + major + " otomatik kuruldu.");
      return installed;
    } catch (error) {
      lastError = error;
      await fsp.rm(archive, { force: true }).catch(() => {});
      await fsp.rm(staging, { recursive: true, force: true }).catch(() => {});
      if (attempt < 3) {
        send("launcher:log", "Java indirme hatası: " + (error.message || error) + " • yeniden deneniyor…");
        await sleep(1500 * attempt);
        await fsp.mkdir(staging, { recursive: true });
      }
    }
  }
  throw new Error("Java " + major + " indirilemedi: " + (lastError?.message || "bilinmeyen hata") + ". İnternet bağlantısını ve boş disk alanını kontrol et.");
}

async function resolveJava(version, customPath) {
  if (customPath) {
    const resolved = path.resolve(customPath);
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      throw new Error("Özel Java dosyası bulunamadı. Java yolunu düzelt veya alanı boş bırak.");
    }
    return resolved;
  }
  const major = requiredJavaMajor(version);
  const runtime = await findJavaw(path.join(runtimeRoot(), "temurin-" + major));
  if (runtime) return runtime;
  send("launcher:log", "Minecraft " + version + " için Java " + major + " hazırlanıyor…");
  return downloadJavaRuntime(major);
}

ipcMain.handle("game:launch", async (_event, settings) => {
  if (launching || gameProcess) return { ok: false, error: "Minecraft zaten çalışıyor veya başlatılıyor." };
  const account = readAccount();
  if (!account || !account.access_token) return { ok: false, error: "Önce Microsoft hesabınla giriş yap." };

  const version = String(settings?.version || "").trim();
  const minRam = Math.max(2, Math.min(16, Number(settings?.minRam) || 2));
  const maxRam = Math.max(minRam, Math.min(32, Number(settings?.maxRam) || 4));
  const javaPath = String(settings?.javaPath || "").trim();
  const serverAddress = String(settings?.serverAddress || "").trim();

  if (!/^[0-9A-Za-z._+-]{1,32}$/.test(version)) return { ok: false, error: "Minecraft sürümü geçersiz." };
  if (serverAddress && !/^[a-zA-Z0-9.-]{1,253}(?::[0-9]{1,5})?$/.test(serverAddress)) {
    return { ok: false, error: "Sunucu adresi geçersiz. Örnek: play.example.net:25565" };
  }

  launching = true;
  send("launcher:state", { state: "preparing", text: "Minecraft hazırlanıyor…" });
  try {
    const selectedJava = await resolveJava(version, javaPath);
    send("launcher:log", "Java hazır. Minecraft dosyaları kontrol ediliyor…");

    let child = null;
    let lastLaunchError = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const client = new Client();
      client.on("debug", message => {
        const line = String(message || "");
        if (/error|failed|retry/i.test(line)) send("launcher:log", line.slice(0, 500));
      });
      client.on("progress", progress => {
        send("launcher:progress", {
          type: String(progress?.type || progress?.task || "Minecraft dosyaları indiriliyor"),
          current: Number(progress?.current) || 0,
          total: Number(progress?.total) || 0
        });
      });
      client.on("download-status", status => {
        send("launcher:progress", {
          type: "Minecraft dosyaları indiriliyor",
          current: Number(status?.current) || 0,
          total: Number(status?.total) || 0
        });
      });

      const options = {
        authorization: account,
        root: gameRoot(),
        cache: path.join(gameRoot(), "cache"),
        timeout: 180000,
        version: { number: version, type: "release" },
        memory: { min: minRam + "G", max: maxRam + "G" },
        javaPath: selectedJava,
        ...(serverAddress ? { quickPlay: { type: "multiplayer", identifier: serverAddress } } : {})
      };

      try {
        send("launcher:log", "Minecraft dosyaları hazırlanıyor (deneme " + attempt + "/3)…");
        child = await client.launch(options);
        break;
      } catch (error) {
        lastLaunchError = error;
        if (attempt < 3) {
          send("launcher:log", "İndirme/başlatma hatası: " + (error?.message || error) + " • tekrar deneniyor…");
          await sleep(1800 * attempt);
        }
      }
    }
    if (!child) throw lastLaunchError || new Error("Minecraft başlatma denemeleri başarısız oldu.");
    gameProcess = child;
    launching = false;
    send("launcher:state", { state: "running", text: "Minecraft çalışıyor." });
    send("launcher:log", "Minecraft işlemi başlatıldı.");
    child.once("close", code => {
      gameProcess = null;
      send("launcher:state", { state: "idle", text: "Minecraft kapandı (kod: " + code + ")." });
    });
    child.once("error", error => {
      gameProcess = null;
      send("launcher:state", { state: "error", text: "Minecraft başlatılamadı: " + (error.message || error) });
    });
    return { ok: true };
  } catch (error) {
    launching = false;
    gameProcess = null;
    const message = error?.message || "Minecraft başlatılamadı.";
    send("launcher:state", { state: "error", text: message + " • OYNA düğmesiyle yeniden deneyebilirsin." });
    return { ok: false, error: message + " • İnternet bağlantısını, boş disk alanını ve güvenlik duvarı izinlerini kontrol et." };
  }
});

ipcMain.handle("app:openExternal", async (_event, url) => {
  try {
    const parsed = new URL(String(url || ""));
    if (parsed.protocol !== "https:" || parsed.origin !== SITE_ORIGIN) return false;
    await shell.openExternal(parsed.toString());
    return true;
  } catch {
    return false;
  }
});
