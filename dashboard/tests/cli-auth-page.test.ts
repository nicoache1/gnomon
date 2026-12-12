import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import CliAuthPage from "@/app/cli-auth/page";

const CB = "http://127.0.0.1:8799/callback";

const render = async (params: Record<string, string>) =>
  renderToStaticMarkup(await CliAuthPage({ searchParams: Promise.resolve(params) }));

/** The opening tag of the input named `name`. */
const inputTag = (html: string, name: string) =>
  html.match(new RegExp(`<input[^>]*name="${name}"[^>]*>`))?.[0] ?? "";

describe("/cli-auth page", () => {
  it("prefills the team token from ?team_token=", async () => {
    const html = await render({ redirect_uri: CB, team_token: "sekret-team" });
    expect(inputTag(html, "team_token")).toContain('value="sekret-team"');
  });

  it("leaves the team token empty without ?team_token=", async () => {
    const html = await render({ redirect_uri: CB });
    expect(inputTag(html, "team_token")).not.toContain("value=");
  });

  it("shows no form, and so no token, without a loopback callback", async () => {
    const html = await render({ redirect_uri: "https://evil.example/cb", team_token: "sekret-team" });
    expect(html).not.toContain("<form");
    expect(html).not.toContain("sekret-team");
  });
});
