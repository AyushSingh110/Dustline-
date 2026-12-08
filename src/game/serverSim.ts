import {
  AMMO_BOX_AMOUNT,
  ARMOR_MAX_DURABILITY,
  ADS_SPEED_MULT,
  BASE_MOVE_SPEED,
  BOOST_DURATION,
  BOOST_GAIN,
  BOOST_SPEED_BONUS,
  BOT_CALLSIGNS,
  BOT_CLAN_TAGS,
  CROUCH_SPEED_MULT,
  EMBLEM_LIST,
  getMapDefinition,
  GRENADE_BLAST_RADIUS,
  GRENADE_FUSE,
  GRENADE_MAX_DAMAGE,
  HEAL_SPEED_MULT,
  MAP_MARGIN,
  MAP_SIZE,
  MAX_ROOM_PLAYERS,
  MEDKIT_DURATION,
  MEDKIT_HEAL,
  NAME_COLOR_LIST,
  PLAYER_RADIUS,
  SPRINT_SPEED_MULT,
  SUPPLY_POD_DROP_TIME,
  SUPPLY_POD_FIRST_DELAY,
  SUPPLY_POD_INTERVAL,
  TACTICAL_KIT_LIST,
  TACTICAL_KITS,
  WEAPONS,
  ZONE_PHASES,
} from './config';
import {
  applyArmoredBulletDamage,
  clamp,
  computeAccuracyPct,
  computeBountyTier,
  computeGrenadeDamage,
  computeWeaponSpread,
  formatOperatorName,
  hasLineOfSight,
  isLineBlockedBySmoke,
  isOutsideSafeZone,
  isPointInBush,
  resolveCircleWalls,
  sanitizeCallsign,
  sanitizeClanTag,
  sanitizeEmblemId,
  sanitizeKitId,
  sanitizeMapId,
  sanitizeNameColor,
  sanitizeSkinId,
  segmentIntersectsCircle,
  segmentIntersectsRect,
} from './rules';
import type {
  AmmoCaliber,
  CombatantSnapshot,
  EmblemId,
  GrenadeSnapshot,
  KillFeedItem,
  LocalPlayerInventory,
  LootItem,
  MapDefinition,
  MapId,
  MatchSummary,
  NameColorId,
  OperatorSkinId,
  ProjectileSnapshot,
  SafeZoneState,
  ServerMessage,
  SmokeCloudSnapshot,
  Stance,
  SupplyPodSnapshot,
  TacticalKitId,
  WeaponId,
  WeaponSlotState,
} from './types';

export interface HumanJoinProfile {
  name: string;
  clanTag?: string;
  skin?: OperatorSkinId;
  kit?: TacticalKitId;
  nameColor?: NameColorId;
  emblem?: EmblemId;
}

interface PlayerInputState {
  moveX: number;
  moveY: number;
  aimAngle: number;
  firing: boolean;
  sprinting: boolean;
  crouching: boolean;
  ads: boolean;
}

interface ServerCombatant {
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
  stamina: number;
  helmetLevel: number;
  helmetDurability: number;
  vestLevel: number;
  vestDurability: number;
  alive: boolean;
  stance: Stance;
  ads: boolean;
  activeSlot: number;
  slots: [WeaponSlotState | null, WeaponSlotState | null, WeaponSlotState | null];
  ammo: Record<AmmoCaliber, number>;
  medkits: number;
  boosts: number;
  grenades: number;
  fireCooldown: number;
  reloading: boolean;
  reloadTimer: number;
  reloadDuration: number;
  healingKind: 'medkit' | 'boost' | null;
  healTimer: number;
  healDuration: number;
  kitCooldown: number;
  kitMaxCooldown: number;
  kitActiveTimer: number;
  dashDirX: number;
  dashDirY: number;
  reconRevealedTimer: number;
  kills: number;
  bountyTier: number;
  isHvt: boolean;
  damageDealt: number;
  shotsFired: number;
  shotsHit: number;
  joinedAtSec: number;
  spawnGraceTimer: number;
  hitFlash: number;
  muzzleFlash: number;
  inBush: boolean;
  input: PlayerInputState;
  botGoalX: number;
  botGoalY: number;
  botRetargetTimer: number;
  botStrafeSign: number;
  botStrafeTimer: number;
  botBurstTimer: number;
  botPauseTimer: number;
  send?: (msg: ServerMessage) => void;
}

interface ServerProjectile {
  id: number;
  ownerId: string;
  weaponId: WeaponId;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  damage: number;
  traveled: number;
  maxRange: number;
  tracerLength: number;
  color: string;
}

interface ServerGrenade {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  fuseLeft: number;
  maxFuse: number;
}

const BIOME_BOT_SKINS: Record<MapId, OperatorSkinId[]> = {
  dustline: ['ranger', 'ghost', 'nomad', 'crimson'],
  mirage: ['nomad', 'crimson', 'ghost', 'ranger'],
  frostbite: ['arctic', 'ghost', 'crimson', 'ranger'],
  verdant: ['viper', 'ranger', 'ghost', 'nomad'],
};

export class BattleRoyaleRoom {
  public readonly code: string;
  public readonly isPublic: boolean;
  public readonly mapId: MapId;
  public readonly mapDef: MapDefinition;
  public lastActivityMs: number = Date.now();

  private combatants = new Map<string, ServerCombatant>();
  private loot: LootItem[] = [];
  private projectiles: ServerProjectile[] = [];
  private grenades: ServerGrenade[] = [];
  private smokes: SmokeCloudSnapshot[] = [];
  private supplyPods: SupplyPodSnapshot[] = [];
  private killFeed: KillFeedItem[] = [];

  private nextId = 1;
  private tickCount = 0;
  private elapsedSec = 0;
  private nextSupplyPodSec = SUPPLY_POD_FIRST_DELAY;
  private finished = false;
  private totalPlayers = MAX_ROOM_PLAYERS;

  private zone: SafeZoneState;
  private zoneStartX = MAP_SIZE / 2;
  private zoneStartY = MAP_SIZE / 2;
  private zoneStartRadius = 1720;
  private zoneShrinkElapsed = 0;

  constructor(code: string, isPublic: boolean, mapId: MapId = 'dustline') {
    this.code = code;
    this.isPublic = isPublic;
    this.mapId = sanitizeMapId(mapId);
    this.mapDef = getMapDefinition(this.mapId);

    const firstNextX = MAP_SIZE / 2 + (Math.random() - 0.5) * 420;
    const firstNextY = MAP_SIZE / 2 + (Math.random() - 0.5) * 420;
    this.zone = {
      phase: 1,
      totalPhases: ZONE_PHASES.length,
      currentX: MAP_SIZE / 2,
      currentY: MAP_SIZE / 2,
      currentRadius: this.zoneStartRadius,
      nextX: firstNextX,
      nextY: firstNextY,
      nextRadius: ZONE_PHASES[0].targetRadius,
      shrinking: false,
      phaseTimer: ZONE_PHASES[0].waitSec,
      damagePerSec: ZONE_PHASES[0].damagePerSec,
    };

    this.spawnInitialLoot();
    this.fillWithBots();
  }

  public getHumanCount(): number {
    let count = 0;
    for (const c of this.combatants.values()) {
      if (!c.isBot && c.send) count += 1;
    }
    return count;
  }

  public getAliveCount(): number {
    let count = 0;
    for (const c of this.combatants.values()) {
      if (c.alive) count += 1;
    }
    return count;
  }

  public isJoinable(): boolean {
    return !this.finished && this.getAliveCount() >= 4 && this.zone.phase <= 2;
  }

