import type { Category, CatId, Conf, Region, RegionId, SourceId } from '../types';

/* Ícones em path SVG puro (viewBox 24): servem tanto para o React quanto para o canvas do mapa. */
export const CATS: Category[] = [
  { id: 'easter', name: 'Easter eggs', short: 'Easter eggs', color: '#f0428f',
    icon: 'M12 3c-3.3 0-6 5.4-6 9.5a6 6 0 0 0 12 0C18 8.4 15.3 3 12 3zM7.5 13l2.2-1.6 2.3 1.6 2.3-1.6 2.2 1.6' },
  { id: 'money', name: 'Dinheiro', short: 'Dinheiro', color: '#e5ad00',
    icon: 'M5 6.5h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM12 9.4a2.6 2.6 0 1 0 0 5.2a2.6 2.6 0 1 0 0-5.2zM6.5 9.5v5M17.5 9.5v5' },
  { id: 'vehicles', name: 'Veículos raros', short: 'Veículos', color: '#16b2cc',
    icon: 'M4 15.5v-3l2.2-4.5h11.6l2.2 4.5v3zM8 14.2a1.8 1.8 0 1 0 0 3.6a1.8 1.8 0 1 0 0-3.6zM16 14.2a1.8 1.8 0 1 0 0 3.6a1.8 1.8 0 1 0 0-3.6zM7.5 11.5h9' },
  { id: 'mystery', name: 'Mistérios', short: 'Mistérios', color: '#8b6cff',
    icon: 'M2.5 12s3.6-6 9.5-6 9.5 6 9.5 6-3.6 6-9.5 6-9.5-6-9.5-6zM12 9.2a2.8 2.8 0 1 0 0 5.6a2.8 2.8 0 1 0 0-5.6z' },
  { id: 'events', name: 'Eventos', short: 'Eventos', color: '#ff7a1f',
    icon: 'M13 2.5 5.5 13.5H11l-1 8 7.5-11H12z' },
  { id: 'weapons', name: 'Armas únicas', short: 'Armas', color: '#e2383f',
    icon: 'M12 5.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13zM12 2.5v6M12 15.5v6M2.5 12h6M15.5 12h6' },
  { id: 'hunt', name: 'Animais lendários', short: 'Animais', color: '#2fa35a',
    icon: 'M12 12.5c-2.6 0-5 2.6-5 4.8 0 1.6 1.2 2.4 2.6 2.4 1 0 1.5-.5 2.4-.5s1.4.5 2.4.5c1.4 0 2.6-.8 2.6-2.4 0-2.2-2.4-4.8-5-4.8zM5 11.2v.6M9.2 6.2v1M14.8 6.2v1M19 11.2v.6' }
];
export const CAT = Object.fromEntries(CATS.map(c => [c.id, c])) as Record<CatId, Category>;

export const REGIONS: Region[] = [
  { id: 'vice', name: 'Vice City', lx: 905, ly: 470,
    desc: 'A metrópole do sul de Leonida, com Downtown, Little Cuba, Crosstown, La Perle, as ilhas da baía e Vice Beach. Junto com Hamlet e o resto de Vice-Dale County, concentra a maior parte dos carros únicos e dos segredos urbanos.' },
  { id: 'keys', name: 'Leonida Keys', lx: 600, ly: 985,
    desc: 'O arquipélago onde a história começa: Key Lento, Corsair Key, Gambit Bay e as Shoeless Keys. Tem os primeiros esconderijos de dinheiro do jogo, naufrágios e encontros no mar.' },
  { id: 'grass', name: 'Grassrivers', lx: 610, ly: 560,
    desc: 'Pântanos e mangues de Mariana County: Pelican Valley, Gullet Marsh, Big Pine e Watson Bay. É a terra do Skunk Ape, do caranguejo gigante e das bases secretas no meio do mato.' },
  { id: 'port', name: 'Port Gellhorn', lx: 150, ly: 250,
    desc: 'Cidade decadente do litoral do golfo, com a Kelly County rural a leste. Tem o Starlet Motel, o autódromo e alguns dos mistérios mais sombrios do jogo, como a abdução alienígena.' },
  { id: 'ambrosia', name: 'Ambrosia', lx: 595, ly: 410,
    desc: 'O interior de Leonida: Ambrosia, Belville, Leonard County e Lummox County, com fazendas, refinaria, lago e estradas longas. Bom para carros dourados e assombrações de estrada.' },
  { id: 'kalaga', name: 'Mount Kalaga', lx: 380, ly: 70,
    desc: 'Parque nacional de montanhas e florestas, com o Lake Tallaloko e a cidade de Millport. Tem meteorito, torres de vigia e os segredos mais estranhos do mapa.' }
];
export const RG = Object.fromEntries(REGIONS.map(r => [r.id, r])) as Record<RegionId, Region>;

