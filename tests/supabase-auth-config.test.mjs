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

test("turns the custom access token hook off before migrations run", async () => {
  const config = await readFile(new URL("../supabase/config.toml", import.meta.url), "utf8");
  const production = JSON.parse(
    await readFile(new URL("../supabase/auth-production.json", import.meta.url), "utf8"),
  );
  const workflow = await readFile(
    new URL("../.github/workflows/deploy-supabase.yml", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(config, /\[auth\.hook\.custom_access_token\]/);
  assert.equal(production.hook_custom_access_token_enabled, false);
  assert.match(workflow, /\.hook_custom_access_token_enabled == false/);
  assert.ok(
    workflow.indexOf("@supabase/auth-production.json") < workflow.indexOf("supabase db push"),
    "the Auth configuration must be applied before the migrations",
  );
});

test("drops every table and function of the old feedback service", async () => {
  const { readdir } = await import("node:fs/promises");
  const dir = new URL("../supabase/migrations/", import.meta.url);
  const latest = (await readdir(dir)).filter((name) => name.endsWith(".sql")).sort().at(-1);
  const sql = await readFile(new URL(latest, dir), "utf8");

  const tables = [
    "reports", "report_status_events", "report_upload_sessions", "report_attachments",
    "rate_limit_buckets", "beta_invitations", "beta_profiles", "beta_membership_events",
    "beta_applications",
  ];
  const functions = [
    "project_builder_access_token_hook", "submit_beta_application", "approve_beta_application",
    "create_report_upload_session", "prepare_report_attachment", "get_pending_report_attachment",
    "complete_report_attachment", "fail_report_attachment", "set_report_updated_at",
    "reject_report_status_event_change", "update_report_status", "reject_beta_membership_event_change",
    "create_beta_invitation", "redeem_beta_invitation", "consume_rate_limit",
  ];
  for (const name of [...tables, ...functions]) {
    assert.match(sql, new RegExp(`\\b${name}\\b`), `${latest} does not drop ${name}`);
  }
  assert.match(sql, /drop table/i);
});