  public addHumanPlayer(
    playerId: string,
    profileOrName: string | HumanJoinProfile,
    send: (msg: ServerMessage) => void,
  ): void {
    this.lastActivityMs = Date.now();
    const rawProfile: HumanJoinProfile =
      typeof profileOrName === 'string' ? { name: profileOrName } : profileOrName;

    const name = sanitizeCallsign(rawProfile.name);
    const clanTag = sanitizeClanTag(rawProfile.clanTag);
    const skin = sanitizeSkinId(rawProfile.skin);
    const kit = sanitizeKitId(rawProfile.kit);
    const nameColor = sanitizeNameColor(rawProfile.nameColor);
    const emblem = sanitizeEmblemId(rawProfile.emblem);

    if (this.combatants.size >= MAX_ROOM_PLAYERS) {
      for (const [id, c] of this.combatants.entries()) {
        if (c.isBot && c.alive && c.kills === 0) {
          this.combatants.delete(id);
          break;
        }
      }
    }

    const pos = this.pickSafeSpawn(true);
    const combatant = this.createCombatant(
      playerId,
      { name, clanTag, skin, kit, nameColor, emblem },
      false,
      pos.x,
      pos.y,
      send,
    );
    this.combatants.set(playerId, combatant);

    this.spawnNearbyStarterCache(pos.x, pos.y);

    send({
      type: 'joined',
      playerId,
      roomCode: this.code,
      mapId: this.mapId,
      totalPlayers: this.totalPlayers,
    });
    this.broadcastState();
  }

  public removeHumanPlayer(playerId: string): void {
    const c = this.combatants.get(playerId);
    if (!c) return;
    c.send = undefined;
    if (c.alive) {
      c.alive = false;
      this.dropDeathLoot(c);
    }
    this.combatants.delete(playerId);
    this.refreshHvtLeader();
    this.lastActivityMs = Date.now();
  }

  public handleInput(playerId: string, input: Partial<PlayerInputState>): void {
    const c = this.combatants.get(playerId);
    if (!c || !c.alive) return;
    this.lastActivityMs = Date.now();

    const mx =
      typeof input.moveX === 'number' && Number.isFinite(input.moveX)
        ? clamp(input.moveX, -1, 1)
        : 0;
    const my =
      typeof input.moveY === 'number' && Number.isFinite(input.moveY)
        ? clamp(input.moveY, -1, 1)
        : 0;
    const mag = Math.hypot(mx, my);
    c.input.moveX = mag > 1 ? mx / mag : mx;
    c.input.moveY = mag > 1 ? my / mag : my;
    if (typeof input.aimAngle === 'number' && Number.isFinite(input.aimAngle)) {
      c.input.aimAngle = input.aimAngle;
      c.angle = input.aimAngle;
    }
    c.input.firing = Boolean(input.firing);
    c.input.sprinting = Boolean(input.sprinting);
    c.input.crouching = Boolean(input.crouching);
    c.input.ads = Boolean(input.ads);
  }

  public handleSwitchSlot(playerId: string, slot: number): void {
    const c = this.combatants.get(playerId);
    if (!c || !c.alive) return;
    const idx = Math.floor(slot);
    if (idx < 0 || idx > 2) return;
    if (!c.slots[idx]) return;
    if (c.activeSlot !== idx) {
      c.activeSlot = idx;
      c.reloading = false;
      c.reloadTimer = 0;
    }
  }

  public handleReload(playerId: string): void {
    const c = this.combatants.get(playerId);
    if (!c || !c.alive) return;
    this.tryStartReload(c);
  }

  public handleLootRequest(playerId: string, lootId?: string): void {
    const c = this.combatants.get(playerId);
    if (!c || !c.alive) return;

    // First check if standing right next to an unopened landed Supply Pod
    for (const pod of this.supplyPods) {
      if (pod.status === 'landed' && Math.hypot(pod.x - c.x, pod.y - c.y) <= 86) {
        this.openSupplyPod(c, pod);
        return;
      }
    }

    let targetIdx = -1;
    let bestDist = 76;

    for (let i = 0; i < this.loot.length; i++) {
      const item = this.loot[i];
      const dist = Math.hypot(item.x - c.x, item.y - c.y);
      if (lootId && item.id === lootId && dist <= 84) {
        targetIdx = i;
        break;
      }
      if (!lootId && dist < bestDist) {
        bestDist = dist;
        targetIdx = i;
      }
    }
    if (targetIdx >= 0) {
      this.pickupLoot(c, targetIdx);
    }
  }

  public handleUseItem(playerId: string, item: 'medkit' | 'boost'): void {
    const c = this.combatants.get(playerId);
    if (!c || !c.alive || c.healingKind) return;
    if (item === 'medkit') {
      if (c.medkits <= 0 || c.hp >= c.maxHp) return;
      c.healingKind = 'medkit';
      c.healDuration = MEDKIT_DURATION;
      c.healTimer = MEDKIT_DURATION;
      c.reloading = false;
    } else {
      if (c.boosts <= 0 || c.boost >= 100) return;
      c.healingKind = 'boost';
      c.healDuration = BOOST_DURATION;
      c.healTimer = BOOST_DURATION;
      c.reloading = false;
    }
  }

  public handleUseKit(playerId: string): boolean {
    const c = this.combatants.get(playerId);
    if (!c || !c.alive || c.kitCooldown > 0) return false;
    return this.triggerTacticalKit(c);
  }

  private triggerTacticalKit(c: ServerCombatant): boolean {
    const spec = TACTICAL_KITS[c.kit];
    c.kitCooldown = spec.cooldownSec;
    c.kitMaxCooldown = spec.cooldownSec;
    c.kitActiveTimer = spec.activeDurationSec;
    c.healingKind = null;

    if (c.kit === 'recon') {
      const radius = spec.radius ?? 680;
      for (const other of this.combatants.values()) {
        if (!other.alive || other.id === c.id) continue;
        if (Math.hypot(other.x - c.x, other.y - c.y) <= radius) {
          other.reconRevealedTimer = Math.max(other.reconRevealedTimer, spec.activeDurationSec);
        }
      }
      this.broadcastEvent({ kind: 'kit', kit: 'recon', ownerId: c.id, x: c.x, y: c.y, radius });
    } else if (c.kit === 'dash') {
      const moveMag = Math.hypot(c.input.moveX, c.input.moveY);
      if (moveMag > 0.1) {
        c.dashDirX = c.input.moveX / moveMag;
        c.dashDirY = c.input.moveY / moveMag;
      } else {
        c.dashDirX = Math.cos(c.angle);
        c.dashDirY = Math.sin(c.angle);
      }
      c.stamina = Math.min(100, c.stamina + 28);
      this.broadcastEvent({ kind: 'kit', kit: 'dash', ownerId: c.id, x: c.x, y: c.y });
    } else if (c.kit === 'smoke') {
      const radius = spec.radius ?? 158;
      const sx = clamp(c.x + Math.cos(c.angle) * 58, MAP_MARGIN + 40, MAP_SIZE - MAP_MARGIN - 40);
      const sy = clamp(c.y + Math.sin(c.angle) * 58, MAP_MARGIN + 40, MAP_SIZE - MAP_MARGIN - 40);
      this.smokes.push({
        id: this.nextId++,
        x: Math.round(sx),
        y: Math.round(sy),
        radius,
        remaining: spec.activeDurationSec,
        maxDuration: spec.activeDurationSec,
      });
      if (this.smokes.length > 8) this.smokes.shift();
      this.broadcastEvent({ kind: 'kit', kit: 'smoke', ownerId: c.id, x: sx, y: sy, radius });
    } else if (c.kit === 'aegis') {
      if (c.vestLevel === 0) {
        c.vestLevel = 1;
        c.vestDurability = 55;
      } else {
        c.vestDurability = Math.min(ARMOR_MAX_DURABILITY[c.vestLevel], c.vestDurability + 28);
      }
      c.boost = Math.min(100, c.boost + 22);
      this.broadcastEvent({ kind: 'kit', kit: 'aegis', ownerId: c.id, x: c.x, y: c.y });
    }

    return true;
  }

  public handleThrowGrenade(playerId: string, targetX: number, targetY: number): void {
    const c = this.combatants.get(playerId);
    if (!c || !c.alive || c.grenades <= 0) return;
    if (!Number.isFinite(targetX) || !Number.isFinite(targetY)) return;
    c.grenades -= 1;
    c.healingKind = null;
    const dx = targetX - c.x;
    const dy = targetY - c.y;
    const dist = clamp(Math.hypot(dx, dy), 70, 440);
    const angle = Math.atan2(dy, dx);
    const speed = dist * 1.42;
    this.grenades.push({
      id: this.nextId++,
      ownerId: c.id,
      x: c.x + Math.cos(angle) * 20,
      y: c.y + Math.sin(angle) * 20,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      z: 18,
      vz: 145,
      fuseLeft: GRENADE_FUSE,
      maxFuse: GRENADE_FUSE,
    });
  }

