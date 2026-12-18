/* Leonida desenhada em vetor a partir do traçado do pôster (scripts/trace_map.py → public/world.json).
   Nenhuma imagem do pôster vai para o app: só as formas medidas nele, pintadas com a paleta própria do Atlas. */
import type { FilterSpecification, LayerSpecification, Map as MLMap, SkySpecification, SourceSpecification } from 'maplibre-gl';
import { LL, PLACES, TILE_BOUNDS, type LngLat } from './poster';

export type Mood = 'day' | 'dusk' | 'night';

type Ring = number[];
type Poly = Ring[];
interface World {
  size: [number, number];
  land: Poly[];
  bathy: Poly[][];
  cover: Record<'dense' | 'forest' | 'meadow' | 'urban' | 'sand' | 'paved', Poly[]>;
  roads: Record<'hwy' | 'main' | 'local', Ring[]>;
  rail: Ring[];
  buildings: number[][];
}

const ring = (r: Ring) => {
  const out: LngLat[] = [];
  for (let i = 0; i < r.length; i += 2) out.push(LL(r[i], r[i + 1]));
  if (out.length && (out[0][0] !== out[out.length - 1][0] || out[0][1] !== out[out.length - 1][1])) out.push(out[0]);
  return out;
};
const line = (r: Ring) => { const out: LngLat[] = []; for (let i = 0; i < r.length; i += 2) out.push(LL(r[i], r[i + 1])); return out; };
const polys = (ps: Poly[], props: Record<string, unknown> = {}) => ({
  type: 'FeatureCollection' as const,
  features: ps.map(p => ({ type: 'Feature' as const, properties: props, geometry: { type: 'Polygon' as const, coordinates: p.map(ring) } }))
});
const lines = (groups: Record<string, Ring[]>) => ({
  type: 'FeatureCollection' as const,
  features: Object.entries(groups).flatMap(([k, ls]) => ls.filter(l => l.length >= 4).map(l => ({
    type: 'Feature' as const, properties: { k }, geometry: { type: 'LineString' as const, coordinates: line(l) }
  })))
});

/* Paleta: lagoa turquesa, mata de mangue, cidades em pastel art déco de Vice City */
export interface Palette {
  sky: SkySpecification;
  sea: [string, string, string, string]; // fundo → raso
  surf: string; land: string; meadow: string; forest: string; dense: string; sand: string; urban: string; paved: string;
  shade: string; light: string;
  hwy: string; hwyCase: string; main: string; mainCase: string; local: string; rail: string;
  bld: [string, string, string, string]; bldTop: string;
  label: string; halo: string; spotHalo: number;
}
export const PAL: Record<Mood, Palette> = {
  day: {
    sky: { 'sky-color': '#7fd3e8', 'horizon-color': '#ffe9d2', 'fog-color': '#d7f1ef', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.75, 'fog-ground-blend': 0.2, 'atmosphere-blend': 0.6 },
    sea: ['#0f6f86', '#1690a6', '#2fb3bd', '#7fdcd2'], surf: '#ffffff',
    land: '#dfe6c4', meadow: '#c6dc9c', forest: '#8fc08a', dense: '#5f9f77', sand: '#f6e2b3', urban: '#efdde4', paved: '#f4eff2',
    shade: 'rgba(20,60,62,0.5)', light: 'rgba(255,252,236,0.55)',
    hwy: '#ffffff', hwyCase: '#f29a7a', main: '#ffffff', mainCase: '#c9b3cf', local: '#ffffff', rail: '#8c6a82',
    bld: ['#f7e7ee', '#bfe8df', '#ffd5bd', '#d8cdf0'], bldTop: '#ff8fb6',
    label: '#173a44', halo: 'rgba(255,255,255,0.92)', spotHalo: 0
  },
  dusk: {
    sky: { 'sky-color': '#ff8a6b', 'horizon-color': '#ffc98a', 'fog-color': '#ffbf9a', 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.8, 'fog-ground-blend': 0.25, 'atmosphere-blend': 0.75 },
    sea: ['#26406e', '#3a5f8c', '#5f88a8', '#e9a48e'], surf: '#ffe2c7',
    land: '#d9c3a8', meadow: '#c7b48c', forest: '#9a9a78', dense: '#6f7f68', sand: '#f3c59a', urban: '#f0bfc3', paved: '#f6d6d2',
    shade: 'rgba(70,24,64,0.55)', light: 'rgba(255,206,150,0.55)',
    hwy: '#fff2e0', hwyCase: '#ff6f61', main: '#fff2e0', mainCase: '#d48ca0', local: '#fde7dc', rail: '#7a3e5c',
    bld: ['#ffd7c9', '#ffb3a7', '#f497b6', '#c89bd8'], bldTop: '#ff4f8b',
    label: '#3b1a33', halo: 'rgba(255,236,222,0.9)', spotHalo: 0
  },
  night: {
    sky: { 'sky-color': '#0a0f2c', 'horizon-color': '#4b2a6e', 'fog-color': '#171a3e', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.35, 'atmosphere-blend': 0.35 },
    sea: ['#050d24', '#0a1838', '#12264d', '#1d3c66'], surf: '#4fd1ff',
    land: '#1b2340', meadow: '#1e2a44', forest: '#172a3a', dense: '#112230', sand: '#3a3350', urban: '#2a2552', paved: '#35306a',
    shade: 'rgba(0,0,10,0.7)', light: 'rgba(110,130,255,0.25)',
    hwy: '#ffcf7a', hwyCase: '#ff7a3d', main: '#ffb3d1', mainCase: '#5a2b6b', local: '#7d6aa8', rail: '#c06aa0',
    bld: ['#3b2e74', '#ff4f8b', '#4fd1ff', '#ffcf7a'], bldTop: '#ffffff',
    label: '#f4ecff', halo: 'rgba(10,12,40,0.85)', spotHalo: 1
  }
};

