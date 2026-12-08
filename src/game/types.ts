export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type WeaponId = 'p1911' | 'm416' | 'akm' | 's12k' | 'kar98k';

export type AmmoCaliber = '45acp' | '556' | '762' | '12g';

export type Stance = 'stand' | 'crouch' | 'sprint';

export type MapId = 'dustline' | 'mirage' | 'frostbite' | 'verdant';

export type WeatherKind = 'dust' | 'sandstorm' | 'snow' | 'rain';

export type OperatorSkinId = 'ranger' | 'ghost' | 'nomad' | 'arctic' | 'viper' | 'crimson';

export type TacticalKitId = 'recon' | 'dash' | 'smoke' | 'aegis';

export type EmblemId = 'crosshair' | 'chevron' | 'skull' | 'wing' | 'shield' | 'star';

export type NameColorId = 'amber' | 'emerald' | 'cyan' | 'crimson' | 'ivory' | 'violet';

export interface PlayerProfile {
  callsign: string;
  clanTag: string;
  skin: OperatorSkinId;
  kit: TacticalKitId;
  nameColor: NameColorId;
  emblem: EmblemId;
  mapId: MapId;
}

export type LootKind =
  | 'weapon'
  | 'ammo'
  | 'helmet'
  | 'vest'
  | 'medkit'
  | 'boost'
  | 'grenade';

export interface Vec2 {
  x: number;
  y: number;
}

export interface WallRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'concrete' | 'container' | 'sandbag' | 'rock' | 'vehicle';
  color?: string;
  blocksBullets: boolean;
  /** Low cover like sandbags blocks bullets unless throwing grenades over it */
  lowCover?: boolean;
}

export interface BuildingZone {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  floorColor: string;
  roofColor: string;
}

export interface FoliageBush {
  id: string;
  x: number;
  y: number;
  radius: number;
  kind?: 'scrub' | 'pine' | 'palm' | 'cactus';
}

export interface MapPoi {
  name: string;
  x: number;
  y: number;
}

export interface TerrainApron {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  style: 'airfield' | 'concrete' | 'water' | 'ice' | 'bridge' | 'saltflat' | 'courtyard';
}

export interface MapRoad {
  x: number;
  y: number;
  w: number;
  h: number;
  vertical: boolean;
}

export interface MapTheme {
  groundBase: string;
  patchColors: [string, string, string];
  pebbleDark: string;
  pebbleLight: string;
  roadShoulder: string;
  roadColor: string;
  roadLineColor: string;
  rockBase: string;
  rockHighlight: string;
  rockOutline: string;
  foliageBase: string;
  foliageMid: string;
  foliageTop: string;
  perimeterFill: string;
  perimeterStroke: string;
  minimapBg: string;
  minimapRoad: string;
  minimapBuilding: string;
  ambientTint: string;
  shadowColor: string;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  region: string;
  subtitle: string;
  weather: WeatherKind;
  previewImage: string;
  seed: number;
  theme: MapTheme;
  roads: MapRoad[];
  aprons: TerrainApron[];
  pois: MapPoi[];
  buildings: BuildingZone[];
  walls: WallRect[];
  bushes: FoliageBush[];
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  caliber: AmmoCaliber;
  caliberLabel: string;
  category: 'sidearm' | 'ar' | 'shotgun' | 'sniper';
  role: string;
  damage: number;
  fireInterval: number;
  reloadTime: number;
  magSize: number;
  pellets: number;
  baseSpreadRad: number;
  adsSpreadMult: number;
  crouchSpreadMult: number;
  moveSpreadAdd: number;
  projectileSpeed: number;
  maxRange: number;
  recoilKick: number;
  cameraShake: number;
  adsLookAhead: number;
  tracerLength: number;
  tracerColor: string;
  automatic: boolean;
  noiseRadius: number;
}

export interface WeaponSlotState {
  weaponId: WeaponId;
  ammo: number;
}

export interface SmokeCloudSnapshot {
  id: number;
  x: number;
  y: number;
  radius: number;
  remaining: number;
  maxDuration: number;
}

export interface SupplyPodSnapshot {
  id: number;
  x: number;
  y: number;
  status: 'incoming' | 'landed' | 'opened';
  countdown: number;
  maxCountdown: number;
}

export interface ReconWaveEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  age: number;
  duration: number;
}

export interface CombatantSnapshot {
  id: string;
  name: string;
  clanTag: string;
  skin: OperatorSkinId;
  kit: TacticalKitId;
  nameColor: NameColorId;
  emblem: EmblemId;
  isBot: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  boost: number;
  helmetLevel: number;
  helmetDurability: number;
  vestLevel: number;
  vestDurability: number;
  alive: boolean;
  stance: Stance;
  ads: boolean;
  activeSlot: number; // 0, 1, 2
  slots: [WeaponSlotState | null, WeaponSlotState | null, WeaponSlotState | null];
  reloading: boolean;
  reloadProgress: number; // 0..1
  healingKind: 'medkit' | 'boost' | null;
  healProgress: number; // 0..1
  kills: number;
  bountyTier: number; // 0..3
  isHvt: boolean;
  kitCooldown: number;
  kitMaxCooldown: number;
  kitActiveTimer: number;
  reconRevealed: boolean;
  hitFlash: number;
  muzzleFlash: number;
  inBush: boolean;
}

export interface LocalPlayerInventory {
  ammo: Record<AmmoCaliber, number>;
  medkits: number;
  boosts: number;
  grenades: number;
  stamina: number; // 0..100
}

export interface LootItem {
  id: string;
  kind: LootKind;
  x: number;
  y: number;
  weaponId?: WeaponId;
  caliber?: AmmoCaliber;
  level?: number;
  amount?: number;
  label: string;
  fromCrate?: boolean;
}

