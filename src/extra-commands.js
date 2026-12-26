import { randomInt } from "node:crypto";
import { downloadContentFromMessage } from "@whiskeysockets/baileys";
import { formatDuration, parseAmount, SHOP_ITEMS } from "./economy.js";

export class UserCommandError extends Error {}

const commandEntries = new Map();
const add = (name, category, execute) => {
  if (commandEntries.has(name)) throw new Error(`Comando duplicado: ${name}`);
  commandEntries.set(name, { category, execute });
};

const choose = (items) => items[randomInt(items.length)];
const groupJid = (message) => message.key.remoteJid;
const mentioned = (message) => message.message?.extendedTextMessage?.contextInfo?.mentionedJid ?? [];

async function getGroup(context, { admin = false, botAdmin = false } = {}) {
  const { sock, message, senderJid } = context;
  const jid = groupJid(message);
  if (!jid?.endsWith("@g.us")) throw new UserCommandError("Este comando solo funciona en grupos.");
  const metadata = await sock.groupMetadata(jid);
  const participants = metadata.participants ?? [];
  const actor = participants.find((participant) =>
    [participant.id, participant.jid, participant.phoneNumber].includes(senderJid)
  );
  const normalizeJid = (jid) => jid?.replace(/:\d+@/, "@");
  const botJid = normalizeJid(sock.user?.id);
  const bot = botJid
    ? participants.find((participant) =>
        [participant.id, participant.jid, participant.phoneNumber].some((jid) => normalizeJid(jid) === botJid)
      )
    : undefined;
  if (admin && !["admin", "superadmin"].includes(actor?.admin)) {
    throw new UserCommandError("Solo los administradores del grupo pueden usar ese comando.");
  }
  if (botAdmin && !["admin", "superadmin"].includes(bot?.admin)) {
    throw new UserCommandError("Primero haz administrador al bot en este grupo.");
  }
  return metadata;
}

function requireMention(context) {
  const jid = mentioned(context.message)[0];
  if (!jid) throw new UserCommandError("Menciona a una persona para usar ese comando.");
  return jid;
}

function requireText(args, help) {
  const text = args.join(" ").trim();
  if (!text) throw new UserCommandError(`Uso: ${help}`);
  return text;
}

async function updateParticipant(context, target, action) {
  const results = await context.sock.groupParticipantsUpdate(groupJid(context.message), [target], action);
  const result = results?.[0];
  if (!result || Number(result.status) !== 200) {
    throw new UserCommandError(`WhatsApp no confirmó la acción para @${target.split("@")[0]}${result?.status ? ` (estado ${result.status})` : ""}.`);
  }
}

function groupAction(name, action, { admin = true, botAdmin = true } = {}) {
  add(name, "Administración de grupos", async (context) => {
    await getGroup(context, { admin, botAdmin });
    const target = requireMention(context);
    await updateParticipant(context, target, action);
    return { text: `✅ Acción de grupo completada para @${target.split("@")[0]}.`, mentions: [target] };
  });
}