/* ───── Dia e noite contínuos: a paleta é misturada hora a hora entre noite, pôr do sol e dia ───── */
type RGBA = [number, number, number, number];
function parse(c: string): RGBA {
  if (c[0] === '#') {
    const h = c.length === 4 ? c.slice(1).split('').map(x => x + x).join('') : c.slice(1, 7);
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
  }
  const n = c.match(/[\d.]+/g)!.map(Number);
  return [n[0], n[1], n[2], n[3] ?? 1];
}
const fmt = ([r, g, b, a]: RGBA) => `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${+a.toFixed(3)})`;
export function mixColor(a: string, b: string, t: number) {
  const x = parse(a), y = parse(b);
  return fmt(x.map((v, i) => v + (y[i] - v) * t) as RGBA);
}
function mixAny<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number' && typeof b === 'number') return (a + (b - a) * t) as T;
  if (typeof a === 'string' && typeof b === 'string') return (a === b ? a : mixColor(a, b, t)) as T;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => mixAny(v, b[i], t)) as T;
  if (a && b && typeof a === 'object') {
    const o: Record<string, unknown> = {};
    for (const k of Object.keys(a)) o[k] = mixAny((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], t);
    return o as T;
  }
  return t < 0.5 ? a : b;
}

/** Hora (0–24, com fração) → paleta. Madrugada escura, aurora e pôr do sol rosados, dia claro. */
const KEYS: [number, Mood][] = [[0, 'night'], [4.6, 'night'], [6, 'dusk'], [7.6, 'day'], [16, 'day'], [18, 'dusk'], [19.8, 'night'], [24, 'night']];
const BGS: Record<Mood, string> = { day: '#0b5d72', dusk: '#2a2a5e', night: '#030817' };
function at<T>(h: number, pick: (m: Mood) => T): T {
  const x = ((h % 24) + 24) % 24;
  for (let i = 1; i < KEYS.length; i++) {
    const [h1, m1] = KEYS[i], [h0, m0] = KEYS[i - 1];
    if (x <= h1) {
      const t = (x - h0) / (h1 - h0), e = t * t * (3 - 2 * t);
      return m0 === m1 ? pick(m0) : mixAny(pick(m0), pick(m1), e);
    }
  }
  return pick('night');
}
export const paletteAt = (h: number): Palette => at(h, m => PAL[m]);
export const bgAt = (h: number): string => at(h, m => BGS[m]);
/** Cor do céu de cada hora, clara o bastante para aparecer na barra de horário escura. */
const TINT: Record<Mood, string> = { day: '#7fd3e8', dusk: '#ff7a59', night: '#6d5bd8' };
export const skyTint = (h: number): string => at(h, m => TINT[m]);
/** 0 de dia, 1 de noite: decide a cor do texto dos nomes no mapa. */
export const darkness = (h: number): number => at(h, m => (m === 'night' ? 1 : m === 'dusk' ? 0.35 : 0));

export async function loadWorld(): Promise<World> {
  const r = await fetch(new URL('world.json', document.baseURI));
  if (!r.ok) throw new Error('Não deu para carregar o mapa (world.json ' + r.status + ')');
  return r.json();
}

/* Prédios: quarteirões com altura; a cor vem de um sorteio estável entre 4 tons pastel */
function buildings(w: World) {
  return {
    type: 'FeatureCollection' as const,
    features: w.buildings.map((b, i) => {
      const r: Ring = b.slice(0, 8);
      return { type: 'Feature' as const, properties: { h: b[8], t: (i * 2654435761 >>> 0) % 4 }, geometry: { type: 'Polygon' as const, coordinates: [ring(r)] } };
    })
  };
}

