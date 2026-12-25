import { spawn } from "node:child_process";
import { downloadContentFromMessage } from "@whiskeysockets/baileys";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export async function createSticker(imageMessage) {
  const declaredSize = Number(imageMessage.fileLength);
  if (Number.isFinite(declaredSize) && declaredSize > MAX_IMAGE_BYTES) {
    throw new Error("La imagen supera el límite de 10 MB.");
  }

  const stream = await downloadContentFromMessage(imageMessage, "image");
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of stream) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_IMAGE_BYTES) {
      throw new Error("La imagen supera el límite de 10 MB.");
    }
    chunks.push(chunk);
  }
  if (totalBytes === 0) throw new Error("No se pudo descargar la imagen.");

  return convertToWebp(Buffer.concat(chunks));
}

export function convertToWebp(image) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.FFMPEG_PATH || "ffmpeg", [
      "-hide_banner",
      "-loglevel", "error",
      "-i", "pipe:0",
      "-vf", "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black@0,format=yuva420p",
      "-frames:v", "1",
      "-an",
      "-c:v", "libwebp",
      "-quality", "80",
      "-compression_level", "6",
      "-f", "webp",
      "pipe:1",
    ]);

    const output = [];
    let errorOutput = "";
    child.stdout.on("data", (chunk) => output.push(chunk));
    child.stderr.on("data", (chunk) => {
      errorOutput = `${errorOutput}${chunk}`.slice(-4_000);
    });
    child.once("error", (error) => {
      reject(new Error(`No se pudo iniciar ffmpeg: ${error.message}`));
    });
    child.once("close", (code) => {
      if (code !== 0 || output.length === 0) {
        reject(new Error(`ffmpeg no pudo convertir la imagen${errorOutput ? `: ${errorOutput.trim()}` : "."}`));
        return;
      }
      resolve(Buffer.concat(output));
    });
    child.stdin.once("error", (error) => {
      if (error.code !== "EPIPE") reject(error);
    });
    child.stdin.end(image);
  });
}
