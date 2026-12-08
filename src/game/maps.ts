import type { BuildingZone, MapDefinition, MapId, WallRect } from './types';

export const MAP_SIZE = 3000;
export const MAP_MARGIN = 60;

function makeBuildingWalls(
  prefix: string,
  x: number,
  y: number,
  w: number,
  h: number,
  doorGap: number = 84,
  withDivider: boolean = true,
): WallRect[] {
  const t = 18;
  const walls: WallRect[] = [];
  const midX = x + w / 2;
  const midY = y + h / 2;

  walls.push({
    id: `${prefix}-n1`,
    x,
    y,
    w: w / 2 - doorGap / 2,
    h: t,
    kind: 'concrete',
    blocksBullets: true,
  });
  walls.push({
    id: `${prefix}-n2`,
    x: midX + doorGap / 2,
    y,
    w: w / 2 - doorGap / 2,
    h: t,
    kind: 'concrete',
    blocksBullets: true,
  });

  walls.push({
    id: `${prefix}-s1`,
    x,
    y: y + h - t,
    w: w / 2 - doorGap / 2,
    h: t,
    kind: 'concrete',
    blocksBullets: true,
  });
  walls.push({
    id: `${prefix}-s2`,
    x: midX + doorGap / 2,
    y: y + h - t,
    w: w / 2 - doorGap / 2,
    h: t,
    kind: 'concrete',
    blocksBullets: true,
  });

  walls.push({
    id: `${prefix}-w1`,
    x,
    y: y + t,
    w: t,
    h: h / 2 - doorGap / 2 - t,
    kind: 'concrete',
    blocksBullets: true,
  });
  walls.push({
    id: `${prefix}-w2`,
    x,
    y: midY + doorGap / 2,
    w: t,
    h: h / 2 - doorGap / 2 - t,
    kind: 'concrete',
    blocksBullets: true,
  });

  walls.push({
    id: `${prefix}-e1`,
    x: x + w - t,
    y: y + t,
    w: t,
    h: h / 2 - doorGap / 2 - t,
    kind: 'concrete',
    blocksBullets: true,
  });
  walls.push({
    id: `${prefix}-e2`,
    x: x + w - t,
    y: midY + doorGap / 2,
    w: t,
    h: h / 2 - doorGap / 2 - t,
    kind: 'concrete',
    blocksBullets: true,
  });

  if (withDivider && w >= 300) {
    walls.push({
      id: `${prefix}-div1`,
      x: midX - 7,
      y: y + t,
      w: 14,
      h: h * 0.34,
      kind: 'concrete',
      blocksBullets: true,
    });
  }

  return walls;
}

function wallsFromBuildings(buildings: BuildingZone[]): WallRect[] {
  return buildings.flatMap((b) =>
    makeBuildingWalls(b.id, b.x, b.y, b.w, b.h, b.w >= 360 ? 96 : 82, b.w >= 320),
  );
}

// ---------------------------------------------------------------------------
// 1. IRONSTEPPE (Steppe Airbase, Freight Yard & Relay Highways)
// ---------------------------------------------------------------------------
const IRONSTEPPE_BUILDINGS: BuildingZone[] = [
  { id: 'd-airfield', name: 'Runway 09 Hangar', x: 1300, y: 440, w: 400, h: 220, floorColor: '#7C7A72', roofColor: '#485056' },
  { id: 'd-barracks-n', name: 'Garrison North', x: 560, y: 1020, w: 360, h: 220, floorColor: '#8B8376', roofColor: '#5B5146' },
  { id: 'd-barracks-s', name: 'Garrison South', x: 620, y: 1340, w: 280, h: 200, floorColor: '#8B8376', roofColor: '#52493F' },
  { id: 'd-depot', name: 'Relay Depot', x: 1360, y: 1420, w: 280, h: 220, floorColor: '#858077', roofColor: '#4E534F' },
  { id: 'd-cargo', name: 'Freight Hall', x: 2060, y: 1040, w: 340, h: 230, floorColor: '#7B7973', roofColor: '#4B525A' },
  { id: 'd-ridge', name: 'Overwatch Bunker', x: 820, y: 2160, w: 280, h: 210, floorColor: '#817C72', roofColor: '#52524B' },
  { id: 'd-outpost', name: 'South Gatehouse', x: 1980, y: 2130, w: 340, h: 230, floorColor: '#8A8174', roofColor: '#5A4D41' },
];

