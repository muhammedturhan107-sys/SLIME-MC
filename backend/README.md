# SLIME MC Backend

Node.js 20+ service for the SLIME MC admin panel, announcements and CurseForge API proxy.

## Environment

- PORT: hosting platform port (default 3000)
- SLIME_ADMIN_TOKEN_SHA256: SHA-256 hex digest of the admin token; never put the raw token in GitHub
- CURSEFORGE_API_KEY: official CurseForge API key; server-side only, never ship it in the APK

Generate a token and its hash locally in Termux:

```bash
node -e "const c=require('crypto');const t=c.randomBytes(48).toString('base64url');console.log('ADMIN.TXT CONTENT:\\n'+t+'\\n\\nSERVER ENV HASH:\\n'+c.createHash('sha256').update(t).digest('hex'))"
```

Save the first output section in a local admin.txt; set the second value as the hosting environment variable SLIME_ADMIN_TOKEN_SHA256. Do not commit either value. The admin page accepts the .txt file and sends its content over HTTPS for verification. The server stores only the hash in its environment and issues short-lived in-memory sessions.

## Deploy

Deploy this directory as a Node.js web service. Build command: npm install; start command: npm start. Enable HTTPS and configure the two environment variables in the hosting dashboard. The hosting platform must provide persistent storage if announcement files should survive restarts/redeploys; otherwise connect a persistent disk or database before production use.

## Routes

- GET /health
- GET /api/announcements
- POST /api/admin/auth
- GET/POST /api/admin/announcements
- DELETE /api/admin/announcements/:id
- GET /api/catalog/curseforge/search

The CurseForge proxy uses CURSEFORGE_API_KEY only on the server. It never returns the key to the client. Only allowlisted Minecraft content classes are accepted. Do not use this server to upload or execute arbitrary code.