export interface ProjectileSnapshot {
  id: number;
  ownerId: string;
  weaponId: WeaponId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  tracerLength: number;
  color: string;
}

export interface GrenadeSnapshot {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  z: number; // bounce height above ground
  fuseLeft: number;
  maxFuse: number;
}

export interface SafeZoneState {
  phase: number;
  totalPhases: number;
  currentX: number;
  currentY: number;
  currentRadius: number;
  nextX: number;
  nextY: number;
  nextRadius: number;
  shrinking: boolean;
  phaseTimer: number;
  damagePerSec: number;
}

export interface KillFeedItem {
  id: number;
  killerName: string;
  victimName: string;
  weaponLabel: string;
  isZone: boolean;
  isHvtBounty?: boolean;
  isSelfInvolved: boolean;
  timestamp: number;
}

export interface MinimapPing {
  id: number;
  x: number;
  y: number;
  createdAt: number;
  kind: 'shot' | 'explosion' | 'recon';
}

export interface MatchSummary {
  outcome: 'victory' | 'gameover';
  placement: number;
  totalPlayers: number;
  kills: number;
  damageDealt: number;
  survivalTimeSec: number;
  accuracy: number;
  roomCode: string;
  mapId: MapId;
  callsign: string;
  killerName: string | null;
  weaponUsed: string | null;
}

export interface HudSnapshot {
  phase: GamePhase;
  connected: boolean;
  roomCode: string;
  mapId: MapId;
  humanPlayers: number;
  aliveCount: number;
  totalPlayers: number;
  callsign: string;
  clanTag: string;
  nameColor: NameColorId;
  emblem: EmblemId;
  skin: OperatorSkinId;
  kit: TacticalKitId;
  kitCooldown: number;
  kitMaxCooldown: number;
  kitActiveTimer: number;
  bountyTier: number;
  isHvt: boolean;
  hp: number;
  maxHp: number;
  boost: number;
  stamina: number;
  helmetLevel: number;
  helmetDurability: number;
  vestLevel: number;
  vestDurability: number;
  stance: Stance;
  ads: boolean;
  aimHeadingDeg: number; // 0..359
  kills: number;
  damageDealt: number;
  activeSlot: number;
  slots: [WeaponSlotState | null, WeaponSlotState | null, WeaponSlotState | null];
  ammo: Record<AmmoCaliber, number>;
  medkits: number;
  boosts: number;
  grenades: number;
  reloading: boolean;
  reloadProgress: number;
  healingKind: 'medkit' | 'boost' | null;
  healProgress: number;
  nearbyLoot: LootItem | null;
  nearbySupplyPod: SupplyPodSnapshot | null;
  activeSupplyPod: SupplyPodSnapshot | null;
  zone: SafeZoneState;
  inBlueZone: boolean;
  killFeed: KillFeedItem[];
  muted: boolean;
  damageIndicatorAngle: number | null;
  damageIndicatorAlpha: number;
}

// Client -> Server WebSocket Messages
export type ClientMessage =
  | {
      type: 'join';
      name: string;
      clanTag?: string;
      skin?: OperatorSkinId;
      kit?: TacticalKitId;
      nameColor?: NameColorId;
      emblem?: EmblemId;
      mapId?: MapId;
      roomCode?: string;
      mode: 'quick' | 'create' | 'join';
    }
  | {
      type: 'input';
      moveX: number;
      moveY: number;
      aimAngle: number;
      firing: boolean;
      sprinting: boolean;
      crouching: boolean;
      ads: boolean;
    }
  | { type: 'switchSlot'; slot: number }
  | { type: 'reload' }
  | { type: 'loot'; lootId?: string }
  | { type: 'useItem'; item: 'medkit' | 'boost' }
  | { type: 'useKit' }
  | { type: 'throwGrenade'; targetX: number; targetY: number }
  | { type: 'leave' };

// Server -> Client WebSocket Messages
export type ServerMessage =
  | {
      type: 'joined';
      playerId: string;
      roomCode: string;
      mapId: MapId;
      totalPlayers: number;
    }
  | {
      type: 'state';
      tick: number;
      roomCode: string;
      mapId: MapId;
      humanPlayers: number;
      aliveCount: number;
      totalPlayers: number;
      players: CombatantSnapshot[];
      inventory: LocalPlayerInventory;
      loot: LootItem[];
      projectiles: ProjectileSnapshot[];
      grenades: GrenadeSnapshot[];
      smokes: SmokeCloudSnapshot[];
      supplyPods: SupplyPodSnapshot[];
      zone: SafeZoneState;
      killFeed: KillFeedItem[];
      damageDealt: number;
    }
  | {
      type: 'event';
      event:
        | { kind: 'shot'; x: number; y: number; angle: number; weaponId: WeaponId; ownerId: string }
        | { kind: 'hit'; x: number; y: number; targetId: string; attackerId: string; damage: number; armored: boolean }
        | { kind: 'explosion'; x: number; y: number; radius: number }
        | { kind: 'pickup'; playerId: string; label: string }
        | { kind: 'hurt'; fromX: number; fromY: number; damage: number }
        | { kind: 'kit'; kit: TacticalKitId; ownerId: string; x: number; y: number; radius?: number }
        | { kind: 'supplyPod'; status: 'incoming' | 'landed' | 'opened'; x: number; y: number; label?: string }
        | { kind: 'bounty'; killerId: string; label: string };
    }
  | {
      type: 'matchOver';
      summary: MatchSummary;
    }
  | {
      type: 'error';
      message: string;
    };
