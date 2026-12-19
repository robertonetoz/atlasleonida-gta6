import type { RegionId } from '../types';

/** Tamanho da área do mapa recortada do pôster (pixels). Igual ao CROP de scripts/trace_map.py. */
export const PW = 2617;
export const PH = 3653;

/* Os tiles ficam a partir de lng 0 / lat 0, no zoom 9 com tiles de 512 px (1 px do pôster = 1 px na tela). */
const WORLD = 512 * 2 ** 9;
export type LngLat = [number, number];
export const LL = (x: number, y: number): LngLat => [
  (x / WORLD) * 360,
  (Math.atan(Math.sinh((-2 * Math.PI * y) / WORLD)) * 180) / Math.PI
];
export const fromLL = (lng: number, lat: number) => ({
  x: (lng / 360) * WORLD,
  y: (-Math.asinh(Math.tan((lat * Math.PI) / 180)) * WORLD) / (2 * Math.PI)
});
export const NATIVE_ZOOM = 9;

/** Coordenadas usadas ao posicionar pela imagem inteira do pôster (2805 x 3840) vista em 1652 px de largura. */
const K = 2805 / 1652;
export const fromView = (vx: number, vy: number): [number, number] => [Math.round(vx * K - 94), Math.round(vy * K - 94)];

export const BOUNDS: [LngLat, LngLat] = [LL(0, PH), LL(PW, 0)];           // sudoeste, nordeste
export const MAX_BOUNDS: [LngLat, LngLat] = [LL(-700, PH + 700), LL(PW + 700, -700)];
export const TILE_BOUNDS: [number, number, number, number] = [0, LL(0, PH)[1], LL(PW, 0)[0], 0];

/* Grade do pôster: colunas 1–9 e linhas A–M, impressas na borda. */
const COL = 291.1, ROW = 291.2, ROW0 = -35.8;
export const COLS = 9, ROWS = 13;
export const colX = (i: number) => i * COL;
export const rowY = (j: number) => ROW0 + j * ROW;
export function quadrant(x: number, y: number) {
  const c = Math.min(COLS, Math.max(1, Math.floor(x / COL) + 1));
  const r = Math.min(ROWS - 1, Math.max(0, Math.floor((y - ROW0) / ROW)));
  return String.fromCharCode(65 + r) + c;
}

