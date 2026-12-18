import { memo, type CSSProperties } from 'react';
import { CAT } from '../data/meta';
import { fmtTime } from '../lib';
import { quadrant } from '../map/poster';
import type { Spot } from '../types';
import { CatIcon, Ico } from './Icon';

interface Props { s: Spot; found: boolean; fav: boolean; sel: boolean; onPick(id: string): void }

/** Linha de um ponto (usada nas subcategorias abertas, na busca e no painel de região). */
export const Row = memo(function Row({ s, found, fav, sel, onPick }: Props) {
  return (
    <button className={`row${sel ? ' sel' : ''}${found ? ' got' : ''}`} style={{ '--c': CAT[s.cat].color } as CSSProperties} onClick={() => onPick(s.id)}>
      <span className="row-ic" data-shape={s.cat}><CatIcon cat={s.cat} size={14} /></span>
      <span className="row-tx">
        <b>{s.title}</b>
        <small><span className="q">{quadrant(s.x, s.y)}</span>{s.area}</small>
        <small className="row-meta">{[fmtTime(s), s.codes?.length ? 'tem código' : '', s.conf === 'alta' ? '' : s.conf === 'media' ? '1 fonte' : 'a conferir'].filter(Boolean).join(', ')}</small>
      </span>
      {fav && <span className="row-fav" aria-label="Favorito"><Ico name="star" size={14} /></span>}
      {found && <span className="row-ok" aria-label="Encontrado"><Ico name="check" size={13} /></span>}
    </button>
  );
});
