import { useEffect, useState } from 'react';
import { kindOf } from './data/kinds';
import { TOP } from './data/top';
import type { RegionId, Spot } from './types';

export const pad2 = (n: number) => String(n).padStart(2, '0');
export const money = (n: number) => '$' + Math.round(n).toLocaleString('pt-BR');
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const avail = (s: Spot, h: number) => {
  if (!s.time) return true;
  const { from: a, to: b } = s.time;
  return a <= b ? h >= a && h < b : h >= a || h < b;
};
export const fmtTime = (s: Spot) => (s.time ? `${pad2(s.time.from)}h às ${pad2(s.time.to)}h` : 'Qualquer hora');

export interface Filters {
  all: boolean;              // false = só os essenciais (data/top.ts)
  hidden: string[];          // subcategorias escondidas (ids de KINDS)
  region: RegionId | '';
  diff: 0 | 1 | 2 | 3;
  q: string;
  hideFound: boolean;
  favOnly: boolean;
  sure: boolean;
}

export function matches(s: Spot, f: Filters, found: Set<string>, favs: Set<string>, regionName: (id: RegionId) => string) {
  // a busca procura em tudo; favoritos nunca somem
  if (!f.all && !f.q.trim() && !TOP.has(s.id) && !favs.has(s.id)) return false;
  if (f.hidden.includes(kindOf(s))) return false;
  if (f.region && s.region !== f.region) return false;
  if (f.diff && s.diff !== f.diff) return false;
  if (f.hideFound && found.has(s.id)) return false;
  if (f.favOnly && !favs.has(s.id)) return false;
  if (f.sure && s.conf !== 'alta') return false;
  if (f.q.trim()) {
    const hay = norm([s.title, s.area, s.summary, s.desc, s.reward, regionName(s.region), ...(s.codes ?? []).map(c => c.code)].join(' '));
    if (!norm(f.q).split(/\s+/).filter(Boolean).every(w => hay.includes(w))) return false;
  }
  return true;
}

/** Ordem curta para visitar até `n` pontos: vizinho mais próximo a partir de `start`, depois desfaz os cruzamentos (2-opt). */
export function planRoute(spots: Spot[], start: { x: number; y: number }, n: number): Spot[] {
  const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  const left = [...spots], out: Spot[] = [];
  let at = start;
  while (left.length && out.length < n) {
    let k = 0;
    for (let i = 1; i < left.length; i++) if (d(at, left[i]) < d(at, left[k])) k = i;
    at = left[k];
    out.push(left.splice(k, 1)[0]);
  }
  for (let better = true; better;) {
    better = false;
    for (let i = 1; i < out.length - 1; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i - 1], b = out[i], c = out[j], e = out[j + 1];
      if (d(a, c) + (e ? d(b, e) : 0) < d(a, b) + (e ? d(c, e) : 0) - 0.01) {
        out.splice(i, j - i + 1, ...out.slice(i, j + 1).reverse());
        better = true;
      }
    }
  }
  return out;
}

export function useStored<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => {
    try { const s = localStorage.getItem(key); return s ? { ...init, ...JSON.parse(s) } as T : init; } catch { return init; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* armazenamento indisponível */ } }, [key, v]);
  return [v, setV] as const;
}

/** Igual a useStored, mas para listas (não mistura com o valor inicial). */
export function useStoredList(key: string) {
  const [v, setV] = useState<string[]>(() => {
    try { const s = localStorage.getItem(key); const a = s ? JSON.parse(s) : []; return Array.isArray(a) ? a.map(String) : []; } catch { return []; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* armazenamento indisponível */ } }, [key, v]);
  return [v, setV] as const;
}

export function useMedia(q: string) {
  const [m, setM] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q), on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [q]);
  return m;
}

export async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