export function worldSources(w: World): Record<string, SourceSpecification> {
  // o traçado tem a resolução do zoom 9: acima disso o MapLibre só amplia, sem recortar tiles novos
  const G = { type: 'geojson' as const, maxzoom: 9 };
  const cov = (k: keyof World['cover']) => ({ ...G, data: polys(w.cover[k]), tolerance: 0.3 });
  return {
    bathy0: { ...G, maxzoom: 7, data: polys(w.bathy[2]), tolerance: 1 },
    bathy1: { ...G, maxzoom: 7, data: polys(w.bathy[1]), tolerance: 1 },
    bathy2: { ...G, maxzoom: 8, data: polys(w.bathy[0]), tolerance: 0.6 },
    land: { ...G, data: polys(w.land), tolerance: 0.25 },
    sand: cov('sand'), meadow: cov('meadow'), forest: cov('forest'), dense: cov('dense'), urban: cov('urban'), paved: cov('paved'),
    roads: { ...G, data: lines(w.roads), tolerance: 0.35 },
    rail: { ...G, data: lines({ rail: w.rail }) },
    bld: { ...G, data: buildings(w) },
    labels: { type: 'geojson', data: {
      type: 'FeatureCollection', features: PLACES.map((p, i) => ({
        type: 'Feature', properties: { img: 'lbl-' + i, kind: p.kind, rank: p.kind === 'cidade' ? 0 : p.kind === 'natureza' ? 2 : p.kind === 'bairro' ? 1 : 3 },
        geometry: { type: 'Point', coordinates: LL(p.x, p.y) }
      }))
    } }
  };
}

const roadW = (base: number) => ['interpolate', ['exponential', 1.6], ['zoom'], 6, base * 0.25, 8, base, 10, base * 3.2] as unknown as number;
const isK = (k: string): FilterSpecification => ['==', ['get', 'k'], k];