const IRONSTEPPE_MAP: MapDefinition = {
  id: 'dustline',
  name: 'Ironsteppe',
  region: 'Steppe Airbase',
  subtitle: 'Runway 09, freight yard & relays',
  weather: 'dust',
  previewImage: '/src/assets/images/map_dustline_erangel_1796731836411.jpg',
  seed: 4207,
  theme: {
    groundBase: '#8F8A6B',
    patchColors: ['rgba(116, 118, 82, 0.34)', 'rgba(158, 141, 107, 0.30)', 'rgba(98, 96, 70, 0.26)'],
    pebbleDark: 'rgba(65, 62, 46, 0.28)',
    pebbleLight: 'rgba(195, 186, 152, 0.26)',
    roadShoulder: 'rgba(118, 102, 78, 0.58)',
    roadColor: '#52524E',
    roadLineColor: 'rgba(214, 174, 72, 0.58)',
    rockBase: '#6A6356',
    rockHighlight: '#7F7768',
    rockOutline: '#36322B',
    foliageBase: '#475736',
    foliageMid: '#586A42',
    foliageTop: '#6A7E4E',
    perimeterFill: '#2B2C27',
    perimeterStroke: '#6B685B',
    minimapBg: '#2B2E24',
    minimapRoad: '#4B4B46',
    minimapBuilding: '#8C8577',
    ambientTint: 'rgba(255, 232, 186, 0.04)',
    shadowColor: 'rgba(20, 22, 18, 0.34)',
  },
  roads: [
    { x: 1444, y: MAP_MARGIN, w: 112, h: MAP_SIZE - MAP_MARGIN * 2, vertical: true },
    { x: MAP_MARGIN, y: 1444, w: MAP_SIZE - MAP_MARGIN * 2, h: 112, vertical: false },
  ],
  aprons: [
    { x: 1020, y: 390, w: 960, h: 410, color: '#6D6D67', style: 'airfield' },
    { x: 2020, y: 1000, w: 520, h: 680, color: '#737069', style: 'concrete' },
  ],
  pois: [
    { name: 'RUNWAY 09', x: 1500, y: 610 },
    { name: 'GARRISON', x: 760, y: 1240 },
    { name: 'FREIGHT YARD', x: 2230, y: 1280 },
    { name: 'RELAY DEPOT', x: 1500, y: 1540 },
    { name: 'OVERWATCH', x: 960, y: 2280 },
    { name: 'SOUTH GATE', x: 2150, y: 2260 },
  ],
  buildings: IRONSTEPPE_BUILDINGS,
  walls: [
    ...wallsFromBuildings(IRONSTEPPE_BUILDINGS),
    { id: 'd-c1', x: 2080, y: 1350, w: 148, h: 48, kind: 'container', color: '#8A3324', blocksBullets: true },
    { id: 'd-c2', x: 2280, y: 1350, w: 148, h: 48, kind: 'container', color: '#2F4F6B', blocksBullets: true },
    { id: 'd-c3', x: 2080, y: 1480, w: 48, h: 148, kind: 'container', color: '#4A5D3F', blocksBullets: true },
    { id: 'd-c4', x: 2210, y: 1540, w: 152, h: 48, kind: 'container', color: '#8A3324', blocksBullets: true },
    { id: 'd-c5', x: 2430, y: 1470, w: 48, h: 152, kind: 'container', color: '#394D5E', blocksBullets: true },
    { id: 'd-ac1', x: 1090, y: 500, w: 120, h: 46, kind: 'container', color: '#4A5D3F', blocksBullets: true },
    { id: 'd-ac2', x: 1790, y: 500, w: 120, h: 46, kind: 'container', color: '#2F4F6B', blocksBullets: true },
    { id: 'd-asb1', x: 1380, y: 745, w: 96, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'd-asb2', x: 1540, y: 745, w: 96, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'd-dt1', x: 1180, y: 1490, w: 116, h: 52, kind: 'vehicle', color: '#4F5A45', blocksBullets: true },
    { id: 'd-dt2', x: 1710, y: 1530, w: 116, h: 52, kind: 'vehicle', color: '#615C4E', blocksBullets: true },
    { id: 'd-dsbn', x: 1440, y: 1295, w: 120, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'd-dsbs', x: 1440, y: 1745, w: 120, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'd-rsbn', x: 1365, y: 1010, w: 86, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'd-rsbs', x: 1555, y: 2020, w: 86, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'd-rvw', x: 1045, y: 1565, w: 108, h: 48, kind: 'vehicle', color: '#5A554C', blocksBullets: true },
    { id: 'd-rve', x: 1855, y: 1410, w: 108, h: 48, kind: 'vehicle', color: '#4C5646', blocksBullets: true },
    { id: 'd-rk1', x: 640, y: 2020, w: 92, h: 66, kind: 'rock', blocksBullets: true },
    { id: 'd-rk2', x: 1195, y: 2210, w: 84, h: 72, kind: 'rock', blocksBullets: true },
    { id: 'd-rk3', x: 930, y: 2465, w: 110, h: 58, kind: 'rock', blocksBullets: true },
    { id: 'd-rk4', x: 520, y: 690, w: 96, h: 68, kind: 'rock', blocksBullets: true },
    { id: 'd-rk5', x: 2420, y: 740, w: 92, h: 70, kind: 'rock', blocksBullets: true },
    { id: 'd-rk6', x: 1510, y: 2510, w: 106, h: 64, kind: 'rock', blocksBullets: true },
    { id: 'd-rk7', x: 2490, y: 2040, w: 86, h: 72, kind: 'rock', blocksBullets: true },
    { id: 'd-rk8', x: 460, y: 1710, w: 88, h: 64, kind: 'rock', blocksBullets: true },
  ],
  bushes: [
    { id: 'd-b1', x: 1110, y: 880, radius: 34, kind: 'scrub' },
    { id: 'd-b2', x: 1840, y: 920, radius: 36, kind: 'scrub' },
    { id: 'd-b3', x: 980, y: 1320, radius: 32, kind: 'scrub' },
    { id: 'd-b4', x: 1860, y: 1210, radius: 34, kind: 'scrub' },
    { id: 'd-b5', x: 1230, y: 1840, radius: 38, kind: 'scrub' },
    { id: 'd-b6', x: 1780, y: 1890, radius: 35, kind: 'scrub' },
    { id: 'd-b7', x: 740, y: 1820, radius: 36, kind: 'scrub' },
    { id: 'd-b8', x: 1290, y: 2110, radius: 32, kind: 'scrub' },
    { id: 'd-b9', x: 1760, y: 2290, radius: 38, kind: 'scrub' },
    { id: 'd-b10', x: 2360, y: 1810, radius: 34, kind: 'scrub' },
    { id: 'd-b11', x: 860, y: 760, radius: 36, kind: 'scrub' },
    { id: 'd-b12', x: 2140, y: 770, radius: 35, kind: 'scrub' },
    { id: 'd-b13', x: 1520, y: 1110, radius: 30, kind: 'scrub' },
    { id: 'd-b14', x: 1170, y: 2460, radius: 36, kind: 'scrub' },
    { id: 'd-b15', x: 1930, y: 2510, radius: 34, kind: 'scrub' },
    { id: 'd-b16', x: 560, y: 1420, radius: 30, kind: 'scrub' },
  ],
};

