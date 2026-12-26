import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { Economy } from "../src/economy.js";
import {
  CORE_COMMAND_NAMES,
  executeExtraCommand,
  EXTRA_COMMAND_COUNT,
  EXTRA_COMMANDS,
  TOTAL_COMMAND_COUNT,
} from "../src/extra-commands.js";

test("the expanded command catalog contains exactly 167 new distinct commands", () => {
  const names = Object.keys(EXTRA_COMMANDS);
  assert.equal(EXTRA_COMMAND_COUNT, 167);
  assert.equal(new Set(names).size, 167);
  assert.equal(TOTAL_COMMAND_COUNT, 189);
  assert.equal(names.filter((name) => CORE_COMMAND_NAMES.includes(name)).length, 0);
  assert.ok(names.every((name) => typeof EXTRA_COMMANDS[name].execute === "function"));
});

test("text utilities return transformed text and validate missing input", async () => {
  assert.equal(
    await executeExtraCommand("mayusculas", { args: ["hola", "kirara"] }),
    "HOLA KIRARA",
  );
  assert.equal(
    await executeExtraCommand("repetir", { args: ["hola", "2"] }),
    "hola\nhola",
  );
  assert.equal(
    await executeExtraCommand("sustituir", { args: ["hola", "hola", "buenas"] }),
    "buenas",
  );
  assert.match(
    await executeExtraCommand("repetir", { args: ["hola", "11"] }),
    /1 a 10/,
  );
});

test("economy commands support bank transfers, loans, and item sales", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "kirara-bot-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const economy = new Economy(join(dir, "economy.json"));
  const jid = "user@s.whatsapp.net";

  assert.equal(economy.deposit(jid, 200).bank, 200);
  assert.equal(economy.withdraw(jid, 50).balance, 350);
  assert.equal(economy.loan(jid, 500).loan, 500);
  assert.equal(economy.repayLoan(jid, 100).loan, 400);
  assert.equal(economy.buy(jid, "cafe").ok, true);
  assert.equal(economy.sell(jid, "cafe").reward, 50);
  assert.equal(economy.profile(jid).loan, 400);
});

test("economy activities enforce their own cooldowns", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "kirara-bot-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const economy = new Economy(join(dir, "economy.json"));

  const first = economy.activity("user@s.whatsapp.net", "cazar", 60_000, 20, 40, 100_000);
  assert.equal(first.ok, true);
  assert.ok(first.reward >= 20 && first.reward <= 40);
  assert.deepEqual(
    economy.activity("user@s.whatsapp.net", "cazar", 60_000, 20, 40, 100_001),
    { ok: false, remaining: 59_999 },
  );
  assert.equal(economy.activity("user@s.whatsapp.net", "cultivar", 60_000, 20, 40, 100_001).ok, true);
});

test("group administration commands reject direct chats before making API calls", async () => {
  await assert.rejects(
    executeExtraCommand("cerrargrupo", {
      sock: { groupMetadata: async () => { throw new Error("must not be called"); } },
      message: { key: { remoteJid: "user@s.whatsapp.net" } },
      senderJid: "user@s.whatsapp.net",
    }),
    /solo funciona en grupos/,
  );
});

test("group administration commands require the caller to be an admin", async () => {
  await assert.rejects(
    executeExtraCommand("cerrargrupo", {
      sock: {
        user: { id: "bot@s.whatsapp.net" },
        groupMetadata: async () => ({
          participants: [
            { id: "member@s.whatsapp.net", admin: null },
            { id: "bot@s.whatsapp.net", admin: "admin" },
          ],
        }),
        groupSettingUpdate: async () => assert.fail("non-admin must not change group settings"),
      },
      message: { key: { remoteJid: "group@g.us" } },
      senderJid: "member@s.whatsapp.net",
    }),
    /Solo los administradores/,
  );
});

test("group administration reports rejected participant updates instead of claiming success", async () => {
  await assert.rejects(
    executeExtraCommand("expulsar", {
      sock: {
        user: { id: "bot@s.whatsapp.net" },
        groupMetadata: async () => ({
          participants: [
            { id: "admin@s.whatsapp.net", admin: "admin" },
            { id: "bot@s.whatsapp.net", admin: "admin" },
            { id: "member@s.whatsapp.net", admin: null },
          ],
        }),
        groupParticipantsUpdate: async () => [{ status: 403 }],
      },
      message: {
        key: { remoteJid: "group@g.us" },
        message: { extendedTextMessage: { contextInfo: { mentionedJid: ["member@s.whatsapp.net"] } } },
      },
      senderJid: "admin@s.whatsapp.net",
    }),
    /estado 403/,
  );
});
