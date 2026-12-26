import { randomInt } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const STARTING_BALANCE = 500;
const DAY_MS = 24 * 60 * 60 * 1000;
const WORK_COOLDOWN_MS = 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const FISH_COOLDOWN_MS = 5 * 60 * 1000;
const MINE_COOLDOWN_MS = 10 * 60 * 1000;
const MAX_AMOUNT = 1_000_000;

export const SHOP_ITEMS = Object.freeze({
  cafe: { name: "Café", price: 100 },
  pizza: { name: "Pizza", price: 350 },
  espada: { name: "Espada de juguete", price: 1_000 },
});

export class Economy {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = this.#load();
  }

  balance(jid) {
    return this.#user(jid).balance;
  }

  profile(jid) {
    return structuredClone(this.#user(jid));
  }

  daily(jid, now = Date.now()) {
    return this.#claimReward(jid, "lastDaily", DAY_MS, 400, 800, now);
  }

  work(jid, now = Date.now()) {
    return this.#claimReward(jid, "lastWork", WORK_COOLDOWN_MS, 100, 300, now);
  }

  weekly(jid, now = Date.now()) {
    return this.#claimReward(jid, "lastWeekly", WEEK_MS, 2_500, 4_000, now);
  }

  fish(jid, now = Date.now()) {
    return this.#claimReward(jid, "lastFish", FISH_COOLDOWN_MS, 30, 180, now);
  }

  mine(jid, now = Date.now()) {
    return this.#claimReward(jid, "lastMine", MINE_COOLDOWN_MS, 70, 250, now);
  }

  #claimReward(jid, lastField, cooldown, minReward, maxReward, now) {
    const user = this.#user(jid);
    const lastClaim = user[lastField] || 0;
    const remaining = lastClaim === 0 ? 0 : cooldown - (now - lastClaim);
    if (remaining > 0) return { ok: false, remaining };

    const reward = randomInt(minReward, maxReward + 1);
    user.balance += reward;
    user[lastField] = now;
    this.#save();
    return { ok: true, reward, balance: user.balance };
  }

  transfer(fromJid, toJid, amount) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_AMOUNT) {
      return { ok: false, reason: "invalid_amount" };
    }
    if (fromJid === toJid) return { ok: false, reason: "same_user" };

    const sender = this.#user(fromJid);
    if (sender.balance < amount) return { ok: false, reason: "insufficient_funds" };

    sender.balance -= amount;
    this.#user(toJid).balance += amount;
    this.#save();
    return { ok: true, balance: sender.balance };
  }

  buy(jid, itemId) {
    const item = SHOP_ITEMS[itemId];
    if (!item) return { ok: false, reason: "unknown_item" };

    const user = this.#user(jid);
    if (user.balance < item.price) return { ok: false, reason: "insufficient_funds" };

    user.balance -= item.price;
    user.inventory.push(itemId);
    this.#save();
    return { ok: true, item, balance: user.balance };
  }

  deposit(jid, amount) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_AMOUNT) {
      return { ok: false, reason: "invalid_amount" };
    }
    const user = this.#user(jid);
    if (user.balance < amount) return { ok: false, reason: "insufficient_funds" };
    user.balance -= amount;
    user.bank += amount;
    this.#save();
    return { ok: true, balance: user.balance, bank: user.bank };
  }

  withdraw(jid, amount) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_AMOUNT) {
      return { ok: false, reason: "invalid_amount" };
    }
    const user = this.#user(jid);
    if (user.bank < amount) return { ok: false, reason: "insufficient_funds" };
    user.bank -= amount;
    user.balance += amount;
    this.#save();
    return { ok: true, balance: user.balance, bank: user.bank };
  }

  sell(jid, itemId, count = 1) {
    const item = SHOP_ITEMS[itemId];
    if (!item || !Number.isSafeInteger(count) || count < 1) return { ok: false, reason: "invalid_item" };
    const user = this.#user(jid);
    const owned = user.inventory.filter((id) => id === itemId).length;
    if (owned < count) return { ok: false, reason: "not_owned" };
    let remaining = count;
    user.inventory = user.inventory.filter((id) => {
      if (id !== itemId || remaining === 0) return true;
      remaining--;
      return false;
    });
    const reward = Math.floor(item.price * count / 2);
    user.balance += reward;
    this.#save();
    return { ok: true, reward, balance: user.balance };
  }

  activity(jid, activity, cooldown, minReward, maxReward, now = Date.now()) {
    const user = this.#user(jid);
    const lastClaim = user.lastActivities[activity] || 0;
    const remaining = lastClaim === 0 ? 0 : cooldown - (now - lastClaim);
    if (remaining > 0) return { ok: false, remaining };
    const reward = randomInt(minReward, maxReward + 1);
    user.balance += reward;
    user.lastActivities[activity] = now;
    this.#save();
    return { ok: true, reward, balance: user.balance };
  }

  bet(jid, amount, won) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_AMOUNT) {
      return { ok: false, reason: "invalid_amount" };
    }
    const user = this.#user(jid);
    if (user.balance < amount) return { ok: false, reason: "insufficient_funds" };
    user.balance += won ? amount : -amount;
    this.#save();
    return { ok: true, balance: user.balance, won };
  }

  loan(jid, amount) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 5_000) {
      return { ok: false, reason: "invalid_amount" };
    }
    const user = this.#user(jid);
    if (user.loan > 0) return { ok: false, reason: "loan_exists" };
    user.loan = amount;
    user.balance += amount;
    this.#save();
    return { ok: true, balance: user.balance, loan: user.loan };
  }

  repayLoan(jid, amount) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_AMOUNT) {
      return { ok: false, reason: "invalid_amount" };
    }
    const user = this.#user(jid);
    if (user.loan === 0) return { ok: false, reason: "no_loan" };
    if (amount > user.loan || amount > user.balance) return { ok: false, reason: "insufficient_funds" };
    user.loan -= amount;
    user.balance -= amount;
    this.#save();
    return { ok: true, balance: user.balance, loan: user.loan };
  }

  leaderboard(limit = 10) {
    return Object.entries(this.data.users)
      .sort(([, a], [, b]) => b.balance - a.balance)
      .slice(0, limit)
      .map(([jid, user]) => ({ jid, balance: user.balance }));
  }

  #user(jid) {
    if (!this.data.users[jid]) {
      this.data.users[jid] = {
        balance: STARTING_BALANCE,
        bank: 0,
        loan: 0,
        lastDaily: 0,
        lastWork: 0,
        lastWeekly: 0,
        lastFish: 0,
        lastMine: 0,
        lastActivities: {},
        inventory: [],
      };
      this.#save();
    }
    const user = this.data.users[jid];
    user.lastWeekly ??= 0;
    user.lastFish ??= 0;
    user.lastMine ??= 0;
    user.bank ??= 0;
    user.loan ??= 0;
    user.lastActivities ??= {};
    return user;
  }

  #load() {
    try {
      const parsed = JSON.parse(readFileSync(this.filePath, "utf8"));
      if (!parsed || typeof parsed.users !== "object" || Array.isArray(parsed.users)) {
        throw new Error("El archivo de economía tiene un formato inválido.");
      }
      return parsed;
    } catch (error) {
      if (error.code === "ENOENT") return { users: {} };
      throw error;
    }
  }

  #save() {
    mkdirSync(dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.${process.pid}.tmp`;
    writeFileSync(temporaryPath, JSON.stringify(this.data, null, 2), { mode: 0o600 });
    renameSync(temporaryPath, this.filePath);
  }
}

export function parseAmount(value) {
  if (!/^[1-9]\d*$/.test(value ?? "")) return null;
  const amount = Number(value);
  return Number.isSafeInteger(amount) && amount <= MAX_AMOUNT ? amount : null;
}

export function formatDuration(milliseconds) {
  const seconds = Math.ceil(milliseconds / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return [hours && `${hours} h`, minutes && `${minutes} min`, `${rest} s`]
    .filter(Boolean)
    .join(" ");
}
