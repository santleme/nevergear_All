// Write a y4m video (C420jpeg) from the BGR fixture frames, for Chromium's fake webcam in e2e.
import { gunzipSync } from 'node:zlib';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const W = 640, H = 480, fb = W * H * 3;
const bgr = gunzipSync(readFileSync(path.join(root, 'tests/fixtures/frames.bin.gz')));
const n = bgr.length / fb;
const cw = W / 2, ch = H / 2;
const frameBytes = W * H + 2 * cw * ch;
const out = Buffer.alloc(Buffer.byteLength(`YUV4MPEG2 W${W} H${H} F30:1 Ip A1:1 C420jpeg\n`) + n * (6 + frameBytes));
let o = out.write(`YUV4MPEG2 W${W} H${H} F30:1 Ip A1:1 C420jpeg\n`);
const U = new Uint8Array(cw * ch), V = new Uint8Array(cw * ch);
for (let f = 0; f < n; f++) {
  o += out.write('FRAME\n', o);
  const base = f * fb;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = base + (y * W + x) * 3;
    const b = bgr[i], g = bgr[i + 1], r = bgr[i + 2];
    out[o++] = Math.max(0, Math.min(255, Math.round(0.257 * r + 0.504 * g + 0.098 * b + 16)));
  }
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    let su = 0, sv = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const i = base + ((cy * 2 + dy) * W + cx * 2 + dx) * 3;
      const b = bgr[i], g = bgr[i + 1], r = bgr[i + 2];
      su += -0.148 * r - 0.291 * g + 0.439 * b + 128;
      sv += 0.439 * r - 0.368 * g - 0.071 * b + 128;
    }
    U[cy * cw + cx] = Math.round(su / 4); V[cy * cw + cx] = Math.round(sv / 4);
  }
  out.set(U, o); o += U.length; out.set(V, o); o += V.length;
}
mkdirSync(path.join(root, 'tests/.build'), { recursive: true });
writeFileSync(path.join(root, 'tests/.build/fake_camera.y4m'), out.subarray(0, o));
console.log(`fake camera: ${n} frames`);