// ---------------------------------------------------------------------------
// 2. REDMESA (Sun-Baked Canyon Badlands, Alkali Flats & Pump Station)
// ---------------------------------------------------------------------------
const REDMESA_BUILDINGS: BuildingZone[] = [
  { id: 'm-hacienda', name: 'Vale Manor', x: 1280, y: 1280, w: 420, h: 260, floorColor: '#B39774', roofColor: '#8B4F33' },
  { id: 'm-refinery', name: 'Pump Station', x: 2040, y: 580, w: 360, h: 240, floorColor: '#887B6C', roofColor: '#5B493D' },
  { id: 'm-pecado', name: 'Sunken Arena', x: 640, y: 660, w: 360, h: 250, floorColor: '#AA9172', roofColor: '#7C4B32' },
  { id: 'm-motel', name: 'Dust Motel', x: 600, y: 1840, w: 340, h: 220, floorColor: '#AC9677', roofColor: '#74533C' },
  { id: 'm-depot', name: 'Ore Foundry', x: 2020, y: 1860, w: 340, h: 230, floorColor: '#8E7F6B', roofColor: '#614F40' },
  { id: 'm-bunker-n', name: 'Mesa Outpost', x: 1360, y: 500, w: 280, h: 200, floorColor: '#A18B6E', roofColor: '#745842' },
  { id: 'm-bunker-s', name: 'South Silo', x: 1340, y: 2220, w: 320, h: 210, floorColor: '#9A846A', roofColor: '#684B36' },
];

