import { useMemo } from 'react';
import { avail, pad2 } from '../lib';
import type { Spot } from '../types';
import { Ico } from './Icon';

interface Props {
  spots: Spot[];
  on: boolean;
  h: number;
  set(v: { on: boolean; h: number }): void;
}

/** Faixa de 24 horas: cada coluna mostra quantos pontos com horário estão ativos naquela hora. */
export function TimeBar({ spots, on, h, set }: Props) {
  const timed = useMemo(() => spots.filter(s => s.time), [spots]);
  const cols = useMemo(() => Array.from({ length: 24 }, (_, hr) => timed.filter(s => avail(s, hr)).length), [timed]);
  const max = Math.max(1, ...cols);
  const now = on ? spots.filter(s => avail(s, h)).length : spots.length;
  const night = h >= 20 || h < 6;
  const live = spots.filter(s => s.cat === 'events' && (!on || avail(s, h))).length;
  return (
    <div className={on ? 'timebar on' : 'timebar'}>
      <button className="tb-toggle" aria-pressed={on} onClick={() => set({ on: !on, h })}>
        <Ico name="clock" size={20} />
        <span><b>Hora do jogo</b><small>{on ? 'Filtro ligado' : 'Escolha uma hora'}</small></span>
      </button>
      <div className="tb-hours" role="group" aria-label="Escolher hora do jogo">
        {cols.map((n, hr) => (
          <button key={hr} className={hr === h && on ? 'hr cur' : 'hr'} onClick={() => set({ on: true, h: hr })}
            aria-label={`${pad2(hr)}h: ${n} pontos com horário ativos`} aria-pressed={hr === h && on}>
            <i style={{ height: `${12 + (n / max) * 88}%` }} />
            {hr % 6 === 0 && <span>{hr}h</span>}
          </button>
        ))}
      </div>
      <div className="tb-read" aria-live="polite">
        <strong>{on ? `${pad2(h)}:00` : '--:--'}</strong>
        <small>{on ? `${now} ${now === 1 ? 'disponível' : 'disponíveis'} ${night ? 'à noite' : 'de dia'}` : `${now} ${now === 1 ? 'ponto' : 'pontos'}`}</small>
        <small className="tb-live"><i aria-hidden="true" />{live} {live === 1 ? 'evento ao vivo' : 'eventos ao vivo'}</small>
      </div>
    </div>
  );
}
