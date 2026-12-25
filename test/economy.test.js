import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { Economy, parseAmount } from "../src/economy.js";

test("daily reward is claimable once per 24 hours and persists", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "kirara-bot-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "economy.json");
  const economy = new Economy(file);

  const first = economy.daily("user@s.whatsapp.net", 1_000_000);
  assert.equal(first.ok, true);
  assert.ok(first.reward >= 400 && first.reward <= 800);
  assert.equal(economy.daily("user@s.whatsapp.net", 1_000_001).ok, false);
  assert.equal(new Economy(file).balance("user@s.whatsapp.net"), first.balance);
});

test("weekly, fishing, and mining rewards enforce cooldowns and persist", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "kirara-bot-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "economy.json");
  const economy = new Economy(file);
  const jid = "user@s.whatsapp.net";
  const now = 1_000_000;

  const weekly = economy.weekly(jid, now);
  assert.equal(weekly.ok, true);
  assert.ok(weekly.reward >= 2_500 && weekly.reward <= 4_000);
  assert.equal(economy.weekly(jid, now + 1).ok, false);

  const fishing = economy.fish(jid, now);
  assert.equal(fishing.ok, true);
  assert.ok(fishing.reward >= 30 && fishing.reward <= 180);
  assert.equal(economy.fish(jid, now + 1).ok, false);
  assert.equal(economy.fish(jid, now + 5 * 60 * 1000).ok, true);

  const mining = economy.mine(jid, now);
  assert.equal(mining.ok, true);
  assert.ok(mining.reward >= 70 && mining.reward <= 250);
  assert.equal(economy.mine(jid, now + 1).ok, false);

  const reloaded = new Economy(file);
  assert.equal(reloaded.weekly(jid, now + 2).ok, false);
  assert.equal(reloaded.balance(jid), economy.balance(jid));
});

test("transfer rejects invalid or unaffordable amounts and moves valid funds", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "kirara-bot-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const economy = new Economy(join(dir, "economy.json"));
  assert.equal(economy.transfer("a", "b", 0).reason, "invalid_amount");
  assert.equal(economy.transfer("a", "b", 501).reason, "insufficient_funds");
  assert.equal(economy.transfer("a", "b", 125).ok, true);
  assert.equal(economy.balance("a"), 375);
  assert.equal(economy.balance("b"), 625);
});

test("amount parsing accepts bounded positive integers only", () => {
  assert.equal(parseAmount("25"), 25);
  assert.equal(parseAmount("0"), null);
  assert.equal(parseAmount("1.5"), null);
  assert.equal(parseAmount("1000001"), null);
});
