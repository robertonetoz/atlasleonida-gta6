import { useMemo, useState, type CSSProperties } from 'react';
import { KINDS, kindOf } from '../data/kinds';
import { CATS, DIFF, REGIONS } from '../data/meta';
import { norm, type Filters } from '../lib';
import { PLACES, quadrant, type Place } from '../map/poster';
import type { CatId, RegionId, Spot } from '../types';
import { CatIcon, Ico } from './Icon';
import { RoutePanel, type RouteFrom } from './RoutePanel';
import { Row } from './Row';

type Tab = 'cats' | 'regions' | 'filters' | 'route';

interface Props {
  /** essenciais ou tudo: base das contagens */
  pool: Spot[];
  route: Spot[];
  onPlan(from: RouteFrom, n: number): void;
  onClearRoute(): void;
  onShowRoute(): void;
  filters: Filters;
  setFilters(f: (p: Filters) => Filters): void;
  visible: Spot[];
  found: Set<string>;
  favs: Set<string>;
  sel: string | null;
  onPick(id: string): void;
  onPlace(p: Place): void;
  onRegion(id: RegionId): void;
  onReset(): void;
}

const ALL_KINDS = KINDS.map(k => k.id);

export function Sidebar({ pool, route, onPlan, onClearRoute, onShowRoute, filters, setFilters, visible, found, favs, sel, onPick, onPlace, onRegion, onReset }: Props) {
  const [tab, setTab] = useState<Tab>('cats');
  const [closed, setClosed] = useState<string[]>([]);
  const [openKind, setOpenKind] = useState<string | null>(null);
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setFilters(p => ({ ...p, [k]: v }));
  const hidden = new Set(filters.hidden);
  const kindSpots = useMemo(() => Object.fromEntries(KINDS.map(k => [k.id, pool.filter(s => kindOf(s) === k.id)])), [pool]);

  const toggleKind = (id: string) => setFilters(p => ({ ...p, hidden: p.hidden.includes(id) ? p.hidden.filter(h => h !== id) : [...p.hidden, id] }));
  const toggleCat = (cat: CatId) => {
    const ids = KINDS.filter(k => k.cat === cat).map(k => k.id);
    const allOn = ids.every(id => !hidden.has(id));
    setFilters(p => ({ ...p, hidden: allOn ? [...new Set([...p.hidden, ...ids])] : p.hidden.filter(h => !ids.includes(h)) }));
  };
  const soloCat = (cat: CatId) => setFilters(p => ({ ...p, hidden: KINDS.filter(k => k.cat !== cat).map(k => k.id) }));

  const q = filters.q.trim();
  const placeHits = useMemo(() => (q.length < 2 ? [] : PLACES.filter(p => norm(p.name).includes(norm(q))).slice(0, 8)), [q]);

  return (
    <div className="side">
      <label className="search">
        <Ico name="search" />
        <input id="busca" type="search" placeholder="Buscar ponto, lugar ou código" value={filters.q}
          onChange={e => set('q', e.target.value)}
          onKeyDown={e => {
            if (e.key !== 'Enter') return;
            const placeFirst = placeHits.find(p => norm(p.name).startsWith(norm(q)));
            if (placeFirst) onPlace(placeFirst);
            else if (visible[0] && q) onPick(visible[0].id);
            else if (placeHits[0]) onPlace(placeHits[0]);
            (e.target as HTMLInputElement).blur();
          }}
          autoComplete="off" aria-label="Buscar pontos e lugares" />
        <kbd>/</kbd>
      </label>

      {q ? (
        <div className="side-scroll">
          <section className="results">
            <h3>Pontos <em>{visible.length}</em></h3>
            {visible.length ? visible.slice(0, 40).map(s => <Row key={s.id} s={s} found={found.has(s.id)} fav={favs.has(s.id)} sel={sel === s.id} onPick={onPick} />)
              : <p className="muted">Nenhum ponto com "{q}".</p>}
            <h3>Lugares do mapa <em>{placeHits.length}</em></h3>
            {placeHits.length ? placeHits.map(p => (
              <button key={p.name} className="place" onClick={() => onPlace(p)}>
                <Ico name="pin" size={14} /><b>{p.name}</b><span>{quadrant(p.x, p.y)}</span>
              </button>
            )) : <p className="muted">Nenhum lugar com esse nome no pôster.</p>}
          </section>
        </div>
      ) : (
        <>
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'cats'} onClick={() => setTab('cats')}>Categorias</button>
            <button role="tab" aria-selected={tab === 'regions'} onClick={() => setTab('regions')}>Regiões</button>
            <button role="tab" aria-selected={tab === 'filters'} onClick={() => setTab('filters')}>Filtros{activeExtras(filters) ? <i>{activeExtras(filters)}</i> : null}</button>
            <button role="tab" aria-selected={tab === 'route'} onClick={() => setTab('route')}>Rota{route.length ? <i>{route.length}</i> : null}</button>
          </div>

          {tab === 'route' && <RoutePanel stops={route} found={found} favs={favs} sel={sel} onPlan={onPlan} onClear={onClearRoute} onPick={onPick} onShow={onShowRoute} />}

          {tab === 'cats' && (
            <div className="side-scroll">
              <div className="bulk">
                <button onClick={() => set('hidden', [])} disabled={!filters.hidden.length}>Mostrar tudo</button>
                <button onClick={() => set('hidden', ALL_KINDS)} disabled={filters.hidden.length === ALL_KINDS.length}>Ocultar tudo</button>
                <button aria-pressed={filters.hideFound} onClick={() => set('hideFound', !filters.hideFound)}>Ocultar encontrados</button>
              </div>
              {CATS.map(c => {
                const kinds = KINDS.filter(k => k.cat === c.id && kindSpots[k.id].length);
                const all = pool.filter(s => s.cat === c.id), got = all.filter(s => found.has(s.id)).length;
                const on = kinds.some(k => !hidden.has(k.id));
                const folded = closed.includes(c.id);
                return (
                  <section key={c.id} className={`grp${on ? '' : ' off'}`} style={{ '--c': c.color } as CSSProperties}>
                    <header>
                      <button className="grp-name" onClick={() => setClosed(l => folded ? l.filter(x => x !== c.id) : [...l, c.id])} aria-expanded={!folded}
                        onDoubleClick={() => soloCat(c.id)} title="Clique para abrir ou fechar. Duplo clique mostra só esta categoria.">
                        <span className="grp-ic" data-shape={c.id}><CatIcon cat={c.id} size={17} /></span>
                        <b>{c.name}</b>
                        <span className="grp-ct">{got}<small>/{all.length}</small></span>
                      </button>
                      <button className="eye" aria-pressed={on} onClick={() => toggleCat(c.id)} aria-label={on ? `Esconder ${c.name}` : `Mostrar ${c.name}`}>
                        <Ico name={on ? 'eye' : 'eyeoff'} size={18} />
                      </button>
                    </header>
                    <i className="grp-bar"><i style={{ width: `${(got / all.length) * 100}%` }} /></i>
                    {!folded && kinds.map(k => {
                      const list = kindSpots[k.id], g = list.filter(s => found.has(s.id)).length;
                      const kOn = !hidden.has(k.id), open = openKind === k.id;
                      return (
                        <div key={k.id} className={`kind${kOn ? '' : ' off'}${open ? ' open' : ''}`}>
                          <div className="kind-row">
                            <button className="kind-tg" aria-pressed={kOn} onClick={() => toggleKind(k.id)}>
                              <span className="kind-dot" data-shape={c.id} />
                              <span className="kind-nm">{k.name}</span>
                              <span className="kind-ct">{g}/{list.length}</span>
                            </button>
                            <button className="kind-more" aria-expanded={open} aria-label={`Ver os pontos de ${k.name}`} onClick={() => setOpenKind(open ? null : k.id)}>
                              <Ico name="chev" size={16} />
                            </button>
                          </div>
                          {open && <div className="kind-list">{list.map(s => <Row key={s.id} s={s} found={found.has(s.id)} fav={favs.has(s.id)} sel={sel === s.id} onPick={onPick} />)}</div>}
                        </div>
                      );
                    })}
                  </section>
                );
              })}
            </div>
          )}

          {tab === 'regions' && (
            <div className="side-scroll">
              {REGIONS.map(r => {
                const list = pool.filter(s => s.region === r.id), got = list.filter(s => found.has(s.id)).length;
                return (
                  <button key={r.id} className="region" onClick={() => onRegion(r.id)}>
                    <span className="region-top"><b>{r.name}</b><span>{got}/{list.length}</span></span>
                    <span className="region-mix">
                      {CATS.map(c => {
                        const n = list.filter(s => s.cat === c.id).length;
                        return n ? <i key={c.id} style={{ flexGrow: n, background: c.color }} title={`${c.name}: ${n}`} /> : null;
                      })}
                    </span>
                    <small>{r.desc}</small>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'filters' && (
            <div className="side-scroll pad">
              <label className="field">
                <span>Região</span>
                <select value={filters.region} onChange={e => set('region', e.target.value as RegionId | '')}>
                  <option value="">Leonida inteira</option>
                  {REGIONS.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </label>
              <div className="field">
                <span>Dificuldade</span>
                <div className="seg" role="group" aria-label="Dificuldade">
                  {[0, 1, 2, 3].map(d => <button key={d} aria-pressed={filters.diff === d} onClick={() => set('diff', d as Filters['diff'])}>{d ? DIFF[d] : 'Todas'}</button>)}
                </div>
              </div>
              <div className="field">
                <span>Mostrar</span>
                <div className="checks">
                  <button aria-pressed={filters.sure} onClick={() => set('sure', !filters.sure)}><i />Só confirmados por 2+ fontes</button>
                  <button aria-pressed={filters.favOnly} onClick={() => set('favOnly', !filters.favOnly)}><i />Só favoritos</button>
                  <button aria-pressed={filters.hideFound} onClick={() => set('hideFound', !filters.hideFound)}><i />Ocultar encontrados</button>
                </div>
              </div>
              <p className="muted">A hora do jogo fica na barra de baixo do mapa: escolha uma hora para apagar o que não acontece nela.</p>
              <button className="btn ghost" onClick={onReset}>Limpar todos os filtros</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function activeExtras(f: Filters) {
  return (f.region ? 1 : 0) + (f.diff ? 1 : 0) + (f.sure ? 1 : 0) + (f.favOnly ? 1 : 0);
}
