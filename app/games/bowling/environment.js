/**
 * Strike Bowling — bright cartoon bowling alley (several lanes, orange/blue gutter rails,
 * purple walls with "Lucky / Strike / Bowling" signs, pin-setter hoods, wooden approach).
 */
import * as THREE from '../../vendor/three/three.module.js';

export const LANE = { width: 1.06, length: 18.3, gutter: 0.26, spacing: 2.1 };
export const LANE_X = [-LANE.spacing / 2, LANE.spacing / 2]; // player 1, player 2

function signTexture(text, fill, stroke, bg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 200;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.beginPath(); g.ellipse(256, 100, 240, 88, 0, 0, Math.PI * 2); g.fill();
  g.lineWidth = 14; g.strokeStyle = '#fde047'; g.stroke();
  g.font = 'italic 900 96px "Segoe UI", Tahoma, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 18; g.strokeStyle = stroke; g.strokeText(text, 256, 104);
  g.fillStyle = fill; g.fillText(text, 256, 104);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function woodTexture(light) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  for (let i = 0; i < 16; i++) {
    const h = 28 + (i % 3) * 6;
    g.fillStyle = `hsl(${28 + (i % 4) * 3}, ${55 + (i % 3) * 6}%, ${light + ((i * 7) % 9)}%)`;
    g.fillRect((i % 8) * 32, 0, 32, 512);
    g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect((i % 8) * 32, 0, 2, 512);
    for (let y = (i * 37) % 120; y < 512; y += 120 + h) { g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect((i % 8) * 32, y, 32, 2); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createEnvironment(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.setScissorTest(true);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2a1d6b');
  scene.fog = new THREE.Fog('#2a1d6b', 26, 48);
  scene.add(new THREE.HemisphereLight('#ffffff', '#5b3fa8', 1.5));
  const sun = new THREE.DirectionalLight('#fff1dc', 1.4); sun.position.set(3, 10, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, far: 30 });
  scene.add(sun);
  const deckLight = new THREE.PointLight('#ffffff', 40, 12); deckLight.position.set(0, 3, -LANE.length + 1); scene.add(deckLight);

  const laneTex = woodTexture(62); laneTex.repeat.set(1, 6);
  const laneMat = new THREE.MeshStandardMaterial({ map: laneTex, roughness: 0.25 });
  const railOrange = new THREE.MeshStandardMaterial({ color: '#fb923c', roughness: 0.3, emissive: '#7c2d12', emissiveIntensity: 0.3 });
  const railBlue = new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.3, emissive: '#1e3a8a', emissiveIntensity: 0.3 });
  const gutterMat = new THREE.MeshStandardMaterial({ color: '#4c3a9e', roughness: 0.4 });
  const capMat = new THREE.MeshStandardMaterial({ color: '#2563eb' });
  // lane centres at ±spacing/2, ±1.5·spacing … (players use the two middle lanes)
  for (let i = -4; i <= 3; i++) {
    const lx = i * LANE.spacing + LANE.spacing / 2;
    const L = new THREE.Mesh(new THREE.BoxGeometry(LANE.width, 0.06, LANE.length), laneMat);
    L.position.set(lx, -0.03, -LANE.length / 2); L.receiveShadow = true; scene.add(L);
    for (const s of [-1, 1]) {
      const gx = lx + s * (LANE.width / 2 + LANE.gutter / 2);
      const gut = new THREE.Mesh(new THREE.BoxGeometry(LANE.gutter, 0.05, LANE.length), gutterMat);
      gut.position.set(gx, -0.09, -LANE.length / 2); scene.add(gut);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, LANE.length), s < 0 ? railBlue : railOrange);
      rail.position.set(gx + s * (LANE.gutter / 2), -0.02, -LANE.length / 2); scene.add(rail);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(LANE.gutter / 2, LANE.gutter / 2, 0.08, 16, 1, false, 0, Math.PI), capMat);
      cap.rotation.z = Math.PI / 2; cap.rotation.y = Math.PI / 2; cap.position.set(gx, -0.06, 0.02); scene.add(cap);
    }
    // approach dots + arrows
    for (let k = -2; k <= 2; k++) {
      const d = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 3), new THREE.MeshBasicMaterial({ color: '#6b3a12' }));
      d.rotation.x = -Math.PI / 2; d.position.set(lx + k * 0.16, 0.003, -4.4 - Math.abs(k) * 0.2); scene.add(d);
    }
  }
  // wooden approach floor
  const floorTex = woodTexture(48); floorTex.repeat.set(8, 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.5 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.005, 3.9); floor.receiveShadow = true; scene.add(floor);
  const foul = new THREE.Mesh(new THREE.BoxGeometry(20, 0.01, 0.05), new THREE.MeshBasicMaterial({ color: '#1e1b4b' }));
  foul.position.set(0, 0.003, 0.02); scene.add(foul);

  // back wall, pin-setter hoods, signs
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), new THREE.MeshStandardMaterial({ color: '#3b2a8f' }));
  wall.position.set(0, 3, -LANE.length - 1.6); scene.add(wall);
  const hoodMat = new THREE.MeshStandardMaterial({ color: '#1e1b4b' });
  const hood = new THREE.Mesh(new THREE.BoxGeometry(16, 1.0, 0.8), hoodMat); hood.position.set(0, 1.5, -LANE.length + 0.2); scene.add(hood);
  const hoodTrim = new THREE.Mesh(new THREE.BoxGeometry(16, 0.12, 0.85), new THREE.MeshStandardMaterial({ color: '#7c3aed', emissive: '#5b21b6' }));
  hoodTrim.position.set(0, 1.0, -LANE.length + 0.2); scene.add(hoodTrim);
  const pinBack = new THREE.Mesh(new THREE.BoxGeometry(16, 1.0, 0.1), new THREE.MeshStandardMaterial({ color: '#0f0a2e' }));
  pinBack.position.set(0, 0.5, -LANE.length - 1.0); scene.add(pinBack);
  const signs = [['Lucky', '#facc15', '#7c2d12', '#16a34a'], ['Strike', '#f9a8d4', '#831843', '#be185d'], ['Bowling', '#fde047', '#713f12', '#7c3aed'], ['Strike', '#bbf7d0', '#14532d', '#0d9488']];
  for (let i = -4; i <= 3; i++) {
    const [txt, f, s, bg] = signs[(i + 8) % 4];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.7), new THREE.MeshBasicMaterial({ map: signTexture(txt, f, s, bg), transparent: true }));
    m.position.set(i * LANE.spacing + LANE.spacing / 2, 2.35, -LANE.length - 0.15); scene.add(m);
  }
  // side columns + ceiling banners
  for (const s of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, 30), new THREE.MeshStandardMaterial({ color: '#4338ca' }));
    col.position.set(s * 8.5, 2, -10); scene.add(col);
  }
  for (let k = 0; k < 6; k++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(16, 0.25, 0.1), new THREE.MeshStandardMaterial({ color: ['#f472b6', '#38bdf8', '#facc15'][k % 3], emissive: ['#9d174d', '#075985', '#854d0e'][k % 3] }));
    b.position.set(0, 3.6, -2 - k * 3.1); scene.add(b);
  }

  const cameras = [0, 1].map(() => new THREE.PerspectiveCamera(50, 1, 0.05, 100));
  const resize = () => renderer.setSize(innerWidth, innerHeight);
  addEventListener('resize', resize);

  return {
    THREE, renderer, scene, cameras,
    /** Render one view per player (split screen in 2-player mode). */
    render(views) {
      const W = innerWidth; const H = innerHeight;
      views.forEach((v, i) => {
        const x = views.length === 2 ? (i * W) / 2 : 0; const w = views.length === 2 ? W / 2 : W;
        const cam = cameras[i];
        cam.aspect = w / H; cam.updateProjectionMatrix();
        renderer.setViewport(x, 0, w, H); renderer.setScissor(x, 0, w, H);
        renderer.render(scene, cam);
      });
    },
  };
}
