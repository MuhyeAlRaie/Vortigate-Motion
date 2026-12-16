#!/usr/bin/env node
/**
 * Download the MediaPipe models into app/vendor/mediapipe/models/ so the platform serves them itself
 * (the deploy workflow runs this on GitHub; locally: npm run vendor:models). Without them the platform
 * falls back to Google's public model storage at runtime.
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { APP } from './lib.mjs';

const MODELS = {
  'hand_landmarker.task': 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task',
  'pose_landmarker_lite.task': 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task',
  'pose_landmarker_full.task': 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task',
};
const dir = join(APP, 'vendor/mediapipe/models');
await mkdir(dir, { recursive: true });
for (const [name, url] of Object.entries(MODELS)) {
  const res = await fetch(url);
  if (!res.ok) { console.error(`✗ ${name}: HTTP ${res.status}`); process.exitCode = 1; continue; }
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(join(dir, name), buf);
  console.log(`✓ ${name} (${(buf.length / 1e6).toFixed(1)} MB)`);
}
