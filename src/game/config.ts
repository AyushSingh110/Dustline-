import { getMapDefinition, MAP_LIST, MAP_MARGIN, MAP_SIZE, MAPS } from './maps';
import type {
  AmmoCaliber,
  EmblemId,
  NameColorId,
  OperatorSkinId,
  PlayerProfile,
  TacticalKitId,
  WeaponId,
  WeaponSpec,
} from './types';

export { getMapDefinition, MAP_LIST, MAP_MARGIN, MAP_SIZE, MAPS };

export const PLAYER_RADIUS = 17;
export const MAX_ROOM_PLAYERS = 16;

export const BASE_MOVE_SPEED = 248;
export const SPRINT_SPEED_MULT = 1.36;
export const CROUCH_SPEED_MULT = 0.62;
export const ADS_SPEED_MULT = 0.66;
export const HEAL_SPEED_MULT = 0.45;
export const BOOST_SPEED_BONUS = 1.08;

export const MEDKIT_DURATION = 2.4;
export const MEDKIT_HEAL = 62;
export const BOOST_DURATION = 1.55;
export const BOOST_GAIN = 45;
export const GRENADE_FUSE = 2.15;
export const GRENADE_BLAST_RADIUS = 168;
export const GRENADE_MAX_DAMAGE = 115;

export const SUPPLY_POD_FIRST_DELAY = 12;
export const SUPPLY_POD_INTERVAL = 28;
export const SUPPLY_POD_DROP_TIME = 6.0;

export const ARMOR_REDUCTION: Record<number, number> = {
  0: 0,
  1: 0.22,
  2: 0.36,
  3: 0.5,
};

export const ARMOR_MAX_DURABILITY: Record<number, number> = {
  0: 0,
  1: 80,
  2: 140,
  3: 220,
};

export interface TacticalKitSpec {
  id: TacticalKitId;
  name: string;
  shortLabel: string;
  summary: string;
  cooldownSec: number;
  activeDurationSec: number;
  accentHex: string;
  radius?: number;
}

export const TACTICAL_KITS: Record<TacticalKitId, TacticalKitSpec> = {
  recon: {
    id: 'recon',
    name: 'Recon Pulse',
    shortLabel: 'RECON',
    summary: 'Sonar sweep reveals hostiles through cover',
    cooldownSec: 16,
    activeDurationSec: 4.8,
    accentHex: '#38BDF8',
    radius: 680,
  },
  dash: {
    id: 'dash',
    name: 'Kinetic Dash',
    shortLabel: 'DASH',
    summary: 'Combat slide with graze evasion & stamina',
    cooldownSec: 8,
    activeDurationSec: 0.28,
    accentHex: '#FBBF24',
  },
  smoke: {
    id: 'smoke',
    name: 'Smoke Screen',
    shortLabel: 'SMOKE',
    summary: 'Dense tactical smoke breaks enemy sightlines',
    cooldownSec: 17,
    activeDurationSec: 8.0,
    accentHex: '#94A3B8',
    radius: 158,
  },
  aegis: {
    id: 'aegis',
    name: 'Field Aegis',
    shortLabel: 'AEGIS',
    summary: 'Repairs vest & triggers 5.5s fire overdrive',
    cooldownSec: 18,
    activeDurationSec: 5.5,
    accentHex: '#34D399',
  },
};

export const TACTICAL_KIT_LIST: TacticalKitSpec[] = Object.values(TACTICAL_KITS);

export interface OperatorSkinSpec {
  id: OperatorSkinId;
  name: string;
  role: string;
  uniformPrimary: string;
  uniformSecondary: string;
  sleeveColor: string;
  gearColor: string;
  packColor: string;
  headBase: string;
  headDetail: string;
  visorAccent: string;
  ghillieScrim?: boolean;
}