export function worldLayers(p: Palette): LayerSpecification[] {
  const fill = (id: string, color: string, extra: object = {}): LayerSpecification =>
    ({ id, type: 'fill', source: id, paint: { 'fill-color': color, 'fill-antialias': true, ...extra } }) as LayerSpecification;
  return [
    fill('bathy0', p.sea[1]),
    fill('bathy1', p.sea[2]),
    fill('bathy2', p.sea[3], { 'fill-opacity': 0.9 }),
    { id: 'surf', type: 'line', source: 'land', paint: { 'line-color': p.surf, 'line-opacity': 0.55, 'line-blur': 3,
      'line-width': ['interpolate', ['linear'], ['zoom'], 6, 2, 9, 8, 11, 16] } },
    fill('land', p.land),
    fill('meadow', p.meadow),
    fill('forest', p.forest),
    fill('dense', p.dense),
    fill('sand', p.sand),
    fill('urban', p.urban),
    fill('paved', p.paved),
    { id: 'relief', type: 'hillshade', source: 'demShade',
      paint: { 'hillshade-method': 'standard', 'hillshade-illumination-direction': 315, 'hillshade-exaggeration': 0.55, 'hillshade-shadow-color': p.shade, 'hillshade-highlight-color': p.light, 'hillshade-accent-color': 'rgba(0,0,0,0)' } },
    { id: 'coast', type: 'line', source: 'land', paint: { 'line-color': p.surf, 'line-opacity': 0.9, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.4, 10, 1.6] } },
    { id: 'rail', type: 'line', source: 'rail', minzoom: 7.5, paint: { 'line-color': p.rail, 'line-width': roadW(1), 'line-dasharray': [3, 2] } },
    { id: 'local', type: 'line', source: 'roads', filter: isK('local'), minzoom: 7.3, layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': p.local, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 7.3, 0, 8.2, 0.85], 'line-width': roadW(0.9) } },
    { id: 'main-case', type: 'line', source: 'roads', filter: isK('main'), minzoom: 6.8, layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': p.mainCase, 'line-width': roadW(2.4) } },
    { id: 'main', type: 'line', source: 'roads', filter: isK('main'), minzoom: 6.8, layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': p.main, 'line-width': roadW(1.3) } },
    { id: 'hwy-case', type: 'line', source: 'roads', filter: isK('hwy'), layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': p.hwyCase, 'line-width': roadW(3.6) } },
    { id: 'hwy', type: 'line', source: 'roads', filter: isK('hwy'), layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': p.hwy, 'line-width': roadW(1.9) } }
  ];
}

export function bldColor(p: Palette) {
  return ['interpolate', ['linear'], ['get', 'h'],
    0, ['match', ['get', 't'], 0, p.bld[0], 1, p.bld[1], 2, p.bld[2], p.bld[3]],
    1600, ['match', ['get', 't'], 0, p.bld[0], 1, p.bld[1], 2, p.bld[2], p.bld[3]],
    4200, p.bldTop] as unknown as string;
}

/* Troca a paleta inteira sem recarregar o estilo */
export function applyPalette(m: MLMap, p: Palette, bg: string) {
  const set = (id: string, prop: string, v: unknown) => { if (m.getLayer(id)) (m.setPaintProperty as (a: string, b: string, c: unknown) => void).call(m, id, prop, v); };
  m.setSky(p.sky);
  set('bg', 'background-color', bg);
  set('bathy0', 'fill-color', p.sea[1]); set('bathy1', 'fill-color', p.sea[2]); set('bathy2', 'fill-color', p.sea[3]);
  set('surf', 'line-color', p.surf); set('coast', 'line-color', p.surf);
  for (const k of ['land', 'meadow', 'forest', 'dense', 'sand', 'urban', 'paved'] as const) set(k, 'fill-color', p[k]);
  set('relief', 'hillshade-shadow-color', p.shade); set('relief', 'hillshade-highlight-color', p.light);
  set('rail', 'line-color', p.rail); set('local', 'line-color', p.local);
  set('main-case', 'line-color', p.mainCase); set('main', 'line-color', p.main);
  set('hwy-case', 'line-color', p.hwyCase); set('hwy', 'line-color', p.hwy);
  set('bld', 'fill-extrusion-color', bldColor(p));
}

/* Nomes dos lugares: desenhados em canvas com a fonte do app e enviados como imagem (sem servidor de glifos) */
export async function addLabels(m: MLMap, p: Palette) {
  try { await Promise.all([document.fonts.load('600 15px "Josefin Sans"'), document.fonts.load('700 30px "Josefin Sans"'), document.fonts.load('italic 500 15px Figtree')]); } catch { /* usa a fonte reserva */ }
  const pr = 2;
  PLACES.forEach((pl, i) => {
    const big = pl.kind === 'cidade', nat = pl.kind === 'natureza';
    const size = big ? 19 : nat ? 13 : pl.kind === 'bairro' ? 13 : 12;
    const font = big ? `700 ${size}px "Josefin Sans", sans-serif` : nat ? `italic 500 ${size}px Figtree, sans-serif` : `600 ${size}px "Josefin Sans", sans-serif`;
    const c = document.createElement('canvas');
    const g = c.getContext('2d')!;
    g.font = font;
    const track = big ? 0.8 : pl.kind === 'bairro' ? 0.3 : 0;
    const text = pl.name;
    const w = Math.ceil(g.measureText(text).width + track * text.length) + 12;
    const h = Math.ceil(size * 1.5) + 8;
    c.width = w * pr; c.height = h * pr;
    g.scale(pr, pr);
    g.font = font; g.textBaseline = 'middle'; g.textAlign = 'left';
    (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = track + 'px';
    g.lineJoin = 'round'; g.lineWidth = big ? 5 : 3.5; g.strokeStyle = p.halo;
    g.strokeText(text, 6, h / 2 + 1);
    const lightText = parse(p.label).slice(0, 3).reduce((a, b) => a + b, 0) > 500;
    g.fillStyle = nat ? (lightText ? '#9fe9ff' : '#1f6f74') : p.label;
    g.fillText(text, 6, h / 2 + 1);
    const data = g.getImageData(0, 0, c.width, c.height);
    const id = 'lbl-' + i;
    if (m.hasImage(id)) m.updateImage(id, data); else m.addImage(id, data, { pixelRatio: pr });
  });
}

export const labelLayers: LayerSpecification[] = [
  { id: 'lbl-hood', type: 'symbol', source: 'labels', minzoom: 7.6, filter: ['match', ['get', 'rank'], [1, 3], true, false],
    layout: { 'icon-image': ['get', 'img'], 'icon-pitch-alignment': 'viewport', 'icon-padding': 2, 'symbol-sort-key': ['get', 'rank'] },
    paint: { 'icon-opacity': ['interpolate', ['linear'], ['zoom'], 7.6, 0, 8, 1] } },
  { id: 'lbl-nat', type: 'symbol', source: 'labels', minzoom: 6.9, filter: ['==', ['get', 'rank'], 2],
    layout: { 'icon-image': ['get', 'img'], 'icon-pitch-alignment': 'viewport', 'icon-padding': 2 } },
  { id: 'lbl-city', type: 'symbol', source: 'labels', filter: ['==', ['get', 'rank'], 0],
    layout: { 'icon-image': ['get', 'img'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 6, 0.7, 9, 1.1], 'icon-pitch-alignment': 'viewport', 'icon-padding': 4 } }
];

export const DEM = { type: 'raster-dem' as const, tileSize: 512, encoding: 'terrarium' as const, minzoom: 6, maxzoom: 7, bounds: TILE_BOUNDS };
