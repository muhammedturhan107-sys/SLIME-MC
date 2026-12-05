"use strict";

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
  else $("playHint").textContent = "Hazırsın. OYNA düğmesi Minecraft'ı indirip başlatır.";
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
    log(error.message);
  }
  refreshPlayButton();
}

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
  $("progressText").textContent = "Minecraft hazırlanıyor…";
  $("progressPercent").textContent = "—";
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
    setStatus("HATA", "error");
    $("progressText").textContent = "Başlatma başarısız";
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
document.querySelectorAll(".nav").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".nav").forEach(item => item.classList.toggle("active", item === button));
  document.querySelectorAll(".page").forEach(page => page.classList.toggle("active-page", page.id === button.dataset.target));
}));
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
  await refreshAccount();
  await loadVersions();
})();