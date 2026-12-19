import { CATS, RG } from '../data/meta';
import type { RegionId, Spot } from '../types';
import { Ico } from './Icon';
import { Row } from './Row';

interface Props {
  id: RegionId;
  pool: Spot[];
  found: Set<string>;
  onPick(id: string): void;
  onClose(): void;
  onOnly(id: RegionId): void;
}

export function RegionPanel({ id, pool, found, onPick, onClose, onOnly }: Props) {
  const r = RG[id];
  const list = pool.filter(s => s.region === id);
  const counts = CATS.map(c => list.filter(s => s.cat === c.id).length);
  const max = Math.max(1, ...counts);
  const got = list.filter(s => found.has(s.id)).length;
  return (
    <>
      <header className="sheet-head">
        <div className="sheet-kicker">Região</div>
        <button className="icon-btn close" onClick={onClose} aria-label="Fechar"><Ico name="close" /></button>
        <h2>{r.name}</h2>
        <p className="sheet-area static">{list.length} pontos, {got} encontrados</p>
      </header>
      <div className="sheet-body">
        <p className="lead">{r.desc}</p>
        <h3>O que tem aqui</h3>
        <div className="bars">
          {CATS.map((c, i) => counts[i] > 0 && (
            <div className="bar-row" key={c.id} style={{ '--c': c.color } as React.CSSProperties}>
              <span>{c.name}</span>
              <span className="bar"><i style={{ width: `${(counts[i] / max) * 100}%` }} /></span>
              <b>{counts[i]}</b>
            </div>
          ))}
        </div>
        <h3>Pontos nesta região</h3>
        <div className="rows">
          {list.map(s => <Row key={s.id} s={s} found={found.has(s.id)} fav={false} sel={false} onPick={onPick} />)}
        </div>
      </div>
      <footer className="sheet-foot">
        <button className="btn" onClick={() => onOnly(id)}>Mostrar só {r.name}</button>
      </footer>
    </>
  );
}
