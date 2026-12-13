{
/* ════════════ Base ════════════ */
const D = window.ATLAS_DATA || { points: [] };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const money = n => '$' + Number(n || 0).toLocaleString('pt-BR');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const framed = (() => { try { return window.self !== window.top; } catch { return true; } })();
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const CATS = [
  { id: 'easter', name: 'Easter eggs', color: '#ff3d7f', icon: '<path d="M12 3c-3.3 0-6 5.4-6 9.5a6 6 0 0 0 12 0C18 8.4 15.3 3 12 3z"/><path d="M7.5 13l2.2-1.6 2.3 1.6 2.3-1.6 2.2 1.6"/>' },
  { id: 'money', name: 'Dinheiro', color: '#e9a100', icon: '<rect x="3" y="6.5" width="18" height="11" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v5M17.5 9.5v5"/>' },
  { id: 'vehicles', name: 'Veículos raros', color: '#0fa9bd', icon: '<path d="M4 15.5v-3l2.2-4.5h11.6l2.2 4.5v3z"/><circle cx="8" cy="16" r="1.8"/><circle cx="16" cy="16" r="1.8"/><path d="M7.5 11.5h9"/>' },
  { id: 'mystery', name: 'Mistérios', color: '#7a5cff', icon: '<path d="M2.5 12s3.6-6 9.5-6 9.5 6 9.5 6-3.6 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/>' },
  { id: 'events', name: 'Eventos', color: '#ff6a13', icon: '<path d="M13 2.5 5.5 13.5H11l-1 8 7.5-11H12z"/>' }
];
const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));

const REGIONS = [
  { id: 'port', name: 'Port Gellhorn', fill: 'port', pat: 'pp', d: 'M0 0H260V180L400 250 470 450H0Z', lx: 185, ly: 300,
    desc: 'Cidade portuária decadente no litoral do golfo: motéis antigos, píeres de madeira e uma orla industrial que já viu dias melhores.' },
  { id: 'kalaga', name: 'Mount Kalaga', fill: 'forest', pat: 'pt', d: 'M260 0H790L820 190 600 240 400 250 260 180Z', lx: 560, ly: 205,
    desc: 'Parque nacional com montanhas, florestas fechadas e trilhas de terra. Lugar de caçadores, off-road e de mistérios que só aparecem na neblina.' },
  { id: 'ambrosia', name: 'Ambrosia', fill: 'fields', pat: 'pf', d: 'M400 250 600 240 820 190 1000 200V560H760L640 600H520L470 450Z', lx: 730, ly: 395,
    desc: 'Interior agrícola e industrial, com canaviais, uma refinaria e estradas longas e vazias, onde quase tudo acontece de madrugada.' },
  { id: 'grass', name: 'Grassrivers', fill: 'marsh', pat: 'pm', d: 'M470 450 520 600H640L760 560 700 700 740 860 560 880 400 700Z', lx: 590, ly: 835,
    desc: 'Pântanos e manguezais selvagens, só acessíveis de aerobarco em muitos pontos. Jacarés, contrabando e luzes estranhas na água.' },
  { id: 'vice', name: 'Vice City', fill: 'city', pat: 'pc', d: 'M760 560H1000V870H740L700 700Z', lx: 905, ly: 545,
    desc: 'A metrópole à beira-mar: arranha-céus, praias, marinas e vida noturna. Concentra boa parte dos veículos raros e dos eventos noturnos.' },
  { id: 'keys', name: 'Leonida Keys', fill: 'sand', pat: '', d: 'M400 875H1000V1000H400Z', lx: 640, ly: 990,
    desc: 'Cadeia de ilhas ligadas ao continente por pontes, com resorts, marinas e águas rasas cheias de naufrágios.' }
];
const RG = Object.fromEntries(REGIONS.map(r => [r.id, r]));

const LAND = 'M0 0L790 0C810 120 870 220 880 330C895 450 900 560 870 680C850 760 820 810 760 840C700 865 640 860 600 830C560 800 540 740 520 680C500 610 470 560 445 500C420 440 400 380 360 350C300 320 220 330 150 320C90 312 40 300 0 290Z';
const ISLES = [[790, 885, 32, 10, -14], [745, 902, 28, 9, -14], [700, 915, 24, 8, -10], [655, 925, 27, 8, -8], [610, 933, 29, 9, -6], [565, 940, 24, 8, -5], [520, 948, 28, 9, -4], [475, 955, 20, 7, -3]];
const DIFF = ['', 'Fácil', 'Média', 'Difícil'];

/* ════════════ Estado ════════════ */
const BASE = D.points || [];
let points = store.get('atlas.points.v1', null) || structuredClone(BASE);
const found = new Set(store.get('atlas.found.v1', []));
const favs = new Set(store.get('atlas.fav.v1', []));
const F = Object.assign({ cats: CATS.map(c => c.id), region: '', hour: '', diff: '', q: '', hideFound: false, favOnly: false }, store.get('atlas.filters.v1', {}));
let sel = null, selRegion = null, editing = false, moveId = null;
const hist = [];

const stage = $('#stage'), world = $('#world'), svg = $('#map'), pinsEl = $('#pins');
const panel = $('#panel'), pbody = $('#pbody'), side = $('#side'), tip = $('#tip');
const byId = id => points.find(p => p.id === id);