const REDMESA_MAP: MapDefinition = {
  id: 'mirage',
  name: 'Redmesa',
  region: 'Canyon Badlands',
  subtitle: 'Alkali flats, pump rigs & mesas',
  weather: 'sandstorm',
  previewImage: '/src/assets/images/map_mirage_badlands_1796731833159.jpg',
  seed: 8821,
  theme: {
    groundBase: '#C49A67',
    patchColors: ['rgba(176, 121, 70, 0.36)', 'rgba(220, 186, 132, 0.34)', 'rgba(148, 99, 58, 0.28)'],
    pebbleDark: 'rgba(98, 63, 35, 0.3)',
    pebbleLight: 'rgba(242, 219, 176, 0.3)',
    roadShoulder: 'rgba(155, 114, 72, 0.65)',
    roadColor: '#675D53',
    roadLineColor: 'rgba(232, 185, 76, 0.62)',
    rockBase: '#9D6440',
    rockHighlight: '#BA7D52',
    rockOutline: '#4E2E1A',
    foliageBase: '#6E7342',
    foliageMid: '#82874E',
    foliageTop: '#9BA062',
    perimeterFill: '#3B281B',
    perimeterStroke: '#8F6442',
    minimapBg: '#4E3824',
    minimapRoad: '#766A5E',
    minimapBuilding: '#C49365',
    ambientTint: 'rgba(255, 198, 128, 0.08)',
    shadowColor: 'rgba(42, 24, 12, 0.35)',
  },
  roads: [
    { x: 1448, y: MAP_MARGIN, w: 104, h: MAP_SIZE - MAP_MARGIN * 2, vertical: true },
    { x: MAP_MARGIN, y: 1060, w: MAP_SIZE - MAP_MARGIN * 2, h: 98, vertical: false },
    { x: MAP_MARGIN, y: 1710, w: MAP_SIZE - MAP_MARGIN * 2, h: 98, vertical: false },
  ],
  aprons: [
    { x: 1180, y: 1210, w: 620, h: 420, color: '#B8976B', style: 'courtyard' },
    { x: 1960, y: 500, w: 540, h: 440, color: '#8C7B68', style: 'concrete' },
    { x: 460, y: 1230, w: 540, h: 360, color: '#D4B78B', style: 'saltflat' },
  ],
  pois: [
    { name: 'SUNKEN ARENA', x: 820, y: 785 },
    { name: 'PUMP STATION', x: 2220, y: 700 },
    { name: 'VALE MANOR', x: 1490, y: 1410 },
    { name: 'ALKALI FLATS', x: 730, y: 1410 },
    { name: 'DUST MOTEL', x: 770, y: 1950 },
    { name: 'ORE FOUNDRY', x: 2190, y: 1975 },
  ],
  buildings: REDMESA_BUILDINGS,
  walls: [
    ...wallsFromBuildings(REDMESA_BUILDINGS),
    { id: 'm-c1', x: 1990, y: 860, w: 150, h: 48, kind: 'container', color: '#8F3C26', blocksBullets: true },
    { id: 'm-c2', x: 2210, y: 870, w: 150, h: 48, kind: 'container', color: '#6E563B', blocksBullets: true },
    { id: 'm-c3', x: 2430, y: 620, w: 52, h: 156, kind: 'container', color: '#4A5459', blocksBullets: true },
    { id: 'm-v1', x: 1200, y: 1580, w: 118, h: 52, kind: 'vehicle', color: '#8C7553', blocksBullets: true },
    { id: 'm-v2', x: 1680, y: 1580, w: 118, h: 52, kind: 'vehicle', color: '#695C4C', blocksBullets: true },
    { id: 'm-v3', x: 1110, y: 1005, w: 112, h: 48, kind: 'vehicle', color: '#7A684D', blocksBullets: true },
    { id: 'm-sb1', x: 1435, y: 1190, w: 120, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'm-sb2', x: 1435, y: 1625, w: 120, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'm-sb3', x: 1050, y: 1860, w: 96, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'm-rk1', x: 480, y: 1260, w: 112, h: 74, kind: 'rock', blocksBullets: true },
    { id: 'm-rk2', x: 860, y: 1380, w: 96, h: 70, kind: 'rock', blocksBullets: true },
    { id: 'm-rk3', x: 1790, y: 1250, w: 108, h: 76, kind: 'rock', blocksBullets: true },
    { id: 'm-rk4', x: 2290, y: 1320, w: 118, h: 78, kind: 'rock', blocksBullets: true },
    { id: 'm-rk5', x: 1140, y: 2040, w: 104, h: 68, kind: 'rock', blocksBullets: true },
    { id: 'm-rk6', x: 1740, y: 2120, w: 110, h: 72, kind: 'rock', blocksBullets: true },
    { id: 'm-rk7', x: 1080, y: 690, w: 94, h: 68, kind: 'rock', blocksBullets: true },
    { id: 'm-rk8', x: 2460, y: 2180, w: 102, h: 68, kind: 'rock', blocksBullets: true },
    { id: 'm-rk9', x: 540, y: 2340, w: 116, h: 74, kind: 'rock', blocksBullets: true },
  ],
  bushes: [
    { id: 'm-b1', x: 1030, y: 1220, radius: 30, kind: 'cactus' },
    { id: 'm-b2', x: 1880, y: 1180, radius: 32, kind: 'cactus' },
    { id: 'm-b3', x: 760, y: 1560, radius: 30, kind: 'cactus' },
    { id: 'm-b4', x: 2110, y: 1480, radius: 34, kind: 'cactus' },
    { id: 'm-b5', x: 1220, y: 1880, radius: 32, kind: 'cactus' },
    { id: 'm-b6', x: 1760, y: 1880, radius: 34, kind: 'cactus' },
    { id: 'm-b7', x: 1120, y: 840, radius: 32, kind: 'cactus' },
    { id: 'm-b8', x: 1790, y: 820, radius: 30, kind: 'cactus' },
    { id: 'm-b9', x: 960, y: 2290, radius: 34, kind: 'cactus' },
    { id: 'm-b10', x: 1940, y: 2360, radius: 34, kind: 'cactus' },
    { id: 'm-b11', x: 2480, y: 1190, radius: 32, kind: 'cactus' },
    { id: 'm-b12', x: 460, y: 920, radius: 30, kind: 'cactus' },
  ],
};

