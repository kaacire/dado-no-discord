import * as THREE from 'three';
import { NICHES } from '../data/niches.js';
import { getFaceTargetQuaternion } from '../logic/faceOrientation.js';
import { createFaceTexture, projectFaceUvs } from './faceTexture.js';

const DIE_RADIUS = 1.78;
const FLOOR_Y = -1.92;

function makeFaceMaterial(texture) {
  return new THREE.MeshStandardMaterial({
    map: texture,
    color: 0xffffff,
    metalness: 0.38,
    roughness: 0.32,
    emissive: new THREE.Color('#b47b39'),
    emissiveIntensity: 0.025,
    side: THREE.DoubleSide,
  });
}

function createFace(vertices, niche, index, maxAnisotropy) {
  let [a, b, c] = vertices.map((vertex) => vertex.clone());
  let normal = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
  const center = a.clone().add(b).add(c).multiplyScalar(1 / 3);

  // Garante a normal apontando para fora do sólido.
  if (normal.dot(center) < 0) {
    [b, c] = [c, b];
    normal.negate();
  }

  let up = new THREE.Vector3(0, 1, 0).projectOnPlane(normal);
  if (up.lengthSq() < 0.035) {
    up = new THREE.Vector3(1, 0, 0).projectOnPlane(normal);
  }
  up.normalize();
  const right = new THREE.Vector3().crossVectors(up, normal).normalize();
  up = new THREE.Vector3().crossVectors(normal, right).normalize();

  const orderedVertices = [a, b, c];
  const uvPoints = projectFaceUvs(orderedVertices, right, up);
  const positions = new Float32Array(orderedVertices.flatMap((vertex) => [vertex.x, vertex.y, vertex.z]));
  const uvs = new Float32Array(uvPoints.flatMap(({ u, v }) => [u, v]));

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();

  const texture = createFaceTexture(niche, index + 1, uvPoints, maxAnisotropy);
  const material = makeFaceMaterial(texture);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.niche = niche;
  mesh.userData.faceIndex = index;

  const frame = { right, up, normal };
  const frameQuaternion = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(right, up, normal),
  );

  return { mesh, frame, frameQuaternion, material, niche, index };
}

