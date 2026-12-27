# Auth feat on the slot-skeleton — au@back on VDS + feat `auth` v1 + plst prod check

## Context

The platform separates auth from products (au issues tokens, consumers validate locally via save-temp files — no per-request call to auth). We rebuild that separation on the feat slot-skeleton: au@back deployed standalone to the VDS (DB: cs99850_au @ 185.114.247.197, creds already in safe), a new `auth` feature in the feat repo (vanilla js-web login element with provider select, inner default + js-node validation middleware), each consuming project adds `PRJ_AU_BACK_URL`, and the whole flow is proven in prod on plst — both a vanilla fake page and the real React app wired in.

## 1. feat repo — new `auth` feature v1 + http-gate v4

**`back/spec/auth.md`** (SDD contract, the source of truth) + **`back/docs/auth.md`**.

**js-web (`back/features/auth/v1/js-web/index.js`)** — vanilla IIFE custom element `<auth-login>` following wake-up v2's pattern (bounded 250ms poll for `window.featBus`, shadow DOM, silent-fail, `feat:ready`/`feat:error`):
- Attribute `au-back-url` (host bakes `PRJ_AU_BACK_URL` into it; attrs are build-time data per feature contract).
- On connect: `POST ${au-back-url}/provider/getProviders` → provider `<select>` with synthetic **inner** option first + selected by default (existing au convention: inner = login without `provider` field); external option includes `provider: <id>`.
- Login `POST /auth-token/login` `{email, password, provider?}` → store `accessToken`/`refreshToken` in localStorage (same keys the platform uses today).
- Bus serves: `auth.session` → `{accessToken, user}` (or null), and **`auth.refresh`** — the http-gate recovery provider: try `POST /auth-token/refresh`; on failure open the login form and resolve on successful login, reject on user cancel.
- Events out: `auth-signed-in`, `auth-signed-out`.

**js-node (`back/features/auth/v1/js-node/`)** — legacy `attach(app, settings)` form (proven by callback v1) registering:
- validation middleware for the `pre-auth` anchor: `Authorization: Bearer` → look up `storage/<encoded-origin>/<shorthash(token)>.json` (in-memory cache) → set `x-user-handler`, else 401. Local file check = zero requests to au@back per request (owner's save-temp requirement).
- `POST /save-temp/save` + `/save-temp/check` routes (the consumer contract au@back's `/token-share/share` pushes to — shapes per au `tokenShareController.ts:60-84`).

**`feat.json`**: `kind: "middleware"`, envs `FEAT_AUTH_SLOT` (required toggle) + settings rows (storage dir).

**http-gate v4 (`back/features/http-gate/v4/js-web/`)** — the current contract has ONE global `recovery`; plst needs 503→wake-up AND 401→auth.refresh. New version dir (never edit v3): per-rule `recovery` override, global `recovery` stays the default — backward compatible. Spec update in `back/spec/http-gate.md` + tests.

**Tests**: `back/test/auth.test.mjs`, `back/test/http-gate-v4.test.mjs` (node:test, injected fetch mocks, per repo conventions).

**Skeleton maintenance**: update `back/docs/feature-slots.md` — new web slot `auth` (resident: auth-login), back `pre-auth` anchor resident filled.

## 2. au repo — back changes for standalone VDS deploy

- **`POST /auth-token/refresh`** (minimal): verify refreshToken (JWT verify + local save-temp file check), rotate both tokens, update the local storage file. Consumer re-push on refresh is deferred until a validating consumer back is live (documented in the spec as v2).
- `/provider/getProviders`: prepend explicit `{id: 0, name: 'inner'}` server-side so any consumer gets the full list (element stops synthesizing it). Fix the routing bug at `routes/providerRoutes.ts:10` (`getProvider` wired to `getProviders`) while touching the file.
- `.env.example` (PORT, DB_*, JWT_SECRET, JWT_EXPIRES_IN, KEY_BACK_URL, BASE_KEY, PROJECT_ID, CONSTANT_ENCRYPTION_KEY, CORS origins) + CORS restricted to explicit origins (plst.twc1.net, localhost dev ports) instead of open `cors()`.
- Deploy prep: `npm run build` (tsc → dist) already works; add a short DEPLOY.md (node dist/app.js, env from safe, systemd/pm2 one-liner). Actual VDS setup is owner-side.

## 3. plst repo — fake page + real app wiring

**Fake app `web/public/auth-test.html`** (ships verbatim to `https://plist.twc1.net/auth-test.html`):
- Inline `window.FEAT_GATE_CONFIG`: rules `[{on:'ERROR',trigger:401, recovery:{event:'auth.refresh'}}, {on:'ERROR',trigger:503}, {on:'NETWORK'}]` (global recovery = wake-up).
- Script tags from feat host: bus, http-gate v4, auth; `<auth-login au-back-url="<VDS au url>">`.
- Buttons: login state display, gated call to `${auBackUrl}/auth-token/profile` via `window.featGate.request`, "expire token" (corrupt stored accessToken) to demo park→recover→replay.

**Real app**:
- `web/src/core/features.ts` bootstrap rows: add auth row (new `auth` slot, element `auth-login`, attr from new env `PRJ_AU_BACK_URL`; needed before backend wakes → bootstrap, not /api/features).
- `web/src/core/feat-gate.ts`: add the 401 rule with per-rule recovery (http-gate v4).
- `web/src/layout/Shell.tsx`: mount `<FeatureSlot slot="auth" attrs={{'au-back-url': …}} />`.
- `web/src/core/session.tsx`: swap the no-login localStorage user for `featBus.request('auth.session')` + `auth-signed-in/out` events; `web/src/core/http.ts` apiFetch attaches `Authorization: Bearer <localStorage.accessToken>` when present (x-user-id stays until plst back validates — follow-up).
- `web/.env` + vite define allowlist: `PRJ_AU_BACK_URL`.
- plst Python back token validation is a follow-up (py loader has no middleware anchors yet); noted in the spec, not in this pass.

## 4. Order of work

1. feat: spec + auth v1 (js-web, js-node) + tests → 2. feat: http-gate v4 + tests → 3. au back: refresh + inner provider + CORS/env → 4. plst fake page → 5. plst real app wiring → 6. local end-to-end → 7. owner deploys (feat first, then plst web, au@back on VDS — `-d;` commits are owner's decision only) → 8. prod check on plist.twc1.net → 9. seer_save distillation.

## Verification

- feat: `node --test 'back/test/*.test.mjs'` (auth + http-gate v4 suites green).
- Local E2E: feat dev server (flask :5000-ish per README) + au@back (:3204, shared DB) + `plst/web` dev server or built dist → browser: login via `<auth-login>` (inner provider), gated profile call 200, corrupt token → 401 → single recovery → replayed 200; js-node middleware verified with a tiny express harness or curl against save-temp files.
- Prod: after owner deploys, same script on `https://plist.twc1.net/auth-test.html` + real app login.

## Notes / guardrails

- Never edit published feature version dirs (v3 http-gate untouched); new behavior = v4.
- No commits unless asked; no `-d;` deploy commits from me.
- env names UPPER_SNAKE_CASE; uniform consumer env `PRJ_AU_BACK_URL`.