  private createCombatant(
    id: string,
    identity: {
      name: string;
      clanTag: string;
      skin: OperatorSkinId;
      kit: TacticalKitId;
      nameColor: NameColorId;
      emblem: EmblemId;
    },
    isBot: boolean,
    x: number,
    y: number,
    send?: (msg: ServerMessage) => void,
  ): ServerCombatant {
    const kitSpec = TACTICAL_KITS[identity.kit];
    return {
      id,
      name: identity.name,
      clanTag: identity.clanTag,
      skin: identity.skin,
      kit: identity.kit,
      nameColor: identity.nameColor,
      emblem: identity.emblem,
      isBot,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: Math.random() * Math.PI * 2,
      hp: 100,
      maxHp: 100,
      boost: 0,
      stamina: 100,
      helmetLevel: 0,
      helmetDurability: 0,
      vestLevel: 0,
      vestDurability: 0,
      alive: true,
      stance: 'stand',
      ads: false,
      activeSlot: 2,
      slots: [null, null, { weaponId: 'p1911', ammo: WEAPONS.p1911.magSize }],
      ammo: {
        '45acp': 36,
        '556': 0,
        '762': 0,
        '12g': 0,
      },
      medkits: 1,
      boosts: 1,
      grenades: 1,
      fireCooldown: 0,
      reloading: false,
      reloadTimer: 0,
      reloadDuration: 1.5,
      healingKind: null,
      healTimer: 0,
      healDuration: 2,
      kitCooldown: 0,
      kitMaxCooldown: kitSpec.cooldownSec,
      kitActiveTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      reconRevealedTimer: 0,
      kills: 0,
      bountyTier: 0,
      isHvt: false,
      damageDealt: 0,
      shotsFired: 0,
      shotsHit: 0,
      joinedAtSec: this.elapsedSec,
      spawnGraceTimer: isBot ? 0 : 6.0,
      hitFlash: 0,
      muzzleFlash: 0,
      inBush: false,
      input: {
        moveX: 0,
        moveY: 0,
        aimAngle: 0,
        firing: false,
        sprinting: false,
        crouching: false,
        ads: false,
      },
      botGoalX: x,
      botGoalY: y,
      botRetargetTimer: 0.4 + Math.random() * 1.4,
      botStrafeSign: Math.random() < 0.5 ? -1 : 1,
      botStrafeTimer: 1.1 + Math.random() * 1.2,
      botBurstTimer: 0,
      botPauseTimer: 0,
      send,
    };
  }

  private fillWithBots(): void {
    const names = [...BOT_CALLSIGNS].sort(() => Math.random() - 0.5);
    const skins = BIOME_BOT_SKINS[this.mapId];
    let idx = 0;
    while (this.combatants.size < MAX_ROOM_PLAYERS) {
      const pos = this.pickSafeSpawn(false);
      const botId = `bot-${this.nextId++}`;
      const botName = names[idx % names.length];
      const botSkin = skins[idx % skins.length];
      const botKit = TACTICAL_KIT_LIST[idx % TACTICAL_KIT_LIST.length].id;
      const botTag = BOT_CLAN_TAGS[idx % BOT_CLAN_TAGS.length];
      const botEmblem = EMBLEM_LIST[idx % EMBLEM_LIST.length].id;
      const botColor = NAME_COLOR_LIST[4].id;
      idx += 1;
      const bot = this.createCombatant(
        botId,
        {
          name: botName,
          clanTag: botTag,
          skin: botSkin,
          kit: botKit,
          nameColor: botColor,
          emblem: botEmblem,
        },
        true,
        pos.x,
        pos.y,
      );
      this.combatants.set(botId, bot);
    }
    this.totalPlayers = this.combatants.size;
  }

  private pickSafeSpawn(isHuman: boolean): { x: number; y: number } {
    const minDist = isHuman ? 680 : 320;
    const walls = this.mapDef.walls;
    for (let attempt = 0; attempt < 48; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const r = 180 + Math.random() * Math.min(this.zone.currentRadius * 0.72, 1180);
      const rawX = clamp(
        this.zone.currentX + Math.cos(angle) * r,
        MAP_MARGIN + 80,
        MAP_SIZE - MAP_MARGIN - 80,
      );
      const rawY = clamp(
        this.zone.currentY + Math.sin(angle) * r,
        MAP_MARGIN + 80,
        MAP_SIZE - MAP_MARGIN - 80,
      );
      const resolved = resolveCircleWalls(rawX, rawY, PLAYER_RADIUS + 8, walls);
      if (resolved.collided) continue;

      let tooClose = false;
      for (const c of this.combatants.values()) {
        if (!c.alive) continue;
        if (Math.hypot(c.x - resolved.x, c.y - resolved.y) < minDist) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) return { x: resolved.x, y: resolved.y };
    }
    return resolveCircleWalls(
      this.zone.currentX + 120,
      this.zone.currentY - 120,
      PLAYER_RADIUS + 8,
      walls,
    );
  }

  private spawnNearbyStarterCache(px: number, py: number): void {
    const walls = this.mapDef.walls;
    const angle = Math.random() * Math.PI * 2;
    const pos = resolveCircleWalls(px + Math.cos(angle) * 115, py + Math.sin(angle) * 115, 22, walls);
    const weapons: WeaponId[] = ['m416', 'akm', 's12k'];
    const weaponId = weapons[Math.floor(Math.random() * weapons.length)];
    this.addLootItem({
      kind: 'weapon',
      x: pos.x,
      y: pos.y,
      weaponId,
      label: WEAPONS[weaponId].name,
    });
    const pos2 = resolveCircleWalls(
      px + Math.cos(angle + 0.5) * 125,
      py + Math.sin(angle + 0.5) * 125,
      22,
      walls,
    );
    this.addLootItem({
      kind: 'vest',
      x: pos2.x,
      y: pos2.y,
      level: 1,
      label: 'Armor Vest Lv.1',
    });
  }

  private addLootItem(partial: Omit<LootItem, 'id'>): void {
    this.loot.push({
      ...partial,
      id: `loot-${this.nextId++}`,
    });
  }

  private spawnInitialLoot(): void {
    const weaponPool: WeaponId[] = ['m416', 'm416', 'akm', 'akm', 's12k', 'kar98k'];
    const walls = this.mapDef.walls;

    for (const b of this.mapDef.buildings) {
      for (let k = 0; k < 6; k++) {
        const lx = b.x + 42 + Math.random() * (b.w - 84);
        const ly = b.y + 42 + Math.random() * (b.h - 84);
        const safe = resolveCircleWalls(lx, ly, 16, walls);
        if (k < 2) {
          const wId = weaponPool[Math.floor(Math.random() * weaponPool.length)];
          this.addLootItem({ kind: 'weapon', x: safe.x, y: safe.y, weaponId: wId, label: WEAPONS[wId].name });
        } else if (k === 2) {
          const level = Math.random() < 0.2 ? 3 : Math.random() < 0.55 ? 2 : 1;
          const isHelm = Math.random() < 0.48;
          this.addLootItem({
            kind: isHelm ? 'helmet' : 'vest',
            x: safe.x,
            y: safe.y,
            level,
            label: `${isHelm ? 'Helm' : 'Vest'} Lv.${level}`,
          });
        } else if (k === 3) {
          const cal: AmmoCaliber = Math.random() < 0.45 ? '556' : Math.random() < 0.78 ? '762' : '12g';
          this.addLootItem({
            kind: 'ammo',
            x: safe.x,
            y: safe.y,
            caliber: cal,
            amount: AMMO_BOX_AMOUNT[cal],
            label: `${AMMO_BOX_AMOUNT[cal]}× ${cal === '556' ? '5.56mm' : cal === '762' ? '7.62mm' : '12G'}`,
          });
        } else if (k === 4) {
          const isMed = Math.random() < 0.55;
          this.addLootItem({
            kind: isMed ? 'medkit' : 'boost',
            x: safe.x,
            y: safe.y,
            label: isMed ? 'Trauma Kit' : 'Adrenaline Stim',
          });
        } else {
          this.addLootItem({ kind: 'grenade', x: safe.x, y: safe.y, amount: 1, label: 'Shock Frag' });
        }
      }
    }

    for (let i = 0; i < 24; i++) {
      const rx = 280 + Math.random() * (MAP_SIZE - 560);
      const ry = 280 + Math.random() * (MAP_SIZE - 560);
      const safe = resolveCircleWalls(rx, ry, 20, walls);
      const roll = Math.random();
      if (roll < 0.35) {
        const wId = weaponPool[Math.floor(Math.random() * weaponPool.length)];
        this.addLootItem({ kind: 'weapon', x: safe.x, y: safe.y, weaponId: wId, label: WEAPONS[wId].name });
      } else if (roll < 0.6) {
        const level = Math.random() < 0.28 ? 2 : 1;
        const isHelm = Math.random() < 0.5;
        this.addLootItem({
          kind: isHelm ? 'helmet' : 'vest',
          x: safe.x,
          y: safe.y,
          level,
          label: `${isHelm ? 'Helm' : 'Vest'} Lv.${level}`,
        });
      } else if (roll < 0.82) {
        const isMed = Math.random() < 0.55;
        this.addLootItem({
          kind: isMed ? 'medkit' : 'boost',
          x: safe.x,
          y: safe.y,
          label: isMed ? 'Trauma Kit' : 'Adrenaline Stim',
        });
      } else {
        this.addLootItem({ kind: 'grenade', x: safe.x, y: safe.y, amount: 1, label: 'Shock Frag' });
      }
    }
  }

