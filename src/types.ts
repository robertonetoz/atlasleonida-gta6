export type CatId = 'easter' | 'money' | 'vehicles' | 'mystery' | 'events' | 'weapons' | 'hunt';
export type RegionId = 'port' | 'kalaga' | 'ambrosia' | 'grass' | 'vice' | 'keys';
export type Conf = 'alta' | 'media' | 'baixa';
export type SourceId = 'fx' | 'rb' | 'at' | 'gc' | 'gm' | 'gf' | 'ol' | 'cm' | 'wk' | 'gs'
  | 'gg' | 'gp' | 'gt' | 'gv' | 'tp' | 'gw' | 'ee' | 'gx' | 'vc' | 'vt' | 'pp' | 'ga' | 'gy' | 'bb' | 'th' | 'rn';

export interface Spot {
  id: string;
  cat: CatId;
  /** Subcategoria (ver KINDS). Sem ela, kindOf() deduz pelo id. */
  kind?: string;
  title: string;
  /** Bairro, condado ou ponto de referência real do jogo */
  area: string;
  region: RegionId;
  /** Posição no mapa ilustrado, de 0 a 1000 (aproximada) */
  x: number;
  y: number;
  summary: string;
  desc: string;
  steps: string[];
  /** Janela de horário do jogo (0–23). null = qualquer hora */
  time: { from: number; to: number } | null;
  /** Texto livre sobre o horário, quando a janela não diz tudo */
  when?: string;
  chapter?: string;
  weather?: string;
  diff: 1 | 2 | 3;
  reward: string;
  /** Valor aproximado em dinheiro, para o contador de dinheiro coletado */
  value?: number;
  codes?: { label: string; code: string }[];
  req?: string;
  tip?: string;
  /** Onde as fontes discordam */
  conflict?: string;
  conf: Conf;
  src: SourceId[];
}

export interface Category { id: CatId; name: string; short: string; color: string; icon: string }
export interface Region { id: RegionId; name: string; desc: string; lx: number; ly: number }
