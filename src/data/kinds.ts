import type { CatId, Spot } from '../types';

export interface Kind { id: string; cat: CatId; name: string }

/** Subcategorias dentro de cada grupo (como nos mapas interativos de referência). */
export const KINDS: Kind[] = [
  { id: 'easter.ref', cat: 'easter', name: 'Referências a outros GTA' },
  { id: 'easter.pop', cat: 'easter', name: 'Cultura pop' },
  { id: 'easter.seg', cat: 'easter', name: 'Segredos do cenário' },
  { id: 'money.cofre', cat: 'money', name: 'Cofres com código' },
  { id: 'money.esc', cat: 'money', name: 'Esconderijos e achados' },
  { id: 'money.gangue', cat: 'money', name: 'Operações de gangue' },
  { id: 'vehicles.super', cat: 'vehicles', name: 'Supercarros' },
  { id: 'vehicles.muscle', cat: 'vehicles', name: 'Muscle, esportivos e clássicos' },
  { id: 'vehicles.especial', cat: 'vehicles', name: 'Especiais e militares' },
  { id: 'mystery.ovni', cat: 'mystery', name: 'Alienígenas e céu' },
  { id: 'mystery.sobre', cat: 'mystery', name: 'Sobrenatural' },
  { id: 'mystery.criatura', cat: 'mystery', name: 'Criaturas' },
  { id: 'mystery.conspira', cat: 'mystery', name: 'Conspirações e bunkers' },
  { id: 'mystery.mar', cat: 'mystery', name: 'Fundo do mar' },
  { id: 'events.dinheiro', cat: 'events', name: 'Assaltos e dinheiro na rua' },
  { id: 'events.estranho', cat: 'events', name: 'Estranhos e missões escondidas' },
  { id: 'events.desafio', cat: 'events', name: 'Desafios e apostas' },
  { id: 'events.perigo', cat: 'events', name: 'Emboscadas e perigos' },
  { id: 'events.encontro', cat: 'events', name: 'Cenas e encontros' },
  { id: 'events.resgate', cat: 'events', name: 'Resgates e acidentes' },
  { id: 'weapons.longa', cat: 'weapons', name: 'Fuzis e precisão' },
  { id: 'weapons.curta', cat: 'weapons', name: 'Revólveres, SMGs e escopetas' },
  { id: 'hunt.predador', cat: 'hunt', name: 'Predadores' },
  { id: 'hunt.outro', cat: 'hunt', name: 'Outros animais' }
];
export const KIND = Object.fromEntries(KINDS.map(k => [k.id, k])) as Record<string, Kind>;

const BY_ID: Record<string, string> = {
  'casa-san-andreas': 'easter.ref', 'radio-vault': 'easter.ref', 'casa-jason-refs': 'easter.ref', 'portal-3d': 'easter.ref',
  'starlet-lovefist': 'easter.ref', 'phoenix-assman': 'easter.ref',
  'dexter': 'easter.pop', 'romance-faroeste': 'easter.pop', 'sereia': 'easter.pop',
  'casa-guardia': 'money.gangue', 'fazenda-cultivo': 'money.gangue',
  'emerus-ruby': 'vehicles.super', 'emerus-purple': 'vehicles.super', 'infernus-randy': 'vehicles.super',
  'infernus-gold': 'vehicles.super', 'tempesta-gold': 'vehicles.super', 'thrax-node': 'vehicles.super',
  'penumbra-brian': 'vehicles.muscle', 'gauntlet-dom': 'vehicles.muscle', 'dominator-firebug': 'vehicles.muscle',
  'elegy-drift': 'vehicles.muscle', 'coquette-spiderweb': 'vehicles.muscle', 'gauntlet-hellfire': 'vehicles.muscle',
  'growler-vanessa': 'vehicles.muscle',
  'abducao-ufo': 'mystery.ovni', 'meteorito': 'mystery.ovni', 'casa-nave': 'mystery.ovni', 'torres-vigia': 'mystery.ovni',
  'circulos-inferno': 'mystery.sobre', 'gato-fantasma': 'mystery.sobre', 'dama-branca': 'mystery.sobre', 'milharal': 'mystery.sobre',
  'palhaco': 'mystery.sobre', 'ritual-capri': 'mystery.sobre', 'hotel-marbelle': 'mystery.sobre',
  'skunk-ape': 'mystery.criatura', 'caranguejo': 'mystery.criatura', 'kyle-hulk': 'mystery.criatura', 'cogumelo': 'mystery.criatura',
  'resgate-jetski': 'events.resgate', 'carros-quebrados': 'events.resgate', 'avioes-caidos': 'events.resgate'
};
const FALLBACK: Record<CatId, string> = {
  easter: 'easter.seg', money: 'money.esc', vehicles: 'vehicles.especial', mystery: 'mystery.conspira', events: 'events.encontro',
  weapons: 'weapons.longa', hunt: 'hunt.outro'
};

export function kindOf(s: Spot): string {
  if (s.kind) return s.kind;
  if (BY_ID[s.id]) return BY_ID[s.id];
  if (s.cat === 'money' && s.codes?.length) return 'money.cofre';
  return FALLBACK[s.cat];
}
