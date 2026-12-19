import { useState } from 'react';
import { CATS } from '../data/meta';
import type { CatId, Spot } from '../types';
import { Ico } from './Icon';
import { Row } from './Row';

export type RouteFrom = 'visiveis' | 'favoritos' | CatId;

interface Props {
  stops: Spot[];
  found: Set<string>;
  favs: Set<string>;
  sel: string | null;
  onPlan(from: RouteFrom, n: number): void;
  onClear(): void;
  onPick(id: string): void;
  onShow(): void;
}

/** Aba Rota: escolhe de onde tirar as paradas e quantas, e lista a ordem sugerida. */
export function RoutePanel({ stops, found, favs, sel, onPlan, onClear, onPick, onShow }: Props) {
  const [from, setFrom] = useState<RouteFrom>('visiveis');
  const [n, setN] = useState(6);
  const next = stops.find(s => !found.has(s.id));
  const done = stops.filter(s => found.has(s.id)).length;

  if (stops.length) return (
    <div className="side-scroll">
      <div className="route-top">
        <b>{next ? `${done} de ${stops.length} paradas feitas` : 'Rota completa'}</b>
        <span>Marque cada ponto como encontrado para passar à próxima parada.</span>
        <div className="route-act">
          {next && <button className="btn sunset" onClick={() => onPick(next.id)}>Ir à próxima parada</button>}
          <button className="btn ghost" onClick={onShow}>Ver a rota</button>
          <button className="btn ghost" onClick={onClear}>{next ? 'Desfazer rota' : 'Montar outra'}</button>
        </div>
      </div>
      <ol className="route-list">
        {stops.map(s => (
          <li key={s.id} className={found.has(s.id) ? 'done' : s === next ? 'next' : ''}>
            <Row s={s} found={found.has(s.id)} fav={favs.has(s.id)} sel={sel === s.id} onPick={onPick} />
          </li>
        ))}
      </ol>
    </div>
  );

  return (
    <div className="side-scroll pad">
      <p className="muted route-intro">Escolha as paradas e o Atlas põe os pontos numa ordem curta, sem vai e volta. A rota começa no ponto mais perto do centro do mapa.</p>
      <label className="field">
        <span>Passar por</span>
        <select value={from} onChange={e => setFrom(e.target.value as RouteFrom)}>
          <option value="visiveis">O que está visível no mapa</option>
          <option value="favoritos">Meus favoritos</option>
          {CATS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <div className="field">
        <span>Número de paradas</span>
        <div className="seg" role="group" aria-label="Número de paradas">
          {[4, 6, 8, 12].map(k => <button key={k} aria-pressed={n === k} onClick={() => setN(k)}>{k}</button>)}
        </div>
      </div>
      <button className="btn sunset" onClick={() => onPlan(from, n)}><Ico name="route" />Montar rota</button>
      <p className="muted">A linha liga os pontos em reta: dentro do jogo, siga o GPS. Pontos já encontrados ficam de fora, e, com uma hora escolhida, também os que não acontecem nela.</p>
    </div>
  );
}