/* ════════════ Desenho do mapa ════════════ */
function mapSVG() {
  const isles = ISLES.map(([x, y, rx, ry, r]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${x} ${y})"/>`).join('');
  const landShape = `<path d="${LAND}"/>${isles}`;
  const waveAt = [[70, 420], [180, 500], [90, 610], [260, 660], [160, 760], [330, 820], [90, 880], [250, 940], [380, 560], [940, 260], [950, 420], [930, 760], [900, 860], [960, 960], [340, 450]];
  const waves = waveAt.map(([x, y]) => `<path class="wv" d="M${x} ${y}q9-7 18 0t18 0t18 0"/>`).join('');
  const mtns = [[330, 70], [410, 45], [470, 120], [560, 60], [640, 120], [720, 70], [380, 160], [760, 120]].map(([x, y], i) => {
    const w = 38 + (i % 3) * 8, h = 34 + (i % 2) * 12;
    return `<path d="M${x - w} ${y + h / 2}L${x} ${y - h / 2}L${x + w} ${y + h / 2}Z" style="fill:var(--mtn)"/>` +
      `<path d="M${x} ${y - h / 2}L${x + w} ${y + h / 2}H${x + 6}Z" style="fill:var(--mtn2)"/>` +
      `<path d="M${x - w * .28} ${y - h / 2 + h * .28}L${x} ${y - h / 2}L${x + w * .28} ${y - h / 2 + h * .28}L${x + 4} ${y - h / 2 + h * .2}Z" style="fill:var(--snow)"/>`;
  }).join('');
  const trees = [[300, 200], [345, 225], [455, 210], [520, 230], [610, 195], [680, 180], [740, 200], [700, 40], [600, 30], [300, 130]].map(([x, y], i) =>
    `<circle cx="${x}" cy="${y}" r="${8 + (i % 3) * 2}" style="fill:var(--tree)"/><circle cx="${x - 3}" cy="${y - 3}" r="${4 + (i % 2)}" style="fill:var(--tree2)"/>` +
    `<circle cx="${x + 16}" cy="${y + 6}" r="7" style="fill:var(--tree)"/><circle cx="${x + 14}" cy="${y + 4}" r="3.5" style="fill:var(--tree2)"/>`).join('');
  const regs = REGIONS.map(r => `<g class="rg" data-region="${r.id}"><path class="rf" d="${r.d}" style="fill:var(--${r.fill})"/>${r.pat ? `<path d="${r.d}" fill="url(#${r.pat})"/>` : ''}<path class="ro" d="${r.d}"/></g>`).join('');
  const labels = REGIONS.map(r => `<text class="rl${r.id === 'keys' ? ' sm' : ''}" x="${r.lx}" y="${r.ly}">${esc(r.name)}</text>`).join('');
  const bridge = ISLES.map(([x, y]) => `${x},${y}`).join(' ');
  return `
  <defs>
    <radialGradient id="sea" cx="55%" cy="50%" r="70%"><stop offset="0" style="stop-color:var(--sea1)"/><stop offset="1" style="stop-color:var(--sea2)"/></radialGradient>
    <clipPath id="lc">${landShape}</clipPath>
    <pattern id="pc" width="26" height="26" patternUnits="userSpaceOnUse"><g style="fill:var(--block)"><rect x="3" y="3" width="9" height="9" rx="1.5"/><rect x="15" y="3" width="8" height="12" rx="1.5"/><rect x="3" y="15" width="12" height="8" rx="1.5"/><rect x="18" y="18" width="5" height="5" rx="1"/></g></pattern>
    <pattern id="pm" width="30" height="24" patternUnits="userSpaceOnUse"><path d="M5 17l2-7M9 17V9M13 17l-2-7M20 8l1.5-5M23 8V2M26 8l-1.5-5" style="stroke:var(--reed)" stroke-width="1.6" fill="none" stroke-linecap="round"/></pattern>
    <pattern id="pf" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><path d="M0 8H16" style="stroke:var(--furrow)" stroke-width="2.4"/></pattern>
    <pattern id="pt" width="38" height="34" patternUnits="userSpaceOnUse"><g style="fill:var(--tree)" opacity=".55"><circle cx="8" cy="9" r="4.5"/><circle cx="27" cy="24" r="5.5"/></g></pattern>
    <pattern id="pp" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="1.8" style="fill:var(--dot)"/></pattern>
  </defs>
  <rect width="1000" height="1000" fill="url(#sea)"/>
  <g class="deco" style="stroke:var(--wave)" stroke-width="2.4" fill="none" stroke-linecap="round">${waves}</g>
  <g class="deco" style="fill:var(--shallow);stroke:var(--shallow)" stroke-width="26" stroke-linejoin="round">${landShape}</g>
  <polyline class="deco" points="${bridge} 440,960" fill="none" style="stroke:var(--beach)" stroke-width="3" stroke-dasharray="2 5"/>
  <g clip-path="url(#lc)">${regs}</g>
  <g class="deco" fill="none" style="stroke:var(--beach)" stroke-width="5" stroke-linejoin="round">${landShape}</g>
  <ellipse class="deco" cx="640" cy="420" rx="52" ry="40" style="fill:var(--lake);stroke:var(--beach)" stroke-width="4"/>
  <g class="deco">${mtns}${trees}</g>
  <g>${labels}</g>
  <g class="cmp" transform="translate(70 930)">
    <circle r="32" style="fill:var(--halo)"/>
    <path d="M0-24L7 0H-7Z" fill="#ff3d7f"/><path d="M0 24L7 0H-7Z" style="fill:var(--mute)"/>
    <text y="-30" text-anchor="middle" style="fill:var(--label);font:800 15px Archivo,sans-serif">N</text>
  </g>`;
}
svg.innerHTML = mapSVG();

function regionAt(x, y) {
  const pt = new DOMPoint(x * 10, y * 10);
  for (const r of [...REGIONS].reverse()) {
    const el = svg.querySelector(`[data-region="${r.id}"] .rf`);
    try { if (el && el.isPointInFill(pt)) return r.id; } catch {}
  }
  let best = REGIONS[0].id, bd = Infinity;
  for (const r of REGIONS) { const d = (r.lx - x * 10) ** 2 + (r.ly - y * 10) ** 2; if (d < bd) { bd = d; best = r.id; } }
  return best;
}

/* ════════════ Zoom e arraste ════════════ */
const st = { k: 1, tx: 0, ty: 0, base: 0 };
const MINK = 0.8, MAXK = 8;
let W = 0, H = 0, anim = 0;

function apply() {
  const s = st.base * st.k;
  world.style.width = s + 'px';
  world.style.height = s + 'px';
  world.style.transform = `translate(${st.tx}px,${st.ty}px)`;
}
function clamp() {
  const s = st.base * st.k, px = W * .45, py = H * .45;
  st.tx = Math.min(Math.max(st.tx, Math.min(0, W - s) - px), Math.max(0, W - s) + px);
  st.ty = Math.min(Math.max(st.ty, Math.min(0, H - s) - py), Math.max(0, H - s) + py);
}
function fitView() {
  const tall = H > W * 1.15;
  const k = tall ? Math.min(H / W * .92, 1.9) : 1;
  return { k, cx: tall ? .6 : .5, cy: .5 };
}
function viewCenter() {
  const desk = W > 860;
  const open = panel.classList.contains('open');
  return { x: desk && open ? (W - Math.min(420, W - 24) - 24) / 2 : W / 2, y: !desk && open ? H * .14 : H / 2 };
}
function jumpTo(cx, cy, k) {
  st.k = k; const s = st.base * k; const c = viewCenter();
  st.tx = c.x - cx * s; st.ty = c.y - cy * s; clamp(); apply();
}
function flyTo(cx, cy, k = st.k) {
  k = Math.min(Math.max(k, MINK), MAXK);
  cancelAnimationFrame(anim);
  const c = viewCenter();
  const s0 = st.base * st.k;
  const a = { cx: (c.x - st.tx) / s0, cy: (c.y - st.ty) / s0, k: st.k };
  if (calm.matches) return jumpTo(cx, cy, k);
  const t0 = performance.now(), dur = 650;
  const step = now => {
    let t = Math.min(1, (now - t0) / dur); t = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    const kk = Math.exp(Math.log(a.k) + (Math.log(k) - Math.log(a.k)) * t);
    st.k = kk; const s = st.base * kk;
    st.tx = c.x - (a.cx + (cx - a.cx) * t) * s;
    st.ty = c.y - (a.cy + (cy - a.cy) * t) * s;
    apply();
    if (t < 1) anim = requestAnimationFrame(step); else { clamp(); apply(); }
  };
  anim = requestAnimationFrame(step);
}
function zoomAt(nk, x, y) {
  nk = Math.min(Math.max(nk, MINK), MAXK);
  const f = nk / st.k;
  st.tx = x - (x - st.tx) * f; st.ty = y - (y - st.ty) * f; st.k = nk;
  clamp(); apply();
}
function zoomBy(f) { cancelAnimationFrame(anim); const c = viewCenter(); const s = st.base * st.k; flyTo((c.x - st.tx) / s, (c.y - st.ty) / s, st.k * f); }
function home() { const v = fitView(); flyTo(v.cx, v.cy, v.k); }

function measure() {
  const r = stage.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const first = !st.base;
  let keep = null;
  if (!first) { const s = st.base * st.k; keep = { cx: (W / 2 - st.tx) / s, cy: (H / 2 - st.ty) / s }; }
  W = r.width; H = r.height;
  st.base = Math.min(W, H);
  if (first) { const v = fitView(); jumpTo(v.cx, v.cy, v.k); }
  else { const s = st.base * st.k; st.tx = W / 2 - keep.cx * s; st.ty = H / 2 - keep.cy * s; clamp(); apply(); }
}
const stageObs = new ResizeObserver(measure);
stageObs.observe(stage);

const toMap = (cx, cy) => {
  const r = stage.getBoundingClientRect(), s = st.base * st.k;
  return { x: Math.round((cx - r.left - st.tx) / s * 1000) / 10, y: Math.round((cy - r.top - st.ty) / s * 1000) / 10 };
};

const P = new Map();
let down = null, dragging = false, suppress = false, pinchD = 0;
stage.addEventListener('pointerdown', e => {
  if (e.button > 0 || e.target.closest('.ui')) return;
  suppress = false;
  cancelAnimationFrame(anim);
  P.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (P.size === 1) { down = { x: e.clientX, y: e.clientY }; dragging = false; }
  else if (P.size === 2) {
    const [a, b] = [...P.values()];
    pinchD = Math.hypot(a.x - b.x, a.y - b.y); dragging = true;
    for (const id of P.keys()) try { stage.setPointerCapture(id); } catch {}
  }
});
stage.addEventListener('pointermove', e => {
  if (!P.has(e.pointerId)) return;
  const prev = P.get(e.pointerId), cur = { x: e.clientX, y: e.clientY };
  P.set(e.pointerId, cur);
  if (P.size === 1) {
    if (!dragging && Math.hypot(cur.x - down.x, cur.y - down.y) > 6) {
      dragging = true; tip.classList.remove('show'); stage.classList.add('grab');
      try { stage.setPointerCapture(e.pointerId); } catch {}
    }
    if (dragging) { st.tx += cur.x - prev.x; st.ty += cur.y - prev.y; clamp(); apply(); }
  } else if (P.size === 2) {
    const [a, b] = [...P.values()], r = stage.getBoundingClientRect();
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    st.tx += (cur.x - prev.x) / 2; st.ty += (cur.y - prev.y) / 2;
    if (pinchD) zoomAt(st.k * d / pinchD, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
    pinchD = d;
  }
});
const lift = e => {
  if (!P.has(e.pointerId)) return;
  P.delete(e.pointerId);
  if (dragging) suppress = true;
  if (P.size === 0) { dragging = false; stage.classList.remove('grab'); }
  pinchD = 0;
};
stage.addEventListener('pointerup', lift);
stage.addEventListener('pointercancel', lift);
stage.addEventListener('wheel', e => {
  if (e.target.closest('.ui')) return;
  e.preventDefault(); cancelAnimationFrame(anim);
  const r = stage.getBoundingClientRect();
  zoomAt(st.k * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0018)), e.clientX - r.left, e.clientY - r.top);
}, { passive: false });
stage.addEventListener('dblclick', e => {
  if (e.target.closest('.ui,.pin') || editing) return;
  const r = stage.getBoundingClientRect();
  cancelAnimationFrame(anim);
  zoomAt(st.k * 1.8, e.clientX - r.left, e.clientY - r.top);
});
stage.addEventListener('click', e => {
  if (suppress) { suppress = false; return; }
  if (e.target.closest('.ui')) return;
  const pin = e.target.closest('.pin');
  if (pin && !moveId) { openPoint(pin.dataset.id); return; }
  const at = toMap(e.clientX, e.clientY);
  if (editing) {
    if (moveId) { movePoint(moveId, at.x, at.y); return; }
    if (!pin) openForm(null, at);
    return;
  }
  const rg = e.target.closest('.rg');
  if (rg) openRegion(rg.dataset.region); else closePanel();
});
$('#zin').onclick = () => zoomBy(1.6);
$('#zout').onclick = () => zoomBy(1 / 1.6);
$('#zfit').onclick = home;

