/** Jungle Run 3D environment: sky, fog, track with 3 lanes, scrolling trees, hills, sun. */
import * as THREE from '../../vendor/three/three.module.js';

export const LANES = [-2.2, 0, 2.2];
export const SEGMENT = 60;

export function createEnvironment(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#8fd3ff');
  scene.fog = new THREE.Fog('#bfe8ff', 30, 95);
  const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 200);
  camera.position.set(0, 4.2, 8.5);
  camera.lookAt(0, 1.2, -6);

  scene.add(new THREE.HemisphereLight('#ffffff', '#3a7d2c', 1.1));
  const sun = new THREE.DirectionalLight('#fff4d6', 1.6);
  sun.position.set(-8, 14, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, far: 50 });
  scene.add(sun);

  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color: '#fff3b0', fog: false }));
  sunDisc.position.set(18, 22, -110); scene.add(sunDisc);

  // ground + track
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 260), new THREE.MeshLambertMaterial({ color: '#4caf50' }));
  ground.rotation.x = -Math.PI / 2; ground.position.z = -100; ground.receiveShadow = true; scene.add(ground);
  const track = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 260), new THREE.MeshLambertMaterial({ color: '#c8995c' }));
  track.rotation.x = -Math.PI / 2; track.position.set(0, 0.01, -100); track.receiveShadow = true; scene.add(track);

  // moving lane stripes
  const stripes = new THREE.Group();
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#e9c48c' });
  for (let i = 0; i < 40; i++) for (const x of [-1.1, 1.1]) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 1.6), stripeMat);
    s.rotation.x = -Math.PI / 2; s.position.set(x, 0.02, -i * 4); stripes.add(s);
  }
  scene.add(stripes);

  // hills
  const hillMat = new THREE.MeshLambertMaterial({ color: '#2f8f46' });
  for (let i = 0; i < 9; i++) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(14 + Math.random() * 10, 16, 12), hillMat);
    h.position.set(-70 + i * 18, -6, -120 - Math.random() * 20); scene.add(h);
  }

  // trees
  const trees = new THREE.Group();
  const trunkMat = new THREE.MeshLambertMaterial({ color: '#7a4b25' });
  const leafMats = ['#1e7d32', '#2e9e45', '#14632a', '#3fb34f'].map((c) => new THREE.MeshLambertMaterial({ color: c }));
  for (let i = 0; i < 46; i++) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2.4, 8), trunkMat);
    trunk.position.y = 1.2; trunk.castShadow = true; tree.add(trunk);
    const palm = Math.random() < 0.4;
    if (palm) {
      for (let k = 0; k < 5; k++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.6, 4), leafMats[k % 4]);
        leaf.position.y = 2.7; leaf.rotation.z = Math.PI / 2.6; leaf.rotation.y = (k / 5) * Math.PI * 2;
        leaf.geometry.translate(0, 1.2, 0); tree.add(leaf);
      }
    } else {
      for (let k = 0; k < 3; k++) {
        const crown = new THREE.Mesh(new THREE.ConeGeometry(1.6 - k * 0.35, 2, 9), leafMats[(i + k) % 4]);
        crown.position.y = 2.6 + k * 1.05; crown.castShadow = true; tree.add(crown);
      }
    }
    const side = i % 2 ? 1 : -1;
    tree.position.set(side * (5.2 + Math.random() * 9), 0, -Math.floor(i / 2) * 5.2 - Math.random() * 2);
    tree.scale.setScalar(0.8 + Math.random() * 0.7);
    trees.add(tree);
  }
  scene.add(trees);

  const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize);

  return {
    THREE, renderer, scene, camera,
    scroll(dz) {
      for (const s of stripes.children) { s.position.z += dz; if (s.position.z > 6) s.position.z -= 160; }
      for (const tr of trees.children) { tr.position.z += dz; if (tr.position.z > 10) tr.position.z -= 120; }
    },
    render() { renderer.render(scene, camera); },
  };
}
