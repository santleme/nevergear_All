// Benchmark 3D monocular tracking on the 12 fixture frames:
// Compares MediaPipe full-frame vs MediaPipe on RTMPose/YOLOX crops (full & heavy).
// Measures detection rate, 2D agreement vs RTMPose, and 3D bone-length stability (CV%).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const seq = JSON.parse(readFileSync(path.join(root, 'tests/fixtures/sequence.json'), 'utf8'));
const bgr = gunzipSync(readFileSync(path.join(root, 'tests/fixtures/frames.bin.gz')));
mkdirSync(path.join(root, 'web/.bench'), { recursive: true });
writeFileSync(path.join(root, 'web/.bench/frames.bin'), bgr);

const server = spawn('node', ['scripts/serve.mjs'], { cwd: root, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));

const HALPE_TO_MP = { 5: 11, 6: 12, 7: 13, 8: 14, 9: 15, 10: 16, 11: 23, 12: 24, 13: 25, 14: 26, 15: 27, 16: 28 };
const SEGMENTS_3D = [
  ['femur_r', 24, 26], ['tibia_r', 26, 28], ['humerus_r', 12, 14], ['forearm_r', 14, 16],
];
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const cvPct = (xs) => {
  if (xs.length < 2) return NaN;
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
  return (sd / mean) * 100;
};

try {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8000/bench-mediapipe.html');
  await page.waitForFunction(() => typeof window.runCropBench === 'function', null, { timeout: 60000 });

  const boxes = seq.steps.map((s) => s.boxes);
  const runs = [
    ['full-frame (full, 0.5)', () => page.evaluate(() => window.runBench({ model: 'full', conf: 0.5 }))],
    ['full-frame (full, 0.2)', () => page.evaluate(() => window.runBench({ model: 'full', conf: 0.2 }))],
    ['full-frame (heavy, 0.2)', () => page.evaluate(() => window.runBench({ model: 'heavy', conf: 0.2 }))],
    ['rtmpose-crop (full, 0.5)', () => page.evaluate((b) => window.runCropBench({ model: 'full', conf: 0.5, boxes: b }), boxes)],
    ['rtmpose-crop (full, 0.2)', () => page.evaluate((b) => window.runCropBench({ model: 'full', conf: 0.2, boxes: b }), boxes)],
  ];

  console.log('Mode                       | Det frames | Pairs | Med 2D err (px) | 3D seg CV% (fem/tib/hum/arm)');
  console.log('---------------------------+------------+-------+-----------------+-----------------------------');
  for (const [label, fn] of runs) {
    const mp = await fn();
    let detFrames = 0, pairs = 0;
    const errs = [];
    const segLens = Object.fromEntries(SEGMENTS_3D.map(([n]) => [n, []]));
    seq.steps.forEach((step, f) => {
      if (mp[f].persons.length) detFrames++;
      for (const mpp of mp[f].persons) {
        const m = mpp.image;
        const hipMp = [(m[23][0] + m[24][0]) / 2, (m[23][1] + m[24][1]) / 2];
        let best = null, bestD = Infinity;
        step.raw_keypoints.forEach((kp, p) => { const d = dist2(kp[19], hipMp); if (d < bestD) { bestD = d; best = p; } });
        if (best === null || bestD > 120) continue;
        pairs++;
        const rt = step.raw_keypoints[best];
        for (const [h, mi] of Object.entries(HALPE_TO_MP)) errs.push(dist2(rt[+h], m[mi]));
        for (const [name, a, b] of SEGMENTS_3D) segLens[name].push(dist3(mpp.world[a], mpp.world[b]));
      }
    });
    const cvs = SEGMENTS_3D.map(([n]) => cvPct(segLens[n]).toFixed(1)).join('/');
    console.log(`${label.padEnd(26)} | ${String(detFrames).padStart(2)} / 12    | ${String(pairs).padStart(5)} | ${med(errs).toFixed(1).padStart(15)} | ${cvs}`);
  }
  await browser.close();
} finally {
  server.kill();
}
