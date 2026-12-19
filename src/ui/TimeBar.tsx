import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { avail, pad2 } from '../lib';
import type { Spot } from '../types';
import { Ico } from './Icon';
import { skyTint } from '../map/world';

const TINTS = Array.from({ length: 24 }, (_, h) => skyTint(h + 0.5));

interface Props {
  spots: Spot[];
  on: boolean;
  h: number;
  m: number;
  run: boolean;
  set(v: { on: boolean; h: number; m?: number }): void;
  onRun(): void;
}

/** Hora digitável (HH:MM), para acertar com o relógio do celular do jogo. */
function TimeField({ on, h, m, set }: Pick<Props, 'on' | 'h' | 'm' | 'set'>) {
  const now = on ? `${pad2(h)}:${pad2(m)}` : '';
  const [text, setText] = useState(now);
  const editing = useRef(false);
  useEffect(() => { if (!editing.current) setText(now); }, [now]);
  const commit = () => {
    editing.current = false;
    const t = text.trim().match(/^(\d{1,2})(?:\D?(\d{2}))?$/);
    const nh = t ? Number(t[1]) : NaN, nm = t?.[2] ? Number(t[2]) : 0;
    if (nh < 24 && nm < 60 && text !== now) set({ on: true, h: nh, m: nm });
    else setText(now);
  };
  return (
    <input className="tb-time" value={text} placeholder="--:--" inputMode="numeric" maxLength={5} aria-label="Hora do jogo, no formato 14:30"
      title="Digite a hora que aparece no celular do jogo"
      onFocus={e => { editing.current = true; e.target.select(); }} onChange={e => setText(e.target.value)} onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
  );
}

/** Faixa de 24 horas: cada coluna mostra quantos pontos com horário estão ativos naquela hora. */
export function TimeBar({ spots, on, h, m, run, set, onRun }: Props) {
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
        <span><b>Hora do jogo</b><small>{run ? 'Relógio andando' : on ? 'Filtro ligado' : 'Escolha uma hora'}</small></span>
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
      <div className="tb-read">
        <div className="tb-clock">
          <TimeField on={on} h={h} m={m} set={set} />
          <button className="tb-run" aria-pressed={run} onClick={onRun} aria-label={run ? 'Parar o relógio' : 'Fazer o relógio andar junto com o jogo'}
            title={run ? 'Parar o relógio' : 'Andar junto com o jogo: 1 hora do jogo = 6 minutos reais'}><Ico name={run ? 'pause' : 'play'} size={14} /></button>
        </div>
        <small>{on ? `${now} ${now === 1 ? 'disponível' : 'disponíveis'} ${night ? 'à noite' : 'de dia'}` : `${now} ${now === 1 ? 'ponto' : 'pontos'}`}</small>
        <small className="tb-live"><i aria-hidden="true" />{live} {live === 1 ? 'evento ao vivo' : 'eventos ao vivo'}</small>
      </div>
    </div>
  );
}