  public step(dt: number): void {
    if (this.finished) return;
    this.tickCount += 1;
    this.elapsedSec += dt;

    this.updateZone(dt);
    this.updateSmokes(dt);
    this.updateSupplyPods(dt);
    this.updateCombatants(dt);
    this.updateProjectiles(dt);
    this.updateGrenades(dt);
    this.checkVictory();
    this.broadcastState();
  }

  private updateSmokes(dt: number): void {
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      this.smokes[i].remaining -= dt;
      if (this.smokes[i].remaining <= 0) {
        this.smokes.splice(i, 1);
      }
    }
  }

  private updateSupplyPods(dt: number): void {
    if (this.elapsedSec >= this.nextSupplyPodSec && this.zone.nextRadius > 140) {
      this.nextSupplyPodSec = this.elapsedSec + SUPPLY_POD_INTERVAL;
      this.spawnSupplyPod();
    }

    for (const pod of this.supplyPods) {
      if (pod.status === 'incoming') {
        pod.countdown = Math.max(0, pod.countdown - dt);
        if (pod.countdown <= 0) {
          pod.status = 'landed';
          this.broadcastEvent({ kind: 'supplyPod', status: 'landed', x: pod.x, y: pod.y });
        }
      }
    }

    // Keep at most 3 recent pods in world list
    if (this.supplyPods.length > 3) {
      const idx = this.supplyPods.findIndex((p) => p.status === 'opened');
      if (idx >= 0) this.supplyPods.splice(idx, 1);
    }
  }

  public spawnSupplyPod(customX?: number, customY?: number): SupplyPodSnapshot {
    const walls = this.mapDef.walls;
    let px = customX ?? this.zone.nextX;
    let py = customY ?? this.zone.nextY;
    if (customX === undefined || customY === undefined) {
      for (let attempt = 0; attempt < 24; attempt++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * Math.max(90, this.zone.nextRadius * 0.65);
        const rx = clamp(this.zone.nextX + Math.cos(a) * r, MAP_MARGIN + 120, MAP_SIZE - MAP_MARGIN - 120);
        const ry = clamp(this.zone.nextY + Math.sin(a) * r, MAP_MARGIN + 120, MAP_SIZE - MAP_MARGIN - 120);
        const res = resolveCircleWalls(rx, ry, 34, walls);
        if (!res.collided) {
          px = res.x;
          py = res.y;
          break;
        }
      }
    }
    const pod: SupplyPodSnapshot = {
      id: this.nextId++,
      x: Math.round(px),
      y: Math.round(py),
      status: 'incoming',
      countdown: SUPPLY_POD_DROP_TIME,
      maxCountdown: SUPPLY_POD_DROP_TIME,
    };
    this.supplyPods.push(pod);
    this.broadcastEvent({ kind: 'supplyPod', status: 'incoming', x: pod.x, y: pod.y });
    return pod;
  }

  private openSupplyPod(opener: ServerCombatant, pod: SupplyPodSnapshot): void {
    if (pod.status !== 'landed') return;
    pod.status = 'opened';

    // Reward opener directly with momentum boost + 50% field kit recharge
    opener.boost = Math.min(100, opener.boost + 25);
    opener.kitCooldown = Math.max(0, opener.kitCooldown * 0.5);

    const eliteWeapon: WeaponId = Math.random() < 0.52 ? 'kar98k' : 'akm';
    const walls = this.mapDef.walls;
    const dropSpecs: Array<Omit<LootItem, 'id'>> = [
      { kind: 'weapon', x: pod.x - 28, y: pod.y - 12, weaponId: eliteWeapon, label: WEAPONS[eliteWeapon].name, fromCrate: true },
      { kind: 'vest', x: pod.x + 28, y: pod.y - 12, level: 3, label: 'Vest Lv.3', fromCrate: true },
      { kind: 'helmet', x: pod.x, y: pod.y + 28, level: 3, label: 'Helm Lv.3', fromCrate: true },
      { kind: 'medkit', x: pod.x - 24, y: pod.y + 22, label: 'Trauma Kit', fromCrate: true },
      { kind: 'boost', x: pod.x + 24, y: pod.y + 22, label: 'Adrenaline Stim', fromCrate: true },
    ];
    for (const item of dropSpecs) {
      const safe = resolveCircleWalls(item.x, item.y, 16, walls);
      this.addLootItem({ ...item, x: safe.x, y: safe.y });
    }

    this.broadcastEvent({
      kind: 'supplyPod',
      status: 'opened',
      x: pod.x,
      y: pod.y,
      label: formatOperatorName(opener.name, opener.clanTag),
    });
  }

  private updateZone(dt: number): void {
    const phaseSpec = ZONE_PHASES[this.zone.phase - 1];
    if (!phaseSpec) return;

    this.zone.phaseTimer = Math.max(0, this.zone.phaseTimer - dt);

    if (!this.zone.shrinking) {
      if (this.zone.phaseTimer <= 0) {
        this.zone.shrinking = true;
        this.zone.phaseTimer = phaseSpec.shrinkSec;
        this.zoneStartX = this.zone.currentX;
        this.zoneStartY = this.zone.currentY;
        this.zoneStartRadius = this.zone.currentRadius;
        this.zoneShrinkElapsed = 0;
      }
    } else {
      this.zoneShrinkElapsed += dt;
      const t = clamp(this.zoneShrinkElapsed / phaseSpec.shrinkSec, 0, 1);
      this.zone.currentX = this.zoneStartX + (this.zone.nextX - this.zoneStartX) * t;
      this.zone.currentY = this.zoneStartY + (this.zone.nextY - this.zoneStartY) * t;
      this.zone.currentRadius = this.zoneStartRadius + (this.zone.nextRadius - this.zoneStartRadius) * t;

      if (t >= 1) {
        this.zone.shrinking = false;
        if (this.zone.phase < ZONE_PHASES.length) {
          this.zone.phase += 1;
          const nextSpec = ZONE_PHASES[this.zone.phase - 1];
          this.zone.damagePerSec = nextSpec.damagePerSec;
          this.zone.phaseTimer = nextSpec.waitSec;
          const maxShift = Math.max(0, this.zone.currentRadius - nextSpec.targetRadius) * 0.55;
          const shiftAngle = Math.random() * Math.PI * 2;
          const shiftDist = Math.random() * maxShift;
          this.zone.nextX = clamp(
            this.zone.currentX + Math.cos(shiftAngle) * shiftDist,
            MAP_MARGIN + nextSpec.targetRadius + 40,
            MAP_SIZE - MAP_MARGIN - nextSpec.targetRadius - 40,
          );
          this.zone.nextY = clamp(
            this.zone.currentY + Math.sin(shiftAngle) * shiftDist,
            MAP_MARGIN + nextSpec.targetRadius + 40,
            MAP_SIZE - MAP_MARGIN - nextSpec.targetRadius - 40,
          );
          this.zone.nextRadius = nextSpec.targetRadius;
        }
      }
    }
  }

  private updateCombatants(dt: number): void {
    const walls = this.mapDef.walls;
    const bushes = this.mapDef.bushes;

    for (const c of this.combatants.values()) {
      if (!c.alive) continue;

      if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);
      if (c.muzzleFlash > 0) c.muzzleFlash = Math.max(0, c.muzzleFlash - dt);
      if (c.fireCooldown > 0) c.fireCooldown = Math.max(0, c.fireCooldown - dt);
      if (c.spawnGraceTimer > 0) c.spawnGraceTimer = Math.max(0, c.spawnGraceTimer - dt);
      if (c.kitCooldown > 0) c.kitCooldown = Math.max(0, c.kitCooldown - dt);
      if (c.kitActiveTimer > 0) c.kitActiveTimer = Math.max(0, c.kitActiveTimer - dt);
      if (c.reconRevealedTimer > 0) c.reconRevealedTimer = Math.max(0, c.reconRevealedTimer - dt);

      if (c.isBot) {
        this.updateBotAI(c, dt);
      }

      if (c.boost > 0) {
        c.boost = Math.max(0, c.boost - dt * 1.45);
        if (c.hp < c.maxHp) {
          c.hp = Math.min(c.maxHp, c.hp + dt * 2.8);
        }
      }

      if (c.reloading) {
        const reloadSpeed = c.kit === 'aegis' && c.kitActiveTimer > 0 ? 1.24 : 1;
        c.reloadTimer -= dt * reloadSpeed;
        if (c.reloadTimer <= 0) {
          this.completeReload(c);
        }
      }

      if (c.healingKind) {
        if (c.input.firing || c.input.sprinting) {
          c.healingKind = null;
          c.healTimer = 0;
        } else {
          c.healTimer -= dt;
          if (c.healTimer <= 0) {
            if (c.healingKind === 'medkit' && c.medkits > 0) {
              c.medkits -= 1;
              c.hp = Math.min(c.maxHp, c.hp + MEDKIT_HEAL);
            } else if (c.healingKind === 'boost' && c.boosts > 0) {
              c.boosts -= 1;
              c.boost = Math.min(100, c.boost + BOOST_GAIN);
            }
            c.healingKind = null;
            c.healTimer = 0;
          }
        }
      }

      const moving = Math.hypot(c.input.moveX, c.input.moveY) > 0.08;
      const isDashing = c.kit === 'dash' && c.kitActiveTimer > 0;
      const wantsSprint =
        !isDashing &&
        c.input.sprinting &&
        moving &&
        !c.input.ads &&
        !c.input.crouching &&
        !c.healingKind &&
        c.stamina > 6;

      if (isDashing) {
        c.stance = 'sprint';
      } else if (wantsSprint) {
        c.stance = 'sprint';
        c.stamina = Math.max(0, c.stamina - dt * 26);
      } else {
        c.stance = c.input.crouching ? 'crouch' : 'stand';
        c.stamina = Math.min(100, c.stamina + dt * (moving ? 14 : 24));
      }
      c.ads = !isDashing && c.input.ads && c.stance !== 'sprint' && !c.healingKind;

      if (isDashing) {
        c.vx = c.dashDirX * 740;
        c.vy = c.dashDirY * 740;
      } else {
        let speed = BASE_MOVE_SPEED;
        if (c.stance === 'sprint') speed *= SPRINT_SPEED_MULT;
        else if (c.stance === 'crouch') speed *= CROUCH_SPEED_MULT;
        if (c.ads) speed *= ADS_SPEED_MULT;
        if (c.healingKind) speed *= HEAL_SPEED_MULT;
        if (c.boost >= 25) speed *= BOOST_SPEED_BONUS;

        c.vx = c.input.moveX * speed;
        c.vy = c.input.moveY * speed;
      }

      const resolved = resolveCircleWalls(c.x + c.vx * dt, c.y + c.vy * dt, PLAYER_RADIUS, walls);
      c.x = resolved.x;
      c.y = resolved.y;
      c.inBush = isPointInBush(c.x, c.y, bushes);

      this.autoPickupPass(c);

      if (c.input.firing && !c.healingKind) {
        this.tryFireWeapon(c, moving || isDashing);
      }

      if (isOutsideSafeZone(c.x, c.y, this.zone)) {
        const zoneDmg = this.zone.damagePerSec * dt;
        c.hp -= zoneDmg;
        if (c.hp <= 0) {
          this.eliminateCombatant(c, null, 'Stormfront', true);
        }
      }
    }
  }

  private updateBotAI(bot: ServerCombatant, dt: number): void {
    const walls = this.mapDef.walls;
    bot.botRetargetTimer -= dt;
    bot.botStrafeTimer -= dt;
    if (bot.botStrafeTimer <= 0) {
      bot.botStrafeSign *= -1;
      bot.botStrafeTimer = 1.1 + Math.random() * 1.4;
    }

    if (bot.hp < 55 && bot.medkits > 0 && !bot.healingKind) {
      if (bot.kit === 'smoke' && bot.kitCooldown <= 0) {
        this.triggerTacticalKit(bot);
      }
      bot.healingKind = 'medkit';
      bot.healDuration = MEDKIT_DURATION;
      bot.healTimer = MEDKIT_DURATION;
      bot.input.firing = false;
      bot.input.sprinting = false;
    }

    let target: ServerCombatant | null = null;
    let bestTargetDist = 660;
    for (const other of this.combatants.values()) {
      if (!other.alive || other.id === bot.id) continue;
      if (other.spawnGraceTimer > 0) continue;
      const spotRange = other.inBush && other.stance === 'crouch' ? 190 : 640;
      const dist = Math.hypot(other.x - bot.x, other.y - bot.y);
      if (dist < Math.min(bestTargetDist, spotRange)) {
        if (
          hasLineOfSight(bot.x, bot.y, other.x, other.y, walls) &&
          !isLineBlockedBySmoke(bot.x, bot.y, other.x, other.y, this.smokes)
        ) {
          bestTargetDist = dist;
          target = other;
        }
      }
    }

    const distToZoneCenter = Math.hypot(bot.x - this.zone.nextX, bot.y - this.zone.nextY);
    const mustRotateZone = distToZoneCenter > Math.max(90, this.zone.nextRadius * 0.88);

    // Contest landed supply pods if nearby
    let podTarget: SupplyPodSnapshot | null = null;
    for (const pod of this.supplyPods) {
      if (pod.status === 'landed' && Math.hypot(pod.x - bot.x, pod.y - bot.y) < 520) {
        podTarget = pod;
        if (Math.hypot(pod.x - bot.x, pod.y - bot.y) < 56) {
          this.openSupplyPod(bot, pod);
          podTarget = null;
        }
        break;
      }
    }

    let lootTarget: LootItem | null = null;
    if (!bot.slots[0]) {
      let bestLootDist = 360;
      for (let i = 0; i < this.loot.length; i++) {
        const item = this.loot[i];
        if (item.kind === 'weapon' || item.kind === 'vest' || item.kind === 'helmet') {
          const d = Math.hypot(item.x - bot.x, item.y - bot.y);
          if (d < bestLootDist) {
            bestLootDist = d;
            lootTarget = item;
          }
        }
      }
      if (lootTarget && bestLootDist < 54) {
        const idx = this.loot.findIndex((l) => l.id === lootTarget!.id);
        if (idx >= 0) this.pickupLoot(bot, idx);
        lootTarget = null;
      }
    }

    if (bot.slots[0] && bot.activeSlot === 2 && bot.slots[0].ammo > 0) {
      bot.activeSlot = 0;
    }

    if (target) {
      const dx = target.x - bot.x;
      const dy = target.y - bot.y;
      const dist = Math.hypot(dx, dy) || 1;
      const aimAngle = Math.atan2(dy, dx);
      bot.angle = aimAngle + Math.sin(this.elapsedSec * 3.1 + bot.x * 0.01) * 0.09;
      bot.input.aimAngle = bot.angle;

      // Occasional smart bot tactical kit usage during skirmishes
      if (bot.kitCooldown <= 0 && !bot.healingKind) {
        if ((bot.kit === 'aegis' && bot.hp < 82) || (bot.kit === 'dash' && dist < 240)) {
          this.triggerTacticalKit(bot);
        }
      }

      const perpX = (-dy / dist) * bot.botStrafeSign;
      const perpY = (dx / dist) * bot.botStrafeSign;
      const desiredRange = bot.slots[bot.activeSlot]?.weaponId === 's12k' ? 160 : 320;
      const radial = dist > desiredRange + 60 ? 0.55 : dist < desiredRange - 80 ? -0.45 : 0.05;

      const mx = (dx / dist) * radial + perpX * 0.78;
      const my = (dy / dist) * radial + perpY * 0.78;
      const mLen = Math.hypot(mx, my) || 1;
      bot.input.moveX = mx / mLen;
      bot.input.moveY = my / mLen;
      bot.input.sprinting = false;
      bot.input.crouching = dist > 420;
      bot.input.ads = dist > 260;

      bot.botBurstTimer -= dt;
      if (bot.botBurstTimer <= 0) {
        bot.botBurstTimer = 0.55 + Math.random() * 0.65;
        bot.botPauseTimer = 0.35 + Math.random() * 0.4;
      }
      if (bot.botPauseTimer > 0) {
        bot.botPauseTimer -= dt;
        bot.input.firing = false;
      } else {
        bot.input.firing = !bot.healingKind;
      }
      return;
    }

    bot.input.firing = false;
    bot.input.ads = false;
    bot.input.crouching = false;

    if (podTarget && !mustRotateZone) {
      bot.botGoalX = podTarget.x;
      bot.botGoalY = podTarget.y;
    } else if (lootTarget && !mustRotateZone) {
      bot.botGoalX = lootTarget.x;
      bot.botGoalY = lootTarget.y;
    } else if (mustRotateZone || bot.botRetargetTimer <= 0) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * Math.max(80, this.zone.nextRadius * 0.72);
      bot.botGoalX = clamp(this.zone.nextX + Math.cos(a) * r, MAP_MARGIN + 80, MAP_SIZE - MAP_MARGIN - 80);
      bot.botGoalY = clamp(this.zone.nextY + Math.sin(a) * r, MAP_MARGIN + 80, MAP_SIZE - MAP_MARGIN - 80);
      bot.botRetargetTimer = 3.2 + Math.random() * 2.8;
    }

    const gx = bot.botGoalX - bot.x;
    const gy = bot.botGoalY - bot.y;
    const gDist = Math.hypot(gx, gy);
    if (gDist > 36) {
      bot.input.moveX = gx / gDist;
      bot.input.moveY = gy / gDist;
      bot.angle = Math.atan2(gy, gx);
      bot.input.aimAngle = bot.angle;
      bot.input.sprinting = mustRotateZone && bot.stamina > 30;
    } else {
      bot.input.moveX = 0;
      bot.input.moveY = 0;
      bot.input.sprinting = false;
    }
  }

  private autoPickupPass(c: ServerCombatant): void {
    // Auto-crack landed supply pod if player walks directly onto it
    for (const pod of this.supplyPods) {
      if (pod.status === 'landed' && Math.hypot(pod.x - c.x, pod.y - c.y) <= 44) {
        this.openSupplyPod(c, pod);
      }
    }

    for (let i = this.loot.length - 1; i >= 0; i--) {
      const item = this.loot[i];
      if (Math.hypot(item.x - c.x, item.y - c.y) > 40) continue;
      if (
        item.kind === 'ammo' ||
        item.kind === 'medkit' ||
        item.kind === 'boost' ||
        item.kind === 'grenade'
      ) {
        this.pickupLoot(c, i);
      } else if (item.kind === 'helmet' && (item.level ?? 0) > c.helmetLevel) {
        this.pickupLoot(c, i);
      } else if (item.kind === 'vest' && (item.level ?? 0) > c.vestLevel) {
        this.pickupLoot(c, i);
      } else if (item.kind === 'weapon' && (!c.slots[0] || !c.slots[1])) {
        this.pickupLoot(c, i);
      }
    }
  }

  private pickupLoot(c: ServerCombatant, index: number): void {
    const item = this.loot[index];
    if (!item) return;

    let consumed = false;
    if (item.kind === 'ammo' && item.caliber) {
      c.ammo[item.caliber] += item.amount ?? AMMO_BOX_AMOUNT[item.caliber];
      consumed = true;
    } else if (item.kind === 'medkit') {
      if (c.medkits < 5) {
        c.medkits += 1;
        consumed = true;
      }
    } else if (item.kind === 'boost') {
      if (c.boosts < 6) {
        c.boosts += 1;
        consumed = true;
      }
    } else if (item.kind === 'grenade') {
      if (c.grenades < 5) {
        c.grenades += item.amount ?? 1;
        consumed = true;
      }
    } else if (item.kind === 'helmet' && item.level) {
      if (
        item.level > c.helmetLevel ||
        (item.level === c.helmetLevel && c.helmetDurability < ARMOR_MAX_DURABILITY[item.level] * 0.7)
      ) {
        c.helmetLevel = item.level;
        c.helmetDurability = ARMOR_MAX_DURABILITY[item.level];
        consumed = true;
      }
    } else if (item.kind === 'vest' && item.level) {
      if (
        item.level > c.vestLevel ||
        (item.level === c.vestLevel && c.vestDurability < ARMOR_MAX_DURABILITY[item.level] * 0.7)
      ) {
        c.vestLevel = item.level;
        c.vestDurability = ARMOR_MAX_DURABILITY[item.level];
        consumed = true;
      }
    } else if (item.kind === 'weapon' && item.weaponId) {
      const spec = WEAPONS[item.weaponId];
      let targetSlot = !c.slots[0] ? 0 : !c.slots[1] ? 1 : c.activeSlot === 2 ? 0 : c.activeSlot;
      if (spec.category === 'sidearm') targetSlot = 2;

      const previous = c.slots[targetSlot];
      c.slots[targetSlot] = { weaponId: item.weaponId, ammo: spec.magSize };
      c.ammo[spec.caliber] += AMMO_BOX_AMOUNT[spec.caliber];
      if (c.activeSlot === 2 && targetSlot < 2) {
        c.activeSlot = targetSlot;
      }
      c.reloading = false;
      consumed = true;

      if (previous && previous.weaponId !== 'p1911') {
        this.addLootItem({
          kind: 'weapon',
          x: c.x + (Math.random() - 0.5) * 26,
          y: c.y + (Math.random() - 0.5) * 26,
          weaponId: previous.weaponId,
          label: WEAPONS[previous.weaponId].name,
        });
      }
    }

    if (consumed) {
      this.loot.splice(index, 1);
      if (c.send) {
        c.send({ type: 'event', event: { kind: 'pickup', playerId: c.id, label: item.label } });
      }
    }
  }

  private tryStartReload(c: ServerCombatant): void {
    if (c.reloading || c.healingKind) return;
    const slot = c.slots[c.activeSlot];
    if (!slot) return;
    const spec = WEAPONS[slot.weaponId];
    if (slot.ammo >= spec.magSize) return;
    if (c.ammo[spec.caliber] <= 0) return;

    c.reloading = true;
    c.reloadDuration = spec.reloadTime;
    c.reloadTimer = spec.reloadTime;
  }

  private completeReload(c: ServerCombatant): void {
    c.reloading = false;
    c.reloadTimer = 0;
    const slot = c.slots[c.activeSlot];
    if (!slot) return;
    const spec = WEAPONS[slot.weaponId];
    const needed = spec.magSize - slot.ammo;
    const take = Math.min(needed, c.ammo[spec.caliber]);
    slot.ammo += take;
    c.ammo[spec.caliber] -= take;
  }

  private tryFireWeapon(c: ServerCombatant, moving: boolean): void {
    if (c.reloading || c.fireCooldown > 0) return;
    const slot = c.slots[c.activeSlot];
    if (!slot) return;
    const spec = WEAPONS[slot.weaponId];
    if (slot.ammo <= 0) {
      this.tryStartReload(c);
      return;
    }

    slot.ammo -= 1;
    c.spawnGraceTimer = 0;
    const aegisFireMult = c.kit === 'aegis' && c.kitActiveTimer > 0 ? 0.82 : 1;
    c.fireCooldown = spec.fireInterval * aegisFireMult;
    c.muzzleFlash = 0.065;

    const spread = computeWeaponSpread(slot.weaponId, c.stance, c.ads, moving);
    const muzzleX = c.x + Math.cos(c.angle) * 26;
    const muzzleY = c.y + Math.sin(c.angle) * 26;

    for (let i = 0; i < spec.pellets; i++) {
      const a = c.angle + (Math.random() - 0.5) * spread;
      c.shotsFired += 1;
      this.projectiles.push({
        id: this.nextId++,
        ownerId: c.id,
        weaponId: slot.weaponId,
        x: muzzleX,
        y: muzzleY,
        prevX: c.x,
        prevY: c.y,
        vx: Math.cos(a) * spec.projectileSpeed,
        vy: Math.sin(a) * spec.projectileSpeed,
        damage: spec.damage,
        traveled: 0,
        maxRange: spec.maxRange,
        tracerLength: spec.tracerLength,
        color: spec.tracerColor,
      });
    }

    this.broadcastEvent({
      kind: 'shot',
      x: muzzleX,
      y: muzzleY,
      angle: c.angle,
      weaponId: slot.weaponId,
      ownerId: c.id,
    });

    if (slot.ammo <= 0) {
      this.tryStartReload(c);
    }
  }

  private updateProjectiles(dt: number): void {
    const walls = this.mapDef.walls;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.prevX = p.x;
      p.prevY = p.y;
      const stepX = p.vx * dt;
      const stepY = p.vy * dt;
      p.x += stepX;
      p.y += stepY;
      p.traveled += Math.hypot(stepX, stepY);

      let remove =
        p.traveled >= p.maxRange ||
        p.x < MAP_MARGIN ||
        p.x > MAP_SIZE - MAP_MARGIN ||
        p.y < MAP_MARGIN ||
        p.y > MAP_SIZE - MAP_MARGIN;

      if (!remove) {
        for (let w = 0; w < walls.length; w++) {
          const wall = walls[w];
          if (wall.blocksBullets && segmentIntersectsRect(p.prevX, p.prevY, p.x, p.y, wall)) {
            remove = true;
            break;
          }
        }
      }

      if (!remove) {
        for (const target of this.combatants.values()) {
          if (!target.alive || target.id === p.ownerId) continue;
          if (segmentIntersectsCircle(p.prevX, p.prevY, p.x, p.y, target.x, target.y, PLAYER_RADIUS + 3)) {
            const attacker = this.combatants.get(p.ownerId) || null;
            if (attacker) attacker.shotsHit += 1;

            const isHeadshot = p.weaponId === 'kar98k' ? Math.random() < 0.34 : Math.random() < 0.16;
            const dashMitigation = target.kit === 'dash' && target.kitActiveTimer > 0 ? 0.65 : 1;
            const res = applyArmoredBulletDamage({
              rawDamage: p.damage * dashMitigation,
              helmetLevel: target.helmetLevel,
              helmetDurability: target.helmetDurability,
              vestLevel: target.vestLevel,
              vestDurability: target.vestDurability,
              isHeadshot,
            });

            target.helmetLevel = res.helmetLevel;
            target.helmetDurability = res.helmetDurability;
            target.vestLevel = res.vestLevel;
            target.vestDurability = res.vestDurability;
            target.hp = Math.max(0, target.hp - res.hpDamage);
            target.hitFlash = 0.08;

            if (attacker) {
              attacker.damageDealt += res.hpDamage;
            }

            this.broadcastEvent({
              kind: 'hit',
              x: p.x,
              y: p.y,
              targetId: target.id,
              attackerId: p.ownerId,
              damage: res.hpDamage,
              armored: res.armored,
            });

            if (target.send && attacker) {
              target.send({
                type: 'event',
                event: { kind: 'hurt', fromX: attacker.x, fromY: attacker.y, damage: res.hpDamage },
              });
            }

            if (target.hp <= 0) {
              this.eliminateCombatant(target, attacker, WEAPONS[p.weaponId].name, false);
            }
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateGrenades(dt: number): void {
    const walls = this.mapDef.walls;
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuseLeft -= dt;

      const nx = g.x + g.vx * dt;
      const ny = g.y + g.vy * dt;
      let hitWall = false;
      for (const wall of walls) {
        if (wall.lowCover && g.z > 8) continue;
        if (segmentIntersectsRect(g.x, g.y, nx, ny, wall)) {
          hitWall = true;
          g.vx *= -0.45;
          g.vy *= -0.45;
          break;
        }
      }
      if (!hitWall) {
        g.x = clamp(nx, MAP_MARGIN + 10, MAP_SIZE - MAP_MARGIN - 10);
        g.y = clamp(ny, MAP_MARGIN + 10, MAP_SIZE - MAP_MARGIN - 10);
      }

      g.vx *= Math.max(0, 1 - 2.6 * dt);
      g.vy *= Math.max(0, 1 - 2.6 * dt);
      g.vz -= 520 * dt;
      g.z += g.vz * dt;
      if (g.z <= 0) {
        g.z = 0;
        if (Math.abs(g.vz) > 40) {
          g.vz = -g.vz * 0.45;
        } else {
          g.vz = 0;
        }
      }

      if (g.fuseLeft <= 0) {
        this.detonateGrenade(g);
        this.grenades.splice(i, 1);
      }
    }
  }

  private detonateGrenade(g: ServerGrenade): void {
    const owner = this.combatants.get(g.ownerId) || null;
    this.broadcastEvent({
      kind: 'explosion',
      x: g.x,
      y: g.y,
      radius: GRENADE_BLAST_RADIUS,
    });

    for (const target of this.combatants.values()) {
      if (!target.alive) continue;
      const dist = Math.hypot(target.x - g.x, target.y - g.y);
      const rawDmg = computeGrenadeDamage(dist, GRENADE_BLAST_RADIUS, GRENADE_MAX_DAMAGE);
      if (rawDmg <= 0) continue;

      const res = applyArmoredBulletDamage({
        rawDamage: rawDmg,
        helmetLevel: target.helmetLevel,
        helmetDurability: target.helmetDurability,
        vestLevel: target.vestLevel,
        vestDurability: target.vestDurability,
        isHeadshot: false,
      });
      target.vestLevel = res.vestLevel;
      target.vestDurability = res.vestDurability;
      target.hp = Math.max(0, target.hp - res.hpDamage);
      target.hitFlash = 0.12;
      if (owner && owner.id !== target.id) {
        owner.damageDealt += res.hpDamage;
      }
      if (target.send) {
        target.send({
          type: 'event',
          event: { kind: 'hurt', fromX: g.x, fromY: g.y, damage: res.hpDamage },
        });
      }
      if (target.hp <= 0) {
        this.eliminateCombatant(target, owner, 'Shock Frag', false);
      }
    }
  }

  private refreshHvtLeader(): void {
    let leader: ServerCombatant | null = null;
    for (const c of this.combatants.values()) {
      c.isHvt = false;
      if (!c.alive || c.kills < 2) continue;
      if (!leader || c.kills > leader.kills) {
        leader = c;
      }
    }
    if (leader) {
      leader.isHvt = true;
    }
  }

  private eliminateCombatant(
    victim: ServerCombatant,
    killer: ServerCombatant | null,
    weaponLabel: string,
    isZone: boolean,
  ): void {
    if (!victim.alive) return;
    const wasHvt = victim.isHvt;
    const placement = this.getAliveCount();
    victim.alive = false;
    victim.isHvt = false;
    victim.hp = 0;
    victim.healingKind = null;
    victim.reloading = false;

    if (killer && killer.id !== victim.id) {
      killer.kills += 1;
      killer.bountyTier = computeBountyTier(killer.kills);
      // Momentum Surge reward on elimination
      killer.boost = Math.min(100, killer.boost + (wasHvt ? 35 : 16));
      killer.stamina = Math.min(100, killer.stamina + 35);
      killer.kitCooldown = wasHvt ? 0 : Math.max(0, killer.kitCooldown - 3.0);

      if (wasHvt) {
        if (killer.vestLevel > 0) {
          killer.vestDurability = Math.min(ARMOR_MAX_DURABILITY[killer.vestLevel], killer.vestDurability + 45);
        }
        this.broadcastEvent({
          kind: 'bounty',
          killerId: killer.id,
          label: `HVT BOUNTY CLAIMED`,
        });
      }
    }

    this.refreshHvtLeader();

    const formattedVictim = formatOperatorName(victim.name, victim.clanTag);
    const formattedKiller = isZone
      ? 'Stormfront'
      : killer
        ? formatOperatorName(killer.name, killer.clanTag)
        : 'Unknown';

    this.killFeed.unshift({
      id: this.nextId++,
      killerName: formattedKiller,
      victimName: formattedVictim,
      weaponLabel,
      isZone,
      isHvtBounty: wasHvt,
      isSelfInvolved: !victim.isBot || Boolean(killer && !killer.isBot),
      timestamp: Date.now(),
    });
    if (this.killFeed.length > 5) {
      this.killFeed.length = 5;
    }

    this.dropDeathLoot(victim);

    if (victim.send) {
      const summary: MatchSummary = {
        outcome: 'gameover',
        placement,
        totalPlayers: this.totalPlayers,
        kills: victim.kills,
        damageDealt: Math.round(victim.damageDealt),
        survivalTimeSec: Math.max(1, Math.round(this.elapsedSec - victim.joinedAtSec)),
        accuracy: computeAccuracyPct(victim.shotsFired, victim.shotsHit),
        roomCode: this.code,
        mapId: this.mapId,
        callsign: formattedVictim,
        killerName: isZone ? 'Stormfront' : killer ? formattedKiller : null,
        weaponUsed: weaponLabel,
      };
      victim.send({ type: 'matchOver', summary });
    }
  }

  private dropDeathLoot(c: ServerCombatant): void {
    const primary = c.slots[0] || c.slots[1];
    if (primary) {
      this.addLootItem({
        kind: 'weapon',
        x: c.x - 14,
        y: c.y,
        weaponId: primary.weaponId,
        label: WEAPONS[primary.weaponId].name,
        fromCrate: true,
      });
      const cal = WEAPONS[primary.weaponId].caliber;
      this.addLootItem({
        kind: 'ammo',
        x: c.x + 14,
        y: c.y + 8,
        caliber: cal,
        amount: AMMO_BOX_AMOUNT[cal],
        label: `${AMMO_BOX_AMOUNT[cal]}× ${WEAPONS[primary.weaponId].caliberLabel}`,
        fromCrate: true,
      });
    }
    this.addLootItem({
      kind: 'medkit',
      x: c.x,
      y: c.y - 14,
      label: 'Trauma Kit',
      fromCrate: true,
    });
  }

  private checkVictory(): void {
    const alive: ServerCombatant[] = [];
    for (const c of this.combatants.values()) {
      if (c.alive) alive.push(c);
    }
    if (alive.length <= 1) {
      this.finished = true;
      const winner = alive[0];
      if (winner && winner.send) {
        const summary: MatchSummary = {
          outcome: 'victory',
          placement: 1,
          totalPlayers: this.totalPlayers,
          kills: winner.kills,
          damageDealt: Math.round(winner.damageDealt),
          survivalTimeSec: Math.max(1, Math.round(this.elapsedSec - winner.joinedAtSec)),
          accuracy: computeAccuracyPct(winner.shotsFired, winner.shotsHit),
          roomCode: this.code,
          mapId: this.mapId,
          callsign: formatOperatorName(winner.name, winner.clanTag),
          killerName: null,
          weaponUsed: null,
        };
        winner.send({ type: 'matchOver', summary });
      }
    }
  }

  private broadcastEvent(event: Extract<ServerMessage, { type: 'event' }>['event']): void {
    const msg: ServerMessage = { type: 'event', event };
    for (const c of this.combatants.values()) {
      if (!c.isBot && c.send) {
        c.send(msg);
      }
    }
  }

  private broadcastState(): void {
    const humanPlayers = this.getHumanCount();
    if (humanPlayers === 0) return;

    const aliveCount = this.getAliveCount();
    const players: CombatantSnapshot[] = [];
    for (const c of this.combatants.values()) {
      if (!c.alive) continue;
      players.push({
        id: c.id,
        name: c.name,
        clanTag: c.clanTag,
        skin: c.skin,
        kit: c.kit,
        nameColor: c.nameColor,
        emblem: c.emblem,
        isBot: c.isBot,
        x: Math.round(c.x * 10) / 10,
        y: Math.round(c.y * 10) / 10,
        vx: Math.round(c.vx),
        vy: Math.round(c.vy),
        angle: Math.round(c.angle * 1000) / 1000,
        hp: Math.round(c.hp),
        maxHp: c.maxHp,
        boost: Math.round(c.boost),
        helmetLevel: c.helmetLevel,
        helmetDurability: Math.round(c.helmetDurability),
        vestLevel: c.vestLevel,
        vestDurability: Math.round(c.vestDurability),
        alive: c.alive,
        stance: c.stance,
        ads: c.ads,
        activeSlot: c.activeSlot,
        slots: [
          c.slots[0] ? { ...c.slots[0] } : null,
          c.slots[1] ? { ...c.slots[1] } : null,
          c.slots[2] ? { ...c.slots[2] } : null,
        ],
        reloading: c.reloading,
        reloadProgress: c.reloading ? clamp(1 - c.reloadTimer / c.reloadDuration, 0, 1) : 1,
        healingKind: c.healingKind,
        healProgress: c.healingKind ? clamp(1 - c.healTimer / c.healDuration, 0, 1) : 0,
        kills: c.kills,
        bountyTier: c.bountyTier,
        isHvt: c.isHvt,
        kitCooldown: Math.round(c.kitCooldown * 10) / 10,
        kitMaxCooldown: c.kitMaxCooldown,
        kitActiveTimer: Math.round(c.kitActiveTimer * 10) / 10,
        reconRevealed: c.reconRevealedTimer > 0,
        hitFlash: c.hitFlash,
        muzzleFlash: c.muzzleFlash,
        inBush: c.inBush,
      });
    }

    const projectiles: ProjectileSnapshot[] = this.projectiles.map((p) => ({
      id: p.id,
      ownerId: p.ownerId,
      weaponId: p.weaponId,
      x: Math.round(p.x),
      y: Math.round(p.y),
      vx: Math.round(p.vx),
      vy: Math.round(p.vy),
      tracerLength: p.tracerLength,
      color: p.color,
    }));

    const grenades: GrenadeSnapshot[] = this.grenades.map((g) => ({
      id: g.id,
      ownerId: g.ownerId,
      x: Math.round(g.x),
      y: Math.round(g.y),
      z: Math.round(g.z),
      fuseLeft: Math.round(g.fuseLeft * 100) / 100,
      maxFuse: g.maxFuse,
    }));

    const smokes: SmokeCloudSnapshot[] = this.smokes.map((s) => ({
      id: s.id,
      x: s.x,
      y: s.y,
      radius: s.radius,
      remaining: Math.round(s.remaining * 10) / 10,
      maxDuration: s.maxDuration,
    }));

    const supplyPods: SupplyPodSnapshot[] = this.supplyPods.map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      status: p.status,
      countdown: Math.round(p.countdown * 10) / 10,
      maxCountdown: p.maxCountdown,
    }));

    for (const c of this.combatants.values()) {
      if (c.isBot || !c.send) continue;
      const inventory: LocalPlayerInventory = {
        ammo: { ...c.ammo },
        medkits: c.medkits,
        boosts: c.boosts,
        grenades: c.grenades,
        stamina: Math.round(c.stamina),
      };
      const nearbyLoot = this.loot.filter(
        (l) => l.fromCrate || Math.hypot(l.x - c.x, l.y - c.y) < 1100,
      );
      c.send({
        type: 'state',
        tick: this.tickCount,
        roomCode: this.code,
        mapId: this.mapId,
        humanPlayers,
        aliveCount,
        totalPlayers: this.totalPlayers,
        players,
        inventory,
        loot: nearbyLoot,
        projectiles,
        grenades,
        smokes,
        supplyPods,
        zone: { ...this.zone },
        killFeed: this.killFeed,
        damageDealt: Math.round(c.damageDealt),
      });
    }
  }
}
