import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import { createInterface } from "node:readline/promises";
import { readFileSync } from "node:fs";
import { stdin, stdout } from "node:process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Economy, formatDuration, parseAmount, SHOP_ITEMS } from "./economy.js";
import {
  executeExtraCommand,
  EXTRA_COMMANDS,
  TOTAL_COMMAND_COUNT,
  UserCommandError,
} from "./extra-commands.js";
import { createSticker } from "./stickers.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PREFIX = process.env.BOT_PREFIX || "!";
const economy = new Economy(join(__dirname, "../data/economy.json"));
const MENU_BANNER = readFileSync(join(__dirname, "../assets/kirara-banner.png"));

const MENU = `🌸 *kirara-BOT* — comandos

💰 *Economía*
${PREFIX}saldo · ${PREFIX}daily · ${PREFIX}weekly · ${PREFIX}trabajar
${PREFIX}pescar · ${PREFIX}minar
${PREFIX}transferir @persona cantidad
${PREFIX}tienda · ${PREFIX}comprar artículo
${PREFIX}inventario · ${PREFIX}top

🎮 *Diversión y utilidades*
${PREFIX}moneda · ${PREFIX}dado · ${PREFIX}rps piedra|papel|tijera
${PREFIX}8ball pregunta · ${PREFIX}suerte
${PREFIX}sticker (imagen o respuesta)
${PREFIX}ping · ${PREFIX}perfil · ${PREFIX}hora · ${PREFIX}uptime
${PREFIX}menu`;

const COMMANDS_BY_CATEGORY = Object.entries(EXTRA_COMMANDS).reduce((groups, [name, entry]) => {
  groups[entry.category] ??= [];
  groups[entry.category].push(name);
  return groups;
}, {});
const FULL_MENU = `📚 *Catálogo ampliado: ${TOTAL_COMMAND_COUNT} comandos funcionales*
${Object.entries(COMMANDS_BY_CATEGORY)
    .map(([category, commands]) => `\n*${category}*\n${commands.map((name) => `${PREFIX}${name}`).join(" · ")}`)
    .join("\n")}

Usa cada comando con ${PREFIX} delante.`;

const EIGHT_BALL = [
  "Sí, definitivamente ✨",
  "Todo apunta a que sí.",
  "Puede ser; inténtalo.",
  "Mejor pregunta más tarde.",
  "No parece buena idea.",
  "Las estrellas dicen que no 🌙",
];

function messageText(message) {
  const content = message.message;
  return content?.conversation
    ?? content?.extendedTextMessage?.text
    ?? content?.imageMessage?.caption
    ?? content?.videoMessage?.caption
    ?? content?.buttonsResponseMessage?.selectedButtonId
    ?? content?.listResponseMessage?.singleSelectReply?.selectedRowId
    ?? "";
}

function senderName(message, jid) {
  return message.pushName || jid.split("@")[0];
}

function errorText(reason) {
  if (reason === "invalid_amount") return "La cantidad debe ser un número entero entre 1 y 1,000,000.";
  if (reason === "same_user") return "No puedes transferirte dinero a ti mismo.";
  if (reason === "insufficient_funds") return "No tienes suficiente dinero.";
  if (reason === "unknown_item") return "Ese artículo no existe. Usa !tienda para ver la lista.";
  return "No se pudo completar el comando.";
}

