import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CAT, CATS, RG } from './data/meta';
import { SPOTS } from './data/spots';
import { TOP } from './data/top';
import { avail, copy, matches, money, pad2, planRoute, useMedia, useStored, useStoredList, type Filters } from './lib';
import { MapView, type MapApi, type Mood, type Pad } from './map/MapView';
import type { Place } from './map/poster';
import type { RegionId, Spot } from './types';
import { Detail } from './ui/Detail';
import { Ico } from './ui/Icon';
import { RegionPanel } from './ui/RegionPanel';
import type { RouteFrom } from './ui/RoutePanel';
import { Sidebar } from './ui/Sidebar';
import { TimeBar } from './ui/TimeBar';
import logo from './assets/logo.webp';

const DEFAULTS: Filters = { all: false, hidden: [], region: '', diff: 0, q: '', hideFound: false, favOnly: false, sure: false };
const TOP_SPOTS = SPOTS.filter(s => TOP.has(s.id));
const BY_ID = new Map(SPOTS.map(s => [s.id, s]));
/** 1 minuto do jogo = 6 segundos reais (dia de 144 minutos) */
const GAME_MINUTE = 6000;
const regionName = (id: RegionId) => RG[id].name;
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function App() {
  const [filters, setFilters] = useStored<Filters>('atlas3.filters', DEFAULTS);
  const [foundList, setFound] = useStoredList('atlas2.found');
  const [favList, setFavs] = useStoredList('atlas2.favs');
  const [hour, setHour] = useStored('atlas2.hour', { on: false, h: 22, m: 0 });
  const [run, setRun] = useState(false);
  const [routeIds, setRoute] = useStoredList('atlas3.route');
  const [grid, setGrid] = useStored('atlas3.grid', { on: false });
  const [view, setView] = useStored('atlas3.view', { three: true, towers: true });
  const [bearing, setBearing] = useState(0);
  const [selId, setSelId] = useState<string | null>(null);
  const [regionId, setRegionId] = useState<RegionId | null>(null);
  const narrow = useMedia('(max-width: 900px)');
  const [side, setSide] = useState(() => !matchMedia('(max-width: 900px)').matches);
  const [toast, setToast] = useState<{ t: string; k: number } | null>(null);
  const api = useRef<MapApi>(null);
  const fly = useRef(true);

  const found = useMemo(() => new Set(foundList), [foundList]);
  const favs = useMemo(() => new Set(favList), [favList]);
  const base = useMemo(() => SPOTS.filter(s => matches(s, filters, found, favs, regionName)), [filters, found, favs]);
  const visible = useMemo(() => (hour.on ? base.filter(s => avail(s, hour.h)) : base)
    .slice().sort((a, b) => a.title.localeCompare(b.title, 'pt')), [base, hour.on, hour.h]);
  const mapSpots = useMemo(() => base.map(s => ({ spot: s, found: found.has(s.id), dim: hour.on && !avail(s, hour.h) })), [base, found, hour.on, hour.h]);
  const pool = filters.all ? SPOTS : TOP_SPOTS;
  const route = useMemo(() => routeIds.map(id => BY_ID.get(id)).filter((s): s is Spot => !!s), [routeIds]);
  const selected = useMemo(() => SPOTS.find(s => s.id === selId) ?? null, [selId]);
  const open = !!(selected || regionId);
  // andando, o céu acompanha de 10 em 10 minutos do jogo; parado, vale o meio da hora escolhida
  const clock = !hour.on ? 12.5 : run || hour.m ? hour.h + Math.floor(hour.m / 10) / 6 : hour.h + 0.5;
  const mood: Mood = !hour.on ? 'day' : hour.h >= 20 || hour.h < 5 ? 'night' : hour.h >= 17 || hour.h < 7 ? 'dusk' : 'day';

  /* Abertura em 3D: sobrevoo de Vice City até ver Leonida inteira (se não abriu por link) */
  const [intro, setIntro] = useState(false);
  useEffect(() => {
    if (!view.three || location.hash || calm) return;
    let id = 0;
    api.current?.intro(() => { setIntro(true); id = window.setTimeout(() => setIntro(false), 3400); });
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pad: Pad = useMemo(() => narrow
    ? { top: 70, left: 20, right: 20, bottom: open ? Math.round(innerHeight * 0.62) : 100 }
    : { top: 40, left: side ? 420 : 50, right: open ? 500 : 90, bottom: 120 }, [narrow, open, side]);

  const say = useCallback((t: string) => setToast({ t, k: Date.now() }), []);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 2400); return () => clearTimeout(id); }, [toast]);

  /* Relógio do jogo: avança pelo tempo real decorrido, então não atrasa com a aba em segundo plano */
  useEffect(() => {
    if (!run) return;
    let last = Date.now();
    const id = setInterval(() => {
      const n = Math.floor((Date.now() - last) / GAME_MINUTE);
      if (!n) return;
      last += n * GAME_MINUTE;
      setHour(p => { const t = (p.h * 60 + p.m + n) % 1440; return { ...p, h: Math.floor(t / 60), m: t % 60 }; });
    }, 500);
    return () => clearInterval(id);
  }, [run, setHour]);
  /* Com o relógio andando, avisa o que abriu quando a hora vira */
  const lastHour = useRef(hour.h);
  useEffect(() => {
    const prev = lastHour.current;
    lastHour.current = hour.h;
    if (!run || prev === hour.h) return;
    const opened = base.filter(s => avail(s, hour.h) && !avail(s, prev) && !found.has(s.id));
    if (opened.length) say(opened.length === 1 ? `${pad2(hour.h)}h: ${opened[0].title}` : `${pad2(hour.h)}h: ${opened.length} pontos abriram agora`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hour.h, run]);
  const pickHour = useCallback((v: { on: boolean; h: number; m?: number }) => {
    if (!v.on) setRun(false);
    lastHour.current = v.h;
    setHour(p => ({ ...p, m: 0, ...v }));
  }, [setHour]);
  const toggleRun = () => {
    if (!run) { if (!hour.on) pickHour({ on: true, h: hour.h }); say('Relógio andando: 1 hora do jogo a cada 6 minutos'); }
    setRun(!run);
  };

  const makeRoute = (from: RouteFrom, n: number) => {
    const list = (from === 'visiveis' ? visible : from === 'favoritos' ? SPOTS.filter(s => favs.has(s.id)) : pool.filter(s => s.cat === from))
      .filter(s => !found.has(s.id) && (!hour.on || avail(s, hour.h)));
    if (list.length < 2) { say(from === 'favoritos' ? 'Favorite pelo menos 2 pontos para montar a rota' : 'Faltam pontos para montar uma rota'); return; }
    const stops = planRoute(list, api.current?.center() ?? list[0], n);
    setRoute(() => stops.map(s => s.id));
    clear();
    if (narrow) setSide(false);
    api.current?.fitSpots(stops);
  };

  const openSpot = useCallback((id: string, doFly = true) => {
    fly.current = doFly; setSelId(id); setRegionId(null);
    if (matchMedia('(max-width: 900px)').matches) setSide(false);
  }, []);
  const openRegion = useCallback((id: RegionId) => {
    setRegionId(id); setSelId(null);
    if (matchMedia('(max-width: 900px)').matches) setSide(false);
  }, []);
  const openPlace = useCallback((p: Place) => {
    setSelId(null); setRegionId(null); api.current?.showPlace(p);
    if (matchMedia('(max-width: 900px)').matches) setSide(false);
  }, []);
  const clear = useCallback(() => { setSelId(null); setRegionId(null); }, []);

  useEffect(() => { if (selected && fly.current) api.current?.flyTo(selected.x, selected.y, 8.8); fly.current = true; }, [selected]);
  useEffect(() => { if (regionId) api.current?.flyRegion(regionId); }, [regionId]);

  /* Link com #: #p-id abre um ponto, #r-id abre uma região */
  useEffect(() => {
    const read = () => {
      const h = decodeURIComponent(location.hash.slice(1));
      if (h.startsWith('p-') && SPOTS.some(s => s.id === h.slice(2))) openSpot(h.slice(2));
      else if (h.startsWith('r-') && h.slice(2) in RG) openRegion(h.slice(2) as RegionId);
    };
    read();
    addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, [openSpot, openRegion]);
  useEffect(() => {
    const want = selId ? '#p-' + selId : regionId ? '#r-' + regionId : '';
    if (location.hash !== want) try { history.replaceState(null, '', want || location.pathname + location.search); } catch { /* sem histórico */ }
  }, [selId, regionId]);

  /* Teclado: / busca, Esc fecha */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input,select,textarea');
      if (e.key === '/' && !typing) { e.preventDefault(); setSide(true); setTimeout(() => document.getElementById('busca')?.focus(), 30); }
      if (e.key === 'Escape') { if (typing) (typing as HTMLElement).blur(); else clear(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [clear]);

  const toggleFound = (id: string) => {
    const has = found.has(id);
    setFound(l => has ? l.filter(x => x !== id) : [...l, id]);
    if (has) return;
    const next = routeIds.includes(id) && route.find(s => s.id !== id && !found.has(s.id));
    if (next) say(`Próxima parada: ${next.title}`);
    else if (routeIds.includes(id)) say('Rota completa');
    else say(`Encontrado: ${pool.filter(s => found.has(s.id) || s.id === id).length} de ${pool.length}`);
  };
  const toggleFav = (id: string) => setFavs(l => l.includes(id) ? l.filter(x => x !== id) : [...l, id]);

  const got = pool.filter(s => found.has(s.id));
  const moneyTotal = pool.reduce((s, p) => s + (p.value ?? 0), 0);
  const moneyGot = got.reduce((s, p) => s + (p.value ?? 0), 0);
  const pct = Math.round((got.length / pool.length) * 100);
  const sheetMotion = narrow
    ? { initial: { y: '100%' }, animate: { y: 0 }, exit: { y: '100%' } }
    : { initial: { x: 48, opacity: 0 }, animate: { x: 0, opacity: 1 }, exit: { x: 48, opacity: 0 } };

  return (
    <div className={`app${open ? ' is-open' : ''}${side ? ' side-on' : ''}`}>
      <aside className="panel" aria-label="Categorias, regiões e filtros">
        <header className="brand">
          <a href="#" onClick={e => { e.preventDefault(); clear(); api.current?.home(); }} aria-label="Atlas Leonida, mapa de GTA 6: ver o mapa inteiro">
            <img className="brand-logo" src={logo} width="76" height="58" alt="" />
            <span><b>Atlas Leonida</b><small>Mapa de GTA 6, feito por fã</small></span>
          </a>
          <button className="icon-btn" onClick={() => setSide(false)} aria-label="Fechar o painel"><Ico name={narrow ? 'close' : 'side'} /></button>
        </header>

        <div className="progress">
          <div className="progress-top">
            <strong>{got.length}<small>/{pool.length}</small></strong>
            <span><b>{pct}%</b> encontrado<br /><b>{money(moneyGot)}</b> de {money(moneyTotal)}</span>
          </div>
          <div className="progress-bar" aria-hidden="true">
            {CATS.map(c => {
              const n = got.filter(s => s.cat === c.id).length;
              return n ? <i key={c.id} style={{ width: `${(n / pool.length) * 100}%`, '--c': c.color } as CSSProperties} /> : null;
            })}
          </div>
        </div>

        <div className="seg mode" role="group" aria-label="Quanto mostrar no mapa">
          <button aria-pressed={!filters.all} onClick={() => setFilters(p => ({ ...p, all: false }))}>Essenciais <em>{TOP_SPOTS.length}</em></button>
          <button aria-pressed={filters.all} onClick={() => setFilters(p => ({ ...p, all: true }))}>Tudo <em>{SPOTS.length}</em></button>
        </div>

        <Sidebar pool={pool} route={route} onPlan={makeRoute} onClearRoute={() => setRoute(() => [])}
          onShowRoute={() => { if (narrow) setSide(false); clear(); api.current?.fitSpots(route); }} filters={filters} setFilters={setFilters} visible={visible} found={found} favs={favs} sel={selId}
          onPick={id => openSpot(id)} onPlace={openPlace} onRegion={openRegion}
          onReset={() => { setFilters(p => ({ ...DEFAULTS, all: p.all })); pickHour({ on: false, h: hour.h }); }} />

        <footer className="panel-foot">GTA VI e o logotipo são marcas da Rockstar Games. Mapa desenhado pelo Atlas a partir do pôster oficial de Leonida.</footer>
      </aside>

      <main className="stage" onPointerDown={() => intro && setIntro(false)}>
        <MapView ref={api} spots={mapSpots} selected={selected} route={route} routeDone={found} grid={grid.on} three={view.three} towers={view.towers} clock={clock}
          pad={pad} onSpot={openSpot} onClear={clear} onBearing={setBearing} />

        <AnimatePresence>
          {intro && (
            <motion.div className="intro" aria-hidden="true" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}>
              <small>Bem-vindo a</small><b>Leonida</b>
            </motion.div>
          )}
        </AnimatePresence>

        {!side && (
          <button className="opener" onClick={() => setSide(true)}>
            <Ico name="menu" /><span>Categorias</span><b>{visible.length}</b>
          </button>
        )}

        <div className="ctrls">
          <div className="capsule" role="group" aria-label="Vista">
            <button className="txt" aria-pressed={view.three} onClick={() => setView(v => ({ ...v, three: !v.three }))}
              aria-label={view.three ? 'Voltar para a vista de cima (2D)' : 'Ver em 3D'} title="Relevo e câmera inclinada">{view.three ? '3D' : '2D'}</button>
            <button aria-pressed={view.towers} onClick={() => setView(v => ({ ...v, towers: !v.towers }))}
              aria-label={view.towers ? 'Esconder prédios' : 'Mostrar prédios'} title="Prédios 3D nas cidades"><Ico name="city" /></button>
            <button className="compass" onClick={() => api.current?.north()} aria-label="Apontar para o norte" title="Norte">
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" style={{ transform: `rotate(${-bearing}deg)` }}>
                <path d="M12 2.5l4.2 9.5H7.8z" fill="#ff4f8b" /><path d="M12 21.5l-4.2-9.5h8.4z" fill="currentColor" opacity=".7" />
              </svg>
            </button>
          </div>
          <div className="capsule" role="group" aria-label="Zoom">
            <button onClick={() => api.current?.zoomBy(0.75)} aria-label="Aproximar"><Ico name="plus" /></button>
            <button onClick={() => api.current?.zoomBy(-0.75)} aria-label="Afastar"><Ico name="minus" /></button>
            <button onClick={() => { clear(); api.current?.showPlace(null); api.current?.home(); }} aria-label="Ver Leonida inteira" title="Leonida inteira"><Ico name="home" /></button>
            <button aria-pressed={grid.on} onClick={() => setGrid({ on: !grid.on })} aria-label="Mostrar a grade do pôster" title="Grade A–M / 1–9 do pôster"><Ico name="grid" /></button>
          </div>
        </div>
        {view.three && <p className="hint">Botão direito ou dois dedos para girar e inclinar</p>}
        {mood !== 'day' && !selected && !regionId && <div className={`moodtag ${mood}`}>{mood === 'night' ? 'Noite em Leonida' : 'Pôr do sol em Leonida'}</div>}

        <TimeBar spots={base} on={hour.on} h={hour.h} m={hour.m} run={run} set={pickHour} onRun={toggleRun} />

        <AnimatePresence mode="wait">
          {selected && (
            <motion.aside key={selected.id} className="sheet" style={{ '--c': CAT[selected.cat].color } as CSSProperties}
              {...sheetMotion} transition={{ duration: calm ? 0 : 0.28, ease: [0.2, 0.8, 0.2, 1] }} aria-label="Detalhes do ponto">
              <Detail spot={selected} found={found.has(selected.id)} fav={favs.has(selected.id)} hour={hour.on ? hour.h : null}
                onFound={() => toggleFound(selected.id)} onFav={() => toggleFav(selected.id)}
                onLink={async () => say(await copy(location.href.split('#')[0] + '#p-' + selected.id) ? 'Link copiado' : 'Não deu para copiar o link')}
                onCopy={async code => say(await copy(code) ? `Código ${code} copiado` : code)}
                onClose={clear} onRegion={openRegion} />
            </motion.aside>
          )}
          {!selected && regionId && (
            <motion.aside key={'r-' + regionId} className="sheet" style={{ '--c': '#ff2f6d' } as CSSProperties}
              {...sheetMotion} transition={{ duration: calm ? 0 : 0.28, ease: [0.2, 0.8, 0.2, 1] }} aria-label="Detalhes da região">
              <RegionPanel id={regionId} pool={pool} found={found} onPick={id => openSpot(id)} onClose={clear}
                onOnly={id => { setFilters(p => ({ ...p, region: id })); say(`Mostrando só ${RG[id].name}`); }} />
            </motion.aside>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {toast && (
            <motion.div key={toast.k} className="toast" role="status" initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 16, opacity: 0 }}>
              {toast.t}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      {narrow && side && <div className="scrim" onClick={() => setSide(false)} />}
    </div>
  );
}
