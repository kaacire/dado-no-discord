import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NICHES } from '../src/data/niches.js';
import { getFaceTargetQuaternion } from '../src/logic/faceOrientation.js';

const source = new THREE.IcosahedronGeometry(1.78, 0).toNonIndexed();
const positions = source.getAttribute('position');
assert.equal(positions.count / 3, 20, 'A geometria precisa conter exatamente 20 triângulos.');
assert.equal(NICHES.length, 20, 'É necessário um nome para cada face.');

const camera = new THREE.PerspectiveCamera(34, 1.6, 0.1, 60);
camera.position.set(0, 1.18, 8.4);
camera.lookAt(0, -0.12, 0);
camera.updateMatrixWorld(true);
const cameraNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(camera.quaternion);
const cameraUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);

for (let offset = 0; offset < positions.count; offset += 3) {
  let [a, b, c] = [0, 1, 2].map((step) => new THREE.Vector3().fromBufferAttribute(positions, offset + step));
  let normal = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
  const center = a.clone().add(b).add(c).multiplyScalar(1 / 3);
  if (normal.dot(center) < 0) {
    [b, c] = [c, b];
    normal.negate();
  }
  let up = new THREE.Vector3(0, 1, 0).projectOnPlane(normal);
  if (up.lengthSq() < 0.035) up = new THREE.Vector3(1, 0, 0).projectOnPlane(normal);
  up.normalize();
  const right = new THREE.Vector3().crossVectors(up, normal).normalize();
  up = new THREE.Vector3().crossVectors(normal, right).normalize();

  const target = getFaceTargetQuaternion({ right, up, normal }, camera);
  const alignedNormal = normal.clone().applyQuaternion(target);
  const alignedUp = up.clone().applyQuaternion(target);
  assert.ok(alignedNormal.distanceTo(cameraNormal) < 1e-6, `Normal da faceta ${offset / 3 + 1} não aponta para a câmera.`);
  assert.ok(alignedUp.distanceTo(cameraUp) < 1e-6, `Texto da faceta ${offset / 3 + 1} não está alinhado ao topo da câmera.`);
}

console.log('Validação 3D concluída: 20 faces e 20 orientações finais alinhadas à câmera.');
source.dispose();