export const OPERATOR_SKINS: Record<OperatorSkinId, OperatorSkinSpec> = {
  ranger: {
    id: 'ranger',
    name: 'Timber',
    role: 'Frontier Scout',
    uniformPrimary: '#3D503C',
    uniformSecondary: '#2C3A2B',
    sleeveColor: '#485E45',
    gearColor: '#6D624C',
    packColor: '#4D4738',
    headBase: '#C89D78',
    headDetail: '#2E352B',
    visorAccent: '#D97706',
  },
  ghost: {
    id: 'ghost',
    name: 'Nightfall',
    role: 'Covert Recon',
    uniformPrimary: '#252930',
    uniformSecondary: '#16191E',
    sleeveColor: '#313740',
    gearColor: '#3B424D',
    packColor: '#1E2228',
    headBase: '#1F2329',
    headDetail: '#D1D5DB',
    visorAccent: '#38BDF8',
  },
  nomad: {
    id: 'nomad',
    name: 'Sandstone',
    role: 'Canyon Runner',
    uniformPrimary: '#9C835D',
    uniformSecondary: '#735E40',
    sleeveColor: '#AD926A',
    gearColor: '#5B4C38',
    packColor: '#6E5A42',
    headBase: '#B98C65',
    headDetail: '#7D6648',
    visorAccent: '#F59E0B',
  },
  arctic: {
    id: 'arctic',
    name: 'Glacier',
    role: 'Ridge Marksman',
    uniformPrimary: '#CBD5E1',
    uniformSecondary: '#94A3B8',
    sleeveColor: '#E2E8F0',
    gearColor: '#475569',
    packColor: '#64748B',
    headBase: '#D8E2EC',
    headDetail: '#334155',
    visorAccent: '#38BDF8',
  },
  viper: {
    id: 'viper',
    name: 'Canopy',
    role: 'Atoll Stalker',
    uniformPrimary: '#335232',
    uniformSecondary: '#233B22',
    sleeveColor: '#466E3E',
    gearColor: '#4C5E39',
    packColor: '#364A2B',
    headBase: '#3A5834',
    headDetail: '#688F4E',
    visorAccent: '#34D399',
    ghillieScrim: true,
  },
  crimson: {
    id: 'crimson',
    name: 'Ironclad',
    role: 'Shock Breacher',
    uniformPrimary: '#2D292B',
    uniformSecondary: '#7F1D1D',
    sleeveColor: '#3F383B',
    gearColor: '#524A4D',
    packColor: '#242022',
    headBase: '#C49A78',
    headDetail: '#991B1B',
    visorAccent: '#F87171',
  },
};

export const OPERATOR_SKIN_LIST: OperatorSkinSpec[] = Object.values(OPERATOR_SKINS);

export interface NameColorSpec {
  id: NameColorId;
  label: string;
  hex: string;
}

export const NAME_COLORS: Record<NameColorId, NameColorSpec> = {
  amber: { id: 'amber', label: 'Amber Gold', hex: '#FBBF24' },
  emerald: { id: 'emerald', label: 'Tactical Emerald', hex: '#34D399' },
  cyan: { id: 'cyan', label: 'Glacier Cyan', hex: '#38BDF8' },
  crimson: { id: 'crimson', label: 'Signal Crimson', hex: '#F87171' },
  ivory: { id: 'ivory', label: 'Sand Ivory', hex: '#F5EFE6' },
  violet: { id: 'violet', label: 'Night Violet', hex: '#C084FC' },
};

export const NAME_COLOR_LIST: NameColorSpec[] = Object.values(NAME_COLORS);

export interface EmblemSpec {
  id: EmblemId;
  label: string;
  glyph: string;
}

export const EMBLEMS: Record<EmblemId, EmblemSpec> = {
  crosshair: { id: 'crosshair', label: 'Sightline', glyph: '⌖' },
  chevron: { id: 'chevron', label: 'Vanguard', glyph: '▲' },
  skull: { id: 'skull', label: 'Bounty', glyph: '☠' },
  wing: { id: 'wing', label: 'Strider', glyph: '✦' },
  shield: { id: 'shield', label: 'Bastion', glyph: '◆' },
  star: { id: 'star', label: 'Apex', glyph: '★' },
};

export const EMBLEM_LIST: EmblemSpec[] = Object.values(EMBLEMS);

