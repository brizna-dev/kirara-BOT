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

## 🚀 Instalación

> [!IMPORTANT]
> Necesitas **Node.js 20 o superior**, npm y **FFmpeg** (para crear stickers). Los repositorios de algunas versiones pueden ofrecer una versión antigua de Node.js: comprueba la versión e instala una compatible desde [nodejs.org](https://nodejs.org/en/download) si hace falta.

### 🐧 Elige tu distribución

Los logos enlazados en esta guía identifican la familia de distribución. Para derivadas (por ejemplo, Linux Mint usa los pasos de Ubuntu; Manjaro, los de Arch), utiliza el bloque de su distribución base.

<p align="center">
  <img src="https://img.shields.io/badge/Ubuntu-E95420?style=for-the-badge&logo=ubuntu&logoColor=white" alt="Ubuntu">
  <img src="https://img.shields.io/badge/Debian-A81D33?style=for-the-badge&logo=debian&logoColor=white" alt="Debian">
  <img src="https://img.shields.io/badge/Fedora-51A2DA?style=for-the-badge&logo=fedora&logoColor=white" alt="Fedora">
  <img src="https://img.shields.io/badge/Arch%20Linux-1793D1?style=for-the-badge&logo=archlinux&logoColor=white" alt="Arch Linux">
  <img src="https://img.shields.io/badge/openSUSE-73BA25?style=for-the-badge&logo=opensuse&logoColor=white" alt="openSUSE">
  <img src="https://img.shields.io/badge/Alpine-0D597F?style=for-the-badge&logo=alpinelinux&logoColor=white" alt="Alpine Linux">
  <img src="https://img.shields.io/badge/Gentoo-54487A?style=for-the-badge&logo=gentoo&logoColor=white" alt="Gentoo">
  <img src="https://img.shields.io/badge/NixOS-5277C3?style=for-the-badge&logo=nixos&logoColor=white" alt="NixOS">
  <img src="https://img.shields.io/badge/Void%20Linux-478061?style=for-the-badge&logo=voidlinux&logoColor=white" alt="Void Linux">
</p>

#### 🟠 Debian, Ubuntu y derivadas

Incluye Linux Mint, Pop!_OS y elementary OS.

```bash
sudo apt update
sudo apt install -y git nodejs npm ffmpeg
```

#### 🔵 Fedora

```bash
sudo dnf install -y git nodejs npm ffmpeg
```

#### 🔴 RHEL, Rocky Linux y AlmaLinux

```bash
sudo dnf install -y git nodejs npm
```

En estas distribuciones, FFmpeg puede requerir habilitar repositorios adicionales; sigue la [guía de RPM Fusion](https://rpmfusion.org/Configuration) para tu versión antes de instalarlo con `sudo dnf install ffmpeg`.

#### 🔷 Arch Linux y derivadas

Incluye Manjaro y EndeavourOS.

```bash
sudo pacman -Syu --needed git nodejs npm ffmpeg
```

#### 🦎 openSUSE

```bash
sudo zypper refresh
sudo zypper install -y git nodejs npm ffmpeg
```

#### 🏔️ Alpine Linux

Ejecuta como `root` o antepone `sudo` si está configurado.

```bash
apk update
apk add git nodejs npm ffmpeg
```

#### 🟣 Gentoo

```bash
sudo emerge --ask dev-vcs/git net-libs/nodejs media-video/ffmpeg
```

#### ❄️ NixOS

Abre un entorno temporal con las herramientas necesarias y ejecuta los pasos comunes desde esa misma terminal:

```bash
nix-shell -p git nodejs ffmpeg
```

#### ⚫ Void Linux

```bash
sudo xbps-install -S git nodejs npm ffmpeg
```

#### 📱 Android con Termux

Instala Termux desde [F-Droid](https://f-droid.org/packages/com.termux/) o sus [versiones oficiales en GitHub](https://github.com/termux/termux-app/releases); evita la versión desactualizada de Google Play.

<p align="center">
  <img src="https://img.shields.io/badge/Termux-000000?style=for-the-badge&logo=android&logoColor=white" alt="Termux">
</p>

```bash
pkg update && pkg upgrade
pkg install -y git nodejs-lts ffmpeg
```

### ⚙️ Pasos comunes: descargar, configurar y arrancar

1. Comprueba los requisitos. `node --version` debe mostrar `v20` o superior:

   ```bash
   node --version
   npm --version
   ffmpeg -version
   ```

2. Descarga el bot e instala sus dependencias:

   ```bash
   git clone https://github.com/brizna-dev/kirara-BOT.git
   cd kirara-BOT
   npm ci
   ```

3. Inicia el bot:

   ```bash
   npm start
   ```

4. Cuando la terminal solicite el número, escríbelo con código de país y solo dígitos (por ejemplo, `5215512345678`).
5. En WhatsApp, abre **Dispositivos vinculados → Vincular dispositivo → Vincular con número de teléfono**.
6. Ingresa el código que muestra la terminal y envía `!menu` al bot.

En Termux, `npm start` mantiene el bot en primer plano: deja la aplicación abierta mientras lo uses. En cualquier sistema, la sesión se guarda en `auth_info_baileys/` y el saldo e inventario en `data/economy.json`. No compartas estos archivos ni el código de emparejamiento; guarda copias privadas si quieres conservarlos.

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

Hay **167 comandos nuevos y distintos**, además de los 22 comandos funcionales originales: **189 en total** (los alias `!ayuda` y `!balance` no se cuentan). `!menu` envía el catálogo completo agrupado por categoría.

| Categoría | Comandos nuevos |
|---|---|
| Administración de grupos (20) | `!grupo` · `!miembros` · `!administradores` · `!reglas` · `!enlace` · `!renovarlink` · `!expulsar` · `!agregar` · `!promover` · `!degradar` · `!silenciar` · `!desilenciar` · `!cerrargrupo` · `!abrirgrupo` · `!cambiartema` · `!cambiardescripcion` · `!borrarmsg` · `!etiquetar` · `!todos` · `!ocultartag` |
| Economía (20) | `!banco` · `!depositar` · `!retirar` · `!apostar` · `!vender` · `!valor` · `!empleos` · `!jornal` · `!cazar` · `!cultivar` · `!cocinar` · `!explorar` · `!reciclar` · `!construir` · `!cobrar` · `!prestamo` · `!pagarprestamo` · `!coleccion` · `!misiones` · `!logros` |
| Juegos (40) | `!trivia` · `!adivina` · `!mayormenor` · `!parimpar` · `!ruleta` · `!sorteo` · `!verdad` · `!reto` · `!horoscopo` · `!compatibilidad` · `!elemento` · `!animal` · `!color` · `!superpoder` · `!profesion` · `!destino` · `!suertehoy` · `!frasealeatoria` · `!adivinanza` · `!acertijo` · `!capital` · `!quizmusica` · `!quizciencia` · `!quizhistoria` · `!quizcine` · `!quizdeportes` · `!quizanime` · `!quiztecnologia` · `!quiznaturaleza` · `!quizmatematicas` · `!quizidiomas` · `!quizcomida` · `!quizespacio` · `!quizvideojuegos` · `!quizliteratura` · `!quizarte` · `!quizwhatsapp` · `!quizgeografia` · `!quizmitologia` · `!elige` |
| Texto y utilidades (35) | `!mayusculas` · `!minusculas` · `!capitalizar` · `!invertir` · `!contar` · `!palabras` · `!caracteres` · `!sinvocales` · `!soloemoji` · `!vocales` · `!consonantes` · `!repetir` · `!titulo` · `!tachado` · `!monoespacio` · `!negrita` · `!cursiva` · `!codigo` · `!cita` · `!lista` · `!numerar` · `!limpiar` · `!sinespacios` · `!abreviar` · `!rot13` · `!hex` · `!binario` · `!decimal` · `!morse` · `!sinacentos` · `!separar` · `!unir` · `!sustituir` · `!recortar` · `!duplicar` |
| Búsqueda (19) | `!buscar` · `!buscarimagen` · `!buscarvideo` · `!buscarlibro` · `!buscarreceta` · `!buscarcancion` · `!buscarmapa` · `!buscarcodigo` · `!buscarpelicula` · `!buscarlugar` · `!buscarjuego` · `!buscararticulo` · `!buscarnoticias` · `!buscarforo` · `!buscarayuda` · `!buscarpalabra` · `!wiki` · `!definir` · `!clima` |
| Búsqueda y multimedia (1) | `!descargarmedia` |
| Contenido y entretenimiento (32) | `!chiste` · `!dato` · `!frase` · `!poema` · `!rima` · `!cuento` · `!motivacion` · `!consejo` · `!receta` · `!meme` · `!piropo` · `!refran` · `!curiosidad` · `!mascota` · `!nombre` · `!apodo` · `!tarjeta` · `!cumpleanos` · `!despedida` · `!saludo` · `!felicitacion` · `!fraseamor` · `!fraseamistad` · `!fraseestudio` · `!frasegym` · `!fraseprogramador` · `!fraseotaku` · `!frasepositiva` · `!microcuento` · `!adivinanza2` · `!resumen` · `!oraculo` |

Los comandos para cambiar ajustes, agregar o quitar integrantes y moderar mensajes requieren que quien los use sea administrador y que el bot también tenga permisos de administrador. `!descargarmedia` solo reenvía una imagen adjunta o citada en WhatsApp, con un límite de 10 MB; no descarga contenido desde plataformas externas. `!buscar*` abre búsquedas en servicios públicos; `!wiki`, `!definir` y `!clima` consultan sus respectivos servicios públicos.

Límites de economía: `!daily` cada 24 h, `!weekly` cada 7 días, `!trabajar` cada minuto, `!pescar` cada 5 min y `!minar` cada 10 min. Los encargos nuevos tienen tiempos de espera propios; `!apostar` arriesga la cantidad elegida, y los préstamos deben pagarse con `!pagarprestamo`.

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
