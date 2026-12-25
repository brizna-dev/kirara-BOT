import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { convertToWebp } from "../src/stickers.js";

test("sticker encoder pipes image data to ffmpeg and returns WebP output", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "kirara-sticker-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const fakeFfmpeg = join(dir, "ffmpeg");
  writeFileSync(fakeFfmpeg, `#!/usr/bin/env node
  if (!process.argv.includes("-vf") || !process.argv.includes("libwebp")) process.exit(2);
process.stdin.pipe(process.stdout);
`);
  chmodSync(fakeFfmpeg, 0o700);
  const previous = process.env.FFMPEG_PATH;
  process.env.FFMPEG_PATH = fakeFfmpeg;
  t.after(() => {
    if (previous === undefined) delete process.env.FFMPEG_PATH;
    else process.env.FFMPEG_PATH = previous;
  });

  const source = Buffer.from("sample-image-data");
  assert.deepEqual(await convertToWebp(source), source);
});

test("sticker encoder reports missing ffmpeg clearly", async (t) => {
  const previous = process.env.FFMPEG_PATH;
  process.env.FFMPEG_PATH = "/definitely/missing/ffmpeg";
  t.after(() => {
    if (previous === undefined) delete process.env.FFMPEG_PATH;
    else process.env.FFMPEG_PATH = previous;
  });

  await assert.rejects(convertToWebp(Buffer.from("image")), /No se pudo iniciar ffmpeg/);
});
