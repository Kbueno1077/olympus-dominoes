import { getToken } from "@vercel/connect";
import { ErrorInfo } from "ably";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimitForTests, takeRateLimit } from "./rateLimit";
import {
  ABLY_CONNECTOR,
  ABLY_RATE_LIMIT,
  ABLY_TOKEN_TTL_MS,
  ablyTokenCapability,
  ablyTokenOptions,
  handleAblyTokenRequest,
  isAblyLimitError,
  isValidAblyClientId,
} from "./token";

vi.mock("@vercel/connect", () => ({ getToken: vi.fn() }));

const TEST_KEY = "appId.keyId:not-a-real-secret";
const mockGetToken = vi.mocked(getToken);
const URL_BASE = "https://olympus-dominoes.kbueno-studio.com/api/ably/token";

let ipSeq = 0;

function post(
  body: string | null,
  opts: { contentType?: string; query?: string; headers?: Record<string, string> } = {}
): Request {
  ipSeq += 1;
  const headers: Record<string, string> = {
    "x-real-ip": `10.0.0.${ipSeq}`,
    ...opts.headers,
  };
  if (opts.contentType) headers["content-type"] = opts.contentType;
  return new Request(`${URL_BASE}${opts.query ?? ""}`, {
    method: "POST",
    headers,
    body,
  });
}

function postJson(body: unknown, headers?: Record<string, string>): Request {
  return post(JSON.stringify(body), { contentType: "application/json", headers });
}

/** The SDK sorts operations, so compare as sorted sets. */
function capabilityOf(body: { capability: string }): Record<string, string[]> {
  const parsed = JSON.parse(body.capability) as Record<string, string[]>;
  return Object.fromEntries(
    Object.entries(parsed).map(([k, ops]) => [k, [...ops].sort()])
  );
}

function expectedCapability(clientId: string): Record<string, string[]> {
  return capabilityOf({ capability: ablyTokenCapability(clientId) });
}

