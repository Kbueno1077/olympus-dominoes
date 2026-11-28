# Ably token endpoint (online multiplayer)

The mobile app's online mode relays game messages through [Ably](https://ably.com).
This site only signs short-lived Ably tokens; it stores nothing. Code:
`app/api/ably/token/route.ts` → `lib/ably/token.ts`.

## Contract

`POST /api/ably/token` (also accepts `GET`, Ably's `authUrl` default)

| Input | Rule |
|-------|------|
| `clientId` | Required. JSON body, form body (`application/x-www-form-urlencoded`, what Ably's `authUrl` sends with `authMethod: "POST"`), or `?clientId=` query. Body wins. 4–64 chars of `A-Z a-z 0-9 _ -` |

Anything else the client sends (`ttl`, `capability`, …) is ignored.

| Status | Body | Meaning |
|--------|------|---------|
| 200 | Ably `TokenRequest` (`keyName`, `clientId`, `capability`, `ttl`, `timestamp`, `nonce`, `mac`) | Hand it to the Ably SDK |
| 400 | `{ error: "invalid_client_id" \| "invalid_body" }` | App bug |
| 403 | `{ error: "origin_not_allowed" }` | Browser page from another site |
| 429 | `{ error: "rate_limited", retryAfterSec }` + `Retry-After` | Slow down |
| 503 | `{ error: "online_unavailable", reason, message }` | Show "online play unavailable". `reason`: `not_configured`, `disabled`, `ably_limit` |
| 500 | `{ error: "token_failed" }` | Unexpected; logged |

Token rules (server-fixed):

- Capability `{"room:*": ["publish", "subscribe", "presence"]}`. `room:*`
  matches `room:K7QF` and deeper names such as `room:K7QF:hand:abc`, but not
  `room` itself or any other channel (Ably answers `40160`).
- TTL 30 minutes. The SDK fetches a fresh token from `authUrl` before expiry.

App side:

```ts
const ably = new Ably.Realtime({
  authUrl: "https://olympus-dominoes.kbueno-studio.com/api/ably/token",
  authMethod: "POST",
  clientId, // stable random id per install, e.g. a UUID
});
```

## Abuse protection

- clientId charset and length check; `*` (Ably's "any identity") is impossible.
- In-memory rate limit per Vercel instance: 30 requests/min per IP and
  10/min per clientId. Best-effort only (instances do not share counts); no
  database.
- CORS: native apps send no `Origin` and are allowed. Browser origins are
  limited to the production site and `localhost` / `127.0.0.1` (Expo web).
- Kill switch: `ABLY_TOKENS_ENABLED=false` returns 503 `disabled`.

## Ably Free package (no billing)

From Ably's docs ([Free](https://ably.com/docs/platform/pricing/free),
[Limits](https://ably.com/docs/platform/pricing/limits),
[FAQs](https://ably.com/docs/platform/pricing/faqs)), checked Nov 28, 2026:

- No credit card, no time limit. "There is no cost associated with the Free
  package." Upgrading needs the account owner to pick a paid package and pay.
- Over a limit, the account is **restricted, not billed**:
  - 6M messages/month → limited to 1,600 messages/hour until next month.
  - 500 concurrent connections / 500 concurrent channels → extra ones rejected.
  - 500 MAUs/month → service may be degraded until next month.
  - Rate limits (e.g. 50 token requests/s) → excess requests rejected.

`createTokenRequest` signs locally with the key and never calls Ably, so most
limit errors reach the **app** when it connects or publishes, not this
endpoint. The app should treat these Ably error codes as "online play
unavailable": `40111`–`40115`, `40150`, `42910`, `42917`, `42918`, `42922`,
`80021`, `90021` (list in `ABLY_LIMIT_ERROR_CODES`). If Ably ever returns one
here, the endpoint answers 503 `ably_limit`.

## Setup

1. Sign up at [ably.com](https://ably.com/sign-up) (Free package, no card).
2. Create an app (e.g. `olympus-dominoes`).
3. App → **API Keys**: create a key with only **Publish**, **Subscribe**,
   **Presence**, restricted to channels `room:*` (tokens can never exceed the
   key's rights). Copy the full key `appId.keyId:secret`.
4. Vercel → project → Settings → Environment Variables: add `ABLY_API_KEY`
   (Production, and Preview if wanted). Mark it Sensitive.
5. Redeploy (Deployments → latest → Redeploy) so the function sees the key.
6. Check: `curl -X POST https://olympus-dominoes.kbueno-studio.com/api/ably/token -d clientId=test_player`
   returns JSON with a `mac`.

Local dev: put `ABLY_API_KEY` in `.env.local` (see `.env.example`).
