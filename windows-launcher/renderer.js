"use strict";

const SITE_URL = "https://slime-mc-backend.onrender.com";
const $ = id => document.getElementById(id);
const state = { signedIn: false, launching: false, running: false };
const saved = (() => { try { return JSON.parse(localStorage.getItem("slime-settings") || "{}"); } catch { return {}; } })();

function log(message) {
  const line = document.createElement("div");
  line.textContent = "[" + new Date().toLocaleTimeString("tr-TR") + "] " + String(message);
  $("log").append(line);
  $("log").scrollTop = $("log").scrollHeight;
}

function setStatus(text, kind = "") {
  $("gameStatus").textContent = text;
  $("gameStatus").className = "status-pill " + kind;
}

function refreshPlayButton() {
  $("playButton").disabled = !state.signedIn || state.launching || state.running || !$("versionSelect").value;
  if (!state.signedIn) $("playHint").textContent = "Devam etmek için Microsoft hesabınla giriş yap.";
  else if (state.running) $("playHint").textContent = "Minecraft açık. Oyunu kapattığında tekrar başlatabilirsin.";
  else if (state.launching) $("playHint").textContent = "Java ve Minecraft dosyaları hazırlanıyor…";
  else $("playHint").textContent = "Hazırsın. OYNA düğmesi eksik dosyaları indirip Minecraft'ı başlatır.";
}

async function loadVersions() {
  const select = $("versionSelect");
  try {
    const data = await window.slime.versions();
    select.replaceChildren();
    for (const version of data.releases) {
      const option = document.createElement("option");
      option.value = version.id;
      option.textContent = version.id + (version.id === data.latest ? " • EN YENİ" : "");
      select.append(option);
    }
    select.value = data.latest;
    log("Minecraft sürümleri yüklendi. En yeni kararlı sürüm: " + data.latest);
  } catch (error) {
    select.innerHTML = '<option value="">Sürüm listesi alınamadı</option>';
    log("Sürüm listesi alınamadı: " + error.message);
  }
  refreshPlayButton();
}

async function loadSiteOverview() {
  try {
    const data = await window.slime.siteOverview();
    $("siteConnection").textContent = data.online ? "● WEB SİTESİ ÇEVRİMİÇİ" : "● WEB SİTESİNE ULAŞILAMIYOR";
    $("siteConnection").className = "status-pill " + (data.online ? "running" : "error");
    const root = $("announcementList");
    root.replaceChildren();
    if (!data.newsAvailable) {
      const message = document.createElement("p");
      message.className = "site-empty";
      message.textContent = "Duyurular şu anda alınamadı. Web sitesini açarak tekrar kontrol edebilirsin.";
      root.append(message);
      return;
    }
    if (!data.announcements.length) {
      const message = document.createElement("p");
      message.className = "site-empty";
      message.textContent = "Henüz yayınlanmış duyuru yok.";
      root.append(message);
      return;
    }
    for (const item of data.announcements) {
      const article = document.createElement("article");
      article.className = "announcement-item";
      const heading = document.createElement("strong");
      heading.textContent = String(item.title || "SLIME MC duyurusu");
      const body = document.createElement("p");
      body.textContent = String(item.body || "");
      article.append(heading, body);
      root.append(article);
    }
  } catch (error) {
    $("siteConnection").textContent = "● BAĞLANTI KONTROL EDİLEMEDİ";
    $("siteConnection").className = "status-pill error";
    log("SLIME MC web bağlantısı kontrol edilemedi: " + error.message);
  }
}

async function openSlimeSite() {
  const ok = await window.slime.openExternal(SITE_URL);
  if (!ok) log("Web sitesi açılamadı. Bağlantıyı kontrol et.");
}
$("openSiteButton").addEventListener("click", openSlimeSite);
$("siteOpenInline").addEventListener("click", openSlimeSite);

