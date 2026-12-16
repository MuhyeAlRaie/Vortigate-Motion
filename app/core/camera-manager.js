/**
 * The ONE camera of the platform. Started only after an explicit user action.
 * Frames never leave the browser: the <video> element is read locally by MediaPipe.
 * status: off | requesting | on | denied | unavailable | error
 */
import { emit } from './events.js';

let stream = null;
let video = null;
let status = 'off';
let lastError = null;

function setStatus(s, err = null) {
  status = s; lastError = err;
  emit('camera:status', { status, error: err });
}

export function cameraStatus() { return { status, error: lastError }; }
export function cameraVideo() { return video; }
export function cameraSupported() { return !!navigator.mediaDevices?.getUserMedia && window.isSecureContext; }

export async function listCameras() {
  try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'); } catch { return []; }
}

export async function startCamera({ width = 640, height = 480, frameRate = 30, deviceId = null } = {}) {
  if (status === 'on' && stream) return video;
  if (!cameraSupported()) { setStatus('unavailable', 'This browser cannot use a camera here (HTTPS + Chrome/Edge needed).'); throw new Error('camera-unavailable'); }
  setStatus('requesting');
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: frameRate, max: 30 }, facingMode: 'user', ...(deviceId ? { deviceId: { exact: deviceId } } : {}) },
    });
  } catch (err) {
    const denied = err?.name === 'NotAllowedError' || err?.name === 'SecurityError';
    const missing = err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError';
    setStatus(denied ? 'denied' : missing ? 'unavailable' : 'error', err?.message || String(err));
    throw err;
  }
  if (!video) {
    video = document.createElement('video');
    video.setAttribute('playsinline', '');
    video.muted = true;
    video.className = 'camera-source';
  }
  video.srcObject = stream;
  await video.play().catch(() => {});
  if (!video.videoWidth) await new Promise((r) => { video.onloadedmetadata = r; setTimeout(r, 3000); });
  stream.getVideoTracks()[0]?.addEventListener('ended', () => stopCamera('error'));
  setStatus('on');
  return video;
}

export function stopCamera(next = 'off') {
  if (stream) for (const t of stream.getTracks()) t.stop();
  stream = null;
  if (video) video.srcObject = null;
  setStatus(next);
}
