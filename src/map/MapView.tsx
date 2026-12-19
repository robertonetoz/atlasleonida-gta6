import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MLMap, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerSrc from 'maplibre-gl/dist/maplibre-gl-worker.mjs?raw';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { CAT } from '../data/meta';
import type { RegionId, Spot } from '../types';
import { addIcons, CLUSTER_ORDER, clusterImages } from './icons';
import { BOUNDS, colX, COLS, fromLL, LL, type LngLat, MAX_BOUNDS, PH, PW, quadrant, REGION_BOX, rowY, ROWS, type Place } from './poster';
import { addLabels, applyPalette, bgAt, bldColor, darkness, DEM, labelLayers, loadWorld, type Mood, paletteAt, worldLayers, worldSources } from './world';

const CAT_EVENTS = CAT.events.color;

export type { Mood };

// O MapLibre 6 processa o mapa num worker separado. Ele vai embutido como blob,
// assim funciona em qualquer hospedagem, sem depender de como o servidor entrega arquivos .mjs.
maplibregl.setWorkerUrl(URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' })));

export interface MapApi {
  flyTo(x: number, y: number, zoom?: number): void;
  flyRegion(id: RegionId): void;
  showPlace(p: Place | null): void;
  home(): void;
  zoomBy(d: number): void;
  /** centro da tela, em pixels do pôster */
  center(): { x: number; y: number };
  fitSpots(list: Spot[]): void;
  north(): void;
  /** sobrevoo de abertura; `onStart` é chamado quando o mapa carregou e o voo começa */
  intro(onStart?: () => void): void;
}
export interface Pad { top: number; right: number; bottom: number; left: number }
export interface MapSpot { spot: Spot; found: boolean; dim: boolean }

interface Props {
  spots: MapSpot[];
  selected: Spot | null;
  /** paradas da rota, na ordem */
  route: Spot[];
  routeDone: Set<string>;
  grid: boolean;
  three: boolean;
  towers: boolean;
  /** hora do jogo com fração (0–24); a paleta do mapa acompanha */
  clock: number;
  pad: Pad;
  onSpot(id: string): void;
  onClear(): void;
  onBearing(deg: number): void;
}

const PITCH_3D = 58, BEARING_3D = -14;
/* contagem por categoria dentro de cada grupo de pontos */
const CLUSTER_PROPS = Object.fromEntries(CLUSTER_ORDER.map(c => [c, ['+', ['case', ['==', ['get', 'cat'], c], 1, 0]]]));
const NOT_CLUSTER = ['!', ['has', 'point_count']] as const;

/* Linhas da grade do pôster (A–M, 1–9) */
function gridLines() {
  const f: { type: 'Feature'; properties: object; geometry: { type: 'LineString'; coordinates: LngLat[] } }[] = [];
  for (let i = 0; i <= COLS; i++) f.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [LL(colX(i), 0), LL(colX(i), PH)] } });
  for (let j = 0; j <= ROWS; j++) {
    const y = Math.min(PH, Math.max(0, rowY(j)));
    f.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [LL(0, y), LL(PW, y)] } });
  }
  return { type: 'FeatureCollection' as const, features: f };
}

const demUrl = new URL('dem/', document.baseURI).href + '{z}/{x}/{y}.png';

