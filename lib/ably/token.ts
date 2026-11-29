import { ErrorInfo, Rest, type TokenRequest } from "ably";
import { getToken } from "@vercel/connect";
import { NextResponse } from "next/server";
import { takeRateLimit } from "./rateLimit";

/**
 * Vercel Connect API-key connector holding the Ably key. Linked to the
 * project per environment; on Vercel the SDK authenticates with the
 * deployment's OIDC token and caches the key in-process until it nears expiry.
 */
export const ABLY_CONNECTOR = "ably/olympus-dominoes";
const ABLY_CONNECT_PARAMS = { subject: { type: "app" } } as const;

/** Ably API key shape: `appId.keyId:secret`. */
const ABLY_API_KEY_PATTERN = /^[^.:\s]+\.[^.:\s]+:\S+$/;

/**
 * `room:*` is the shared table. `hand:<clientId>:<roomCode>` is one player's
 * private hand: only that client may subscribe, anyone may publish, and guests
 * trust only messages whose Ably-set clientId is the host's. Ably unions
 * overlapping resources, so the owner can also publish to its own channel.
 * The clientId charset has no `:` or `*`, so it can't add segments.
 */
export function ablyTokenCapability(clientId: string): string {
  return JSON.stringify({
    "room:*": ["publish", "subscribe", "presence"],
    [`hand:${clientId}:*`]: ["subscribe"],
    "hand:*": ["publish"],
  });
}

/** Ably recommends at least 10 minutes; the SDK renews via authUrl. */
export const ABLY_TOKEN_TTL_MS = 30 * 60 * 1000;

export const ABLY_CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{4,64}$/;

export const ABLY_RATE_LIMIT = {
  windowMs: 60_000,
  perIp: 30,
  perClientId: 10,
} as const;

const MAX_BODY_BYTES = 4_096;

/**
 * Ably error codes that mean the account hit a package limit (Free: 500
 * connections / channels, 6M messages a month, token and API request rates).
 * https://github.com/ably/ably-common/blob/main/protocol/errors.json
 */
export const ABLY_LIMIT_ERROR_CODES: ReadonlySet<number> = new Set([
  40111, // account connection limit
  40112, // account message limit
  40113, // account blocked
  40114, // account channel limit
  40115, // account API / token request limit
  40150, // application connection limit
  42910, // system rate limit
  42917, // account-wide publish rate
  42918, // account-wide API request rate
  42922, // flood protection
  80021, // account-wide connection creation rate
  90021, // account-wide channel creation rate
]);

const ALLOWED_ORIGINS = new Set([
  "https://olympus-dominoes.kbueno-studio.com",
]);
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const UNAVAILABLE_MESSAGE = "Online play is unavailable right now.";

export type AblyUnavailableReason = "disabled" | "not_configured" | "ably_limit";

export function isValidAblyClientId(value: unknown): value is string {
  return typeof value === "string" && ABLY_CLIENT_ID_PATTERN.test(value);
}

export function isAblyLimitError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const { code, statusCode } = err as Partial<ErrorInfo>;
  if (typeof code === "number" && ABLY_LIMIT_ERROR_CODES.has(code)) return true;
  return statusCode === 429;
}

/** Kill switch: ABLY_TOKENS_ENABLED=false (or 0 / off / no) stops new tokens. */
export function isAblyTokensEnabled(): boolean {
  const raw = process.env.ABLY_TOKENS_ENABLED?.trim().toLowerCase();
  if (raw === undefined || raw === "") return true;
  return raw !== "0" && raw !== "false" && raw !== "off" && raw !== "no";
}

/**
 * Native apps send no Origin header. Browsers do; only our own site and local
 * dev may mint tokens from a page.
 */
export function isAllowedOrigin(origin: string | null): boolean {
  if (origin == null) return true;
  return ALLOWED_ORIGINS.has(origin) || LOCAL_ORIGIN.test(origin);
}

function withCors(response: NextResponse, origin: string | null): NextResponse {
  if (origin != null && isAllowedOrigin(origin)) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    response.headers.set("Access-Control-Allow-Headers", "Content-Type");
    response.headers.set("Access-Control-Max-Age", "600");
  }
  response.headers.set("Vary", "Origin");
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function json(
  req: Request,
  body: unknown,
  status = 200,
  headers?: Record<string, string>
): NextResponse {
  return withCors(
    NextResponse.json(body, { status, headers }),
    req.headers.get("origin")
  );
}

function unavailable(req: Request, reason: AblyUnavailableReason): NextResponse {
  return json(
    req,
    { error: "online_unavailable", reason, message: UNAVAILABLE_MESSAGE },
    503
  );
}