// ---------------------------------------------------------------------------
// 3. BOREALIS (Glacial Ridge, Shattered Ice & Launch Complex)
// ---------------------------------------------------------------------------
const BOREALIS_BUILDINGS: BuildingZone[] = [
  { id: 'f-cosmodrome', name: 'Launch Complex', x: 1940, y: 640, w: 400, h: 240, floorColor: '#788087', roofColor: '#48525B' },
  { id: 'f-castle', name: 'Citadel Keep', x: 1320, y: 1340, w: 360, h: 240, floorColor: '#8B8E92', roofColor: '#565D66' },
  { id: 'f-sawmill', name: 'Timber Mill', x: 560, y: 1920, w: 340, h: 220, floorColor: '#856C54', roofColor: '#4B3A2C' },
  { id: 'f-villa', name: 'Tundra Manor', x: 600, y: 660, w: 340, h: 220, floorColor: '#8C847A', roofColor: '#544C47' },
  { id: 'f-lab', name: 'Cryo Lab', x: 1980, y: 1960, w: 340, h: 220, floorColor: '#7C858C', roofColor: '#3E4C59' },
  { id: 'f-lodge-n', name: 'Glacier Lodge', x: 1340, y: 460, w: 280, h: 200, floorColor: '#85776A', roofColor: '#4F443B' },
  { id: 'f-lodge-s', name: 'South Cabin', x: 1340, y: 2260, w: 280, h: 200, floorColor: '#85776A', roofColor: '#4F443B' },
];