function style(clock: number): StyleSpecification {
  return {
    version: 8,
    sky: paletteAt(clock).sky,
    // sem transições automáticas: a troca de dia e noite e o pulso já animam quadro a quadro
    transition: { duration: 0, delay: 0 },
    sources: {
      dem: { ...DEM, tiles: [demUrl] },
      demShade: { ...DEM, tiles: [demUrl] },
      grid: { type: 'geojson', data: gridLines() },
      route: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      spots: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 34, clusterMaxZoom: 8,
        clusterProperties: { ...CLUSTER_PROPS, lit: ['+', ['case', ['get', 'dim'], 0, 1]] } as never }
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': bgAt(clock) } },
      { id: 'grid', type: 'line', source: 'grid', layout: { visibility: 'none' },
        paint: { 'line-color': '#173a44', 'line-opacity': 0.45, 'line-width': 1, 'line-dasharray': [5, 4] } },
      // anel pulsando em volta dos eventos ao vivo (animado em pulse())
      { id: 'spots-live', type: 'circle', source: 'spots', filter: ['==', ['get', 'live'], true],
        paint: { 'circle-radius': 12, 'circle-color': CAT_EVENTS, 'circle-opacity': 0.2, 'circle-stroke-width': 3,
          'circle-stroke-color': '#ff5a00', 'circle-stroke-opacity': 0.9, 'circle-pitch-alignment': 'viewport',
          // sem transição: o pulso troca os valores ~24 vezes por segundo
          'circle-radius-transition': { duration: 0 }, 'circle-opacity-transition': { duration: 0 },
          'circle-stroke-opacity-transition': { duration: 0 } } },
      // rota sugerida: traço claro sobre base escura, legível de dia e de noite
      { id: 'route-case', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#1b0f2e', 'line-width': 8, 'line-opacity': 0.85 } },
      { id: 'route-line', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffd166', 'line-width': 4, 'line-dasharray': [0.2, 2] } },
      { id: 'spots', type: 'symbol', source: 'spots', filter: NOT_CLUSTER as never,
        layout: { 'icon-image': ['get', 'icon'], 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': ['get', 'y'],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 6, 0.42, 7.5, 0.54, 9, 0.76, 10.5, 0.9] },
        paint: { 'icon-opacity': ['case', ['get', 'dim'], 0.25, 1] } },
      // grupos: anel com a mistura de categorias e o total no meio (imagens desenhadas em icons.ts)
      { id: 'clusters', type: 'symbol', source: 'spots', filter: ['has', 'point_count'],
        layout: { 'icon-image': ['concat', 'cl', ...CLUSTER_ORDER.flatMap(c => ['-', ['to-string', ['get', c]]])] as never,
          'icon-allow-overlap': true, 'icon-ignore-placement': true,
          'icon-size': ['interpolate', ['linear'], ['get', 'point_count'], 2, 0.6, 12, 0.78, 40, 0.98] },
        paint: { 'icon-opacity': ['case', ['>', ['get', 'lit'], 0], 1, 0.4] } }
    ]
  };
}

export const MapView = forwardRef<MapApi, Props>(function MapView({ spots, selected, route, routeDone, grid, three, towers, clock, pad, onSpot, onClear, onBearing }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const ready = useRef(false);
  const selMarker = useRef<maplibregl.Marker | null>(null);
  const placeMarker = useRef<maplibregl.Marker | null>(null);
  const gridMarkers = useRef<maplibregl.Marker[]>([]);
  const waiting = useRef<(() => void)[]>([]);
  const whenReady = (fn: () => void) => { if (ready.current) fn(); else waiting.current.push(fn); };
  const clockNow = useRef(clock);   // hora que o mapa está mostrando agora (anima até `clock`)
  const latest = useRef({ spots, onSpot, onClear, onBearing, pad, three });
  latest.current = { spots, onSpot, onClear, onBearing, pad, three };
  const cam = () => (latest.current.three ? { pitch: PITCH_3D, bearing: BEARING_3D } : { pitch: 0, bearing: 0 });

  useImperativeHandle(ref, () => ({
    flyTo(x, y, zoom) {
      const m = map.current; if (!m) return;
      m.flyTo({ center: LL(x, y), zoom: Math.max(zoom ?? 8.7, m.getZoom()), padding: latest.current.pad, speed: 1.5 });
    },
    flyRegion(id) {
      const m = map.current; if (!m) return;
      const [[x0, y0], [x1, y1]] = REGION_BOX[id];
      const p = latest.current.pad;
      m.fitBounds([LL(x0, y1), LL(x1, y0)], { padding: { top: p.top + 20, left: p.left + 20, right: p.right + 20, bottom: p.bottom + 20 }, duration: 900, maxZoom: 8.6 });
    },
    showPlace(p) {
      const m = map.current; if (!m) return;
      placeMarker.current?.remove(); placeMarker.current = null;
      if (!p) return;
      const d = document.createElement('div');
      d.className = 'placepin';
      const b = document.createElement('b'); b.textContent = p.name;
      const s = document.createElement('span'); s.textContent = `Quadrante ${quadrant(p.x, p.y)}`;
      d.append(b, s);
      placeMarker.current = new maplibregl.Marker({ element: d, anchor: 'bottom' }).setLngLat(LL(p.x, p.y)).addTo(m);
      m.flyTo({ center: LL(p.x, p.y), zoom: Math.max(8.4, m.getZoom()), padding: latest.current.pad, speed: 1.5 });
    },
    home() {
      const m = map.current; if (!m) return;
      const c = m.cameraForBounds(BOUNDS, { padding: latest.current.pad });
      if (c) m.easeTo({ ...c, ...cam(), zoom: (c.zoom ?? 7) + (latest.current.three ? 0.35 : 0), duration: 1100 });
    },
    center() {
      const c = map.current?.getCenter();
      return c ? fromLL(c.lng, c.lat) : { x: PW / 2, y: PH / 2 };
    },
    fitSpots(list) {
      const m = map.current; if (!m || !list.length) return;
      const xs = list.map(s => s.x), ys = list.map(s => s.y), p = latest.current.pad;
      m.fitBounds([LL(Math.min(...xs), Math.max(...ys)), LL(Math.max(...xs), Math.min(...ys))],
        { padding: { top: p.top + 50, left: p.left + 40, right: p.right + 40, bottom: p.bottom + 40 }, duration: 1100, maxZoom: 9.2, pitch: latest.current.three ? 40 : 0 });
    },
    zoomBy(d) { const m = map.current; if (m) m.easeTo({ zoom: m.getZoom() + d, duration: 300 }); },
    north() { map.current?.easeTo({ bearing: 0, duration: 600 }); },
    intro(onStart) {
      const m = map.current; if (!m || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      // abre rente ao mar, ao sul de Vice City, olhando para o norte; sobrevoa a cidade e sobe até ver Leonida inteira
      m.jumpTo({ center: LL(1990, 2650), zoom: 8.45, pitch: 74, bearing: 20 });
      let stop = false;
      const cancel = () => { stop = true; };
      for (const ev of ['mousedown', 'touchstart', 'wheel'] as const) m.once(ev, cancel);
      whenReady(() => {
        if (stop) return;
        onStart?.();
        m.easeTo({ center: LL(1860, 1930), zoom: 8.7, pitch: 68, bearing: -6, duration: 3800, easing: t => 1 - (1 - t) ** 2, essential: false });
        m.once('moveend', () => {
          if (!stop) m.flyTo({ center: LL(1560, 1850), zoom: 7.45, pitch: PITCH_3D, bearing: BEARING_3D, duration: 3200, curve: 1.3, essential: false });
        });
      });
    }
  }), []);

  /* Cria o mapa uma vez */
  useEffect(() => {
    const el = box.current!;
    const m = new maplibregl.Map({
      container: el, style: style(clockNow.current), bounds: BOUNDS, fitBoundsOptions: { padding: latest.current.pad },
      minZoom: 5.6, maxZoom: 11, maxBounds: MAX_BOUNDS, renderWorldCopies: false, attributionControl: false,
      maxPitch: 78, fadeDuration: 0
    });
    m.on('rotate', () => latest.current.onBearing(m.getBearing()));
    map.current = m;
    if (import.meta.env.DEV) (window as unknown as { __map: MLMap }).__map = m;
    m.on('error', e => console.error('[mapa]', e.error?.message ?? e));
    clusterImages(m);

    const t = document.createElement('div');
    t.className = 'maptip'; el.appendChild(t);

    m.on('load', async () => {
      addIcons(m);
      try {
        const w = await loadWorld();
        if (map.current !== m) return;
        const p = paletteAt(clockNow.current);
        for (const [id, src] of Object.entries(worldSources(w))) m.addSource(id, src);
        for (const l of worldLayers(p)) m.addLayer(l, 'grid');
        m.addLayer({ id: 'bld', type: 'fill-extrusion', source: 'bld', minzoom: 7,
          paint: {
            'fill-extrusion-color': bldColor(p),
            'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 7, 0, 8, ['get', 'h']],
            'fill-extrusion-opacity': 0.95, 'fill-extrusion-vertical-gradient': true
          } }, 'spots-live');
        await addLabels(m, p);
        for (const l of labelLayers) m.addLayer(l, 'spots-live');
      } catch (e) { console.error('[mapa]', e); }
      ready.current = true;
      pushSpots();
      pulse(m);
      waiting.current.splice(0).forEach(f => { try { f(); } catch (e) { console.error('[mapa]', e); } });
    });

    m.on('mousemove', e => {
      if (!ready.current) return;
      const s = m.queryRenderedFeatures(e.point, { layers: ['spots', 'clusters'] })[0];
      const sp = s && latest.current.spots.find(q => q.spot.id === s.properties.id)?.spot;
      const tip = (title: string, sub: string) => {
        t.replaceChildren();
        const b = document.createElement('b'); b.textContent = title;
        const i = document.createElement('span'); i.textContent = sub;
        t.append(b, i);
      };
      if (s?.properties.cluster) {
        const parts = CLUSTER_ORDER.filter(c => s.properties[c]).map(c => `${s.properties[c]} ${CAT[c].short.toLowerCase()}`);
        tip(`${s.properties.point_count} pontos aqui`, parts.join(', ') + '. Clique para aproximar.');
      } else if (sp) tip(sp.title, `${CAT[sp.cat].name} em ${sp.area}`);
      if (sp || s?.properties.cluster) {
        t.style.transform = `translate(${e.point.x + 16}px, ${e.point.y - 14}px)`;
        t.classList.add('on');
        m.getCanvas().style.cursor = 'pointer';
      } else {
        t.classList.remove('on');
        m.getCanvas().style.cursor = '';
      }
    });
    m.on('mouseout', () => t.classList.remove('on'));
    m.on('movestart', () => t.classList.remove('on'));
    m.on('click', e => {
      if (!ready.current) return;
      const r = 8;
      const near: [[number, number], [number, number]] = [[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]];
      const cl = m.queryRenderedFeatures(near, { layers: ['clusters'] })[0];
      if (cl) {
        const at = (cl.geometry as unknown as { coordinates: LngLat }).coordinates;
        void (m.getSource('spots') as GeoJSONSource).getClusterExpansionZoom(Number(cl.properties.cluster_id))
          .then(z => m.easeTo({ center: at, zoom: Math.min(10, z + 0.3), duration: 700 }));
        return;
      }
      const s = m.queryRenderedFeatures(near, { layers: ['spots'] });
      if (s.length) latest.current.onSpot(String(s[0].properties.id));
      else { latest.current.onClear(); placeMarker.current?.remove(); placeMarker.current = null; }
    });

    const ro = new ResizeObserver(() => m.resize());
    ro.observe(el);
    return () => { ro.disconnect(); m.remove(); map.current = null; ready.current = false; waiting.current = []; };
  }, []);

  /** Faz o anel dos eventos ao vivo crescer e sumir, num ciclo de 1,8 s (~24 quadros por segundo). */
  function pulse(m: MLMap) {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let last = 0;
    const tick = (now: number) => {
      if (map.current !== m) return;
      requestAnimationFrame(tick);
      if (now - last < 42 || document.hidden || !m.getLayer('spots-live')) return;
      last = now;
      const z = m.getZoom();
      const base = z < 7 ? 8 : z < 9 ? 8 + (z - 7) * 3.5 : 15;
      const t = still ? 0.3 : (now % 1800) / 1800;
      m.setPaintProperty('spots-live', 'circle-radius', base * (1 + t * 0.9));
      m.setPaintProperty('spots-live', 'circle-stroke-opacity', Math.pow(1 - t, 1.3));
      m.setPaintProperty('spots-live', 'circle-opacity', 0.28 * (1 - t));
    };
    requestAnimationFrame(tick);
  }

  function pushSpots() {
    const m = map.current; if (!m || !ready.current) return;
    const src = m.getSource('spots') as GeoJSONSource | undefined; if (!src) return;
    src.setData({
      type: 'FeatureCollection',
      features: latest.current.spots.map(({ spot, found, dim }) => ({
        type: 'Feature', geometry: { type: 'Point', coordinates: LL(spot.x, spot.y) },
        properties: { id: spot.id, cat: spot.cat, icon: found ? spot.cat + '-ok' : spot.cat, dim, y: spot.y, live: spot.cat === 'events' && !dim && !found }
      }))
    });
  }
  useEffect(pushSpots, [spots]);

  /* Marcador pulsante do ponto escolhido */
  useEffect(() => {
    const m = map.current; if (!m) return;
    selMarker.current?.remove(); selMarker.current = null;
    if (!selected) return;
    const c = CAT[selected.cat];
    const d = document.createElement('div');
    d.className = 'selmark';
    d.style.setProperty('--c', c.color);
    d.innerHTML = `<i></i><span class="sm-o" data-shape="${selected.cat}"><span class="sm-i" data-shape="${selected.cat}"><svg viewBox="0 0 24 24" width="20" height="20"><path d="${c.icon}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span></span>`;
    selMarker.current = new maplibregl.Marker({ element: d, anchor: 'center' }).setLngLat(LL(selected.x, selected.y)).addTo(m);
  }, [selected]);

  /* Rota: linha entre as paradas e um número em cada uma (o número aparece mesmo com o ponto dentro de um grupo) */
  const routeMarkers = useRef<maplibregl.Marker[]>([]);
  useEffect(() => {
    const m = map.current; if (!m) return;
    whenReady(() => {
      routeMarkers.current.forEach(k => k.remove());
      (m.getSource('route') as GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: route.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route.map(s => LL(s.x, s.y)) } }] : []
      });
      const next = route.find(s => !routeDone.has(s.id));
      routeMarkers.current = route.map((s, i) => {
        const d = document.createElement('button');
        d.className = 'routepin' + (routeDone.has(s.id) ? ' done' : s === next ? ' next' : '');
        d.textContent = String(i + 1);
        d.setAttribute('aria-label', `Parada ${i + 1}: ${s.title}`);
        d.addEventListener('click', e => { e.stopPropagation(); latest.current.onSpot(s.id); });
        return new maplibregl.Marker({ element: d, anchor: 'bottom', offset: [0, -14] }).setLngLat(LL(s.x, s.y)).addTo(m);
      });
    });
  }, [route, routeDone]);

  /* 3D: terreno gerado do pôster + câmera inclinada */
  useEffect(() => {
    const m = map.current; if (!m) return;
    const apply = () => {
      m.setTerrain(three ? { source: 'dem', exaggeration: 1 } : null);
      if (m.getLayer('relief')) m.setPaintProperty('relief', 'hillshade-exaggeration', three ? 0.5 : 0.4);
      m.easeTo({ ...cam(), duration: 1100 });
    };
    whenReady(apply);
  }, [three]);

  /* Prédios */
  useEffect(() => {
    const m = map.current; if (!m) return;
    const apply = () => { if (m.getLayer('bld')) m.setLayoutProperty('bld', 'visibility', towers ? 'visible' : 'none'); };
    whenReady(apply);
  }, [towers]);

  /* Céu conforme a hora do jogo: a paleta inteira desliza até a hora nova (pelo caminho mais curto do relógio),
     passando pelo pôr do sol ou pela aurora. Os nomes são redesenhados quando a luz vira. */
  useEffect(() => {
    const m = map.current; if (!m) return;
    let raf = 0;
    whenReady(() => {
      const from = clockNow.current;
      const d = ((clock - from + 36) % 24) - 12;
      if (Math.abs(d) < 0.01) return;
      const dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.min(1600, 520 + Math.abs(d) * 95);
      const t0 = performance.now();
      let dark = darkness(from) > 0.5, last = 0;
      const step = (now: number) => {
        const k = dur ? Math.min(1, (now - t0) / dur) : 1;
        const v = from + d * (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
        clockNow.current = (v + 24) % 24;
        if (k === 1 || now - last > 33) {
          last = now;
          const p = paletteAt(v);
          applyPalette(m, p, bgAt(v));
          const dk = darkness(v) > 0.5;
          if (dk !== dark && k < 1) { dark = dk; void addLabels(m, p); }
        }
        if (k < 1) raf = requestAnimationFrame(step);
        else void addLabels(m, paletteAt(clock));
      };
      raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [clock]);

  /* Grade do pôster */
  useEffect(() => {
    const m = map.current; if (!m) return;
    const apply = () => {
      m.setLayoutProperty('grid', 'visibility', grid ? 'visible' : 'none');
      gridMarkers.current.forEach(k => k.remove()); gridMarkers.current = [];
      if (!grid) return;
      for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
        const y = Math.max(0, rowY(j));
        if (y >= PH) continue;
        const d = document.createElement('div'); d.className = 'gridlbl'; d.textContent = String.fromCharCode(65 + j) + (i + 1);
        gridMarkers.current.push(new maplibregl.Marker({ element: d, anchor: 'top-left' }).setLngLat(LL(colX(i) + 6, y + 6)).addTo(m));
      }
    };
    whenReady(apply);
  }, [grid]);

  return <div ref={box} className="map" role="application" aria-label="Mapa de Leonida. Arraste para mover e use a roda do mouse para aproximar." />;
});