add("grupo", "Administración de grupos", async (context) => {
  const metadata = await getGroup(context);
  return `👥 *${metadata.subject || "Grupo"}*\nMiembros: ${metadata.participants?.length ?? 0}\nDescripción: ${metadata.desc || "Sin descripción"}`;
});
add("miembros", "Administración de grupos", async (context) => {
  const metadata = await getGroup(context);
  return `👥 Este grupo tiene ${metadata.participants?.length ?? 0} miembros.`;
});
add("administradores", "Administración de grupos", async (context) => {
  const metadata = await getGroup(context);
  const admins = (metadata.participants ?? []).filter((participant) => participant.admin);
  return `🛡️ *Administradores (${admins.length})*\n${admins.map((participant) => `• @${participant.id.split("@")[0]}`).join("\n")}`;
});
add("reglas", "Administración de grupos", async (context) => {
  const metadata = await getGroup(context);
  return `📌 *Descripción del grupo*\n${metadata.desc || "Este grupo aún no tiene descripción ni reglas publicadas."}`;
});
add("enlace", "Administración de grupos", async (context) => {
  await getGroup(context, { admin: true, botAdmin: true });
  const code = await context.sock.groupInviteCode(groupJid(context.message));
  return `🔗 https://chat.whatsapp.com/${code}`;
});
add("renovarlink", "Administración de grupos", async (context) => {
  await getGroup(context, { admin: true, botAdmin: true });
  await context.sock.groupRevokeInvite(groupJid(context.message));
  const code = await context.sock.groupInviteCode(groupJid(context.message));
  return `✅ Enlace renovado: https://chat.whatsapp.com/${code}`;
});
groupAction("expulsar", "remove");
add("agregar", "Administración de grupos", async (context) => {
  await getGroup(context, { admin: true, botAdmin: true });
  const phone = (context.args[0] ?? "").replace(/\D/g, "");
  if (phone.length < 8 || phone.length > 15) {
    throw new UserCommandError("Uso: !agregar número con código de país, solo dígitos.");
  }
  await updateParticipant(context, `${phone}@s.whatsapp.net`, "add");
  return "✅ Solicitud para agregar enviada.";
});
groupAction("promover", "promote");
groupAction("degradar", "demote");
add("silenciar", "Administración de grupos", async (context) => {
  await getGroup(context, { admin: true, botAdmin: true });
  await context.sock.groupSettingUpdate(groupJid(context.message), "announcement");
  return "🔕 Solo los administradores pueden enviar mensajes.";
});
add("desilenciar", "Administración de grupos", async (context) => {
  await getGroup(context, { admin: true, botAdmin: true });
  await context.sock.groupSettingUpdate(groupJid(context.message), "not_announcement");
  return "🔔 Todos los miembros pueden enviar mensajes.";
});
add("cerrargrupo", "Administración de grupos", async (context) => {
  await getGroup(context, { admin: true, botAdmin: true });
  await context.sock.groupSettingUpdate(groupJid(context.message), "locked");
  return "🔒 Solo los administradores pueden cambiar la información del grupo.";
});
add("abrirgrupo", "Administración de grupos", async (context) => {
  await getGroup(context, { admin: true, botAdmin: true });
  await context.sock.groupSettingUpdate(groupJid(context.message), "unlocked");
  return "🔓 Los miembros pueden cambiar la información del grupo.";
});
add("cambiartema", "Administración de grupos", async (context) => {
  await getGroup(context, { admin: true, botAdmin: true });
  const subject = requireText(context.args, "!cambiartema nuevo nombre");
  await context.sock.groupUpdateSubject(groupJid(context.message), subject.slice(0, 100));
  return "✅ Nombre del grupo actualizado.";
});
add("cambiardescripcion", "Administración de grupos", async (context) => {
  await getGroup(context, { admin: true, botAdmin: true });
  const description = requireText(context.args, "!cambiardescripcion texto");
  await context.sock.groupUpdateDescription(groupJid(context.message), description.slice(0, 2048));
  return "✅ Descripción del grupo actualizada.";
});
add("borrarmsg", "Administración de grupos", async (context) => {
  await getGroup(context, { admin: true, botAdmin: true });
  const quoted = context.message.message?.extendedTextMessage?.contextInfo?.stanzaId;
  const participant = context.message.message?.extendedTextMessage?.contextInfo?.participant;
  if (!quoted) throw new UserCommandError("Responde al mensaje que quieres borrar y escribe !borrarmsg.");
  await context.sock.sendMessage(groupJid(context.message), {
    delete: { remoteJid: groupJid(context.message), id: quoted, participant },
  });
  return "🗑️ Solicitud de borrado enviada.";
});
add("etiquetar", "Administración de grupos", async (context) => {
  await getGroup(context);
  const recipients = mentioned(context.message);
  if (!recipients.length) throw new Error("Menciona a las personas que quieres etiquetar.");
  return { text: recipients.map((jid) => `@${jid.split("@")[0]}`).join(" "), mentions: recipients };
});
add("todos", "Administración de grupos", async (context) => {
  const metadata = await getGroup(context, { admin: true });
  const recipients = (metadata.participants ?? []).slice(0, 100).map((participant) => participant.id);
  return { text: `📣 Aviso para todos (${recipients.length}): ${context.args.join(" ")}`.trim(), mentions: recipients };
});
add("ocultartag", "Administración de grupos", async (context) => {
  const metadata = await getGroup(context, { admin: true });
  const recipients = (metadata.participants ?? []).slice(0, 100).map((participant) => participant.id);
  return { text: context.args.join(" ") || "📣 Aviso para todos.", mentions: recipients };
});

