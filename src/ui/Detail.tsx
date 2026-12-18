import { CAT, CONF, DIFF, RG, SOURCES } from '../data/meta';
import { KIND, kindOf } from '../data/kinds';
import { fmtTime, pad2 } from '../lib';
import { quadrant } from '../map/poster';
import type { Conf, RegionId, Spot } from '../types';
import { CatIcon, Ico } from './Icon';

interface Props {
  spot: Spot;
  found: boolean;
  fav: boolean;
  hour: number | null;
  onFound(): void;
  onFav(): void;
  onLink(): void;
  onCopy(code: string): void;
  onClose(): void;
  onRegion(id: RegionId): void;
}

function Track({ spot, hour }: { spot: Spot; hour: number | null }) {
  const segs: [number, number][] = !spot.time ? [[0, 24]] : spot.time.from < spot.time.to ? [[spot.time.from, spot.time.to]] : [[spot.time.from, 24], [0, spot.time.to]];
  return (
    <div className="track" aria-label={`Disponível: ${fmtTime(spot)}`}>
      <div className="track-bar">
        {Array.from({ length: 24 }, (_, h) => <span key={h} className={h % 6 === 0 ? 'tick major' : 'tick'} style={{ left: `${(h / 24) * 100}%` }} />)}
        {segs.map(([a, b]) => <i key={a} style={{ left: `${(a / 24) * 100}%`, width: `${((b - a) / 24) * 100}%` }} />)}
        {hour !== null && <b style={{ left: `${((hour + 0.5) / 24) * 100}%` }} title={`Hora escolhida: ${pad2(hour)}h`} />}
      </div>
      <div className="track-lbl"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span></div>
    </div>
  );
}

/** Carimbo do correio: diz se o ponto foi confirmado e por quantas fontes. */
function Postmark({ conf, n }: { conf: Conf; n: number }) {
  const label = `${CONF[conf].label} ✦ ${n === 1 ? '1 fonte' : `${n} fontes`} ✦ `;
  return (
    <svg className="postmark" viewBox="0 0 190 100" role="img" aria-label={`${CONF[conf].label}, ${n === 1 ? '1 fonte' : `${n} fontes`}`}>
      <defs><path id="pm-ring" d="M140 50m-35 0a35 35 0 1 1 70 0a35 35 0 1 1-70 0" /></defs>
      {[30, 42, 54, 66].map(y => <path key={y} d={`M4 ${y}q10-7 20 0t20 0t20 0t20 0t20 0`} />)}
      <circle cx="140" cy="50" r="46" /><circle cx="140" cy="50" r="25" />
      <text><textPath href="#pm-ring" textLength="216" lengthAdjust="spacingAndGlyphs">{label.toUpperCase()}</textPath></text>
      <text className="pm-mid" x="140" y="55" textAnchor="middle">{n}</text>
    </svg>
  );
}

export function Detail({ spot, found, fav, hour, onFound, onFav, onLink, onCopy, onClose, onRegion }: Props) {
  const c = CAT[spot.cat], conf = CONF[spot.conf];
  return (
    <>
      <header className="sheet-head postcard">
        <div className="sheet-kicker">{c.name}</div>
        <button className="icon-btn close" onClick={onClose} aria-label="Fechar"><Ico name="close" /></button>
        <span className="stamp" aria-hidden="true">
          <span className="stamp-in">
            <span className="stamp-shape" data-shape={spot.cat}><CatIcon cat={spot.cat} size={20} /></span>
            <b>{quadrant(spot.x, spot.y)}</b>
          </span>
        </span>
        <h2>{spot.title}</h2>
        <button className="sheet-area" onClick={() => onRegion(spot.region)} title="Ver a região">{spot.area}<em>em {RG[spot.region].name}</em></button>
        <Postmark conf={spot.conf} n={spot.src.length} />
      </header>

      <div className="sheet-body">
        <p className="lead">{spot.summary}</p>
        <p className={`conf-note conf-${spot.conf}`}><b>{conf.label}.</b> {conf.note}</p>

        <dl className="facts">
          <div><dt>Quadrante no pôster</dt><dd className="quad">{quadrant(spot.x, spot.y)}</dd></div>
          <div><dt>Subcategoria</dt><dd>{KIND[kindOf(spot)].name}</dd></div>
          <div><dt>Horário</dt><dd>{spot.when ?? fmtTime(spot)}</dd></div>
          <div><dt>Dificuldade</dt><dd><span className="pips" data-v={spot.diff}><i /><i /><i /></span>{DIFF[spot.diff]}</dd></div>
          {spot.chapter && <div><dt>Quando no jogo</dt><dd>{spot.chapter}</dd></div>}
          {spot.weather && <div><dt>Clima</dt><dd>{spot.weather}</dd></div>}
          <div className="wide"><dt>Recompensa</dt><dd>{spot.reward}</dd></div>
        </dl>

        <Track spot={spot} hour={hour} />

        {spot.codes && spot.codes.length > 0 && (
          <section className="codes">
            <h3>Códigos</h3>
            {spot.codes.map(k => (
              <div className="code" key={k.label}>
                <span>{k.label}</span>
                <strong>{k.code}</strong>
                <button className="round" onClick={() => onCopy(k.code)} aria-label={`Copiar código ${k.label}`}><Ico name="copy" size={16} /></button>
              </div>
            ))}
          </section>
        )}

        <h3>O que é</h3>
        <p>{spot.desc}</p>

        <h3>Passo a passo</h3>
        <ol className="steps">{spot.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>

        {spot.req && <><h3>Você vai precisar de</h3><p>{spot.req}</p></>}
        {spot.tip && <div className="note tip"><b>Dica</b><p>{spot.tip}</p></div>}
        {spot.conflict && <div className="note warn"><b><Ico name="warn" size={16} /> As fontes divergem</b><p>{spot.conflict}</p></div>}

        <h3>Fontes</h3>
        <ul className="srcs">
          {spot.src.map(id => (
            <li key={id}><a href={SOURCES[id].u} target="_blank" rel="noreferrer">{SOURCES[id].n}<Ico name="out" size={14} /></a></li>
          ))}
        </ul>
        <p className="fine">Posição aproximada, marcada a partir da descrição das fontes. O quadrante ({quadrant(spot.x, spot.y)}) segue a grade impressa no pôster.</p>
      </div>

      <footer className="sheet-foot">
        <button className={found ? 'btn on' : 'btn'} onClick={onFound} aria-pressed={found}>
          <Ico name="check" />{found ? 'Encontrado' : 'Marcar como encontrado'}
        </button>
        <button className={fav ? 'round fav on' : 'round fav'} onClick={onFav} aria-pressed={fav} aria-label={fav ? 'Tirar dos favoritos' : 'Favoritar'}><Ico name="star" /></button>
        <button className="round" onClick={onLink} aria-label="Copiar link deste ponto"><Ico name="link" /></button>
      </footer>
    </>
  );
}
