# kirara-BOT

Bot en español para WhatsApp con economía persistente, minijuegos y comandos de utilidad. Requiere Node.js 20 o superior.

> La conexión personal por código usa Baileys, una integración no oficial con WhatsApp Web. Puede dejar de funcionar o causar restricciones en la cuenta. No compartas el código de emparejamiento ni la carpeta `auth_info_baileys`.

## Iniciar y emparejar

1. Instala Node.js 20+.
2. Desde esta carpeta ejecuta `npm ci` (o `npm install` si no tienes `package-lock.json`) y luego `npm start`.
3. Escribe tu número con código de país, solo dígitos (por ejemplo, `5215512345678`).
4. En WhatsApp abre **Dispositivos vinculados → Vincular dispositivo → Vincular con número de teléfono** e introduce el código que aparece en la terminal.
5. Escribe `!menu` en el chat para ver los comandos.

La sesión queda guardada en `auth_info_baileys/`; el saldo y el inventario se guardan en `data/economy.json`. Haz una copia de seguridad privada si necesitas conservarlos.

## Hosting en Google Cloud

Para este bot usa una VM de **Compute Engine**, no Cloud Run: necesita mantener una conexión de WhatsApp abierta y conservar la sesión en disco. La capa gratuita de Google Cloud puede incluir una VM `e2-micro` en regiones elegibles de EE. UU. y cuotas de disco/tráfico limitadas. La elegibilidad, regiones y condiciones pueden cambiar; revisa [los límites de Free Tier](https://cloud.google.com/free/docs/free-cloud-features) antes de crear recursos. Google puede pedir una cuenta de facturación y un método de pago; vigila el presupuesto y las cuotas para evitar cargos.

1. En [Google Cloud Console](https://console.cloud.google.com/), crea un proyecto y habilita la facturación.
2. Crea una VM Ubuntu `e2-micro` en una región que aparezca como elegible para la capa gratuita. Usa disco persistente estándar dentro de la cuota gratuita.
3. Conéctate por SSH, instala Node.js 20+ y FFmpeg (`sudo apt update && sudo apt install -y ffmpeg`), sube el proyecto a `/opt/kirara-BOT` y ejecuta `npm ci`.
4. Empareja la cuenta desde la consola SSH con `npm start`. Al terminar, configura el servicio para iniciar el bot al reiniciar:

```sh
sudo useradd --system --create-home --home-dir /opt/kirara-BOT kirara
sudo chown -R kirara:kirara /opt/kirara-BOT
sudo cp deploy/kirara-bot.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now kirara-bot
sudo journalctl -u kirara-bot -f
```

La unidad busca `node` en el `PATH` del sistema. La sesión y la economía deben permanecer en el disco persistente de la VM; nunca las subas a un repositorio público. Free Tier no garantiza disponibilidad ni cero cargos: comprueba las condiciones de tu cuenta y región.

## Banner

`!menu` envía el banner de kirara-BOT junto con el menú. Para regenerarlo desde el diseño incluido, ejecuta `npm run banner`.

## Comandos

- **Economía:** `!saldo`, `!perfil`, `!daily` (cada 24 h), `!weekly` (cada 7 días), `!trabajar` (cada minuto), `!pescar` (cada 5 min), `!minar` (cada 10 min).
- **Tienda:** `!transferir @persona cantidad`, `!tienda`, `!comprar cafe|pizza|espada`, `!inventario`, `!top`.
- **Juegos y utilidades:** `!moneda`, `!dado`, `!rps piedra|papel|tijera`, `!8ball pregunta`, `!suerte`, `!sticker` (envía una imagen con el comando en el texto o responde a una imagen con el comando), `!ping`, `!hora`, `!uptime`, `!menu`.

El creador de stickers necesita FFmpeg instalado en el sistema y convierte imágenes de hasta 10 MB a stickers WebP estáticos de 512 × 512. No convierte videos ni GIF animados.

El prefijo predeterminado es `!`; se puede cambiar con la variable de entorno `BOT_PREFIX`.

## Pruebas

Ejecuta `npm test`.