export const SOURCES: Record<SourceId, { n: string; u: string }> = {
  fx: { n: 'Fextralife Wiki', u: 'https://gta6.wiki.fextralife.com/All_Secrets_and_Easter_Eggs_in_GTA_6' },
  rb: { n: 'Red Bull', u: 'https://www.redbull.com/int-en/gta-6-easter-eggs' },
  at: { n: 'AllThings.How', u: 'https://allthings.how/gta-6-secret-easter-egg-cars/' },
  gc: { n: 'GTA Companion', u: 'https://www.gta-companion.com/guides/hidden-cars' },
  gm: { n: 'Gameta', u: 'https://gameta.gg/gta6/guides/rare-cars/' },
  gf: { n: 'GTA Forever', u: 'https://gtaforever.com/gta-6/money-locations/' },
  ol: { n: 'OutputLag', u: 'https://outputlag.com/guides/gta-6-money-stash-locations/' },
  cm: { n: 'GTA6 Collectibles Map', u: 'https://gta6collectiblesmap.com/articles/gta-6-hidden-money-locations' },
  wk: { n: 'GTA Wiki', u: 'https://gta.wiki/w/Random_Events_in_GTA_VI' },
  gs: { n: 'GTA Scoop', u: 'https://gtascoop.com/guides/gta-6-random-encounters/' },
  gg: { n: 'GTA6 Guides', u: 'https://gta6guides.cc/guides/gta-6-random-events/' },
  gp: { n: 'GTA6 GPS', u: 'https://gta6gps.com/map/game/random-events' },
  gt: { n: 'GTA-Top', u: 'https://gta-top.com/en/gta-6/random-events' },
  gv: { n: 'GTA VI Off Air', u: 'https://gtavioffair.com/gta-6-random-events/' },
  tp: { n: 'TPose Gaming', u: 'https://tposegaming.com/gta-6-random-events/' },
  gw: { n: 'GTA Town', u: 'https://gtatown.com/map/random-events' },
  ee: { n: 'Every Easter Egg', u: 'https://everyeasteregg.com/' },
  gx: { n: 'GTA Side', u: 'https://gtaside.com/tips/gta6/easter-eggs/' },
  vc: { n: 'VICE', u: 'https://www.vice.com/en/article/creepiest-gta-6-easter-eggs/' },
  vt: { n: 'Vice City Times', u: 'https://vicecitytimes.com/news/gta-6-easter-eggs-found-so-far/' },
  pp: { n: 'PowerPyx', u: 'https://powerpyx.com/gta-6-all-underwater-discoveries-locations' },
  ga: { n: 'GamesFuze, animais', u: 'https://gamesfuze.com/guides/every-legendary-animal-location-in-gta-6/' },
  gy: { n: 'GamesFuze, armas', u: 'https://gamesfuze.com/locations/gta-6-best-free-weapons-locations-you-actually-keep/' },
  bb: { n: 'Beebom', u: 'https://beebom.com/gta-6-legendary-weapons/' },
  th: { n: 'The Game Haus', u: 'https://thegamehaus.com/gta-6/all-gta-6-unique-weapons-locations-how-to-find-them/2026/11/23/' },
  rn: { n: 'Roonby', u: 'https://roonby.com/2026/12/17/gta-6-unique-weapon-locations-guide-all-21-weapons-and-their-stats/' }
};

export const CONF: Record<Conf, { label: string; note: string }> = {
  alta: { label: 'Confirmado', note: 'Duas ou mais fontes concordam no local e no método.' },
  media: { label: 'Uma fonte', note: 'Descrito em detalhe por uma fonte. Ainda não confirmado por outra.' },
  baixa: { label: 'A conferir', note: 'Fonte resumida ou com informações incompletas. Confira no jogo.' }
};

export const DIFF = ['', 'Fácil', 'Média', 'Difícil'];
