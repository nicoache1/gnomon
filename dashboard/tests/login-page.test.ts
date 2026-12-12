import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import LoginPage from "@/app/login/page";
import { useTempDbEnv, TEST_TEAM_TOKEN } from "./helpers/env";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "gnomon.example.com", "x-forwarded-proto": "https" }),
}));

const render = async (params: { next?: string; error?: string } = {}) =>
  renderToStaticMarkup(await LoginPage({ searchParams: Promise.resolve(params) }));

describe("/login page", () => {
  beforeEach(() => useTempDbEnv());

  it("asks for the dashboard key", async () => {
    const html = await render();
    expect(html).toContain('name="dashboard_key"');
    expect(html).toContain("Dashboard key");
    expect(html).not.toContain('name="team_token"');
  });

  it.each([
    ["unset", () => delete process.env.DASHBOARD_KEY],
    ["empty", () => (process.env.DASHBOARD_KEY = "")],
    ["equal to TEAM_TOKEN", () => (process.env.DASHBOARD_KEY = TEST_TEAM_TOKEN)],
  ])("shows a fixed not-configured message and no form while DASHBOARD_KEY is %s", async (_label, unconfigure) => {
    unconfigure();
    const html = await render({ error: "invalid" });
    expect(html).toContain("DASHBOARD_KEY");
    expect(html).toContain("not configured");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("Invalid dashboard key");
  });

  it.each([
    ["signing in", () => {}],
    ["closed", () => delete process.env.DASHBOARD_KEY],
  ])("tells a teammate the command that uploads their metrics while it is %s", async (_label, setup) => {
    setup();
    const html = await render();
    expect(html).toContain("Want to upload your metrics?");
    // The command block wraps each word in its own span; its text is the command.
    expect(html.replace(/<[^>]+>/g, "")).toContain("uvx gnomon-cli --dashboard-url=https://gnomon.example.com");
  });
});
