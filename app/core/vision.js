/**
 * Lazy MediaPipe Tasks Vision loader. Each model is created only when a feature needs it
 * (gesture navigation → hand model; a pose game → pose model). Never both unless required.
 */
import { config } from './config.js';
import { settings } from './settings.js';

let visionModule = null;
let fileset = null;
const instances = {};
const pending = {};

async function base() {
  if (!visionModule) visionModule = await import('../vendor/mediapipe/vision_bundle.mjs');
  if (!fileset) fileset = await visionModule.FilesetResolver.forVisionTasks(new URL(config().vision.wasmPath, document.baseURI).href.replace(/\/$/, ''));
  return { vision: visionModule, fileset };
}

async function firstReachable(urls) {
  for (const u of urls) {
    if (/^https?:/.test(u)) return u;
    try {
      const r = await fetch(u, { method: 'HEAD', cache: 'no-cache' });
      if (r.ok) return u;
    } catch { /* try next */ }
  }
  return urls[urls.length - 1];
}

async function create(kind) {
  const { vision, fileset: fs } = await base();
  const vc = config().vision;
  const modelKey = kind === 'hand' ? 'hand' : (settings().poseModel === 'pose-full' ? 'pose-full' : 'pose-lite');
  const modelAssetPath = await firstReachable(vc.models[modelKey]);
  const Cls = kind === 'hand' ? vision.HandLandmarker : vision.PoseLandmarker;
  const extra = kind === 'hand' ? vc.hand : vc.pose;
  const make = (delegate) => Cls.createFromOptions(fs, { baseOptions: { modelAssetPath, delegate }, runningMode: 'VIDEO', ...extra });
  const want = settings().delegate === 'CPU' ? 'CPU' : 'GPU';
  try {
    return { task: await make(want), delegate: want, model: modelKey };
  } catch (err) {
    if (want === 'CPU') throw err;
    console.warn('[vision] GPU delegate failed, using CPU:', err?.message || err);
    return { task: await make('CPU'), delegate: 'CPU', model: modelKey };
  }
}

/** kind: 'hand' | 'pose' */
export function getLandmarker(kind) {
  if (instances[kind]) return Promise.resolve(instances[kind]);
  if (!pending[kind]) {
    pending[kind] = create(kind).then((inst) => { instances[kind] = inst; delete pending[kind]; return inst; })
      .catch((err) => { delete pending[kind]; throw err; });
  }
  return pending[kind];
}

export function loadedLandmarker(kind) { return instances[kind] || null; }

/** Number of people / hands to detect (1 or 2 players). Uses setOptions, no reload. */
export async function setPlayers(kind, players) {
  const inst = instances[kind];
  if (!inst || inst.players === players) return;
  const vc = config().vision;
  const opts = kind === 'hand' ? { numHands: players === 2 ? 4 : vc.hand.numHands } : { numPoses: players === 2 ? 2 : vc.pose.numPoses };
  await inst.task.setOptions(opts);
  inst.players = players;
}

/** Drop a model (e.g. pose quality changed in Settings). */
export function closeLandmarker(kind) {
  try { instances[kind]?.task.close(); } catch { /* ignore */ }
  delete instances[kind];
}
