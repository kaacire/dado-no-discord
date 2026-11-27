import * as THREE from 'three';

const TEXTURE_SIZE = 512;
const EDGE_PADDING = 0.1;

function wrapWords(context, value, maxWidth) {
  const words = value.split(/\s+/);
  const lines = [];
  let line = '';

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }

  if (line) lines.push(line);
  return lines;
}

function fitLabel(context, label, maxWidth, maxHeight) {
  for (let fontSize = 43; fontSize >= 22; fontSize -= 1) {
    context.font = `750 ${fontSize}px Inter, Arial, sans-serif`;
    const lines = wrapWords(context, label, maxWidth);
    const lineHeight = fontSize * 1.12;
    if (lines.length * lineHeight <= maxHeight && lines.every((line) => context.measureText(line).width <= maxWidth)) {
      return { fontSize, lines, lineHeight };
    }
  }

  context.font = '750 22px Inter, Arial, sans-serif';
  return {
    fontSize: 22,
    lines: wrapWords(context, label, maxWidth),
    lineHeight: 25,
  };
}

/** Cria uma textura triangular exclusiva para uma faceta do icosaedro. */
export function createFaceTexture(label, faceNumber, uvPoints, maxAnisotropy = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Não foi possível criar o contexto 2D das texturas do D20.');
  }

  const points = uvPoints.map(({ u, v }) => ({
    x: u * TEXTURE_SIZE,
    y: (1 - v) * TEXTURE_SIZE,
  }));

  context.save();
  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  context.lineTo(points[1].x, points[1].y);
  context.lineTo(points[2].x, points[2].y);
  context.closePath();
  context.clip();

  const gradient = context.createLinearGradient(70, 40, 450, 490);
  gradient.addColorStop(0, '#641788');
  gradient.addColorStop(0.46, '#1a1b29');
  gradient.addColorStop(1, '#983030');
  context.fillStyle = gradient;
  context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);

  const glow = context.createRadialGradient(250, 195, 8, 250, 230, 330);
  glow.addColorStop(0, 'rgba(157, 190, 207, 0.16)');
  glow.addColorStop(1, 'rgba(157, 190, 207, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);

  // Textura sutil escovada, sem depender de imagens externas.
  context.strokeStyle = 'rgba(211, 226, 235, 0.045)';
  context.lineWidth = 1;
  for (let y = 20; y < TEXTURE_SIZE; y += 13) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(TEXTURE_SIZE, y + 34);
    context.stroke();
  }

  const centroid = {
    x: (points[0].x + points[1].x + points[2].x) / 3,
    y: (points[0].y + points[1].y + points[2].y) / 3,
  };

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '700 17px Inter, Arial, sans-serif';
  context.fillStyle = 'rgba(190, 211, 222, 0.7)';
  context.fillText(`D20  /  ${String(faceNumber).padStart(2, '0')}`, centroid.x, centroid.y - 74);

  const fitted = fitLabel(context, label, 226, 132);
  context.font = `750 ${fitted.fontSize}px Inter, Arial, sans-serif`;
  context.fillStyle = '#f2f6f8';
  context.shadowColor = 'rgba(0, 0, 0, 0.34)';
  context.shadowBlur = 9;
  const blockHeight = fitted.lines.length * fitted.lineHeight;
  const firstLineY = centroid.y + 8 - blockHeight / 2 + fitted.lineHeight / 2;
  fitted.lines.forEach((line, index) => {
    context.fillText(line, centroid.x, firstLineY + index * fitted.lineHeight);
  });
  context.restore();

  // Borda impressa na própria face; as arestas 3D também são desenhadas à parte.
  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  context.lineTo(points[1].x, points[1].y);
  context.lineTo(points[2].x, points[2].y);
  context.closePath();
  context.strokeStyle = 'rgba(190, 211, 222, 0.62)';
  context.lineWidth = 5;
  context.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function projectFaceUvs(vertices, right, up) {
  const center = vertices.reduce((sum, vertex) => sum.add(vertex), new THREE.Vector3()).multiplyScalar(1 / 3);
  const projected = vertices.map((vertex) => {
    const relative = vertex.clone().sub(center);
    return { x: relative.dot(right), y: relative.dot(up) };
  });

  const minX = Math.min(...projected.map((point) => point.x));
  const maxX = Math.max(...projected.map((point) => point.x));
  const minY = Math.min(...projected.map((point) => point.y));
  const maxY = Math.max(...projected.map((point) => point.y));

  return projected.map((point) => ({
    u: EDGE_PADDING + ((point.x - minX) / (maxX - minX)) * (1 - EDGE_PADDING * 2),
    // Three.js usa v=1 no topo de uma CanvasTexture com flipY ativado.
    v: EDGE_PADDING + ((point.y - minY) / (maxY - minY)) * (1 - EDGE_PADDING * 2),
  }));
}