async function refreshAccount() {
  const info = await window.slime.status();
  $("appVersion").textContent = "v" + info.appVersion;
  state.signedIn = info.signedIn;
  if (info.signedIn) {
    $("accountName").textContent = info.username;
    $("accountArea").classList.add("signed-in");
    $("loginButton").textContent = "Çıkış yap";
    $("loginButton").classList.remove("outline");
    $("loginButton").classList.add("account-button");
    $("playHint").textContent = "Microsoft hesabı bağlı.";
  } else {
    $("accountName").textContent = "Hesap bağlı değil";
    $("accountArea").classList.remove("signed-in");
    $("loginButton").textContent = "Microsoft ile giriş";
    $("loginButton").classList.add("outline");
    $("loginButton").classList.remove("account-button");
  }
  refreshPlayButton();
}

$("loginButton").addEventListener("click", async () => {
  if (state.signedIn) {
    const result = await window.slime.logout();
    if (!result.ok) return log(result.error);
    log("Hesap bu cihazdan çıkarıldı.");
    await refreshAccount();
    return;
  }
  $("loginButton").disabled = true;
  log("Microsoft hesabı doğrulanıyor…");
  const result = await window.slime.login();
  $("loginButton").disabled = false;
  if (!result.ok) {
    log("Giriş başarısız: " + result.error);
    return;
  }
  log(result.username + " hesabıyla giriş yapıldı.");
  await refreshAccount();
});

$("playButton").addEventListener("click", async () => {
  const minRam = Number($("minRam").value);
  const maxRam = Number($("maxRam").value);
  if (maxRam < minRam) {
    log("Maksimum RAM, minimum RAM değerinden düşük olamaz.");
    return;
  }
  state.launching = true;
  $("playButton").disabled = true;
  setStatus("HAZIRLANIYOR", "working");
  $("progressText").textContent = "Java ve Minecraft hazırlanıyor…";
  $("progressPercent").textContent = "…";
  $("progressBar").style.width = "3%";
  const result = await window.slime.launch({
    version: $("versionSelect").value,
    serverAddress: $("serverAddress").value.trim(),
    minRam,
    maxRam,
    javaPath: $("javaPath").value.trim()
  });
  state.launching = false;
  if (!result.ok) {
    setStatus("TEKRAR DENE", "error");
    $("progressText").textContent = "İşlem tamamlanamadı";
    log(result.error);
  }
  refreshPlayButton();
});

$("saveSettings").addEventListener("click", () => {
  const value = { javaPath: $("javaPath").value.trim() };
  localStorage.setItem("slime-settings", JSON.stringify(value));
  $("settingsMessage").textContent = "Ayarlar bu bilgisayara kaydedildi.";
  log("Java ayarı kaydedildi.");
});

$("clearLog").addEventListener("click", () => { $("log").replaceChildren(); });
document.querySelectorAll(".nav").forEach(button => {
  if (!button.dataset.target) return;
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav").forEach(item => item.classList.toggle("active", item === button));
    document.querySelectorAll(".page").forEach(page => page.classList.toggle("active-page", page.id === button.dataset.target));
  });
});
$("javaPath").value = saved.javaPath || "";

window.slime.onLog(log);
window.slime.onState(data => {
  if (data.state === "preparing") {
    state.launching = true;
    setStatus("HAZIRLANIYOR", "working");
  } else if (data.state === "running") {
    state.launching = false;
    state.running = true;
    setStatus("OYUN AÇIK", "running");
    $("progressText").textContent = "Minecraft çalışıyor";
    $("progressPercent").textContent = "100%";
    $("progressBar").style.width = "100%";
  } else {
    state.launching = false;
    state.running = false;
    setStatus(data.state === "error" ? "HATA" : "HAZIR", data.state === "error" ? "error" : "");
    $("progressText").textContent = data.text;
    if (data.state === "error") log(data.text);
  }
  refreshPlayButton();
});
window.slime.onProgress(data => {
  const current = Math.max(0, Number(data.current) || 0);
  const total = Math.max(0, Number(data.total) || 0);
  const percent = total > 0 ? Math.min(100, Math.round(current / total * 100)) : 0;
  $("progressText").textContent = data.type || "Dosyalar indiriliyor";
  $("progressPercent").textContent = total > 0 ? percent + "%" : "…";
  $("progressBar").style.width = Math.max(3, percent) + "%";
});

(async () => {
  await Promise.all([refreshAccount(), loadVersions(), loadSiteOverview()]);
})();