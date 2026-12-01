# SLIME MC Backend

Node.js 20+ service for the SLIME MC admin panel, announcements, staff access codes, crash reports, update manifests and CurseForge API proxy.

## Environment
- PORT: hosting platform port (default 3000)
- SLIME_ADMIN_TOKEN_SHA256: SHA-256 hex digest of the owner admin token; never put the raw token in GitHub
- CURSEFORGE_API_KEY: official CurseForge API key; server-side only, never ship it in the APK

Generate the owner token and hash locally in Termux:

```bash
node -e "const c=require('crypto');const t=c.randomBytes(48).toString('base64url');console.log('ADMIN.TXT CONTENT:\\n'+t+'\\n\\nSERVER ENV HASH:\\n'+c.createHash('sha256').update(t).digest('hex'))"
```

Keep the first value in a private admin.txt file and set the hash as `SLIME_ADMIN_TOKEN_SHA256`. Never commit either value. The web panel sends the token over HTTPS for verification. The backend stores only the hash in the hosting environment.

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