const BOREALIS_MAP: MapDefinition = {
  id: 'frostbite',
  name: 'Borealis',
  region: 'Glacial Ridge',
  subtitle: 'Shattered ice, launch pad & pines',
  weather: 'snow',
  previewImage: '/src/assets/images/map_frostbite_tundra_1796731849207.jpg',
  seed: 6193,
  theme: {
    groundBase: '#CFD9E1',
    patchColors: ['rgba(182, 198, 212, 0.45)', 'rgba(242, 248, 252, 0.5)', 'rgba(154, 172, 188, 0.32)'],
    pebbleDark: 'rgba(84, 98, 112, 0.25)',
    pebbleLight: 'rgba(255, 255, 255, 0.55)',
    roadShoulder: 'rgba(138, 152, 166, 0.58)',
    roadColor: '#5A636B',
    roadLineColor: 'rgba(226, 232, 240, 0.55)',
    rockBase: '#58626B',
    rockHighlight: '#7E8A94',
    rockOutline: '#293138',
    foliageBase: '#274035',
    foliageMid: '#375849',
    foliageTop: '#DCE7EE',
    perimeterFill: '#222B33',
    perimeterStroke: '#6D8091',
    minimapBg: '#6B7E8E',
    minimapRoad: '#49525A',
    minimapBuilding: '#DCE4EB',
    ambientTint: 'rgba(198, 224, 248, 0.06)',
    shadowColor: 'rgba(30, 44, 62, 0.28)',
  },
  roads: [
    { x: 1450, y: MAP_MARGIN, w: 100, h: MAP_SIZE - MAP_MARGIN * 2, vertical: true },
    { x: MAP_MARGIN, y: 1450, w: MAP_SIZE - MAP_MARGIN * 2, h: 100, vertical: false },
  ],
  aprons: [
    { x: 560, y: 1040, w: 620, h: 680, color: '#90B1C7', style: 'ice' },
    { x: 1860, y: 540, w: 580, h: 480, color: '#7D858C', style: 'airfield' },
  ],
  pois: [
    { name: 'TUNDRA MANOR', x: 770, y: 770 },
    { name: 'LAUNCH PAD', x: 2140, y: 760 },
    { name: 'SHATTERED ICE', x: 870, y: 1380 },
    { name: 'CITADEL KEEP', x: 1500, y: 1460 },
    { name: 'TIMBER MILL', x: 730, y: 2030 },
    { name: 'CRYO LAB', x: 2150, y: 2070 },
  ],
  buildings: BOREALIS_BUILDINGS,
  walls: [
    ...wallsFromBuildings(BOREALIS_BUILDINGS),
    { id: 'f-c1', x: 1940, y: 940, w: 148, h: 48, kind: 'container', color: '#334E68', blocksBullets: true },
    { id: 'f-c2', x: 2180, y: 940, w: 148, h: 48, kind: 'container', color: '#7B342E', blocksBullets: true },
    { id: 'f-v1', x: 1740, y: 1475, w: 116, h: 52, kind: 'vehicle', color: '#4B5B66', blocksBullets: true },
    { id: 'f-v2', x: 1120, y: 1475, w: 116, h: 52, kind: 'vehicle', color: '#5D666E', blocksBullets: true },
    { id: 'f-sb1', x: 1440, y: 1245, w: 116, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'f-sb2', x: 1440, y: 1660, w: 116, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'f-sb3', x: 860, y: 1345, w: 96, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'f-rk1', x: 640, y: 1220, w: 88, h: 64, kind: 'rock', blocksBullets: true },
    { id: 'f-rk2', x: 1020, y: 1580, w: 94, h: 68, kind: 'rock', blocksBullets: true },
    { id: 'f-rk3', x: 1840, y: 1240, w: 96, h: 66, kind: 'rock', blocksBullets: true },
    { id: 'f-rk4', x: 2290, y: 1460, w: 102, h: 72, kind: 'rock', blocksBullets: true },
    { id: 'f-rk5', x: 1130, y: 2040, w: 94, h: 68, kind: 'rock', blocksBullets: true },
    { id: 'f-rk6', x: 1780, y: 2150, w: 98, h: 66, kind: 'rock', blocksBullets: true },
    { id: 'f-rk7', x: 1090, y: 740, w: 90, h: 64, kind: 'rock', blocksBullets: true },
    { id: 'f-rk8', x: 2470, y: 1760, w: 92, h: 68, kind: 'rock', blocksBullets: true },
  ],
  bushes: [
    { id: 'f-b1', x: 1160, y: 880, radius: 38, kind: 'pine' },
    { id: 'f-b2', x: 1740, y: 880, radius: 40, kind: 'pine' },
    { id: 'f-b3', x: 470, y: 1080, radius: 38, kind: 'pine' },
    { id: 'f-b4', x: 480, y: 1660, radius: 36, kind: 'pine' },
    { id: 'f-b5', x: 1210, y: 1820, radius: 40, kind: 'pine' },
    { id: 'f-b6', x: 1780, y: 1820, radius: 38, kind: 'pine' },
    { id: 'f-b7', x: 2060, y: 1290, radius: 40, kind: 'pine' },
    { id: 'f-b8', x: 2380, y: 1240, radius: 36, kind: 'pine' },
    { id: 'f-b9', x: 960, y: 2340, radius: 40, kind: 'pine' },
    { id: 'f-b10', x: 1820, y: 2410, radius: 38, kind: 'pine' },
    { id: 'f-b11', x: 890, y: 520, radius: 36, kind: 'pine' },
    { id: 'f-b12', x: 1740, y: 490, radius: 38, kind: 'pine' },
    { id: 'f-b13', x: 2460, y: 2290, radius: 38, kind: 'pine' },
    { id: 'f-b14', x: 540, y: 2350, radius: 38, kind: 'pine' },
  ],
};

