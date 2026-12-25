import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const width = 960;
const height = 360;
const pixels = Buffer.alloc(width * height * 4);

for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const glow = Math.max(0, 1 - Math.hypot((x - 470) / 700, (y - 145) / 390));
    const offset = (y * width + x) * 4;
    pixels[offset] = Math.round(33 + (111 * x / width) + glow * 54);
    pixels[offset + 1] = Math.round(20 + (30 * y / height) + glow * 10);
    pixels[offset + 2] = Math.round(71 + (102 * x / width) + glow * 42);
    pixels[offset + 3] = 255;
  }
}

function dot(x, y, color, size = 1) {
  for (let dy = -size; dy <= size; dy++) {
    for (let dx = -size; dx <= size; dx++) {
      if (dx * dx + dy * dy > size * size) continue;
      const px = x + dx;
      const py = y + dy;
      if (px < 0 || px >= width || py < 0 || py >= height) continue;
      const offset = (py * width + px) * 4;
      pixels.set(color, offset);
    }
  }
}

function sparkle(x, y, radius, color) {
  for (let i = -radius; i <= radius; i++) {
    dot(x + i, y, color, Math.max(1, Math.floor(radius / 5)));
    dot(x, y + i, color, Math.max(1, Math.floor(radius / 5)));
  }
  dot(x, y, color, Math.max(1, Math.floor(radius / 3)));
}

const font = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
};

function drawText(text, y, scale, color) {
  const charWidth = 5 * scale;
  const gap = scale;
  const totalWidth = text.length * (charWidth + gap) - gap;
  let x = Math.floor((width - totalWidth) / 2);
  for (const character of text) {
    const glyph = font[character];
    if (glyph) {
      glyph.forEach((row, rowIndex) => {
        [...row].forEach((pixel, columnIndex) => {
          if (pixel === "1") {
            for (let dy = 0; dy < scale; dy++) {
              for (let dx = 0; dx < scale; dx++) {
                dot(x + columnIndex * scale + dx, y + rowIndex * scale + dy, color);
              }
            }
          }
        });
      });
    }
    x += charWidth + gap;
  }
}

const white = [255, 242, 255, 255];
const pale = [255, 203, 236, 255];
for (const [x, y, radius] of [
  [112, 78, 13], [220, 265, 8], [812, 68, 11], [870, 240, 15],
  [704, 294, 7], [74, 194, 6], [329, 73, 5], [631, 62, 6],
]) sparkle(x, y, radius, pale);

drawText("KIRARA-BOT", 108, 9, [44, 18, 60, 255]);
drawText("KIRARA-BOT", 101, 9, white);
drawText("WHATSAPP BOT", 194, 4, pale);
drawText("ECONOMIA Y JUEGOS", 242, 4, pale);

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let value = n;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crcInput = Buffer.concat([name, data]);
  let crc = 0xffffffff;
  for (const byte of crcInput) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([length, crcInput, checksum]);
}

const scanlines = Buffer.alloc(height * (width * 4 + 1));
for (let y = 0; y < height; y++) {
  const row = y * (width * 4 + 1);
  scanlines[row] = 0;
  pixels.copy(scanlines, row + 1, y * width * 4, (y + 1) * width * 4);
}
const header = Buffer.alloc(13);
header.writeUInt32BE(width, 0);
header.writeUInt32BE(height, 4);
header[8] = 8;
header[9] = 6;

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", header),
  chunk("IDAT", deflateSync(scanlines)),
  chunk("IEND", Buffer.alloc(0)),
]);
const output = join(root, "assets/kirara-banner.png");
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, png);
console.log(`Created ${output}`);