beforeEach(() => {
  mockGetToken.mockReset();
  mockGetToken.mockResolvedValue(TEST_KEY);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("ABLY_TOKENS_ENABLED", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  resetRateLimitForTests();
});

describe("isValidAblyClientId", () => {
  it("accepts 4-64 chars of letters, digits, _ and -", () => {
    expect(isValidAblyClientId("abcd")).toBe(true);
    expect(isValidAblyClientId("3f2b9c1e-7a4d-4e1b-9c2f-0a1b2c3d4e5f")).toBe(true);
    expect(isValidAblyClientId("a".repeat(64))).toBe(true);
  });

  it("rejects wildcards, separators, and bad lengths", () => {
    for (const bad of ["*", "abc", "a".repeat(65), "room:abc", "ab cd", "ana@x", "", null, 42]) {
      expect(isValidAblyClientId(bad)).toBe(false);
    }
  });
});

describe("isAblyLimitError", () => {
  it("flags account limit codes and 429s", () => {
    expect(isAblyLimitError(new ErrorInfo("conn limit", 40111, 403))).toBe(true);
    expect(isAblyLimitError(new ErrorInfo("msg limit", 40112, 403))).toBe(true);
    expect(isAblyLimitError({ code: 99999, statusCode: 429 })).toBe(true);
  });

  it("ignores other errors", () => {
    expect(isAblyLimitError(new ErrorInfo("bad key", 40101, 401))).toBe(false);
    expect(isAblyLimitError(new Error("boom"))).toBe(false);
    expect(isAblyLimitError(null)).toBe(false);
  });
});

describe("POST /api/ably/token", () => {
  it("returns a signed TokenRequest scoped to room:* and its own hand with a short TTL", async () => {
    const res = await handleAblyTokenRequest(postJson({ clientId: "player_1" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body).toMatchObject({
      keyName: "appId.keyId",
      clientId: "player_1",
      ttl: ABLY_TOKEN_TTL_MS,
    });
    expect(typeof body.mac).toBe("string");
    expect(typeof body.nonce).toBe("string");
    expect(typeof body.timestamp).toBe("number");
    expect(capabilityOf(body)).toEqual({
      "room:*": ["presence", "publish", "subscribe"],
      "hand:player_1:*": ["subscribe"],
      "hand:*": ["publish"],
    });
    expect(JSON.stringify(body)).not.toContain("not-a-real-secret");
    expect(mockGetToken).toHaveBeenCalledWith(ABLY_CONNECTOR, {
      subject: { type: "app" },
    });
  });

  it("reads clientId from an Ably authUrl form body", async () => {
    const res = await handleAblyTokenRequest(
      post("clientId=form_player&ttl=999999999&capability=%7B%22*%22%3A%5B%22*%22%5D%7D", {
        contentType: "application/x-www-form-urlencoded",
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.clientId).toBe("form_player");
    expect(capabilityOf(body)).toEqual(expectedCapability("form_player"));
    expect(body.ttl).toBe(ABLY_TOKEN_TTL_MS);
  });

  it("falls back to the query string", async () => {
    const res = await handleAblyTokenRequest(post(null, { query: "?clientId=query_player" }));
    expect(res.status).toBe(200);
    expect((await res.json()).clientId).toBe("query_player");
  });

  it("rejects missing or invalid clientId with 400", async () => {
    const missing = await handleAblyTokenRequest(postJson({}));
    expect(missing.status).toBe(400);
    expect((await missing.json()).error).toBe("invalid_client_id");

    const wildcard = await handleAblyTokenRequest(postJson({ clientId: "*" }));
    expect(wildcard.status).toBe(400);
  });

  it("rejects malformed JSON and oversized bodies", async () => {
    const bad = await handleAblyTokenRequest(post("{nope", { contentType: "application/json" }));
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toBe("invalid_body");

    const big = await handleAblyTokenRequest(
      postJson({ clientId: "player_1", pad: "x".repeat(5_000) })
    );
    expect(big.status).toBe(400);
  });

  it("returns 503 online_unavailable when Vercel Connect has no key for us", async () => {
    mockGetToken.mockRejectedValue(
      Object.assign(new Error("project not linked"), { status: 403, code: "forbidden" })
    );
    const res = await handleAblyTokenRequest(postJson({ clientId: "player_1" }));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({
      error: "online_unavailable",
      reason: "not_configured",
    });
  });

  it("returns 503 when the connector credential is not an Ably API key", async () => {
    mockGetToken.mockResolvedValue("some-bearer-token");
    const res = await handleAblyTokenRequest(postJson({ clientId: "player_1" }));
    expect(res.status).toBe(503);
    expect((await res.json()).reason).toBe("not_configured");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
      "some-bearer-token"
    );
  });

  it("does not ask Vercel Connect for invalid requests", async () => {
    await handleAblyTokenRequest(postJson({ clientId: "*" }));
    expect(mockGetToken).not.toHaveBeenCalled();
  });

  it("returns 503 online_unavailable when the kill switch is off", async () => {
    vi.stubEnv("ABLY_TOKENS_ENABLED", "false");
    const res = await handleAblyTokenRequest(postJson({ clientId: "player_1" }));
    expect(res.status).toBe(503);
    expect((await res.json()).reason).toBe("disabled");
  });

  it("rate limits per IP with 429 and Retry-After", async () => {
    const headers = { "x-real-ip": "203.0.113.9" };
    for (let i = 0; i < ABLY_RATE_LIMIT.perIp; i += 1) {
      const res = await handleAblyTokenRequest(
        postJson({ clientId: `player_${i}_xx` }, headers)
      );
      expect(res.status).toBe(200);
    }
    const blocked = await handleAblyTokenRequest(
      postJson({ clientId: "player_next" }, headers)
    );
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("rate limits per clientId across IPs", async () => {
    for (let i = 0; i < ABLY_RATE_LIMIT.perClientId; i += 1) {
      const res = await handleAblyTokenRequest(postJson({ clientId: "same_player" }));
      expect(res.status).toBe(200);
    }
    const blocked = await handleAblyTokenRequest(postJson({ clientId: "same_player" }));
    expect(blocked.status).toBe(429);
  });

  it("allows native requests (no Origin) and our site, blocks other origins", async () => {
    const site = await handleAblyTokenRequest(
      postJson(
        { clientId: "player_1" },
        { origin: "https://olympus-dominoes.kbueno-studio.com" }
      )
    );
    expect(site.status).toBe(200);
    expect(site.headers.get("access-control-allow-origin")).toBe(
      "https://olympus-dominoes.kbueno-studio.com"
    );

    const native = await handleAblyTokenRequest(postJson({ clientId: "player_2" }));
    expect(native.status).toBe(200);
    expect(native.headers.get("access-control-allow-origin")).toBeNull();

    const evil = await handleAblyTokenRequest(
      postJson({ clientId: "player_3" }, { origin: "https://evil.example" })
    );
    expect(evil.status).toBe(403);
    expect(evil.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("answers CORS preflight for local dev and refuses unknown origins", () => {
    const local = ablyTokenOptions(
      new Request(URL_BASE, { method: "OPTIONS", headers: { origin: "http://localhost:8081" } })
    );
    expect(local.status).toBe(204);
    expect(local.headers.get("access-control-allow-origin")).toBe("http://localhost:8081");
    expect(local.headers.get("access-control-allow-methods")).toContain("POST");

    const evil = ablyTokenOptions(
      new Request(URL_BASE, { method: "OPTIONS", headers: { origin: "https://evil.example" } })
    );
    expect(evil.status).toBe(403);
  });
});

describe("takeRateLimit", () => {
  it("resets after the window", () => {
    expect(takeRateLimit("k", 1, 1_000, 0).ok).toBe(true);
    expect(takeRateLimit("k", 1, 1_000, 500)).toEqual({ ok: false, retryAfterSec: 1 });
    expect(takeRateLimit("k", 1, 1_000, 1_000).ok).toBe(true);
  });
});

describe("ablyTokenCapability", () => {
  it("lets each client subscribe only to its own hand channels", () => {
    const a = JSON.parse(ablyTokenCapability("alice_1"));
    const b = JSON.parse(ablyTokenCapability("bob_22"));
    expect(Object.keys(a).sort()).toEqual(["hand:*", "hand:alice_1:*", "room:*"]);
    expect(a["hand:alice_1:*"]).toEqual(["subscribe"]);
    expect(a["hand:*"]).toEqual(["publish"]);
    expect(b).not.toHaveProperty("hand:alice_1:*");
    expect(b["hand:bob_22:*"]).toEqual(["subscribe"]);
  });
});