const economyActivities = {
  jornal: ["Jornal", 30 * 60_000, 120, 260],
  cazar: ["Caza", 60 * 60_000, 80, 250],
  cultivar: ["Cultivo", 45 * 60_000, 70, 190],
  cocinar: ["Cocina", 20 * 60_000, 60, 160],
  explorar: ["Exploración", 60 * 60_000, 100, 320],
  reciclar: ["Reciclaje", 15 * 60_000, 25, 100],
  construir: ["Construcción", 45 * 60_000, 90, 240],
  cobrar: ["Encargo", 2 * 60 * 60_000, 180, 400],
};

add("banco", "Economía", ({ economy, senderJid }) => {
  const profile = economy.profile(senderJid);
  return `🏦 Saldo: ${profile.balance.toLocaleString("es-ES")} · En el banco: ${(profile.bank || 0).toLocaleString("es-ES")} · Préstamo: ${(profile.loan || 0).toLocaleString("es-ES")}.`;
});
add("depositar", "Economía", ({ economy, senderJid, args }) => {
  const amount = parseAmount(args[0]);
  if (!amount) return "Uso: !depositar cantidad (máximo 1,000,000).";
  const result = economy.deposit(senderJid, amount);
  return result.ok
    ? `🏦 Depositaste ${amount}. Saldo disponible: ${result.balance}; banco: ${result.bank}.`
    : result.reason === "insufficient_funds" ? "No tienes suficiente saldo disponible." : "Cantidad inválida.";
});
add("retirar", "Economía", ({ economy, senderJid, args }) => {
  const amount = parseAmount(args[0]);
  if (!amount) return "Uso: !retirar cantidad.";
  const result = economy.withdraw(senderJid, amount);
  return result.ok
    ? `🏦 Retiraste ${amount}. Saldo disponible: ${result.balance}; banco: ${result.bank}.`
    : "No tienes suficiente dinero en el banco.";
});
add("apostar", "Economía", ({ economy, senderJid, args }) => {
  const amount = parseAmount(args[0]);
  if (!amount) return "Uso: !apostar cantidad (máximo 1,000,000).";
  const won = randomInt(2) === 1;
  const result = economy.bet(senderJid, amount, won);
  if (!result.ok) return result.reason === "insufficient_funds" ? "No tienes suficiente saldo para apostar." : "Cantidad inválida.";
  return `${won ? "🎉 Ganaste" : "🎲 Perdiste"} ${amount} kiracoins. Saldo: ${result.balance}.`;
});
add("vender", "Economía", ({ economy, senderJid, args }) => {
  const count = args[1] ? parseAmount(args[1]) : 1;
  if (!count) return "Uso: !vender artículo [cantidad].";
  const result = economy.sell(senderJid, args[0]?.toLowerCase(), count);
  if (result.ok) return `✅ Vendiste tus artículos por ${result.reward} kiracoins. Saldo: ${result.balance}.`;
  return result.reason === "not_owned" ? "No tienes suficientes unidades de ese artículo." : "Artículo o cantidad inválidos.";
});
add("valor", "Economía", ({ economy, senderJid }) => {
  const inventory = economy.profile(senderJid).inventory;
  const value = inventory.reduce((sum, id) => sum + Math.floor((SHOP_ITEMS[id]?.price ?? 0) / 2), 0);
  return `💎 Tu inventario vale ${value.toLocaleString("es-ES")} kiracoins si vendes todo.`;
});
add("empleos", "Economía", () => `🧰 Encargos disponibles: jornal, caza, cultivo, cocina, exploración, reciclaje, construcción y encargo. Cada uno tiene su propio tiempo de espera.`);
for (const [command, [label, cooldown, minReward, maxReward]] of Object.entries(economyActivities)) {
  add(command, "Economía", ({ economy, senderJid }) => {
    const result = economy.activity(senderJid, command, cooldown, minReward, maxReward);
    return result.ok
      ? `💼 ${label}: ganaste ${result.reward} kiracoins. Saldo: ${result.balance}.`
      : `⏳ Vuelve a intentarlo en ${formatDuration(result.remaining)}.`;
  });
}
add("prestamo", "Economía", ({ economy, senderJid, args }) => {
  const amount = parseAmount(args[0]);
  if (!amount) return "Uso: !prestamo cantidad (máximo 5,000; solo un préstamo activo).";
  const result = economy.loan(senderJid, amount);
  if (!result.ok) return result.reason === "loan_exists" ? "Paga tu préstamo actual antes de pedir otro." : "Préstamo inválido; el máximo es 5,000.";
  return `🏦 Préstamo de ${amount} recibido. Debes ${result.loan} kiracoins.`;
});
add("pagarprestamo", "Economía", ({ economy, senderJid, args }) => {
  const amount = parseAmount(args[0]);
  if (!amount) return "Uso: !pagarprestamo cantidad.";
  const result = economy.repayLoan(senderJid, amount);
  if (result.ok) return `✅ Pagaste ${amount}. Deuda restante: ${result.loan}.`;
  if (result.reason === "no_loan") return "No tienes préstamos pendientes.";
  return "No puedes pagar esa cantidad: revisa tu saldo y tu deuda.";
});
add("coleccion", "Economía", ({ economy, senderJid }) => {
  const inventory = economy.profile(senderJid).inventory;
  if (!inventory.length) return "🎒 Tu colección está vacía; visita !tienda.";
  const counts = inventory.reduce((result, id) => {
    result[id] = (result[id] || 0) + 1;
    return result;
  }, {});
  return `🎒 *Colección*\n${Object.entries(counts).map(([id, count]) => `• ${SHOP_ITEMS[id]?.name ?? id} ×${count}`).join("\n")}`;
});
add("misiones", "Economía", () => `🗺️ *Misiones disponibles*\n• Reclama !daily y !weekly\n• Completa un encargo: !jornal, !cazar o !explorar\n• Consigue artículos con !comprar y revéndelos con !vender`);
add("logros", "Economía", ({ economy, senderJid }) => {
  const profile = economy.profile(senderJid);
  const achievements = [
    profile.balance >= 1_000 && "💰 Ahorrador: alcanza 1,000 kiracoins",
    profile.balance >= 10_000 && "🏆 Magnate: alcanza 10,000 kiracoins",
    profile.inventory.length >= 1 && "🎒 Coleccionista: consigue un artículo",
    profile.bank >= 1_000 && "🏦 Banquero: ahorra 1,000 en el banco",
  ].filter(Boolean);
  return achievements.length ? `🏅 *Logros*\n${achievements.join("\n")}` : "🏅 Aún no tienes logros; empieza con !daily o compra algo en !tienda.";
});