function clientIp(req: Request): string {
  const real = req.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}

type ClientIdRead = { ok: true; clientId: unknown } | { ok: false };

/**
 * Ably's authUrl sends params as a query string (GET) or a form body (POST);
 * our own fetch calls may send JSON. Body wins over query when both are set.
 */
async function readClientId(req: Request): Promise<ClientIdRead> {
  const fromQuery = new URL(req.url).searchParams.get("clientId");
  if (req.method !== "POST") return { ok: true, clientId: fromQuery };

  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) return { ok: false };
  if (text.trim() === "") return { ok: true, clientId: fromQuery };

  const type = req.headers.get("content-type")?.toLowerCase() ?? "";
  if (type.includes("application/json")) {
    try {
      const body: unknown = JSON.parse(text);
      const fromBody =
        body && typeof body === "object"
          ? (body as { clientId?: unknown }).clientId
          : undefined;
      return { ok: true, clientId: fromBody ?? fromQuery };
    } catch {
      return { ok: false };
    }
  }
  const fromForm = new URLSearchParams(text).get("clientId");
  return { ok: true, clientId: fromForm ?? fromQuery };
}

export function ablyTokenOptions(req: Request): NextResponse {
  const origin = req.headers.get("origin");
  if (!isAllowedOrigin(origin)) {
    return json(req, { error: "origin_not_allowed" }, 403);
  }
  return withCors(new NextResponse(null, { status: 204 }), origin);
}

/** Null when Connect can't hand out the key (not linked, no OIDC token, …). */
async function getAblyApiKey(): Promise<string | null> {
  let credential: string;
  try {
    credential = await getToken(ABLY_CONNECTOR, ABLY_CONNECT_PARAMS);
  } catch (err) {
    const { name, status, code, message } = err as {
      name?: string;
      status?: number;
      code?: string;
      message?: string;
    };
    console.error("[ably/token] Vercel Connect getToken failed", {
      name,
      status,
      code,
      message,
    });
    return null;
  }
  const key = credential.trim();
  if (!ABLY_API_KEY_PATTERN.test(key)) {
    console.error(
      `[ably/token] ${ABLY_CONNECTOR} did not return an Ably API key (appId.keyId:secret)`
    );
    return null;
  }
  return key;
}

export async function createAblyTokenRequest(
  apiKey: string,
  clientId: string
): Promise<TokenRequest> {
  const rest = new Rest({ key: apiKey });
  return rest.auth.createTokenRequest({
    clientId,
    capability: ablyTokenCapability(clientId),
    ttl: ABLY_TOKEN_TTL_MS,
  });
}

export async function handleAblyTokenRequest(req: Request): Promise<NextResponse> {
  if (!isAllowedOrigin(req.headers.get("origin"))) {
    return json(req, { error: "origin_not_allowed" }, 403);
  }

  const ipLimit = takeRateLimit(
    `ip:${clientIp(req)}`,
    ABLY_RATE_LIMIT.perIp,
    ABLY_RATE_LIMIT.windowMs
  );
  if (!ipLimit.ok) {
    return json(
      req,
      { error: "rate_limited", retryAfterSec: ipLimit.retryAfterSec },
      429,
      { "Retry-After": String(ipLimit.retryAfterSec) }
    );
  }

  const read = await readClientId(req);
  if (!read.ok) return json(req, { error: "invalid_body" }, 400);
  if (!isValidAblyClientId(read.clientId)) {
    return json(
      req,
      {
        error: "invalid_client_id",
        message: "clientId must be 4-64 characters: letters, digits, _ or -.",
      },
      400
    );
  }
  const clientId = read.clientId;

  const idLimit = takeRateLimit(
    `client:${clientId}`,
    ABLY_RATE_LIMIT.perClientId,
    ABLY_RATE_LIMIT.windowMs
  );
  if (!idLimit.ok) {
    return json(
      req,
      { error: "rate_limited", retryAfterSec: idLimit.retryAfterSec },
      429,
      { "Retry-After": String(idLimit.retryAfterSec) }
    );
  }

  if (!isAblyTokensEnabled()) return unavailable(req, "disabled");
  const apiKey = await getAblyApiKey();
  if (!apiKey) return unavailable(req, "not_configured");

  try {
    const tokenRequest = await createAblyTokenRequest(apiKey, clientId);
    return json(req, tokenRequest);
  } catch (err) {
    if (isAblyLimitError(err)) return unavailable(req, "ably_limit");
    console.error("[ably/token] createTokenRequest failed", err);
    return json(req, { error: "token_failed" }, 500);
  }
}
