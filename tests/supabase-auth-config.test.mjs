import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const PAGES_ADMIN = "https://project-builder-schematics.github.io/project-builder-feedback/admin/";

test("allows the admin page as the GitHub sign-in redirect", async () => {
  const config = await readFile(new URL("../supabase/config.toml", import.meta.url), "utf8");
  const production = JSON.parse(
    await readFile(new URL("../supabase/auth-production.json", import.meta.url), "utf8"),
  );

  assert.match(config, /site_url\s*=\s*"https:\/\/project-builder-schematics\.github\.io"/);
  assert.ok(config.includes(`"${PAGES_ADMIN}"`));
  assert.ok(config.includes('"http://localhost:5173/admin/"'));
  assert.equal(production.site_url, "https://project-builder-schematics.github.io");
  assert.equal(production.uri_allow_list, PAGES_ADMIN);
  assert.doesNotMatch(JSON.stringify(production), /localhost|127\.0\.0\.1/);
});

test("no longer configures edge functions or the OAuth server", async () => {
  const config = await readFile(new URL("../supabase/config.toml", import.meta.url), "utf8");
  const production = await readFile(new URL("../supabase/auth-production.json", import.meta.url), "utf8");

  assert.doesNotMatch(config, /\[functions\.|\[auth\.oauth_server\]/);
  assert.doesNotMatch(production, /oauth_server/);
});

test("deploys only migrations and the Auth configuration to Supabase", async () => {
  const workflow = await readFile(
    new URL("../.github/workflows/deploy-supabase.yml", import.meta.url),
    "utf8",
  );

  assert.match(workflow, /--data @supabase\/auth-production\.json/);
  assert.doesNotMatch(workflow, /supabase functions deploy/);
});