const gamePrompts = {
  trivia: ["¿Qué planeta es conocido como el planeta rojo?", ["Marte (respuesta)", "Venus", "Júpiter"]],
  adivina: ["Adivina un número del 1 al 10; aquí va uno secreto", ["3", "7", "9"]],
  mayormenor: ["El siguiente número será mayor o menor que 5", ["Mayor: 6", "Menor: 2"]],
  parimpar: ["¿Qué saldrá, par o impar?", ["Par: 8", "Impar: 5"]],
  ruleta: ["La ruleta eligió", ["Rojo 7", "Negro 12", "Verde 0"]],
  sorteo: ["Número ganador del sorteo", ["14", "28", "63"]],
  verdad: ["Pregunta de verdad", ["¿Qué habilidad te gustaría aprender este año?"]],
  reto: ["Reto amistoso", ["Di algo bueno de alguien del grupo."]],
  horoscopo: ["Tu horóscopo ficticio", ["Hoy es buen día para probar algo nuevo.", "Una pausa te ayudará a ordenar tus ideas."]],
  compatibilidad: ["Compatibilidad amistosa al azar", ["76%", "88%", "93%"]],
  elemento: ["Tu elemento fantástico", ["Agua", "Fuego", "Aire", "Tierra"]],
  animal: ["Tu animal simbólico", ["Zorro", "Delfín", "Búho", "Gato"]],
  color: ["Tu color del día", ["Azul", "Verde", "Violeta", "Naranja"]],
  superpoder: ["Tu superpoder imaginario", ["Teletransportarte", "Hablar con animales", "Detener el tiempo por 5 segundos"]],
  profesion: ["Profesión aleatoria para hoy", ["Explorador/a", "Chef", "Astrónomo/a", "Diseñador/a"]],
  destino: ["Destino de viaje al azar", ["Kioto", "Lima", "Reikiavik", "Marrakech"]],
  suertehoy: ["Tu suerte de hoy", ["Buena: 8/10", "Tranquila: 6/10", "Brillante: 9/10"]],
  frasealeatoria: ["Frase para pensar", ["Paso a paso también se llega lejos.", "La curiosidad abre caminos."]],
  adivinanza: ["Adivinanza: cuanto más quitas, más grande se vuelve. ¿Qué es?", ["Un agujero."]],
  acertijo: ["Acertijo: tiene agujas y no cose; tiene números y no cuenta. ¿Qué es?", ["Un reloj."]],
  capital: ["Pregunta: ¿cuál es la capital de Japón?", ["Tokio."]],
  quizmusica: ["Quiz de música: ¿cuántas cuerdas tiene normalmente una guitarra?", ["Seis."]],
  quizciencia: ["Quiz de ciencia: ¿qué gas absorben las plantas?", ["Dióxido de carbono."]],
  quizhistoria: ["Quiz de historia: ¿en qué continente surgió el antiguo Egipto?", ["África."]],
  quizcine: ["Quiz de cine: ¿cómo se llama el texto que aparece al final de una película?", ["Créditos."]],
  quizdeportes: ["Quiz de deportes: ¿cuántos jugadores por equipo hay en cancha en fútbol?", ["Once."]],
  quizanime: ["Quiz de anime: ¿cómo se llama el estilo japonés de animación?", ["Anime."]],
  quiztecnologia: ["Quiz de tecnología: ¿qué significan las siglas CPU?", ["Unidad central de procesamiento."]],
  quiznaturaleza: ["Quiz de naturaleza: ¿qué mamífero pone huevos?", ["El ornitorrinco."]],
  quizmatematicas: ["Quiz de matemáticas: ¿cuánto es 9 × 7?", ["63."]],
  quizidiomas: ["Quiz de idiomas: ¿qué idioma se habla principalmente en Brasil?", ["Portugués."]],
  quizcomida: ["Quiz de comida: ¿de qué grano se hace tradicionalmente el tofu?", ["Soja."]],
  quizespacio: ["Quiz del espacio: ¿cuál es la estrella más cercana a la Tierra?", ["El Sol."]],
  quizvideojuegos: ["Quiz de videojuegos: ¿qué dispositivo se usa para controlar un juego?", ["Un mando o teclado."]],
  quizliteratura: ["Quiz de literatura: ¿cómo se llama quien escribe un libro?", ["Autor/a."]],
  quizarte: ["Quiz de arte: ¿qué colores forman los primarios tradicionales de pintura?", ["Rojo, amarillo y azul."]],
  quizwhatsapp: ["Quiz de WhatsApp: ¿qué indica una marca de verificación en un mensaje?", ["Que se envió."]],
  quizgeografia: ["Quiz de geografía: ¿cuál es el océano más grande?", ["El Pacífico."]],
  quizmitologia: ["Quiz de mitología griega: ¿quién era el dios del mar?", ["Poseidón."]],
  elige: ["Elige una opción", ["Playa 🏖️", "Montaña 🏔️", "Ciudad 🌆"]],
};
for (const [name, [prompt, answers]] of Object.entries(gamePrompts)) {
  add(name, "Juegos", () => `🎮 ${prompt}\n${choose(answers)}`);
}

