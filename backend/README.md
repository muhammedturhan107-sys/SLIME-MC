# SLIME MC Backend

Node.js 20+ service for the SLIME MC admin panel, announcements, staff access codes, crash reports, update manifests and CurseForge API proxy.

## Environment
- PORT: hosting platform port (default 3000)
- SLIME_ADMIN_TOKEN_SHA256: SHA-256 hex digest of the admin.txt token (optional if code login is configured)
- SLIME_ADMIN_CODE_SHA256: SHA-256 hex digest of the long fallback owner code (optional if file login is configured)
- CURSEFORGE_API_KEY: official CurseForge API key; server-side only, never ship it in the APK

Generate the owner token and hash locally in Termux:

```bash
node -e "const c=require('crypto');const t=c.randomBytes(48).toString('base64url');console.log('ADMIN.TXT CONTENT:\\n'+t+'\\n\\nSERVER ENV HASH:\\n'+c.createHash('sha256').update(t).digest('hex'))"
```

Keep the first value in a private admin.txt file and set the hash as `SLIME_ADMIN_TOKEN_SHA256`. Never commit either value. The web panel supports both admin.txt upload and manual long-code login. For the fallback code, generate a separate random value and SHA-256 hash; set the hash as SLIME_ADMIN_CODE_SHA256 in the hosting environment. The backend stores only hashes in environment variables. Never commit raw tokens or codes.

## Routes
- `GET /health`
- `GET /api/announcements`
- `GET /api/updates/manifest`
- `POST /api/admin/auth`
- `POST /api/admin/logout`
- `GET/POST /api/admin/announcements`
- `DELETE /api/admin/announcements/:id`
- `GET/PUT /api/admin/updates/manifest`
- `POST/GET/DELETE /api/admin/staff` (owner session only)
- `POST /api/staff/auth` and `GET /api/staff/me` (one-time staff access code)
- `POST /api/crash-reports`
- `GET /api/admin/crashes` and `GET /api/admin/crashes/:id`
- `GET /api/catalog/curseforge/search`

Staff codes are shown only once at creation. Only their SHA-256 hashes are stored. The current staff permission allowlist is deliberately narrow. Crash submissions are rate-limited, size-limited, and passed through a basic secret-redaction filter; users should still avoid including personal data in logs.

The crash-report API and staff credential service are backend foundations. They are not, by themselves, proof that the Android launcher already submits crash logs or displays a staff-only in-game menu.

## Deploy
Deploy this directory as a Node.js web service. Build command: `npm install`; start command: `npm start`. Enable HTTPS and configure the environment variables in the hosting dashboard. The hosting platform must provide persistent storage if staff records and reports should survive restarts/redeploys; otherwise use a persistent disk or database before production use.


## Gerçek Minecraft sunucusu oluşturma (Pterodactyl)

Web yönetimindeki Sunucu oluşturma merkezi, yalnızca aşağıdaki sunucu ortam değişkenleri tanımlandığında gerçek sunucu tahsis eder. API anahtarlarını GitHub'a veya APK'ya koyma.

- `PTERO_URL`: Pterodactyl panel adresi (HTTPS)
- `PTERO_APPLICATION_KEY`: Application API anahtarı; yalnızca backend ortamında
- `PTERO_USER_ID`: Sunucuların atanacağı panel kullanıcı ID'si
- `PTERO_LOCATION_ID`: Sunucu lokasyon ID'si
- `PTERO_NEST_ID` ve `PTERO_EGG_ID`: Varsayılan Paper egg tanımı
- `PTERO_DOCKER_IMAGE` ve `PTERO_STARTUP`: İsteğe bağlı varsayılan container/startup
- `PTERO_EGG_MAP_JSON`: Diğer yazılımlar için egg eşlemesi; örnek: `{"vanilla":{"nestId":1,"eggId":2},"paper":{"nestId":1,"eggId":3},"fabric":{"nestId":1,"eggId":4},"forge":{"nestId":1,"eggId":5}}`
- `SLIMC_DOMAIN`: Sahip olunan alan adı (ör. `slimc.net`)
- `CLOUDFLARE_API_TOKEN` ve `CLOUDFLARE_ZONE_ID`: İsteğe bağlı DNS-only alt alan adı kaydı oluşturmak için

Pterodactyl API anahtarı yalnızca sunucuda saklanır. Sunucu oluşturma, başlatma, durdurma, yeniden başlatma ve silme uçları admin oturumu gerektirir. Pterodactyl kaynak/port kapasitesi sağlamıyorsa işlem hata verir; panel bağlanmadan sahte sunucu veya IP oluşturulmaz. Alan adı kaydı için Cloudflare DNS yetkisi ve gerçek bir alan adı gerekir. Render gibi geçici dosya sistemlerinde JSON kayıtları kalıcı değildir; üretimde persistent disk veya veritabanı bağla.
