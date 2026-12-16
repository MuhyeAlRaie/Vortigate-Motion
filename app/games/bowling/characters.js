/** Cartoon bowlers seen from behind: RoboX (player 1) and Bruno the bear (player 2). */
import * as THREE from '../../vendor/three/three.module.js';

const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...extra });

function arm(mat, handMat) {
  const g = new THREE.Group(); // pivot at the shoulder
  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 4, 8), mat); upper.position.y = -0.2; g.add(upper);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), handMat); hand.position.y = -0.44; g.add(hand);
  g.userData.hand = hand;
  return g;
}

export function makeRobot() {
  const g = new THREE.Group();
  const red = M('#e11d48'); const blue = M('#1d4ed8'); const white = M('#f8fafc'); const dark = M('#1f2937'); const orange = M('#fb923c', { emissive: '#c2410c', emissiveIntensity: 0.5 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.28, 6, 16), red); body.position.y = 0.72; body.castShadow = true; g.add(body);
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), orange); core.position.set(0, 0.7, -0.27); core.rotation.y = Math.PI; g.add(core);
  const head = new THREE.Group(); head.position.y = 1.22; g.add(head);
  const skull = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.34, 24), red); skull.rotation.z = Math.PI / 2; skull.castShadow = true; head.add(skull);
  for (const s of [-1, 1]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.05, 24), blue); band.rotation.z = Math.PI / 2; band.position.x = s * 0.1; head.add(band);
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.08, 16), white); ear.rotation.z = Math.PI / 2; ear.position.x = s * 0.21; head.add(ear);
    const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 8), dark); bolt.rotation.z = -s * Math.PI / 2; bolt.position.x = s * 0.28; head.add(bolt);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.22, 4, 8), dark); leg.position.set(s * 0.12, 0.26, 0); g.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.24), blue); foot.position.set(s * 0.12, 0.04, -0.02); g.add(foot);
  }
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2), dark); antenna.position.y = 0.3; head.add(antenna);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), M('#ef4444', { emissive: '#ef4444', emissiveIntensity: 0.6 })); tip.position.y = 0.42; head.add(tip);
  const armL = arm(red, white); armL.position.set(-0.33, 0.9, 0); g.add(armL);
  const armR = arm(red, white); armR.position.set(0.33, 0.9, 0); g.add(armR);
  g.userData = { armL, armR, head };
  return g;
}

export function makeBear() {
  const g = new THREE.Group();
  const fur = M('#8b5a3c'); const shirt = M('#dc2626'); const trim = M('#f8fafc'); const pants = M('#111827'); const muzzle = M('#d2a679');
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.3, 6, 16), shirt); body.position.y = 0.74; body.scale.set(1.1, 1, 0.9); body.castShadow = true; g.add(body);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 24), trim); collar.rotation.x = Math.PI / 2; collar.position.y = 1.06; g.add(collar);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.02, 6, 32), trim); stripe.rotation.x = Math.PI / 2; stripe.position.y = 0.86; stripe.scale.set(1.1, 0.9, 1); g.add(stripe);
  const head = new THREE.Group(); head.position.y = 1.32; g.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), fur); skull.castShadow = true; head.add(skull);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.04, 8, 32), shirt); band.rotation.x = Math.PI / 2; band.position.y = 0.08; head.add(band);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), muzzle); snout.position.set(0, -0.05, 0.25); head.add(snout);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), fur); ear.position.set(s * 0.2, 0.22, 0); head.add(ear);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.22, 4, 8), pants); leg.position.set(s * 0.14, 0.26, 0); g.add(leg);
  }
  const armL = arm(shirt, fur); armL.position.set(-0.4, 0.94, 0); g.add(armL);
  const armR = arm(shirt, fur); armR.position.set(0.4, 0.94, 0); g.add(armR);
  for (const a of [armL, armR]) { const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 16), shirt); band2.rotation.x = Math.PI / 2; band2.position.y = -0.36; a.add(band2); }
  g.userData = { armL, armR, head };
  return g;
}
