# Ably token endpoint (online multiplayer)

The mobile app's online mode relays game messages through [Ably](https://ably.com).
This site only signs short-lived Ably tokens; it stores nothing. Code:
`app/api/ably/token/route.ts` → `lib/ably/token.ts`.

The Ably API key never sits in env vars or code. It lives in the Vercel
Connect connector `ably/olympus-dominoes` (an API-key connector), and the
route reads it at request time with
`getToken("ably/olympus-dominoes", { subject: { type: "app" } })`.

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
| 503 | `{ error: "online_unavailable", reason, message }` | Show "online play unavailable". `reason`: `not_configured` (Vercel Connect gave no usable Ably key), `disabled`, `ably_limit` |
| 500 | `{ error: "token_failed" }` | Unexpected; logged |

Token rules (server-fixed):

- Capability for a client `<clientId>`:

  ```json
  {
    "room:*": ["publish", "subscribe", "presence"],
    "hand:<clientId>:*": ["subscribe"],
    "hand:*": ["publish"]
  }
  ```

- TTL 30 minutes. The SDK fetches a fresh token from `authUrl` before expiry.

### Channels

| Channel | Who reads | Who writes | Use |
|---------|-----------|------------|-----|
| `room:<roomCode>` (and deeper `room:…` names) | everyone | everyone | Lobby, public table, presence |
| `hand:<clientId>:<roomCode>` | only `<clientId>` | anyone (guests trust only the host) | That player's private hand |

- The host sends each player's hand to `hand:<thatClientId>:<roomCode>`.
  Guests subscribe to their own `hand:<myClientId>:<roomCode>` and **drop any
  message whose `clientId` is not the host's**. Ably stamps `clientId` from the
  publisher's token and rejects a mismatched one (`40012`), so it can't be
  forged.
- Another player can attach to your hand channel, but only in `publish` mode;
  Ably delivers nothing to them. Your own hand channel attaches with
  `publish`, `message_subscribe`, `presence_subscribe` (Ably unions the
  overlapping `hand:*` and `hand:<you>:*` resources). No presence on hand
  channels.
- Any channel outside `room:*` and `hand:*` is refused (`40160`). Bare
  `hand:<clientId>` (no room segment) only grants publish.
- The clientId charset has no `:` or `*`, so a clientId can't add channel
  segments or wildcards.
- Free-package budget: each 4-player match uses up to 5 concurrent channels
  (1 room + 4 hands), so the 500-channel limit is about 100 matches at once.

Checked against Ably's [capability docs](https://ably.com/docs/auth/capabilities)
(trailing `*` replaces one or more whole segments) and on Ably's test sandbox
(owner receives the host's message; another client gets mode `publish` and
receives nothing; forged clientId → `40012`).

App side:

```ts
const ably = new Ably.Realtime({
  authUrl: "https://olympus-dominoes.kbueno-studio.com/api/ably/token",
  authMethod: "POST",
  clientId, // stable random id per install, e.g. a UUID
});
```

## Credential: Vercel Connect

- For an API-key connector, `getToken` returns the stored Ably key
  (`appId.keyId:secret`) as a string. The route checks that shape before
  signing; anything else is a 503 `not_configured` (logged without the value).
- On Vercel, the SDK authenticates with the deployment's OIDC token
  (`x-vercel-oidc-token` / `VERCEL_OIDC_TOKEN`). No env var to set.
- Caching: the SDK keeps an in-process cache (100 entries, keyed by connector
  + params) and reuses the key until it is within 30 s of the `expiresAt`
  Connect returns, then fetches again. Warm instances call Connect about once
  per expiry window, far under Connect's 200 requests/min per team limit. No
  extra caching or refresh code is needed.
- Failures (connector missing → 404 `not_found`, project or environment not
  linked → 403 `forbidden`, no OIDC token locally) become 503
  `not_configured`; the log names the Connect error, never the key.
- Rotating the Ably key: update the connector (dashboard or
  `vercel connect update`); instances pick it up when their cached copy
  expires, or on the next cold start.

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

Already done: Ably app on the Free package, and the Vercel Connect connector
`ably/olympus-dominoes` holding its key. Remaining (no secret is pasted
anywhere):

1. Link the connector to this project for the environments that serve the
   endpoint. Dashboard: Connect → `ably/olympus-dominoes` → Projects. Or, from
   a linked checkout: `vercel connect attach ably/olympus-dominoes -e production -e preview -e development`.
   `attach -e` replaces the link's environment list, so name every one you
   want. `vercel connect list` shows what this project can use.
2. Make sure OIDC is on: Project → Settings → Security → **Secure Backend
   Access with OIDC Federation**.
3. Merge the PR / redeploy production so the new route ships.
4. Check: `curl -X POST https://olympus-dominoes.kbueno-studio.com/api/ably/token -d clientId=test_player`
   returns JSON with a `mac`. A 503 `not_configured` means step 1 or 2 is
   missing; Vercel runtime logs show the Connect error.

Optional hardening in the Ably dashboard (edit the existing key, no copying):
limit it to **Publish**, **Subscribe**, **Presence** on channels
`room:*,hand:*`. Leaving out `hand:*` would silently strip hand rights from
every token, because a token gets only what its key allows.
Tokens can never exceed the key's rights.

## Local dev

No Ably key locally either. The SDK uses a development OIDC token:

```bash
npx vercel login
npx vercel link        # once; writes .vercel/project.json (gitignored)
npx vercel env pull    # writes VERCEL_OIDC_TOKEN to .env.local (gitignored)
npm run dev
```

The connector must be linked for the **development** environment (step 1).
The development token lasts about 12 hours; `@vercel/oidc` refreshes it
through the Vercel CLI login and `.vercel/project.json`, or re-run
`vercel env pull`.
Unit tests mock `@vercel/connect` and need none of this.