async function handleCommand(sock, message) {
  const text = messageText(message).trim();
  if (!text.startsWith(PREFIX)) return;

  const chatJid = message.key.remoteJid;
  const senderJid = message.key.participant || chatJid;
  if (!chatJid || !senderJid) return;

  const [rawCommand = "", ...args] = text.slice(PREFIX.length).trim().split(/\s+/);
  const command = rawCommand.toLowerCase();
  const name = senderName(message, senderJid);
  let reply;
  let commandMentions;

  if (command === "menu" || command === "ayuda") {
    await sock.sendMessage(chatJid, {
      image: MENU_BANNER,
      caption: `${MENU}\n\n📚 Catálogo ampliado: ${TOTAL_COMMAND_COUNT} comandos funcionales. Enseguida envío la lista completa.`,
    }, { quoted: message });
    await sock.sendMessage(chatJid, { text: FULL_MENU }, { quoted: message });
    return;
  }

  switch (command) {
    case "ping":
      reply = "🏓 Pong!";
      break;
    case "saldo":
    case "balance":
      reply = `💰 ${name}, tienes *${economy.balance(senderJid).toLocaleString("es-ES")}* kiracoins.`;
      break;
    case "perfil": {
      const profile = economy.profile(senderJid);
      reply = `👤 *${name}*\n💰 Saldo: ${profile.balance.toLocaleString("es-ES")} kiracoins\n🎒 Artículos: ${profile.inventory.length}`;
      break;
    }
    case "daily": {
      const result = economy.daily(senderJid);
      reply = result.ok
        ? `🎁 Recibiste *${result.reward}* kiracoins. Saldo: *${result.balance}*.`
        : `⏳ Ya reclamaste tu recompensa. Vuelve en ${formatDuration(result.remaining)}.`;
      break;
    }
    case "weekly": {
      const result = economy.weekly(senderJid);
      reply = result.ok
        ? `🎁 ¡Recompensa semanal! Recibiste *${result.reward}* kiracoins. Saldo: *${result.balance}*.`
        : `⏳ Ya reclamaste tu recompensa semanal. Vuelve en ${formatDuration(result.remaining)}.`;
      break;
    }
    case "trabajar": {
      const result = economy.work(senderJid);
      reply = result.ok
        ? `🛠️ Trabajaste y ganaste *${result.reward}* kiracoins. Saldo: *${result.balance}*.`
        : `⏳ Descansa un poco; podrás trabajar en ${formatDuration(result.remaining)}.`;
      break;
    }
    case "pescar": {
      const result = economy.fish(senderJid);
      reply = result.ok
        ? `🎣 Pescaste y vendiste tu captura por *${result.reward}* kiracoins. Saldo: *${result.balance}*.`
        : `⏳ Vuelve a pescar en ${formatDuration(result.remaining)}.`;
      break;
    }
    case "minar": {
      const result = economy.mine(senderJid);
      reply = result.ok
        ? `⛏️ Encontraste minerales por valor de *${result.reward}* kiracoins. Saldo: *${result.balance}*.`
        : `⏳ Tu pico necesita descansar. Inténtalo en ${formatDuration(result.remaining)}.`;
      break;
    }
    case "transferir": {
      const recipient = message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
      const amount = parseAmount(args.at(-1));
      if (!recipient || !amount) {
        reply = `Uso: ${PREFIX}transferir @persona cantidad`;
        break;
      }
      const result = economy.transfer(senderJid, recipient, amount);
      reply = result.ok
        ? `✅ Transferiste *${amount}* kiracoins a @${recipient.split("@")[0]}.`
        : `❌ ${errorText(result.reason)}`;
      break;
    }
    case "tienda":
      reply = `🛍️ *Tienda*\n${Object.entries(SHOP_ITEMS)
        .map(([id, item]) => `• ${id} — ${item.name}: ${item.price} kiracoins`)
        .join("\n")}\n\nCompra con ${PREFIX}comprar artículo`;
      break;
    case "comprar": {
      const result = economy.buy(senderJid, args[0]?.toLowerCase());
      reply = result.ok
        ? `✅ Compraste *${result.item.name}*. Saldo: *${result.balance}* kiracoins.`
        : `❌ ${errorText(result.reason)}`;
      break;
    }
    case "inventario": {
      const inventory = economy.profile(senderJid).inventory;
      const counts = inventory.reduce((result, id) => {
        result[id] = (result[id] || 0) + 1;
        return result;
      }, {});
      reply = Object.keys(counts).length
        ? `🎒 *Tu inventario*\n${Object.entries(counts)
          .map(([id, count]) => `• ${SHOP_ITEMS[id].name} ×${count}`)
          .join("\n")}`
        : `🎒 Tu inventario está vacío. Visita ${PREFIX}tienda.`;
      break;
    }
    case "top": {
      const rows = economy.leaderboard();
      reply = `🏆 *Top kiracoins*\n${rows.map((entry, index) =>
        `${index + 1}. @${entry.jid.split("@")[0]} — ${entry.balance.toLocaleString("es-ES")}`
      ).join("\n")}`;
      break;
    }
    case "moneda": {
      const side = Math.random() < 0.5 ? "🪙 Cara" : "🪙 Cruz";
      reply = side;
      break;
    }
    case "dado":
      reply = `🎲 Salió un *${Math.floor(Math.random() * 6) + 1}*.`;
      break;
    case "rps": {
      const choices = ["piedra", "papel", "tijera"];
      const player = args[0]?.toLowerCase();
      if (!choices.includes(player)) {
        reply = `Uso: ${PREFIX}rps piedra|papel|tijera`;
        break;
      }
      const botChoice = choices[Math.floor(Math.random() * choices.length)];
      const result = player === botChoice
        ? "¡Empate!"
        : (player === "piedra" && botChoice === "tijera")
          || (player === "papel" && botChoice === "piedra")
          || (player === "tijera" && botChoice === "papel")
          ? "¡Ganaste!"
          : "¡Gané yo!";
      reply = `✊ Tú: *${player}* · Yo: *${botChoice}*\n${result}`;
      break;
    }
    case "suerte":
      reply = `🍀 Tu número de la suerte es *${Math.floor(Math.random() * 100) + 1}*.`;
      break;
    case "8ball":
      reply = args.length
        ? `🎱 ${EIGHT_BALL[Math.floor(Math.random() * EIGHT_BALL.length)]}`
        : `Escribe una pregunta. Ejemplo: ${PREFIX}8ball ¿tendré suerte?`;
      break;
    case "hora":
      reply = `🕒 ${new Date().toLocaleString("es-ES", { dateStyle: "long", timeStyle: "short" })}`;
      break;
    case "uptime":
      reply = `⏱️ Llevo activo ${formatDuration(process.uptime() * 1000)}.`;
      break;
    case "sticker": {
      const currentImage = message.message?.imageMessage;
      const quotedContent = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const image = currentImage ?? quotedContent?.imageMessage;
      if (!image) {
        reply = `Envía una imagen con ${PREFIX}sticker en el texto, o responde a una imagen con ${PREFIX}sticker.`;
        break;
      }
      const sticker = await createSticker(image);
      await sock.sendMessage(chatJid, { sticker }, { quoted: message });
      return;
    }
    default: {
      const result = await executeExtraCommand(command, {
        sock,
        message,
        args,
        senderJid,
        chatJid,
        economy,
      });
      if (result === undefined) {
        reply = `No conozco ese comando. Escribe ${PREFIX}menu.`;
      } else if (typeof result === "string") {
        reply = result;
      } else {
        reply = result.text;
        commandMentions = result.mentions ?? [];
      }
      break;
    }
  }

  const mentions = commandMentions ?? (command === "transferir"
    ? [message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]].filter(Boolean)
    : command === "top"
      ? economy.leaderboard().map((entry) => entry.jid)
      : []);
  await sock.sendMessage(chatJid, { text: reply, mentions }, { quoted: message });
}