/* ════════════ Pinos ════════════ */
const ico = (c, size = 20) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${(CAT[c] || CATS[0]).icon}</svg>`;
const pinSVG = c => `<svg class="ps" viewBox="0 0 34 44" aria-hidden="true"><path d="M17 42.5C17 42.5 3 27.5 3 16.5a14 14 0 0 1 28 0c0 11-14 26-14 26z" fill="${c.color}" stroke="#fff" stroke-width="2.5"/><g transform="translate(7 6.5) scale(.833)" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${c.icon}</g></svg>`;
const check = '<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function buildPins() {
  pinsEl.innerHTML = points.map((p, i) => {
    const c = CAT[p.cat] || CATS[0];
    return `<button class="pin" type="button" data-id="${esc(p.id)}" style="left:${+p.x}%;top:${+p.y}%;z-index:${Math.round(+p.y * 10)};--c:${c.color};--d:${120 + (i % 24) * 30}ms" aria-label="${esc(p.title)}, ${esc(c.name)}"><span class="pb">${p.cat === 'events' ? '<i class="ring"></i>' : ''}<span class="pi">${pinSVG(c)}<span class="ck2">${check}</span></span></span></button>`;
  }).join('');
  sync();
}

const avail = (p, h) => {
  if (!p.time || h === '' || h == null) return true;
  const a = +p.time.from, b = +p.time.to; h = +h;
  return a <= b ? h >= a && h < b : h >= a || h < b;
};
const fmtTime = p => p.time ? `${pad(p.time.from)}:00 às ${pad(p.time.to)}:00` : 'Qualquer hora';

function match(p) {
  if (!F.cats.includes(p.cat)) return false;
  if (F.region && p.region !== F.region) return false;
  if (F.diff && String(p.diff) !== F.diff) return false;
  if (!avail(p, F.hour)) return false;
  if (F.hideFound && found.has(p.id)) return false;
  if (F.favOnly && !favs.has(p.id)) return false;
  if (F.q) {
    const t = norm([p.title, p.summary, p.desc, (p.tags || []).join(' '), RG[p.region]?.name, CAT[p.cat]?.name, p.reward].join(' '));
    if (!norm(F.q).split(/\s+/).filter(Boolean).every(w => t.includes(w))) return false;
  }
  return true;
}

function sync() {
  const vis = points.filter(match);
  const ids = new Set(vis.map(p => p.id));
  for (const el of $$('.pin', pinsEl)) {
    const id = el.dataset.id;
    el.classList.toggle('off', !ids.has(id) && sel !== id);
    el.classList.toggle('got', found.has(id));
    el.classList.toggle('on', sel === id);
    el.tabIndex = ids.has(id) ? 0 : -1;
  }
  renderList(vis);
  renderCats();
  renderProgress();
  $('#sideN').textContent = vis.length;
  store.set('atlas.filters.v1', F);
}

/* ════════════ Barra lateral ════════════ */
function renderCats() {
  $('#cats').innerHTML = CATS.map(c => {
    const all = points.filter(p => p.cat === c.id), got = all.filter(p => found.has(p.id)).length;
    const on = F.cats.includes(c.id);
    return `<button class="cat" type="button" data-cat="${c.id}" aria-pressed="${on}" style="--c:${c.color}" title="Clique para mostrar ou esconder. Shift + clique mostra só esta."><span class="ic">${ico(c.id, 18)}</span><span class="nm">${c.name}</span><span class="ct">${got} de ${all.length}</span><span class="bar"><i style="width:${all.length ? got / all.length * 100 : 0}%"></i></span></button>`;
  }).join('');
}
function renderProgress() {
  const total = points.length, got = points.filter(p => found.has(p.id)).length;
  $('#pTxt').textContent = `${got} de ${total} descobertos`;
  const m = points.filter(p => p.cat === 'money');
  const mAll = m.reduce((s, p) => s + (+p.value || 0), 0), mGot = m.filter(p => found.has(p.id)).reduce((s, p) => s + (+p.value || 0), 0);
  $('#mTxt').textContent = `${money(mGot)} de ${money(mAll)} em dinheiro coletado`;
  $('#ringV').style.strokeDasharray = `${total ? got / total * 100 : 0} 100`;
}
function itemHTML(p, attr = 'data-id') {
  const c = CAT[p.cat] || CATS[0];
  return `<button class="it${sel === p.id ? ' on' : ''}${found.has(p.id) ? ' got' : ''}" type="button" ${attr}="${esc(p.id)}" style="--c:${c.color}"><span class="ic">${ico(p.cat, 17)}</span><span class="tx"><b>${esc(p.title)}</b><small>${esc(RG[p.region]?.name || '')} · ${esc(fmtTime(p))}</small></span>${favs.has(p.id) ? '<span class="fv" aria-label="Favorito">★</span>' : ''}${found.has(p.id) ? `<span class="gk" aria-label="Encontrado">${check}</span>` : ''}</button>`;
}
function renderList(vis) {
  const order = Object.fromEntries(CATS.map((c, i) => [c.id, i]));
  vis.sort((a, b) => (order[a.cat] - order[b.cat]) || a.title.localeCompare(b.title, 'pt'));
  $('#count').textContent = vis.length === 1 ? '1 resultado' : `${vis.length} resultados`;
  $('#list').innerHTML = vis.length ? vis.map(p => itemHTML(p)).join('')
    : `<div class="empty"><b>Nada encontrado</b><p>Tente outra busca ou limpe os filtros.</p><button class="btn ghost sm" type="button" id="clr2">Limpar filtros</button></div>`;
}

const fRegion = $('#fRegion'), fHour = $('#fHour'), fDiff = $('#fDiff'), fHide = $('#fHide'), fFav = $('#fFav'), q = $('#q');
fRegion.innerHTML = '<option value="">Todas as regiões</option>' + REGIONS.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('');
fHour.innerHTML = '<option value="">Qualquer hora</option>' + Array.from({ length: 24 }, (_, h) => `<option value="${h}">${pad(h)}:00</option>`).join('');
fDiff.innerHTML = '<option value="">Qualquer</option>' + [1, 2, 3].map(d => `<option value="${d}">${DIFF[d]}</option>`).join('');
function fillFilters() {
  fRegion.value = F.region; fHour.value = F.hour; fDiff.value = F.diff;
  fHide.checked = F.hideFound; fFav.checked = F.favOnly; q.value = F.q;
}
fillFilters();
fRegion.onchange = () => { F.region = fRegion.value; sync(); };
fHour.onchange = () => { F.hour = fHour.value; sync(); if (sel) openPoint(sel, false); };
fDiff.onchange = () => { F.diff = fDiff.value; sync(); };
fHide.onchange = () => { F.hideFound = fHide.checked; sync(); };
fFav.onchange = () => { F.favOnly = fFav.checked; sync(); };
q.addEventListener('input', () => { F.q = q.value.trim(); sync(); });
q.addEventListener('keydown', e => {
  if (e.key === 'Enter') { const first = $('#list .it'); if (first) { first.click(); q.blur(); } }
  if (e.key === 'Escape') { q.value = ''; F.q = ''; sync(); q.blur(); }
});
function clearFilters() {
  Object.assign(F, { cats: CATS.map(c => c.id), region: '', hour: '', diff: '', q: '', hideFound: false, favOnly: false });
  fillFilters(); sync();
}
$('#clr').onclick = clearFilters;
$('#allCats').onclick = () => { F.cats = CATS.map(c => c.id); sync(); };
$('#cats').addEventListener('click', e => {
  const b = e.target.closest('.cat'); if (!b) return;
  const id = b.dataset.cat;
  if (e.shiftKey || e.altKey) F.cats = [id];
  else F.cats = F.cats.includes(id) ? F.cats.filter(c => c !== id) : [...F.cats, id];
  sync();
});
$('#list').addEventListener('click', e => {
  if (e.target.closest('#clr2')) { clearFilters(); return; }
  const b = e.target.closest('.it'); if (!b) return;
  side.classList.remove('open');
  openPoint(b.dataset.id);
});
$('#sideBtn').onclick = () => side.classList.add('open');
$('#sideClose').onclick = () => side.classList.remove('open');

/* ════════════ Painel de detalhes ════════════ */
function clockBar(p) {
  const seg = (s, e) => `<i style="left:${s / 24 * 100}%;width:${(e - s) / 24 * 100}%"></i>`;
  let segs, txt;
  if (!p.time) { segs = seg(0, 24); txt = 'Disponível o dia inteiro.'; }
  else {
    const a = +p.time.from, b = +p.time.to;
    segs = a < b ? seg(a, b) : seg(a, 24) + seg(0, b);
    txt = `Vá entre ${pad(a)}:00 e ${pad(b)}:00 no relógio do jogo.`;
  }
  const now = F.hour !== '' ? `<b style="left:${(+F.hour + .5) / 24 * 100}%" title="Hora escolhida no filtro"></b>` : '';
  return `<div class="clock"><h3>Melhor horário</h3><div class="track">${segs}${now}</div><div class="ticks"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span></div><p>${txt}</p></div>`;
}

function openPoint(id, fly = true) {
  const p = byId(id); if (!p) return;
  const wasSel = sel;
  sel = id; selRegion = null; markRegion(null);
  const c = CAT[p.cat] || CATS[0], r = RG[p.region];
  const ok = p.status === 'verificado';
  panel.style.setProperty('--c', c.color);
  pbody.innerHTML = `
    <header class="ph">
      <span class="chip">${ico(p.cat, 16)}${esc(c.name)}</span>
      <h2>${esc(p.title)}</h2>
      <p class="where"><button type="button" data-region="${esc(p.region)}">${esc(r?.name || 'Sem região')}</button> · X ${esc(p.x)} · Y ${esc(p.y)}</p>
    </header>
    <div class="pscroll">
      ${p.summary ? `<p class="lead">${esc(p.summary)}</p>` : ''}
      <dl class="facts">
        <div><dt>Horário</dt><dd>${esc(fmtTime(p))}</dd></div>
        <div><dt>Clima</dt><dd>${esc(p.weather || 'Qualquer')}</dd></div>
        <div><dt>Dificuldade</dt><dd><span class="dots">${[1, 2, 3].map(n => `<i class="${n <= p.diff ? 'f' : ''}"></i>`).join('')}</span>${DIFF[p.diff] || '—'}</dd></div>
        <div><dt>Recompensa</dt><dd>${esc(p.reward || '—')}</dd></div>
      </dl>
      ${clockBar(p)}
      ${p.desc ? `<h3>O que é</h3><p>${esc(p.desc)}</p>` : ''}
      ${p.steps?.length ? `<h3>Passo a passo</h3><ol class="steps">${p.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
      ${p.req ? `<h3>Você vai precisar de</h3><p>${esc(p.req)}</p>` : ''}
      ${p.tip ? `<div class="tipbox"><b>Dica</b>${esc(p.tip)}</div>` : ''}
      ${p.tags?.length ? `<div class="tags">${p.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
      <p class="status${ok ? ' ok' : ''}">${ok ? 'Verificado no jogo' : 'Exemplo, ainda não verificado no jogo'}</p>
    </div>
    <div class="acts">
      <button class="btn${found.has(id) ? ' on' : ''}" type="button" data-act="found">${found.has(id) ? 'Encontrado' : 'Marcar como encontrado'}</button>
      <button class="btn ghost" type="button" data-act="fav" aria-pressed="${favs.has(id)}">${favs.has(id) ? '★ Favorito' : '☆ Favoritar'}</button>
      <button class="btn ghost" type="button" data-act="link">Copiar link</button>
      ${editing ? `<div class="ed"><button class="btn dark sm" type="button" data-act="edit">Editar</button><button class="btn ghost sm" type="button" data-act="move">Mover</button><button class="btn ghost sm danger" type="button" data-act="del">Excluir</button></div>` : ''}
    </div>`;
  openPanel();
  sync();
  if (fly) { const k = Math.max(st.k, 2); requestAnimationFrame(() => flyTo(p.x / 100, p.y / 100, k)); }
  if (wasSel !== id) setHash('p-' + id);
}

function openRegion(id) {
  const r = RG[id]; if (!r) return;
  sel = null; selRegion = id; markRegion(id);
  const inR = points.filter(p => p.region === id);
  const counts = CATS.map(c => inR.filter(p => p.cat === c.id).length), max = Math.max(1, ...counts);
  panel.style.setProperty('--c', 'var(--accent)');
  pbody.innerHTML = `
    <header class="ph"><span class="chip">Região</span><h2>${esc(r.name)}</h2><p class="where">${inR.length} pontos no mapa · ${inR.filter(p => found.has(p.id)).length} encontrados</p></header>
    <div class="pscroll">
      <p class="lead">${esc(r.desc)}</p>
      <h3>O que tem aqui</h3>
      <div class="rbars">${CATS.map((c, i) => `<div class="rb" style="--c:${c.color}"><span>${c.name}</span><span class="bt"><i style="width:${counts[i] / max * 100}%"></i></span><b>${counts[i]}</b></div>`).join('')}</div>
      <h3>Pontos nesta região</h3>
      <div class="mini">${inR.map(p => itemHTML(p, 'data-goto')).join('') || '<p>Nenhum ponto ainda.</p>'}</div>
    </div>
    <div class="acts"><button class="btn" type="button" data-act="only" data-r="${id}">Mostrar só esta região</button></div>`;
  openPanel();
  sync();
  flyTo(r.lx / 1000, Math.min(r.ly, 900) / 1000, Math.max(st.k, 1.7));
  setHash('r-' + id);
}

function openPanel() { panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false'); }
function closePanel() {
  if (!panel.classList.contains('open') && !sel && !selRegion) return;
  panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true');
  sel = null; selRegion = null; markRegion(null); sync(); setHash('');
}
function markRegion(id) {
  svg.classList.toggle('rsel', !!id);
  for (const g of $$('.rg', svg)) g.classList.toggle('sel', g.dataset.region === id);
}

panel.addEventListener('click', e => {
  const go = e.target.closest('[data-goto]'); if (go) { openPoint(go.dataset.goto); return; }
  const rgn = e.target.closest('.where [data-region]'); if (rgn) { openRegion(rgn.dataset.region); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act;
  if (act === 'close') return closePanel();
  if (act === 'only') { F.region = b.dataset.r; fillFilters(); sync(); toast(`Mostrando só ${RG[F.region].name}`); return; }
  const p = byId(sel); if (!p) return;
  if (act === 'found') {
    if (found.has(p.id)) found.delete(p.id); else {
      found.add(p.id);
      const el = pinsEl.querySelector(`[data-id="${CSS.escape(p.id)}"]`);
      if (el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
      toast(`Boa! ${[...found].filter(id => byId(id)).length} de ${points.length} descobertos`);
    }
    store.set('atlas.found.v1', [...found]); openPoint(p.id, false);
  }
  if (act === 'fav') { favs.has(p.id) ? favs.delete(p.id) : favs.add(p.id); store.set('atlas.fav.v1', [...favs]); openPoint(p.id, false); }
  if (act === 'link') {
    const url = location.href.split('#')[0] + '#p-' + p.id;
    const done = () => toast('Link copiado');
    try { navigator.clipboard.writeText(url).then(done, () => toast(url)); } catch { toast(url); }
  }
  if (act === 'edit') openForm(p);
  if (act === 'move') { moveId = p.id; $('#ebarTxt').textContent = 'Clique no mapa onde o ponto deve ficar'; toast('Clique no novo local'); }
  if (act === 'del') {
    if (b.dataset.sure) { snap(); points = points.filter(x => x.id !== p.id); commit(); closePanel(); toast('Ponto excluído. Use Desfazer se precisar.'); }
    else { b.dataset.sure = '1'; b.textContent = 'Confirmar exclusão'; }
  }
});

/* ════════════ Tooltip ════════════ */
pinsEl.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse' || dragging) return;
  const pin = e.target.closest('.pin'); if (!pin) return;
  const p = byId(pin.dataset.id); if (!p) return;
  tip.innerHTML = `<b>${esc(p.title)}</b><span>${esc(CAT[p.cat]?.name)} · ${esc(fmtTime(p))}</span>`;
  const r = pin.getBoundingClientRect(), s = stage.getBoundingClientRect();
  tip.style.left = Math.min(Math.max(r.left - s.left, 120), s.width - 120) + 'px';
  tip.style.top = (r.top - s.top - 54) + 'px';
  tip.classList.add('show');
});
pinsEl.addEventListener('pointerout', e => { if (e.target.closest('.pin')) tip.classList.remove('show'); });

/* ════════════ Link com # ════════════ */
let hashLock = false;
function setHash(h) {
  const want = h ? '#' + h : '';
  if (location.hash === want) return;
  hashLock = true;
  try { history.replaceState(null, '', want || location.pathname + location.search); } catch {}
  hashLock = false;
}
function readHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('p-') && byId(h.slice(2))) openPoint(h.slice(2));
  else if (h.startsWith('r-') && RG[h.slice(2)]) openRegion(h.slice(2));
}
window.addEventListener('hashchange', () => { if (!hashLock) readHash(); });

/* ════════════ Toast ════════════ */
let toastT = 0;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ════════════ Editor ════════════ */
const editBtn = $('#editBtn'), ebar = $('#ebar'), undoBtn = $('#undoBtn');
function setEditing(on) {
  editing = on; moveId = null;
  document.body.classList.toggle('edit', on);
  editBtn.setAttribute('aria-pressed', on);
  ebar.hidden = !on;
  $('#ebarTxt').textContent = 'Clique no mapa para adicionar um ponto';
  if (sel) openPoint(sel, false);
  if (on) toast('Modo editor ligado');
}
editBtn.onclick = () => setEditing(!editing);
$('#exitEdit').onclick = () => setEditing(false);

function snap() { hist.push(JSON.stringify(points)); if (hist.length > 40) hist.shift(); undoBtn.disabled = false; }
function commit() {
  store.set('atlas.points.v1', points);
  buildPins();
  if (sel) { if (byId(sel)) openPoint(sel, false); else closePanel(); }
  else if (selRegion) openRegion(selRegion);
}
function undo() {
  if (!hist.length) return;
  points = JSON.parse(hist.pop()); undoBtn.disabled = !hist.length;
  commit(); toast('Alteração desfeita');
}
undoBtn.onclick = undo;
function movePoint(id, x, y) {
  const p = byId(id); moveId = null; $('#ebarTxt').textContent = 'Clique no mapa para adicionar um ponto';
  if (!p) return;
  snap(); p.x = x; p.y = y; p.region = regionAt(x, y); commit(); toast('Ponto movido');
}

const fdlg = $('#fdlg'), fform = $('#fform');
const hourOpts = '<option value="">Qualquer</option>' + Array.from({ length: 24 }, (_, h) => `<option value="${h}">${pad(h)}:00</option>`).join('');
$('#f-cat').innerHTML = CATS.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
$('#f-region').innerHTML = REGIONS.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('');
$('#f-from').innerHTML = hourOpts; $('#f-to').innerHTML = hourOpts;
let formFor = null;
function openForm(p, at) {
  formFor = p ? p.id : null;
  const v = p || { cat: F.cats[0] || 'easter', region: regionAt(at.x, at.y), x: at.x, y: at.y, diff: 1, status: 'exemplo', weather: 'Qualquer' };
  $('#fTitle').textContent = p ? 'Editar ponto' : 'Novo ponto';
  const set = (k, val) => { $('#f-' + k).value = val ?? ''; };
  set('cat', v.cat); set('region', v.region); set('title', v.title); set('summary', v.summary); set('desc', v.desc);
  set('steps', (v.steps || []).join('\n')); set('from', v.time ? v.time.from : ''); set('to', v.time ? v.time.to : '');
  set('weather', v.weather); set('diff', v.diff || 1); set('reward', v.reward); set('value', v.value || '');
  set('req', v.req); set('tip', v.tip); set('tags', (v.tags || []).join(', ')); set('status', v.status || 'exemplo');
  set('x', v.x); set('y', v.y);
  fdlg.showModal();
  setTimeout(() => $('#f-title').focus(), 30);
}
fform.addEventListener('submit', e => {
  e.preventDefault();
  const v = k => $('#f-' + k).value.trim();
  const from = v('from'), to = v('to');
  const x = Math.min(100, Math.max(0, +v('x') || 0)), y = Math.min(100, Math.max(0, +v('y') || 0));
  const obj = {
    id: formFor || 'u' + Date.now().toString(36), cat: v('cat'), title: v('title') || 'Sem título', region: v('region'),
    x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, summary: v('summary'), desc: v('desc'),
    steps: v('steps').split('\n').map(s => s.trim()).filter(Boolean),
    time: from !== '' && to !== '' && from !== to ? { from: +from, to: +to } : null,
    weather: v('weather') || 'Qualquer', diff: +v('diff') || 1, reward: v('reward'), value: +v('value') || 0,
    req: v('req'), tip: v('tip'), tags: v('tags').split(',').map(s => s.trim()).filter(Boolean), status: v('status')
  };
  snap();
  const i = points.findIndex(p => p.id === obj.id);
  if (i >= 0) points[i] = obj; else points.push(obj);
  if (!F.cats.includes(obj.cat)) F.cats.push(obj.cat);
  fdlg.close(); commit(); openPoint(obj.id, false);
  toast(i >= 0 ? 'Ponto atualizado' : 'Ponto adicionado');
});
for (const b of $$('[data-close]')) b.addEventListener('click', () => b.closest('dialog').close());
for (const d of $$('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); });

/* Importar / exportar */
const iodlg = $('#iodlg'), ioText = $('#ioText');
$('#ioBtn').onclick = () => { ioText.value = JSON.stringify({ version: 1, points }, null, 2); iodlg.showModal(); };
$('#ioCopy').onclick = () => {
  const done = () => toast('JSON copiado');
  const fallback = () => { ioText.select(); try { document.execCommand('copy'); done(); } catch { toast('Selecione o texto e copie com Ctrl+C'); } };
  try { navigator.clipboard.writeText(ioText.value).then(done, fallback); } catch { fallback(); }
};
const ioDown = $('#ioDown');
if (framed) ioDown.hidden = true;
ioDown.onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ioText.value], { type: 'application/json' }));
  a.download = 'atlas-leonida-pontos.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
function importData(text) {
  let data;
  try { data = JSON.parse(text); } catch { toast('JSON inválido'); return; }
  const arr = Array.isArray(data) ? data : data?.points;
  if (!Array.isArray(arr)) { toast('Não achei uma lista de pontos no JSON'); return; }
  const seen = new Set();
  const clean = arr.filter(p => p && CAT[p.cat] && isFinite(+p.x) && isFinite(+p.y)).map((p, i) => {
    let id = String(p.id || 'i' + i); while (seen.has(id)) id += '_'; seen.add(id);
    return { ...p, id, x: +p.x, y: +p.y, title: String(p.title || 'Sem título'), region: RG[p.region] ? p.region : regionAt(+p.x, +p.y), steps: Array.isArray(p.steps) ? p.steps.map(String) : [], tags: Array.isArray(p.tags) ? p.tags.map(String) : [] };
  });
  snap(); points = clean; commit(); iodlg.close();
  toast(`${clean.length} pontos importados`);
}
$('#ioImport').onclick = () => importData(ioText.value);
$('#ioFile').onchange = async e => { const f = e.target.files[0]; if (f) { ioText.value = await f.text(); importData(ioText.value); } e.target.value = ''; };
$('#ioReset').onclick = e => {
  const b = e.currentTarget;
  if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Clique de novo para confirmar'; return; }
  delete b.dataset.sure; b.textContent = 'Restaurar pontos originais';
  snap(); points = structuredClone(BASE); commit(); iodlg.close(); toast('Pontos originais restaurados');
};

/* Imagem de fundo (guardada no navegador) */
const idb = (mode, fn) => new Promise((res, rej) => {
  let rq; try { rq = indexedDB.open('atlas', 1); } catch (e) { rej(e); return; }
  rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
  rq.onerror = () => rej(rq.error);
  rq.onsuccess = () => {
    try {
      const tx = rq.result.transaction('kv', mode), r = fn(tx.objectStore('kv'));
      tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error);
    } catch (e) { rej(e); }
  };
});
const mapImg = $('#mapImg');
function showImg(blob) {
  if (mapImg.src) URL.revokeObjectURL(mapImg.src);
  if (blob) { mapImg.src = URL.createObjectURL(blob); world.classList.add('custom'); }
  else { mapImg.removeAttribute('src'); world.classList.remove('custom'); }
}
idb('readonly', s => s.get('map')).then(b => { if (b) showImg(b); }).catch(() => {});
$('#imgFile').onchange = e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  showImg(f); toast('Imagem do mapa trocada');
  idb('readwrite', s => s.put(f, 'map')).catch(() => toast('A imagem vale só nesta visita'));
};
$('#imgClear').onclick = () => { showImg(null); idb('readwrite', s => s.delete('map')).catch(() => {}); toast('Mapa ilustrado de volta'); };

/* ════════════ Teclado ════════════ */
document.addEventListener('keydown', e => {
  const typing = e.target.closest('input,textarea,select,[contenteditable]');
  if (document.querySelector('dialog[open]')) return;
  if (e.key === '/' && !typing) { e.preventDefault(); side.classList.add('open'); q.focus(); return; }
  if (typing) return;
  if (e.key === 'Escape') { if (moveId) { moveId = null; toast('Mover cancelado'); } else if (side.classList.contains('open')) side.classList.remove('open'); else closePanel(); }
  if (e.key === '+' || e.key === '=') zoomBy(1.4);
  if (e.key === '-') zoomBy(1 / 1.4);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && editing) { e.preventDefault(); undo(); }
});
$('#home').addEventListener('click', e => { e.preventDefault(); closePanel(); home(); });

/* ════════════ Início ════════════ */
buildPins();
measure();
readHash();
}
