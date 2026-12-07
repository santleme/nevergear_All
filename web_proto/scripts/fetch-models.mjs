// Copy the ONNX models the oracle used (rtmlib cache) into web/models, so JS and Python run the same weights.
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cache = path.join(os.homedir(), '.cache/rtmlib/hub/checkpoints');
const want = { 'yolox_tiny.onnx': /^yolox_tiny_.*\.onnx$/, 'rtmpose_s_halpe26.onnx': /^rtmpose-s_simcc-body7_pt-body7-halpe26_.*\.onnx$/ };
mkdirSync(path.join(root, 'web/models'), { recursive: true });
const files = readdirSync(cache);
for (const [dst, re] of Object.entries(want)) {
  const src = files.find((f) => re.test(f));
  if (!src) throw new Error(`${dst}: not in ${cache}, run npm run oracle first`);
  copyFileSync(path.join(cache, src), path.join(root, 'web/models', dst));
  console.log(`${src} -> web/models/${dst}`);
}