// ---------------------------------------------------------------------------
// 4. KESTREL CAY (Monsoon Atoll, Truss Bridges & Strike Camp)
// ---------------------------------------------------------------------------
const KESTREL_BUILDINGS: BuildingZone[] = [
  { id: 'v-bootcamp', name: 'Strike Camp', x: 1300, y: 1340, w: 400, h: 240, floorColor: '#7C7E76', roofColor: '#48524A' },
  { id: 'v-ruins', name: 'Sunken Shrine', x: 580, y: 660, w: 340, h: 230, floorColor: '#8B8778', roofColor: '#5B6150' },
  { id: 'v-paradise', name: 'Solstice Cove', x: 2040, y: 640, w: 360, h: 230, floorColor: '#918775', roofColor: '#694935' },
  { id: 'v-docks', name: 'Tide Docks', x: 2020, y: 1960, w: 360, h: 230, floorColor: '#7B7B74', roofColor: '#3F4F56' },
  { id: 'v-quarry', name: 'West Redoubt', x: 600, y: 1940, w: 340, h: 220, floorColor: '#827E72', roofColor: '#4D5242' },
  { id: 'v-alpha', name: 'Forward Post N', x: 1340, y: 470, w: 300, h: 200, floorColor: '#7B7A72', roofColor: '#464F43' },
  { id: 'v-bravo', name: 'Forward Post S', x: 1340, y: 2260, w: 300, h: 200, floorColor: '#7B7A72', roofColor: '#464F43' },
];

