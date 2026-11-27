import * as THREE from 'three';

/**
 * Calcula a rotação do objeto que coloca uma face escolhida de frente para a
 * câmera e mantém o eixo vertical local da face alinhado ao topo da tela.
 *
 * `faceFrame` é o referencial ortonormal (direita, cima, normal) da face no
 * espaço local do dado. `camera.quaternion` representa o referencial desejado.
 */
export function getFaceTargetQuaternion(faceFrame, camera) {
  const faceOrientation = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(
      faceFrame.right,
      faceFrame.up,
      faceFrame.normal,
    ),
  );

  camera.updateMatrixWorld(true);
  return camera.quaternion.clone().multiply(faceOrientation.invert()).normalize();
}