const textCommands = {
  mayusculas: (text) => text.toLocaleUpperCase("es"),
  minusculas: (text) => text.toLocaleLowerCase("es"),
  capitalizar: (text) => text.replace(/(^|\s)\p{L}/gu, (letter) => letter.toLocaleUpperCase("es")),
  invertir: (text) => [...text].reverse().join(""),
  contar: (text) => `Caracteres: ${[...text].length} · Palabras: ${text.trim().split(/\s+/).filter(Boolean).length}`,
  palabras: (text) => `Palabras: ${text.trim().split(/\s+/).filter(Boolean).length}`,
  caracteres: (text) => `Caracteres: ${[...text].length}`,
  sinvocales: (text) => text.replace(/[aeiouáéíóúü]/giu, ""),
  soloemoji: (text) => text.match(/\p{Extended_Pictographic}/gu)?.join("") || "No encontré emojis.",
  vocales: (text) => (text.match(/[aeiouáéíóúü]/giu) || []).length.toString(),
  consonantes: (text) => (text.match(/[bcdfghjklmnñpqrstvwxyz]/giu) || []).length.toString(),
  repetir: (_text, args) => {
    const count = Number(args.at(-1));
    if (!Number.isInteger(count) || count < 1 || count > 10) return "Uso: !repetir texto cantidad (1 a 10).";
    return Array(count).fill(args.slice(0, -1).join(" ")).join("\n").slice(0, 4_000);
  },
  titulo: (text) => text.toLocaleLowerCase("es").replace(/(^|\s)\p{L}/gu, (letter) => letter.toLocaleUpperCase("es")),
  tachado: (text) => `~${text}~`,
  monoespacio: (text) => `\`\`\`${text}\`\`\``,
  negrita: (text) => `*${text}*`,
  cursiva: (text) => `_${text}_`,
  codigo: (text) => `\`\`\`\n${text}\n\`\`\``,
  cita: (text) => text.split("\n").map((line) => `> ${line}`).join("\n"),
  lista: (text) => text.split(",").map((item) => `• ${item.trim()}`).join("\n"),
  numerar: (text) => text.split("\n").map((line, index) => `${index + 1}. ${line}`).join("\n"),
  limpiar: (text) => text.replace(/\s+/g, " ").trim(),
  sinespacios: (text) => text.replace(/\s/g, ""),
  abreviar: (text) => text.split(/\s+/).map((word) => word[0] || "").join(". ").toUpperCase(),
  rot13: (text) => text.replace(/[a-z]/gi, (letter) => String.fromCharCode(letter.charCodeAt(0) + (letter.toLowerCase() <= "m" ? 13 : -13))),
  hex: (text) => Buffer.from(text, "utf8").toString("hex"),
  binario: (text) => [...Buffer.from(text, "utf8")].map((byte) => byte.toString(2).padStart(8, "0")).join(" "),
  decimal: (text) => [...Buffer.from(text, "utf8")].join(" "),
  morse: (text) => {
    const table = { a: ".-", b: "-...", c: "-.-.", d: "-..", e: ".", f: "..-.", g: "--.", h: "....", i: "..", j: ".---", k: "-.-", l: ".-..", m: "--", n: "-.", o: "---", p: ".--.", q: "--.-", r: ".-.", s: "...", t: "-", u: "..-", v: "...-", w: ".--", x: "-..-", y: "-.--", z: "--..", " ": "/" };
    return [...text.toLowerCase()].map((char) => table[char] ?? char).join(" ");
  },
  sinacentos: (text) => text.normalize("NFD").replace(/\p{Diacritic}/gu, ""),
  separar: (text) => [...text].join(" · "),
  unir: (_text, args) => {
    if (args.length < 3) return "Uso: !unir separador palabra1 palabra2.";
    return args.slice(1).join(args[0]);
  },
  sustituir: (_text, args) => {
    if (args.length < 3) return "Uso: !sustituir texto palabra-antigua palabra-nueva.";
    const old = args.at(-2);
    const replacement = args.at(-1);
    return args.slice(0, -2).join(" ").split(old).join(replacement);
  },
  recortar: (text) => [...text].slice(0, 100).join(""),
  duplicar: (text) => `${text}\n${text}`.slice(0, 4_000),
};
for (const [name, transform] of Object.entries(textCommands)) {
  add(name, "Texto y utilidades", ({ args }) => {
    const text = args.join(" ");
    if (!text) return `Escribe el texto después de !${name}.`;
    return transform(text, args);
  });
}

