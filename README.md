<div align="center">
  <img src="assets/kirara-banner.png" alt="kirara-BOT — economía, juegos y WhatsApp" width="100%">
  <br>
  <img src="https://img.shields.io/badge/WhatsApp-Baileys-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="WhatsApp">
  <img src="https://img.shields.io/badge/Node.js-20%2B-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js 20 o superior">
  <img src="https://img.shields.io/badge/Idioma-Espa%C3%B1ol-9B59B6?style=for-the-badge" alt="En español">
  <h1>🌸 kirara-BOT</h1>
  <p>Tu compañera de WhatsApp para ganar kiracoins, jugar y crear stickers.</p>
  <p><code>!menu</code> para ver los comandos · <code>!sticker</code> para convertir una imagen</p>
</div>

> [!WARNING]
> Se conecta a una cuenta personal usando Baileys, una integración no oficial con WhatsApp Web. Puede dejar de funcionar o hacer que WhatsApp restrinja la cuenta. Nunca publiques ni compartas el código de emparejamiento o la carpeta `auth_info_baileys`.

## ✨ Lo que puede hacer

| 💰 Economía | 🎮 Diversión | 🛠️ Utilidades |
|---|---|---|
| Recompensas, trabajos y transferencias | Moneda, dado y piedra-papel-tijera | Perfil, hora y tiempo activo |
| Pesca, minería y tienda | Bola mágica y número de la suerte | Menú con banner |
| Inventario y tabla de posiciones | Stickers desde tus imágenes | Datos guardados localmente |

## 🚀 Inicio rápido

**Necesitas Node.js 20 o superior y FFmpeg** (para crear stickers).

```bash
npm ci
npm start
```

1. Escribe tu número con código de país, solo dígitos (por ejemplo, `5215512345678`).
2. En WhatsApp, abre **Dispositivos vinculados → Vincular dispositivo → Vincular con número de teléfono**.
3. Ingresa el código que muestra la terminal y envía `!menu` al bot.

La sesión se guarda en `auth_info_baileys/`; el saldo y el inventario, en `data/economy.json`. Haz copias privadas si quieres conservarlos.

## 📱 Instalar en Termux

Instala Termux desde F-Droid o desde sus [versiones oficiales en GitHub](https://github.com/termux/termux-app/releases); evita la versión desactualizada de Google Play. Abre Termux y ejecuta:

```bash
pkg update && pkg upgrade
pkg install git nodejs-lts ffmpeg
git clone https://github.com/brizna-dev/kirara-BOT.git
cd kirara-BOT
npm ci
npm start
```

Comprueba que `node --version` muestre Node.js 20 o superior. Sigue las instrucciones de emparejamiento de arriba. `npm start` mantiene el bot en primer plano: deja Termux abierto mientras lo uses. La sesión y los datos quedan en el directorio del proyecto; no los compartas.

## 🎨 Crear stickers

- Envía una imagen con `!sticker` como texto del mensaje, **o**
- responde a una imagen con `!sticker`.

Convierte imágenes estáticas de hasta 10 MB a WebP de 512 × 512. No convierte videos ni GIF animados. Necesita FFmpeg; en Ubuntu: `sudo apt update && sudo apt install -y ffmpeg`.

## 📜 Comandos

| Categoría | Comandos |
|---|---|
| Economía | `!saldo` · `!perfil` · `!daily` · `!weekly` · `!trabajar` · `!pescar` · `!minar` |
| Tienda | `!transferir @persona cantidad` · `!tienda` · `!comprar cafe\|pizza\|espada` · `!inventario` · `!top` |
| Juegos | `!moneda` · `!dado` · `!rps piedra\|papel\|tijera` · `!8ball pregunta` · `!suerte` |
| Utilidades | `!sticker` · `!ping` · `!hora` · `!uptime` · `!menu` |

Los límites ayudan a mantener la economía equilibrada: `!daily` cada 24 h, `!weekly` cada 7 días, `!trabajar` cada minuto, `!pescar` cada 5 min y `!minar` cada 10 min.

## ☁️ Hosting en Google Cloud

Usa una VM de **Compute Engine**, no Cloud Run: el bot necesita una conexión persistente y disco para la sesión. La capa gratuita puede cubrir una VM `e2-micro` en algunas regiones de EE. UU., con cuotas limitadas. Revisa los [límites de Google Cloud Free Tier](https://cloud.google.com/free/docs/free-cloud-features): la disponibilidad y las condiciones cambian, y Google puede requerir facturación y método de pago.

1. Crea un proyecto en [Google Cloud Console](https://console.cloud.google.com/) y habilita la facturación.
2. Crea una VM Ubuntu `e2-micro` en una región elegible y usa disco persistente dentro de la cuota gratuita.
3. Conéctate por SSH, instala Node.js 20+ y FFmpeg, sube el proyecto a `/opt/kirara-BOT` y ejecuta `npm ci`.
4. Empareja la cuenta desde la consola SSH con `npm start`; después instala el servicio de inicio automático:

```bash
sudo useradd --system --create-home --home-dir /opt/kirara-BOT kirara
sudo chown -R kirara:kirara /opt/kirara-BOT
sudo cp deploy/kirara-bot.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now kirara-bot
sudo journalctl -u kirara-bot -f
```

El servicio busca Node.js en el `PATH` del sistema. Mantén `auth_info_baileys/` y `data/` en el disco persistente. Free Tier no garantiza disponibilidad ni cero cargos: comprueba las condiciones de tu cuenta y región.

## 🧪 Pruebas y configuración

```bash
npm test
```

El prefijo predeterminado es `!`; puedes cambiarlo con la variable de entorno `BOT_PREFIX`. Para regenerar el banner ejecuta `npm run banner`.
