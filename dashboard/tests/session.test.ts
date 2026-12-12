import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { _resetSecretForTests, issueTokens, verifyToken } from "@/lib/auth";
import { SESSION_COOKIE, issueViewerSession, loginErrorMessage, safeNext, verifyViewerSession } from "@/lib/session";
import { proxy } from "@/proxy";
import { useTempDbEnv } from "./helpers/env";

const page = (path: string, cookie?: string) =>
  new NextRequest(`http://test${path}`, cookie ? { headers: { cookie: `${SESSION_COOKIE}=${cookie}` } } : {});

describe("viewer sessions", () => {
  beforeEach(() => useTempDbEnv());
  afterEach(() => vi.useRealTimers());

  it("verifies a session it issued", async () => {
    expect(await verifyViewerSession(await issueViewerSession())).toBe(true);
  });

  it.each([undefined, "", "not-a-jwt"])("rejects %j", async (value) => {
    expect(await verifyViewerSession(value)).toBe(false);
  });

  it("rejects an upload token as a page session", async () => {
    const [upload] = await issueTokens({ id: 1, email: "ada@example.com", name: "Ada" }, 1);
    expect(await verifyViewerSession(upload)).toBe(false);
  });

  it("is never accepted as an upload token", async () => {
    expect(await verifyToken(await issueViewerSession())).toBeNull();
  });

  it("stops verifying once TEAM_TOKEN is rotated", async () => {
    const session = await issueViewerSession();
    process.env.TEAM_TOKEN = "rotated-team-token";
    expect(await verifyViewerSession(session)).toBe(false);
  });

  it("expires after 30 days", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const session = await issueViewerSession();
    vi.setSystemTime(new Date("2026-01-30T23:00:00Z"));
    expect(await verifyViewerSession(session)).toBe(true);
    vi.setSystemTime(new Date("2026-02-01T00:00:01Z"));
    expect(await verifyViewerSession(session)).toBe(false);
  });

  it("refuses every session when TEAM_TOKEN is unset", async () => {
    const session = await issueViewerSession();
    delete process.env.TEAM_TOKEN;
    expect(await verifyViewerSession(session)).toBe(false);
  });
});

describe("safeNext", () => {
  it.each([
    ["/", "/"],
    ["/p/3/2026-06?x=1", "/p/3/2026-06?x=1"],
    ["/?month=2026-06", "/?month=2026-06"],
  ])("keeps the same-origin path %j", (raw, expected) => {
    expect(safeNext(raw)).toBe(expected);
  });

  it.each([
    null,
    "",
    "https://evil.com/",
    "//evil.com/",
    "/\\evil.com",
    "evil",
    "javascript:alert(1)",
    // Dot segments normalize to a protocol-relative path after parsing.
    "/.//evil.com",
    "/..//evil.com",
    "/%2e//evil.com",
    "/a/..//evil.com",
  ])(
    "falls back to / for %j",
    (raw) => {
      expect(safeNext(raw)).toBe("/");
    }
  );
});

describe("proxy", () => {
  beforeEach(() => useTempDbEnv());

  it("sends a request without a session to /login, remembering where it was going", async () => {
    const res = await proxy(page("/p/3/2026-06?tab=x"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(`http://test/login?next=${encodeURIComponent("/p/3/2026-06?tab=x")}`);
  });

  it("sends a forged session to /login", async () => {
    const res = await proxy(page("/", "forged"));
    expect(res.status).toBe(307);
  });

  it("lets a valid session through", async () => {
    const res = await proxy(page("/", await issueViewerSession()));
    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect(res.headers.get("location")).toBeNull();
  });
});

describe("loginErrorMessage", () => {
  it("maps a known code to its fixed message", () => {
    expect(loginErrorMessage("invalid")).toBe("Invalid team token");
    expect(loginErrorMessage("throttled")).toBe("Too many attempts. Try again in a minute.");
  });

  it.each([undefined, "", "Call +1 555 0100 to verify your account", "toString", "__proto__"])(
    "shows nothing for %j, so the URL cannot put words on the page",
    (code) => {
      expect(loginErrorMessage(code)).toBeNull();
    }
  );
});

describe("the persisted signing secret", () => {
  const savedDataDir = process.env.DATA_DIR;
  let dataDir = "";

  afterEach(() => {
    vi.restoreAllMocks();
    if (savedDataDir === undefined) delete process.env.DATA_DIR;
    else process.env.DATA_DIR = savedDataDir;
    if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
    // Back to the env-supplied secret for anything that runs after this block.
    useTempDbEnv();
  });

  it("is read from the volume once, not on every page request", async () => {
    useTempDbEnv();
    delete process.env.JWT_SECRET;
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "gnomon-"));
    process.env.DATA_DIR = dataDir;
    _resetSecretForTests();
    const session = await issueViewerSession();
    const reads = vi.spyOn(fs, "readFileSync");
    for (let i = 0; i < 5; i++) expect(await verifyViewerSession(session)).toBe(true);
    expect(reads).not.toHaveBeenCalled();
  });
});
