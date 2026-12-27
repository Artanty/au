# au@back — VDS deploy

Standalone Node service; MySQL is remote (185.114.247.197, schema cs99850_au — creds in
the safe envs of the `au` project), no other runtime deps beyond node + npm.

## Build & run

```bash
cd back
npm install
npm run build          # tsc -> dist/
node dist/app.js       # reads ./.env (dotenv), PORT env row wins
```

## Process keep-alive (owner's choice)

systemd:

```
[Unit]
Description=au@back
After=network.target

[Service]
WorkingDirectory=/srv/au/back
ExecStart=/usr/bin/node dist/app.js
Restart=always
EnvironmentFile=/srv/au/back/.env

[Install]
WantedBy=multi-user.target
```

(or `pm2 start dist/app.js --name au-back`)

## Env rows

Copy `.env.example` → `.env`, fill from safe. Prod notes:

- `PORT` — whatever the VDS slot uses (nginx proxy / direct).
- `CORS_ORIGINS` — the web origins that will call the API, e.g.
  `https://plist.twc1.net,http://localhost:*`. Unset/`*` = open (dev only).
- `JWT_EXPIRES_IN=1h` recommended in prod — the feat `auth` element recovers from
  expiry via `POST /auth-token/refresh` (feat spec/auth.md).
- `KEY_BACK_URL` / `BASE_KEY` — only needed for `/token-share` server-to-server
  pushes; can be left empty until a validating consumer back goes live.

## Endpoints (feat auth v1 consumers use the first three)

- `POST /provider/getProviders` → `{data: [{id, name}]}` — inner (id 0) prepended
- `POST /auth-token/login` `{email, password, provider?}` — provider omitted = inner
- `POST /auth-token/refresh` `{refreshToken, accessToken?}` → `{accessToken, refreshToken}`
- `POST /auth-token/check-token` / `logout` / `profile`
- `POST /token-share/share` — pushes the session file to a consumer back's `/save-temp/save`

## Storage

`back/storage/<encoded client origin>/<hash16>___<hash16>.json` session files —
persist the `storage/` dir across restarts (it IS the session store for external logins).