export function createD20(container) {
  const scene = new THREE.Scene();
  scene.background = null;
  scene.fog = new THREE.Fog('#080d13', 11, 22);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  camera.position.set(0, 1.18, 8.4);
  camera.lookAt(0, -0.12, 0);
  camera.updateMatrixWorld(true);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setSize(container.clientWidth || 640, container.clientHeight || 420, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'd20-canvas';
  renderer.domElement.setAttribute('aria-label', 'Modelo 3D interativo de um dado de vinte faces');
  renderer.domElement.setAttribute('role', 'img');
  container.appendChild(renderer.domElement);

  const ambient = new THREE.HemisphereLight('#dcebf4', '#17212a', 1.65);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight('#fff0d7', 3.6);
  keyLight.position.set(-3.7, 5.2, 5.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 18;
  keyLight.shadow.camera.left = -4;
  keyLight.shadow.camera.right = 4;
  keyLight.shadow.camera.top = 4;
  keyLight.shadow.camera.bottom = -4;
  keyLight.shadow.bias = -0.00012;
  scene.add(keyLight);

  const rimLight = new THREE.PointLight('#77a9c6', 18, 11, 2);
  rimLight.position.set(3.2, 1.2, -3.4);
  scene.add(rimLight);

  const frontFill = new THREE.PointLight('#d7e8f2', 7, 10, 2);
  frontFill.position.set(0.4, 1.8, 4.5);
  scene.add(frontFill);

 

  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.25, 64),
    new THREE.MeshBasicMaterial({ color: '#020509', transparent: true, opacity: 0.48, depthWrite: false }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, FLOOR_Y - 0.045, 0);
  contactShadow.scale.set(1, 0.52, 1);
  scene.add(contactShadow);

  const dieGroup = new THREE.Group();
  dieGroup.rotation.order = 'YXZ';
  dieGroup.rotation.set(0.26, -0.48, 0.12);
  dieGroup.position.y = -0.08;
  scene.add(dieGroup);

  // Núcleo sólido ligeiramente menor que as faces, dando aparência de peça única.
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(DIE_RADIUS - 0.035, 0),
    new THREE.MeshStandardMaterial({ color: '#18232d', metalness: 0.78, roughness: 0.3, flatShading: true }),
  );
  core.castShadow = true;
  core.receiveShadow = true;
  dieGroup.add(core);

  const sourceGeometry = new THREE.IcosahedronGeometry(DIE_RADIUS, 0).toNonIndexed();
  const positionAttribute = sourceGeometry.getAttribute('position');
  const faces = [];
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

  for (let offset = 0; offset < positionAttribute.count; offset += 3) {
    const triangle = [0, 1, 2].map((step) => new THREE.Vector3().fromBufferAttribute(positionAttribute, offset + step));
    const faceIndex = offset / 3;
    faces.push(createFace(triangle, NICHES[faceIndex], faceIndex, maxAnisotropy));
  }

  faces.forEach(({ mesh }) => dieGroup.add(mesh));

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(DIE_RADIUS + 0.008, 0), 1),
    new THREE.LineBasicMaterial({ color: '#9fb2bd', transparent: true, opacity: 0.74 }),
  );
  dieGroup.add(edges);

  // Pequenos pinos metálicos nos vértices reforçam o acabamento sem cobrir os nomes.
  const uniqueVertices = new Map();
  for (let i = 0; i < positionAttribute.count; i += 1) {
    const vertex = new THREE.Vector3().fromBufferAttribute(positionAttribute, i);
    const key = `${vertex.x.toFixed(4)},${vertex.y.toFixed(4)},${vertex.z.toFixed(4)}`;
    if (!uniqueVertices.has(key)) uniqueVertices.set(key, vertex);
  }
  const studGeometry = new THREE.SphereGeometry(0.022, 10, 8);
  const studMaterial = new THREE.MeshStandardMaterial({ color: '#c39a68', metalness: 0.86, roughness: 0.22 });
  uniqueVertices.forEach((vertex) => {
    const stud = new THREE.Mesh(studGeometry, studMaterial);
    stud.position.copy(vertex.clone().normalize().multiplyScalar(DIE_RADIUS + 0.01));
    dieGroup.add(stud);
  });

  const impactMaterial = new THREE.MeshBasicMaterial({ color: '#d4a66e', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const impactRing = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.76, 64), impactMaterial);
  impactRing.rotation.x = -Math.PI / 2;
  impactRing.position.set(0, FLOOR_Y + 0.018, 0);
  impactRing.visible = false;
  scene.add(impactRing);

  let isRolling = false;
  let pointer = null;
  let animationFrame = 0;
  let disposed = false;

  function resize() {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 520 ? 1.35 : 1.6));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = width < 520 ? 37 : 34;
    camera.position.set(0, width < 520 ? 1.02 : 1.18, width < 520 ? 9.0 : 8.4);
    camera.lookAt(0, -0.12, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }

  function setRolling(value) {
    isRolling = value;
    pointer = null;
    renderer.domElement.style.cursor = value ? 'default' : 'grab';
  }

  function setWinner(index) {
    faces.forEach((face, faceIndex) => {
      face.material.emissive.set(faceIndex === index ? '#d39a55' : '#b47b39');
      face.material.emissiveIntensity = faceIndex === index ? 0.34 : 0.025;
    });
  }

  function getTargetQuaternion(index) {
    const face = faces[index];
    if (!face) throw new RangeError(`Faceta inexistente: ${index}`);
    return getFaceTargetQuaternion(face.frame, camera);
  }

  function pulseImpact() {
    impactRing.visible = true;
    impactRing.scale.setScalar(0.55);
    impactMaterial.opacity = 0.62;
    return { ring: impactRing, material: impactMaterial };
  }

  function onPointerDown(event) {
    if (isRolling || event.button > 0) return;
    pointer = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    renderer.domElement.setPointerCapture?.(event.pointerId);
    renderer.domElement.style.cursor = 'grabbing';
  }

  function onPointerMove(event) {
    if (!pointer || isRolling || pointer.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - pointer.x;
    const deltaY = event.clientY - pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    dieGroup.rotation.y += deltaX * 0.008;
    dieGroup.rotation.x += deltaY * 0.008;
  }

  function onPointerUp(event) {
    if (pointer?.pointerId !== event.pointerId) return;
    pointer = null;
    renderer.domElement.style.cursor = 'grab';
  }

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointercancel', onPointerUp);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  const clock = new THREE.Clock();
  function render() {
    if (disposed) return;
    const elapsed = clock.getElapsedTime();
    if (!isRolling) {
      dieGroup.position.y = -0.08 + Math.sin(elapsed * 0.85) * 0.028;
    }
    renderer.render(scene, camera);
    animationFrame = window.requestAnimationFrame(render);
  }
  render();

  return {
    camera,
    dieGroup,
    faces,
    getTargetQuaternion,
    pulseImpact,
    setRolling,
    setWinner,
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      sourceGeometry.dispose();
      scene.traverse((object) => {
        if (object.geometry && object !== sourceGeometry) object.geometry.dispose();
        if (object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => {
            material.map?.dispose();
            material.dispose();
          });
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
