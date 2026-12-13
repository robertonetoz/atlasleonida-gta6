import type { Map as MLMap } from 'maplibre-gl';
import { CATS } from '../data/meta';

const SIZE = 38, PR = 2;

/** Desenha o marcador de uma categoria num canvas: losango de canto vivo com contorno claro e borda escura, ícone em branco. */
function draw(color: string, path: string, found: boolean): ImageData {
  const S = SIZE * PR, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.translate(S / 2, S / 2);
  g.rotate(Math.PI / 4);
  const half = S * 0.29;
  g.fillStyle = '#fffaf0';
  g.fillRect(-half - 5 * PR, -half - 5 * PR, (half + 5 * PR) * 2, (half + 5 * PR) * 2);
  g.fillStyle = '#0b1a1c';
  g.fillRect(-half - 3 * PR, -half - 3 * PR, (half + 3 * PR) * 2, (half + 3 * PR) * 2);
  g.fillStyle = found ? '#6f7d7e' : color;
  g.fillRect(-half, -half, half * 2, half * 2);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const k = (S * 0.4) / 24;
  g.translate(S / 2 - 12 * k, S / 2 - 12 * k);
  g.scale(k, k);
  g.lineWidth = 2.4;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = '#fff';
  g.stroke(new Path2D(found ? 'M5 12.5l4.5 4.5L19 7.5' : path));
  return g.getImageData(0, 0, S, S);
}

export function addIcons(map: MLMap) {
  for (const c of CATS) {
    if (!map.hasImage(c.id)) map.addImage(c.id, draw(c.color, c.icon, false), { pixelRatio: PR });
    if (!map.hasImage(c.id + '-ok')) map.addImage(c.id + '-ok', draw(c.color, c.icon, true), { pixelRatio: PR });
  }
}