export const DEFAULT_PROFILE: PlayerProfile = {
  callsign: 'Drifter',
  clanTag: '',
  skin: 'ranger',
  kit: 'recon',
  nameColor: 'amber',
  emblem: 'crosshair',
  mapId: 'dustline',
};

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  p1911: {
    id: 'p1911',
    name: 'Kestrel-45',
    caliber: '45acp',
    caliberLabel: '.45 ACP',
    category: 'sidearm',
    role: 'Sidearm',
    damage: 24,
    fireInterval: 0.24,
    reloadTime: 1.35,
    magSize: 12,
    pellets: 1,
    baseSpreadRad: 0.055,
    adsSpreadMult: 0.48,
    crouchSpreadMult: 0.72,
    moveSpreadAdd: 0.045,
    projectileSpeed: 1040,
    maxRange: 560,
    recoilKick: 4,
    cameraShake: 0.08,
    adsLookAhead: 120,
    tracerLength: 26,
    tracerColor: '#FDE68A',
    automatic: false,
    noiseRadius: 480,
  },
  m416: {
    id: 'm416',
    name: 'VX-4 Carbine',
    caliber: '556',
    caliberLabel: '5.56mm',
    category: 'ar',
    role: 'Tactical Carbine',
    damage: 27,
    fireInterval: 0.105,
    reloadTime: 1.85,
    magSize: 30,
    pellets: 1,
    baseSpreadRad: 0.045,
    adsSpreadMult: 0.36,
    crouchSpreadMult: 0.68,
    moveSpreadAdd: 0.052,
    projectileSpeed: 1320,
    maxRange: 860,
    recoilKick: 5.5,
    cameraShake: 0.1,
    adsLookAhead: 190,
    tracerLength: 36,
    tracerColor: '#FBBF24',
    automatic: true,
    noiseRadius: 760,
  },
  akm: {
    id: 'akm',
    name: 'Korsak-76',
    caliber: '762',
    caliberLabel: '7.62mm',
    category: 'ar',
    role: 'Heavy Rifle',
    damage: 36,
    fireInterval: 0.138,
    reloadTime: 2.1,
    magSize: 30,
    pellets: 1,
    baseSpreadRad: 0.068,
    adsSpreadMult: 0.44,
    crouchSpreadMult: 0.66,
    moveSpreadAdd: 0.072,
    projectileSpeed: 1240,
    maxRange: 820,
    recoilKick: 8,
    cameraShake: 0.15,
    adsLookAhead: 175,
    tracerLength: 38,
    tracerColor: '#FB923C',
    automatic: true,
    noiseRadius: 840,
  },
  s12k: {
    id: 's12k',
    name: 'Breacher-12',
    caliber: '12g',
    caliberLabel: '12 Gauge',
    category: 'shotgun',
    role: 'Auto Shotgun',
    damage: 16,
    fireInterval: 0.46,
    reloadTime: 2.15,
    magSize: 5,
    pellets: 7,
    baseSpreadRad: 0.24,
    adsSpreadMult: 0.72,
    crouchSpreadMult: 0.84,
    moveSpreadAdd: 0.04,
    projectileSpeed: 960,
    maxRange: 340,
    recoilKick: 12,
    cameraShake: 0.28,
    adsLookAhead: 105,
    tracerLength: 18,
    tracerColor: '#F97316',
    automatic: false,
    noiseRadius: 720,
  },
  kar98k: {
    id: 'kar98k',
    name: 'Longbow-M9',
    caliber: '762',
    caliberLabel: '7.62mm',
    category: 'sniper',
    role: 'Bolt Marksman',
    damage: 82,
    fireInterval: 1.12,
    reloadTime: 2.4,
    magSize: 5,
    pellets: 1,
    baseSpreadRad: 0.032,
    adsSpreadMult: 0.12,
    crouchSpreadMult: 0.55,
    moveSpreadAdd: 0.08,
    projectileSpeed: 1880,
    maxRange: 1320,
    recoilKick: 14,
    cameraShake: 0.34,
    adsLookAhead: 310,
    tracerLength: 72,
    tracerColor: '#FEF3C7',
    automatic: false,
    noiseRadius: 1120,
  },
};

export const AMMO_BOX_AMOUNT: Record<AmmoCaliber, number> = {
  '45acp': 24,
  '556': 30,
  '762': 24,
  '12g': 10,
};

export interface ZonePhaseSpec {
  waitSec: number;
  shrinkSec: number;
  targetRadius: number;
  damagePerSec: number;
}

export const ZONE_PHASES: ZonePhaseSpec[] = [
  { waitSec: 18, shrinkSec: 26, targetRadius: 1050, damagePerSec: 2.5 },
  { waitSec: 14, shrinkSec: 24, targetRadius: 640, damagePerSec: 5 },
  { waitSec: 12, shrinkSec: 22, targetRadius: 340, damagePerSec: 9 },
  { waitSec: 10, shrinkSec: 20, targetRadius: 120, damagePerSec: 14 },
  { waitSec: 8, shrinkSec: 18, targetRadius: 0, damagePerSec: 22 },
];

export const BUILDINGS = MAPS.dustline.buildings;
export const MAP_WALLS = MAPS.dustline.walls;
export const MAP_BUSHES = MAPS.dustline.bushes;
export const MAP_POIS = MAPS.dustline.pois;

export const BOT_CALLSIGNS: string[] = [
  'Sable',
  'Rook',
  'Valkyrie',
  'Orchid',
  'Javelin',
  'Tundra',
  'Mantis',
  'Solstice',
  'Brimstone',
  'Kestrel',
  'Cinder',
  'Lynx',
  'Quarry',
  'Boreal',
  'Halcyon',
  'Aegis',
];

export const BOT_CLAN_TAGS: string[] = ['', 'VEX', '', 'ARC', '', 'SOL', '', 'KRN', '', 'NTH'];