const searchSites = {
  buscar: ["DuckDuckGo", "https://duckduckgo.com/?q="],
  buscarimagen: ["imágenes", "https://www.google.com/search?tbm=isch&q="],
  buscarvideo: ["videos", "https://www.youtube.com/results?search_query="],
  buscarlibro: ["libros", "https://www.google.com/search?tbm=bks&q="],
  buscarreceta: ["recetas", "https://www.google.com/search?q="],
  buscarcancion: ["música", "https://www.youtube.com/results?search_query="],
  buscarmapa: ["mapa", "https://www.google.com/maps/search/"],
  buscarcodigo: ["código público", "https://github.com/search?q="],
  buscarpelicula: ["películas", "https://www.google.com/search?q="],
  buscarlugar: ["lugares", "https://www.google.com/maps/search/"],
  buscarjuego: ["videojuegos", "https://www.google.com/search?q="],
  buscararticulo: ["artículos", "https://scholar.google.com/scholar?q="],
  buscarnoticias: ["noticias", "https://news.google.com/search?q="],
  buscarforo: ["foros", "https://www.google.com/search?q="],
  buscarayuda: ["ayuda", "https://www.google.com/search?q="],
  buscarpalabra: ["palabras", "https://www.google.com/search?q="],
};
for (const [name, [label, baseUrl]] of Object.entries(searchSites)) {
  add(name, "Búsqueda", ({ args }) => {
    const query = requireText(args, `!${name} término de búsqueda`);
    return `🔎 Buscar ${label}: ${baseUrl}${encodeURIComponent(query)}`;
  });
}
add("wiki", "Búsqueda", async ({ args }) => {
  const query = requireText(args, "!wiki tema");
  const url = new URL("https://es.wikipedia.org/w/api.php");
  url.search = new URLSearchParams({ action: "query", generator: "search", gsrsearch: query, gsrlimit: "1", prop: "extracts", exintro: "1", explaintext: "1", exchars: "1200", format: "json" }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new Error("La búsqueda en Wikipedia no está disponible ahora.");
  const pages = Object.values((await response.json()).query?.pages ?? {});
  if (!pages.length) return "No encontré resultados en Wikipedia.";
  const page = pages[0];
  return `📚 *${page.title}*\n${(page.extract || "Sin resumen disponible.").slice(0, 1_200)}\nhttps://es.wikipedia.org/?curid=${page.pageid}`;
});
add("definir", "Búsqueda", async ({ args }) => {
  const word = requireText(args, "!definir palabra");
  const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/es/${encodeURIComponent(word)}`, {
    signal: AbortSignal.timeout(8_000),
  });
  if (response.status === 404) return `No encontré una definición para “${word}”.`;
  if (!response.ok) throw new Error("El diccionario no está disponible ahora.");
  const entry = (await response.json())[0];
  const definition = entry?.meanings?.[0]?.definitions?.[0]?.definition;
  return definition ? `📖 *${entry.word}*: ${definition}` : "No encontré una definición clara.";
});
add("clima", "Búsqueda", async ({ args }) => {
  const city = requireText(args, "!clima ciudad");
  const geocodeUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
  geocodeUrl.search = new URLSearchParams({ name: city, count: "1", language: "es", format: "json" }).toString();
  const locationResponse = await fetch(geocodeUrl, { signal: AbortSignal.timeout(8_000) });
  if (!locationResponse.ok) throw new Error("No se pudo consultar el servicio del clima.");
  const location = (await locationResponse.json()).results?.[0];
  if (!location) return `No encontré la ciudad “${city}”.`;
  const weatherUrl = new URL("https://api.open-meteo.com/v1/forecast");
  weatherUrl.search = new URLSearchParams({ latitude: location.latitude, longitude: location.longitude, current: "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m" }).toString();
  const weatherResponse = await fetch(weatherUrl, { signal: AbortSignal.timeout(8_000) });
  if (!weatherResponse.ok) throw new Error("No se pudo consultar el clima.");
  const current = (await weatherResponse.json()).current;
  return `🌤️ *${location.name}*: ${current.temperature_2m}°C (sensación ${current.apparent_temperature}°C), humedad ${current.relative_humidity_2m}%, viento ${current.wind_speed_10m} km/h.`;
});
add("descargarmedia", "Búsqueda y multimedia", async ({ sock, message }) => {
  const content = message.message ?? {};
  const quoted = content.extendedTextMessage?.contextInfo?.quotedMessage ?? {};
  const image = content.imageMessage ?? quoted.imageMessage;
  if (!image) throw new UserCommandError("Adjunta o responde a una imagen y escribe !descargarmedia. Solo procesa imágenes de WhatsApp.");
  if (Number(image.fileLength) > 10 * 1024 * 1024) throw new UserCommandError("La imagen supera el límite de 10 MB.");
  const stream = await downloadContentFromMessage(image, "image");
  const chunks = [];
  let total = 0;
  for await (const chunk of stream) {
    total += chunk.length;
    if (total > 10 * 1024 * 1024) throw new UserCommandError("La imagen supera el límite de 10 MB.");
    chunks.push(chunk);
  }
  if (!total) throw new UserCommandError("No se pudo descargar la imagen.");
  await sock.sendMessage(groupJid(message), { image: Buffer.concat(chunks), caption: "📥 Imagen descargada desde el mensaje de WhatsApp." }, { quoted: message });
  return "✅ Imagen reenviada.";
});

const contentBanks = {
  chiste: ["¿Qué hace una abeja en el gimnasio? ¡Zum-ba!", "¿Cuál es el colmo de un jardinero? Que siempre lo dejen plantado."],
  dato: ["Los pulpos tienen tres corazones.", "La luz del Sol tarda unos ocho minutos en llegar a la Tierra."],
  frase: ["La práctica constante vence al impulso ocasional.", "Cada paso pequeño también cuenta."],
  poema: ["Luna serena, noche tranquila,\nun sueño nuevo cruza la orilla."],
  rima: ["Gato en el tejado,\nsueño bien guardado."],
  cuento: ["Una luciérnaga temía a la oscuridad. Una noche descubrió que era precisamente allí donde más brillaba."],
  motivacion: ["No necesitas hacerlo perfecto; empieza y mejora en el camino."],
  consejo: ["Divide lo grande en pasos pequeños y celebra cada avance."],
  receta: ["Tostadas rápidas: pan, tomate, aceite y una pizca de sal. Tuesta el pan y añade los ingredientes."],
  meme: ["Yo: hoy dormiré temprano. También yo a las 2 a. m.: ¿y si reorganizo toda mi vida?"],
  piropo: ["Tienes una energía que hace más bonito cualquier lugar."],
  refran: ["Despacio se llega lejos."],
  curiosidad: ["Las nutrias marinas suelen tomarse de las patas mientras descansan para no separarse."],
  mascota: ["Idea de nombre para mascota: Chispa."],
  nombre: ["Nombre creativo del día: Luma."],
  apodo: ["Apodo amistoso del día: Estrellita."],
  tarjeta: ["╭────────────╮\n  ¡Un saludo especial!\n╰────────────╯"],
  cumpleanos: ["🎂 ¡Que tengas un cumpleaños lleno de buenos momentos!"],
  despedida: ["¡Hasta luego! Que tengas un día bonito."],
  saludo: ["¡Hola! Espero que hoy te pase algo bueno."],
  felicitacion: ["🎉 ¡Felicidades! Disfruta mucho tu logro."],
  fraseamor: ["El cariño también vive en los detalles cotidianos."],
  fraseamistad: ["La amistad hace más ligeros los días difíciles."],
  fraseestudio: ["Una página hoy es más que cero páginas mañana."],
  frasegym: ["Entrena a tu ritmo; la constancia importa más que la prisa."],
  fraseprogramador: ["Si funciona y está probado, ya es un buen comienzo."],
  fraseotaku: ["Tu próxima aventura empieza al darle play."],
  frasepositiva: ["Hoy puede ser un buen día para volver a intentarlo."],
  microcuento: ["El mapa terminaba en un punto. Al llegar, encontró una puerta con un letrero: «Ahora dibuja el resto»."],
  adivinanza2: ["Tengo ciudades pero no casas, ríos pero no agua. ¿Qué soy? Un mapa."],
  resumen: null,
  oraculo: ["Sí, sigue adelante.", "Quizá; reúne más información.", "No por ahora: vuelve a intentarlo después."],
};
for (const [name, entries] of Object.entries(contentBanks)) {
  add(name, "Contenido y entretenimiento", ({ args }) => {
    if (name === "resumen") {
      const text = requireText(args, "!resumen texto");
      const sentences = text.match(/[^.!?]+[.!?]?/g) ?? [text];
      return `📝 ${sentences.slice(0, 2).join("").trim().slice(0, 600)}`;
    }
    return choose(entries);
  });
}

export const EXTRA_COMMANDS = Object.freeze(Object.fromEntries(commandEntries));
export const EXTRA_COMMAND_NAMES = Object.freeze([...commandEntries.keys()]);
export const EXTRA_COMMAND_COUNT = EXTRA_COMMAND_NAMES.length;
export const CORE_COMMAND_NAMES = Object.freeze([
  "menu", "ping", "saldo", "perfil", "daily", "weekly", "trabajar", "pescar", "minar",
  "transferir", "tienda", "comprar", "inventario", "top", "moneda", "dado", "rps",
  "suerte", "8ball", "hora", "uptime", "sticker",
]);
export const TOTAL_COMMAND_COUNT = CORE_COMMAND_NAMES.length + EXTRA_COMMAND_COUNT;

export async function executeExtraCommand(name, context) {
  const entry = commandEntries.get(name);
  if (!entry) return undefined;
  return entry.execute(context);
}
