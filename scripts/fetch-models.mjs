// Download the two ONNX models (OpenMMLab release zips, same files rtmlib uses) into web/models.
// Sizes are the ones checked against the Python reference; a mismatch aborts.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'web/models');
const base = 'https://download.openmmlab.com/mmpose/v1/projects/rtmposev1/onnx_sdk/';
const models = [
  ['yolox_tiny.onnx', 'yolox_tiny_8xb8-300e_humanart-6f3252f9.zip', 20283006],
  ['rtmpose_s_halpe26.onnx', 'rtmpose-s_simcc-body7_pt-body7-halpe26_700e-256x192-7f134165_20230605.zip', 22793379],
];
mkdirSync(out, { recursive: true });
for (const [dst, zip, size] of models) {
  const target = path.join(out, dst);
  if (existsSync(target) && statSync(target).size === size) { console.log(`${dst}: ok`); continue; }
  const tmp = path.join(out, zip);
  const res = await fetch(base + zip);
  if (!res.ok) throw new Error(`${zip}: HTTP ${res.status}`);
  writeFileSync(tmp, Buffer.from(await res.arrayBuffer()));
  writeFileSync(target, execFileSync('unzip', ['-p', tmp, '*/end2end.onnx'], { maxBuffer: 1 << 26 }));
  rmSync(tmp);
  if (statSync(target).size !== size) throw new Error(`${dst}: size ${statSync(target).size}, expected ${size}`);
  console.log(`${dst}: downloaded`);
}
