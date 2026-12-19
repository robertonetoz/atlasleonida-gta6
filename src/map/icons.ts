import type { Map as MLMap } from 'maplibre-gl';
import { CATS } from '../data/meta';
import type { CatId } from '../types';

const SIZE = 44, PR = 2;

/* Cada categoria tem um formato próprio, para ser reconhecida de longe e sem depender só da cor:
   easter = círculo, dinheiro = quadrado, veículos = hexágono, mistérios = losango, eventos = triângulo (sinal de alerta),
   armas = pentágono, animais = escudo. */
type Shape = { path(r: number): Path2D; r: number; dy: number; icon: number };
const poly = (pts: [number, number][]) => (r: number) => {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x * r, y * r) : p.moveTo(x * r, y * r)));
  p.closePath();
  return p;
};
const ngon = (n: number, rot: number) => poly(Array.from({ length: n }, (_, i) => {
  const a = rot + (i * 2 * Math.PI) / n;
  return [Math.cos(a), Math.sin(a)] as [number, number];
}));
export const SHAPES: Record<CatId, Shape> = {
  easter: { path: r => { const p = new Path2D(); p.arc(0, 0, r, 0, Math.PI * 2); return p; }, r: 0.56, dy: 0, icon: 0.36 },
  money: { path: r => { const p = new Path2D(); p.roundRect(-r, -r, 2 * r, 2 * r, r * 0.28); return p; }, r: 0.5, dy: 0, icon: 0.36 },
  vehicles: { path: ngon(6, 0), r: 0.62, dy: 0, icon: 0.36 },
  mystery: { path: ngon(4, -Math.PI / 2), r: 0.7, dy: 0, icon: 0.32 },
  events: { path: ngon(3, -Math.PI / 2), r: 0.7, dy: 0.17, icon: 0.27 },
  weapons: { path: ngon(5, -Math.PI / 2), r: 0.64, dy: 0.04, icon: 0.36 },
  hunt: { path: poly([[-0.9, -0.85], [0.9, -0.85], [0.9, 0.15], [0, 1], [-0.9, 0.15]]), r: 0.62, dy: 0, icon: 0.36 }
};

/** Marcador de uma categoria: contorno creme, borda escura, formato na cor da categoria e ícone branco. */
function draw(cat: CatId, color: string, path: string, found: boolean): ImageData {
  const S = SIZE * PR, h = S / 2, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const sh = SHAPES[cat];
  g.translate(h, h + sh.dy * h);
  g.lineJoin = 'round';
  const ring = (r: number, fill: string) => { g.fillStyle = fill; g.fill(sh.path(r * h)); };
  ring(sh.r + 0.2, '#fff4e6');
  ring(sh.r + 0.11, '#1b0f2e');
  ring(sh.r, found ? '#7d7388' : color);
  // brilho suave no alto do formato
  g.save(); g.clip(sh.path(sh.r * h));
  const grd = g.createLinearGradient(0, -sh.r * h, 0, sh.r * h);
  grd.addColorStop(0, 'rgba(255,255,255,.28)'); grd.addColorStop(0.55, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(-h, -h, S, S);
  g.restore();
  const k = (S * sh.icon) / 24;
  g.translate(-12 * k, -12 * k);
  g.scale(k, k);
  g.lineWidth = 2.5;
  g.lineCap = 'round';
  g.strokeStyle = '#fff';
  g.stroke(new Path2D(found ? 'M5 12.5l4.5 4.5L19 7.5' : path));
  return g.getImageData(0, 0, S, S);
}

export function addIcons(map: MLMap) {
  for (const c of CATS) {
    if (!map.hasImage(c.id)) map.addImage(c.id, draw(c.id, c.color, c.icon, false), { pixelRatio: PR });
    if (!map.hasImage(c.id + '-ok')) map.addImage(c.id + '-ok', draw(c.id, c.color, c.icon, true), { pixelRatio: PR });
  }
}

/* ───── Grupos de pontos (clusters) ─────
   O id da imagem leva a contagem por categoria ("cl-3-0-2-1-5"); a imagem é desenhada na hora em que o mapa pede:
   um anel dividido nas cores das categorias, com o total no meio. */
export const CLUSTER_ORDER: CatId[] = ['easter', 'money', 'vehicles', 'mystery', 'events', 'weapons', 'hunt'];
const CS = 64;

function drawCluster(counts: number[]): ImageData {
  const S = CS * PR, h = S / 2, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const total = counts.reduce((a, b) => a + b, 0) || 1;
  g.translate(h, h);
  // halo e fundo escuro
  g.fillStyle = 'rgba(255,244,230,.95)';
  g.beginPath(); g.arc(0, 0, h * 0.97, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1b0f2e';
  g.beginPath(); g.arc(0, 0, h * 0.89, 0, Math.PI * 2); g.fill();
  // anel das categorias
  const R = h * 0.74, W = h * 0.2, gap = counts.filter(Boolean).length > 1 ? 0.07 : 0;
  let a = -Math.PI / 2;
  g.lineWidth = W;
  g.lineCap = 'butt';
  CLUSTER_ORDER.forEach((cat, i) => {
    if (!counts[i]) return;
    const span = (counts[i] / total) * Math.PI * 2;
    g.strokeStyle = CATS.find(x => x.id === cat)!.color;
    g.beginPath(); g.arc(0, 0, R, a + gap / 2, a + span - gap / 2); g.stroke();
    a += span;
  });
  // número
  const n = counts.reduce((x, y) => x + y, 0);
  g.fillStyle = '#fff4e6';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${n > 99 ? h * 0.5 : h * 0.62}px "Josefin Sans", "Century Gothic", sans-serif`;
  g.fillText(String(n), 0, h * 0.07);
  return g.getImageData(0, 0, S, S);
}

/** Desenha sob demanda as imagens dos grupos. */
export function clusterImages(map: MLMap) {
  map.setMissingStyleImageResolver(id => {
    if (!id.startsWith('cl-') || map.hasImage(id)) return;
    map.addImage(id, drawCluster(id.slice(3).split('-').map(Number)), { pixelRatio: PR });
  });
}