/* Lugares escritos no pôster, para a busca levar até eles. Coordenadas em pixels do recorte. */
const P = (name: string, vx: number, vy: number, kind: 'cidade' | 'bairro' | 'natureza' | 'local' = 'local') => {
  const [x, y] = fromView(vx, vy);
  return { name, x, y, kind };
};
export const PLACES = [
  P('Vice City', 1105, 1175, 'cidade'), P('Vice Beach', 1415, 1105, 'cidade'), P('Port Gellhorn', 497, 805, 'cidade'),
  P('Ambrosia', 916, 805, 'cidade'), P('Hamlet', 925, 1548, 'cidade'), P('Key Lento', 938, 1880, 'cidade'),
  P('Capri', 474, 1192, 'cidade'), P('Grayson', 612, 492, 'cidade'), P('Millport', 1088, 520, 'cidade'),
  P('Belville', 1080, 895, 'cidade'), P('Waning Sands', 1222, 730, 'cidade'), P('Bonanza', 785, 320, 'cidade'),
  P('Moreau', 850, 375, 'cidade'), P('Southwind', 540, 1930, 'cidade'), P('Gellhorn', 585, 1010, 'cidade'),
  P('Big Pine', 650, 1405, 'cidade'), P('Watson Bay', 713, 1590, 'cidade'), P('Grassrivers', 745, 1498, 'cidade'),
  P('Draper Island', 406, 676, 'cidade'), P('Belpoint', 288, 1240, 'cidade'), P('Tequesta', 1112, 1345, 'cidade'),
  P('Lummox County', 820, 455, 'bairro'), P('Kelly County', 700, 895, 'bairro'), P('Leonard County', 1155, 812, 'bairro'),
  P('Vice-Dale County', 1190, 1298, 'bairro'), P('Mariana County', 680, 1650, 'bairro'),
  P('Downtown', 1160, 1208, 'bairro'), P('Little Cuba', 1093, 1205, 'bairro'), P('Crosstown', 1152, 1121, 'bairro'),
  P('Rockridge', 1078, 1124, 'bairro'), P('Balsero', 968, 1127, 'bairro'), P('La Perle', 1120, 1052, 'bairro'),
  P('Bayside', 1188, 1066, 'bairro'), P('Stockyard', 1192, 1017, 'bairro'), P('Decor District', 1200, 983, 'bairro'),
  P('Salton', 1028, 1222, 'bairro'), P('Southside', 1030, 1468, 'bairro'), P('Peacock Bay', 1105, 1440, 'bairro'),
  P('Washington Beach', 1425, 1005, 'bairro'), P('Ocean Beach', 1422, 1180, 'bairro'), P('Port Vice City', 1330, 1258, 'bairro'),
  P('Starfish Island', 1298, 1162, 'bairro'), P('Vespucci Island', 1278, 1100, 'bairro'), P('Rialto Islands', 1268, 1052, 'bairro'),
  P('Catalan Island', 1232, 1088, 'bairro'), P('Waxman Island', 1270, 1205, 'bairro'), P('Washington Island', 1372, 975, 'bairro'),
  P('Leaf Links', 1265, 945, 'bairro'), P('Penmarch Isle', 1320, 1000, 'bairro'), P('Oldby Island', 1380, 1033, 'bairro'),
  P('Casanova Island', 1310, 1070, 'bairro'), P('Dalton Island', 1415, 1343, 'bairro'), P('Gloriana Key', 1340, 1412, 'bairro'),
  P('Catalan Key', 1213, 1450, 'bairro'), P('Corsair Key', 1115, 1665, 'bairro'), P('Shoeless Keys', 1000, 1720, 'bairro'),
  P('Mount Kalaga National Park', 820, 510, 'natureza'), P('Lake Leonida', 1000, 705, 'natureza'), P('Buckskin Swamp', 765, 1070, 'natureza'),
  P('Manifest Canyon', 640, 665, 'natureza'), P('Frogswater', 732, 775, 'natureza'), P('Emerald Springs', 757, 948, 'natureza'),
  P('Breakwater Quarry', 715, 1318, 'natureza'), P('Pelican Valley', 860, 1655, 'natureza'), P('Frampton Islands', 1062, 330, 'natureza'),
  P('Featherstone Islands', 628, 353, 'natureza'), P('Zephyr Islands', 410, 576, 'natureza'), P('Crude Islands', 310, 988, 'natureza'),
  P('Riquezas Keys', 360, 1875, 'natureza'), P('Permit Keys', 600, 1905, 'natureza'), P('Maroon Key', 743, 1945, 'natureza'),
  P('Abismo Key', 742, 2015, 'natureza'), P('Bobcat Key', 535, 1450, 'natureza'), P('Richard Barebone State Park', 1180, 598, 'natureza'),
  P('Gambit Bay', 945, 1810, 'natureza'), P('Peregrine Bay', 1060, 1665, 'natureza'),
  P('VCIA, aeroporto de Vice City', 930, 1290), P('Mile Zero Air Station', 455, 1970), P('Henry J Edwards Airport', 595, 1490),
  P('Wild Hog Airfield', 440, 850), P('Gellhorn Raceway', 493, 992), P('Ambrosia Raceway Park', 880, 690),
  P('Thrillbilly Mud Club', 790, 680), P('Leonida State Prison', 668, 1040), P('Hamlet Correctional Institution', 908, 1525),
  P('Boone Speedway', 905, 1590), P('Evergreen Mall', 1185, 782), P('Vice City Oceanarium', 1220, 1390),
  P('Sahara Network Data Center', 750, 1405), P('Paradise RV Park', 770, 1555), P('Mount Hailes Country Club', 1098, 620),
  P('Tallaloko Lakeside Resort', 985, 413), P('Red Apple Orchard', 575, 650), P('Howe Dairy', 705, 853), P('Sahara Arena', 1165, 1167),
  P('Fleeca Field', 1048, 1105), P('Chateau Cellenica', 1080, 862), P('Tequesta Retreat', 1203, 1338), P('Courtland Park', 1175, 1405)
];
export type Place = (typeof PLACES)[number];

/** Caixa de cada região do jogo no pôster (para o "ir até a região"). */
const B = (x0: number, y0: number, x1: number, y1: number) => [fromView(x0, y0), fromView(x1, y1)] as [[number, number], [number, number]];
export const REGION_BOX: Record<RegionId, [[number, number], [number, number]]> = {
  port: B(300, 600, 640, 1080),
  kalaga: B(520, 230, 1140, 700),
  ambrosia: B(840, 540, 1330, 1000),
  grass: B(500, 1190, 980, 1800),
  vice: B(900, 930, 1480, 1480),
  keys: B(320, 1620, 1180, 2060)
};