async function askForPhoneNumber() {
  const readline = createInterface({ input: stdin, output: stdout });
  try {
    const phone = (await readline.question(
      "Número de WhatsApp con código de país (solo números, ej. 5215512345678): ",
    )).replace(/\D/g, "");
    if (phone.length < 8 || phone.length > 15) {
      throw new Error("Número inválido: incluye el código de país y escribe entre 8 y 15 dígitos.");
    }
    return phone;
  } finally {
    readline.close();
  }
}

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState(join(__dirname, "../auth_info_baileys"));
  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: false,
    markOnlineOnConnect: false,
    getMessage: async () => undefined,
  });

  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("connection.update", async ({ connection, lastDisconnect }) => {
    if (connection === "open") {
      console.log("✅ kirara-BOT está conectado a WhatsApp.");
    } else if (connection === "close") {
      const status = lastDisconnect?.error?.output?.statusCode;
      if (status !== DisconnectReason.loggedOut) {
        console.log("Conexión cerrada; intentando reconectar...");
        void startBot().catch((error) => console.error("No se pudo reconectar:", error));
      } else {
        console.error("La sesión se cerró. Elimina auth_info_baileys y vuelve a emparejar.");
      }
    }
  });

  if (!state.creds.registered) {
    const phone = await askForPhoneNumber();
    const code = await sock.requestPairingCode(phone);
    console.log(`\nCódigo de emparejamiento: ${code}\n`);
    console.log("En WhatsApp: Dispositivos vinculados > Vincular dispositivo > Vincular con número de teléfono.");
  }

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;
    for (const message of messages) {
      try {
        await handleCommand(sock, message);
      } catch (error) {
        console.error("Error procesando mensaje:", error);
        const chatJid = message.key.remoteJid;
        if (chatJid) {
          const text = error instanceof UserCommandError
            ? error.message
            : "Ocurrió un error procesando ese comando.";
          await sock.sendMessage(chatJid, { text });
        }
      }
    }
  });
}

startBot().catch((error) => {
  console.error("No se pudo iniciar kirara-BOT:", error);
  process.exitCode = 1;
});
