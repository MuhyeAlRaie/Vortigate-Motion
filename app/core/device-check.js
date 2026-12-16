/**
 * Browser / device compatibility check. Honest: it estimates, it cannot guarantee full-body tracking
 * works on every laptop (that depends on the webcam angle, light and distance too).
 */
export function checkDevice() {
  const nav = navigator;
  const ua = nav.userAgent || '';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Other';
  let webgl = false; let webgl2 = false; let gpu = '';
  try {
    const c = document.createElement('canvas');
    const g2 = c.getContext('webgl2');
    const g = g2 || c.getContext('webgl');
    webgl = !!g; webgl2 = !!g2;
    const ext = g?.getExtension('WEBGL_debug_renderer_info');
    gpu = ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
  } catch { /* ignore */ }
  const r = {
    browser,
    recommendedBrowser: browser === 'Chrome' || browser === 'Edge',
    secure: window.isSecureContext,
    camera: !!nav.mediaDevices?.getUserMedia,
    wasm: typeof WebAssembly === 'object',
    webgl, webgl2, gpu,
    cores: nav.hardwareConcurrency || 0,
    memory: nav.deviceMemory || null,
    softwareGpu: /SwiftShader|llvmpipe|Software|Basic Render/i.test(gpu),
  };
  const blockers = [];
  if (!r.secure) blockers.push('secure');
  if (!r.camera) blockers.push('camera');
  if (!r.wasm) blockers.push('wasm');
  if (!r.webgl) blockers.push('webgl');
  let tier = 'good';
  if (r.cores && r.cores <= 2) tier = 'low';
  else if ((r.cores && r.cores <= 4) || (r.memory && r.memory <= 4) || r.softwareGpu) tier = 'ok';
  r.blockers = blockers;
  r.tier = blockers.length ? 'unsupported' : tier;
  r.handTracking = !blockers.length;
  r.fullBody = !blockers.length && tier !== 'low';
  return r;
}

/** Can this device run a game with this tracking mode? */
export function gameCompatibility(game, d = checkDevice()) {
  const issues = [];
  if (d.blockers.length) issues.push(...d.blockers);
  if (game.requirements?.webgl && !d.webgl) issues.push('webgl');
  if (game.tracking === 'full-body' && d.tier === 'low') issues.push('slow-device');
  const warnings = [];
  if (!d.recommendedBrowser) warnings.push('browser');
  if (game.tracking !== 'hand') warnings.push('distance');
  if (d.tier === 'ok' && game.tracking !== 'hand') warnings.push('performance');
  return { ok: issues.length === 0, issues, warnings };
}
