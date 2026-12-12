import { describe, it, expect, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import UploadedPage from "@/app/uploaded/page";
import { config } from "@/proxy";
import { useTempDbEnv } from "./helpers/env";

const render = async (params: { next?: string } = {}) =>
  renderToStaticMarkup(await UploadedPage({ searchParams: Promise.resolve(params) }));

describe("/uploaded page", () => {
  beforeEach(() => useTempDbEnv());

  it("confirms the upload without asking for any key", async () => {
    const html = await render({ next: "/p/3/2026-06" });
    expect(html).toContain("Profile uploaded");
    expect(html).not.toContain("<form");
    expect(html).not.toContain('name="dashboard_key"');
  });

  it("links on to the profile for whoever holds the dashboard key", async () => {
    const html = await render({ next: "/p/3/2026-06" });
    expect(html).toContain('href="/p/3/2026-06"');
  });

  it.each(["https://evil.example", "//evil.example", "/\\evil.example"])(
    "never links off the site for next=%s",
    async (next) => {
      const html = await render({ next });
      expect(html).toContain('href="/"');
      expect(html).not.toContain("evil.example");
    }
  );
});

describe("proxy matcher", () => {
  const gated = (path: string) => new RegExp(`^${config.matcher[0]}$`).test(path);

  it("leaves /uploaded public, so an uploader without the dashboard key can open it", () => {
    expect(gated("/uploaded")).toBe(false);
  });

  it("still gates the profile pages and look-alike paths", () => {
    expect(gated("/p/3/2026-06")).toBe(true);
    expect(gated("/uploadedx")).toBe(true);
  });
});
