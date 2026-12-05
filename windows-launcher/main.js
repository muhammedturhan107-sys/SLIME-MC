"use strict";

const { app, BrowserWindow, ipcMain, safeStorage, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { Client } = require("minecraft-launcher-core");

let mainWindow;
let gameProcess = null;
let launching = false;
const accountFile = () => path.join(app.getPath("userData"), "account.bin");
const gameRoot = () => path.join(app.getPath("userData"), "minecraft");

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
}

function readAccount() {
  try {
    if (!safeStorage.isEncryptionAvailable() || !fs.existsSync(accountFile())) return null;
    const encrypted = fs.readFileSync(accountFile());
    return JSON.parse(safeStorage.decryptString(encrypted));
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
    height: 760,
    minWidth: 900,
    minHeight: 620,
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

ipcMain.handle("account:login", async () => {
  try {
    const { Auth } = await import("msmc");
    const authManager = new Auth("select_account");
    send("launcher:log", "Microsoft giriş penceresi açılıyor…");
    const xboxManager = await authManager.launch("electron");
    const token = await xboxManager.getMinecraft();
    if (!token || typeof token.mclc !== "function") {
      throw new Error("Microsoft oturumu Minecraft Launcher Core biçimine dönüştürülemedi.");
    }
    const authorization = token.mclc();
    if (!authorization || !authorization.access_token || !authorization.name || !authorization.uuid) {
      throw new Error("Microsoft hesabında Minecraft Java Edition lisansı veya geçerli profil bulunamadı.");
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
    if (fs.existsSync(accountFile())) fs.unlinkSync(accountFile());
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});

ipcMain.handle("game:versions", async () => {
  const response = await fetch("https://launchermeta.mojang.com/mc/game/version_manifest_v2.json", {
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error("Minecraft sürüm listesi alınamadı (HTTP " + response.status + ").");
  const manifest = await response.json();
  const releases = (manifest.versions || [])
    .filter(item => item.type === "release")
    .slice(0, 80)
    .map(item => ({ id: item.id, type: item.type }));
  return { latest: manifest.latest?.release || releases[0]?.id || "", releases };
});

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
    const client = new Client();
    client.on("debug", () => {});
    client.on("progress", progress => {
      const safe = {
        type: String(progress?.type || progress?.task || "İndirme"),
        current: Number(progress?.current) || 0,
        total: Number(progress?.total) || 0
      };
      send("launcher:progress", safe);
    });
    client.on("download-status", status => {
      send("launcher:progress", {
        type: "Dosyalar indiriliyor",
        current: Number(status?.current) || 0,
        total: Number(status?.total) || 0
      });
    });

    const options = {
      authorization: account,
      root: gameRoot(),
      version: { number: version, type: "release" },
      memory: { min: minRam + "G", max: maxRam + "G" },
      ...(javaPath ? { javaPath } : {}),
      ...(serverAddress ? {
        quickPlay: { type: "multiplayer", identifier: serverAddress }
      } : {})
    };

    const child = await client.launch(options);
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
      send("launcher:state", { state: "error", text: error.message || "Minecraft başlatılamadı." });
    });
    return { ok: true };
  } catch (error) {
    launching = false;
    gameProcess = null;
    send("launcher:state", { state: "error", text: error?.message || "Minecraft başlatılamadı." });
    return { ok: false, error: error?.message || "Minecraft başlatılamadı." };
  }
});

ipcMain.handle("app:openExternal", async (_event, url) => {
  const value = String(url || "");
  if (!/^https:\/\//i.test(value)) return false;
  await shell.openExternal(value);
  return true;
});