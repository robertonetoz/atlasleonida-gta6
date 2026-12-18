import { useMemo, useRef, type CSSProperties, type PointerEvent } from 'react';
import { avail, pad2 } from '../lib';
import type { Spot } from '../types';
import { Ico } from './Icon';
import { skyTint } from '../map/world';

const TINTS = Array.from({ length: 24 }, (_, h) => skyTint(h + 0.5));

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
  /* arrastar pela faixa troca a hora continuamente: o céu do mapa acompanha */
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef(false);
  const hourAt = (x: number) => {
    const r = box.current!.getBoundingClientRect();
    return Math.max(0, Math.min(23, Math.floor(((x - r.left - 12) / (r.width - 24)) * 24)));
  };
  const move = (e: PointerEvent) => {
    if (!drag.current) return;
    const nh = hourAt(e.clientX);
    if (nh !== h || !on) set({ on: true, h: nh });
  };
  return (
    <div className={on ? 'timebar on' : 'timebar'}>
      <button className="tb-toggle" aria-pressed={on} onClick={() => set({ on: !on, h })}>
        <Ico name="clock" size={20} />
        <span><b>Hora do jogo</b><small>{on ? 'Filtro ligado' : 'Escolha uma hora'}</small></span>
      </button>
      <div className="tb-hours" role="group" aria-label="Escolher hora do jogo" ref={box}
        onPointerDown={e => { if (e.pointerType === 'mouse' && e.button) return; drag.current = true; box.current!.setPointerCapture(e.pointerId); move(e); }}
        onPointerMove={move} onPointerUp={() => { drag.current = false; }} onPointerCancel={() => { drag.current = false; }}>
        {cols.map((n, hr) => (
          <button key={hr} className={hr === h && on ? 'hr cur' : 'hr'} onClick={() => set({ on: true, h: hr })}
            aria-label={`${pad2(hr)}h: ${n} pontos com horário ativos`} aria-pressed={hr === h && on}>
            <i style={{ height: `${12 + (n / max) * 88}%`, '--sky': TINTS[hr] } as CSSProperties} />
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