const KESTREL_MAP: MapDefinition = {
  id: 'verdant',
  name: 'Kestrel Cay',
  region: 'Monsoon Atoll',
  subtitle: 'Truss bridges, shrine & strike camp',
  weather: 'rain',
  previewImage: '/src/assets/images/map_verdant_jungle_1796731835869.jpg',
  seed: 3349,
  theme: {
    groundBase: '#4D6B42',
    patchColors: ['rgba(52, 86, 46, 0.42)', 'rgba(104, 114, 68, 0.30)', 'rgba(38, 66, 36, 0.34)'],
    pebbleDark: 'rgba(28, 46, 26, 0.32)',
    pebbleLight: 'rgba(148, 168, 108, 0.24)',
    roadShoulder: 'rgba(94, 78, 54, 0.65)',
    roadColor: '#6B5C47',
    roadLineColor: 'rgba(214, 198, 165, 0.32)',
    rockBase: '#585E54',
    rockHighlight: '#6E7868',
    rockOutline: '#272E25',
    foliageBase: '#274E28',
    foliageMid: '#376C35',
    foliageTop: '#569447',
    perimeterFill: '#182A1A',
    perimeterStroke: '#486E46',
    minimapBg: '#243C24',
    minimapRoad: '#6B5C47',
    minimapBuilding: '#969486',
    ambientTint: 'rgba(128, 186, 158, 0.07)',
    shadowColor: 'rgba(12, 24, 14, 0.38)',
  },
  roads: [
    { x: 1450, y: MAP_MARGIN, w: 100, h: MAP_SIZE - MAP_MARGIN * 2, vertical: true },
    { x: MAP_MARGIN, y: 1085, w: MAP_SIZE - MAP_MARGIN * 2, h: 92, vertical: false },
    { x: MAP_MARGIN, y: 1735, w: MAP_SIZE - MAP_MARGIN * 2, h: 92, vertical: false },
  ],
  aprons: [
    { x: MAP_MARGIN, y: 950, w: MAP_SIZE - MAP_MARGIN * 2, h: 110, color: '#2B6E68', style: 'water' },
    { x: 1426, y: 938, w: 148, h: 134, color: '#6E695F', style: 'bridge' },
    { x: 760, y: 938, w: 132, h: 134, color: '#6E695F', style: 'bridge' },
    { x: 2100, y: 938, w: 132, h: 134, color: '#6E695F', style: 'bridge' },
    { x: 1220, y: 1260, w: 560, h: 400, color: '#696C65', style: 'concrete' },
  ],
  pois: [
    { name: 'SUNKEN SHRINE', x: 750, y: 775 },
    { name: 'SOLSTICE COVE', x: 2220, y: 755 },
    { name: 'TRUSS BRIDGES', x: 1500, y: 1005 },
    { name: 'STRIKE CAMP', x: 1500, y: 1460 },
    { name: 'WEST REDOUBT', x: 770, y: 2050 },
    { name: 'TIDE DOCKS', x: 2200, y: 2075 },
  ],
  buildings: KESTREL_BUILDINGS,
  walls: [
    ...wallsFromBuildings(KESTREL_BUILDINGS),
    { id: 'v-c1', x: 1960, y: 1850, w: 148, h: 46, kind: 'container', color: '#2F5E5B', blocksBullets: true },
    { id: 'v-c2', x: 2190, y: 1850, w: 148, h: 46, kind: 'container', color: '#8A3B28', blocksBullets: true },
    { id: 'v-v1', x: 1120, y: 1435, w: 114, h: 50, kind: 'vehicle', color: '#3F4F39', blocksBullets: true },
    { id: 'v-v2', x: 1765, y: 1435, w: 114, h: 50, kind: 'vehicle', color: '#4B5742', blocksBullets: true },
    { id: 'v-sb1', x: 1390, y: 1185, w: 92, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'v-sb2', x: 1525, y: 1185, w: 92, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'v-sb3', x: 1440, y: 1665, w: 120, h: 24, kind: 'sandbag', blocksBullets: true, lowCover: true },
    { id: 'v-rk1', x: 640, y: 1340, w: 96, h: 68, kind: 'rock', blocksBullets: true },
    { id: 'v-rk2', x: 980, y: 1540, w: 90, h: 68, kind: 'rock', blocksBullets: true },
    { id: 'v-rk3', x: 1980, y: 1320, w: 102, h: 72, kind: 'rock', blocksBullets: true },
    { id: 'v-rk4', x: 2360, y: 1520, w: 94, h: 68, kind: 'rock', blocksBullets: true },
    { id: 'v-rk5', x: 1110, y: 2050, w: 96, h: 66, kind: 'rock', blocksBullets: true },
    { id: 'v-rk6', x: 1790, y: 2120, w: 98, h: 68, kind: 'rock', blocksBullets: true },
    { id: 'v-rk7', x: 1060, y: 690, w: 92, h: 66, kind: 'rock', blocksBullets: true },
  ],
  bushes: [
    { id: 'v-b1', x: 1080, y: 1240, radius: 42, kind: 'palm' },
    { id: 'v-b2', x: 1880, y: 1240, radius: 42, kind: 'palm' },
    { id: 'v-b3', x: 840, y: 1320, radius: 40, kind: 'palm' },
    { id: 'v-b4', x: 2140, y: 1380, radius: 44, kind: 'palm' },
    { id: 'v-b5', x: 1160, y: 1650, radius: 40, kind: 'palm' },
    { id: 'v-b6', x: 1840, y: 1650, radius: 40, kind: 'palm' },
    { id: 'v-b7', x: 640, y: 1580, radius: 42, kind: 'palm' },
    { id: 'v-b8', x: 2420, y: 1260, radius: 40, kind: 'palm' },
    { id: 'v-b9', x: 1210, y: 2180, radius: 42, kind: 'palm' },
    { id: 'v-b10', x: 1780, y: 2240, radius: 42, kind: 'palm' },
    { id: 'v-b11', x: 960, y: 2340, radius: 40, kind: 'palm' },
    { id: 'v-b12', x: 2040, y: 2380, radius: 40, kind: 'palm' },
    { id: 'v-b13', x: 1120, y: 740, radius: 40, kind: 'palm' },
    { id: 'v-b14', x: 1840, y: 760, radius: 40, kind: 'palm' },
    { id: 'v-b15', x: 520, y: 1190, radius: 38, kind: 'palm' },
    { id: 'v-b16', x: 2460, y: 1820, radius: 42, kind: 'palm' },
    { id: 'v-b17', x: 1520, y: 1920, radius: 38, kind: 'palm' },
    { id: 'v-b18', x: 1520, y: 780, radius: 38, kind: 'palm' },
  ],
};

export const MAPS: Record<MapId, MapDefinition> = {
  dustline: IRONSTEPPE_MAP,
  mirage: REDMESA_MAP,
  frostbite: BOREALIS_MAP,
  verdant: KESTREL_MAP,
};

export const MAP_LIST: MapDefinition[] = [
  IRONSTEPPE_MAP,
  REDMESA_MAP,
  BOREALIS_MAP,
  KESTREL_MAP,
];

export function getMapDefinition(mapId: MapId | undefined): MapDefinition {
  if (mapId && Object.prototype.hasOwnProperty.call(MAPS, mapId)) {
    return MAPS[mapId];
  }
  return MAPS.dustline;
}
