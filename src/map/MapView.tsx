import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MLMap, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerSrc from 'maplibre-gl/dist/maplibre-gl-worker.mjs?raw';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { CAT } from '../data/meta';
import type { RegionId, Spot } from '../types';
import { addIcons } from './icons';
import { BOUNDS, colX, COLS, LL, type LngLat, MAX_BOUNDS, PH, PW, quadrant, REGION_BOX, rowY, ROWS, type Place } from './poster';
import { addLabels, applyPalette, bldColor, DEM, labelLayers, loadWorld, type Mood, PAL, worldLayers, worldSources } from './world';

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
  north(): void;
  intro(): void;
}
export interface Pad { top: number; right: number; bottom: number; left: number }
export interface MapSpot { spot: Spot; found: boolean; dim: boolean }

interface Props {
  spots: MapSpot[];
  selected: Spot | null;
  grid: boolean;
  three: boolean;
  towers: boolean;
  mood: Mood;
  pad: Pad;
  onSpot(id: string): void;
  onClear(): void;
  onBearing(deg: number): void;
}

const PITCH_3D = 58, BEARING_3D = -14;
const BG: Record<Mood, string> = { day: '#0b5d72', dusk: '#1d2f5c', night: '#030817' };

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

function style(): StyleSpecification {
  return {
    version: 8,
    sky: PAL.day.sky,
    sources: {
      dem: { ...DEM, tiles: [demUrl] },
      demShade: { ...DEM, tiles: [demUrl] },
      grid: { type: 'geojson', data: gridLines() },
      spots: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': BG.day } },
      { id: 'grid', type: 'line', source: 'grid', layout: { visibility: 'none' },
        paint: { 'line-color': '#173a44', 'line-opacity': 0.45, 'line-width': 1, 'line-dasharray': [5, 4] } },
      // anel pulsando em volta dos eventos ao vivo (animado em pulse())
      { id: 'spots-live', type: 'circle', source: 'spots', filter: ['==', ['get', 'live'], true],
        paint: { 'circle-radius': 12, 'circle-color': CAT_EVENTS, 'circle-opacity': 0.2, 'circle-stroke-width': 3,
          'circle-stroke-color': '#ff5a00', 'circle-stroke-opacity': 0.9, 'circle-pitch-alignment': 'viewport',
          // sem transição: o pulso troca os valores ~24 vezes por segundo
          'circle-radius-transition': { duration: 0 }, 'circle-opacity-transition': { duration: 0 },
          'circle-stroke-opacity-transition': { duration: 0 } } },
      { id: 'spots', type: 'symbol', source: 'spots',
        layout: { 'icon-image': ['get', 'icon'], 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': ['get', 'y'],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 6, 0.46, 7.5, 0.6, 9, 0.86, 10.5, 1.02] },
        paint: { 'icon-opacity': ['case', ['get', 'dim'], 0.25, 1] } }
    ]
  };
}

export const MapView = forwardRef<MapApi, Props>(function MapView({ spots, selected, grid, three, towers, mood, pad, onSpot, onClear, onBearing }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const ready = useRef(false);
  const selMarker = useRef<maplibregl.Marker | null>(null);
  const placeMarker = useRef<maplibregl.Marker | null>(null);
  const gridMarkers = useRef<maplibregl.Marker[]>([]);
  const waiting = useRef<(() => void)[]>([]);
  const whenReady = (fn: () => void) => { if (ready.current) fn(); else waiting.current.push(fn); };
  const moodRef = useRef(mood);
  moodRef.current = mood;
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
    zoomBy(d) { const m = map.current; if (m) m.easeTo({ zoom: m.getZoom() + d, duration: 300 }); },
    north() { map.current?.easeTo({ bearing: 0, duration: 600 }); },
    intro() {
      const m = map.current; if (!m) return;
      const go = () => m.flyTo({ center: LL(1560, 1850), zoom: 7.45, pitch: PITCH_3D, bearing: BEARING_3D, duration: 3200, curve: 1.2, essential: false });
      whenReady(go);
    }
  }), []);

  /* Cria o mapa uma vez */
  useEffect(() => {
    const el = box.current!;
    const m = new maplibregl.Map({
      container: el, style: style(), bounds: BOUNDS, fitBoundsOptions: { padding: latest.current.pad },
      minZoom: 5.6, maxZoom: 11, maxBounds: MAX_BOUNDS, renderWorldCopies: false, attributionControl: false,
      maxPitch: 78, fadeDuration: 0
    });
    m.on('rotate', () => latest.current.onBearing(m.getBearing()));
    map.current = m;
    if (import.meta.env.DEV) (window as unknown as { __map: MLMap }).__map = m;
    m.on('error', e => console.error('[mapa]', e.error?.message ?? e));

    const t = document.createElement('div');
    t.className = 'maptip'; el.appendChild(t);

    m.on('load', async () => {
      addIcons(m);
      try {
        const w = await loadWorld();
        if (map.current !== m) return;
        const p = PAL[moodRef.current];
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
      const s = m.queryRenderedFeatures(e.point, { layers: ['spots'] })[0];
      const sp = s && latest.current.spots.find(q => q.spot.id === s.properties.id)?.spot;
      if (sp) {
        t.replaceChildren();
        const b = document.createElement('b'); b.textContent = sp.title;
        const i = document.createElement('span'); i.textContent = `${CAT[sp.cat].name} em ${sp.area}`;
        t.append(b, i);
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
      const s = m.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['spots'] });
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
        properties: { id: spot.id, icon: found ? spot.cat + '-ok' : spot.cat, dim, y: spot.y, live: spot.cat === 'events' && !dim && !found }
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
    d.innerHTML = `<i></i><span><svg viewBox="0 0 24 24" width="20" height="20"><path d="${c.icon}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
    selMarker.current = new maplibregl.Marker({ element: d, anchor: 'center' }).setLngLat(LL(selected.x, selected.y)).addTo(m);
  }, [selected]);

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

  /* Clima conforme a hora do jogo: troca a paleta inteira do mapa */
  useEffect(() => {
    const m = map.current; if (!m) return;
    whenReady(() => { applyPalette(m, PAL[mood], BG[mood]); void addLabels(m, PAL[mood]); });
  }, [mood]);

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
