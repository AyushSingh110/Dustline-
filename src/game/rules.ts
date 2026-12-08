import {
  ARMOR_REDUCTION,
  DEFAULT_PROFILE,
  EMBLEMS,
  MAP_MARGIN,
  MAP_SIZE,
  MAPS,
  NAME_COLORS,
  OPERATOR_SKINS,
  TACTICAL_KITS,
  WEAPONS,
} from './config';
import type {
  BuildingZone,
  EmblemId,
  FoliageBush,
  MapId,
  NameColorId,
  OperatorSkinId,
  PlayerProfile,
  SafeZoneState,
  SmokeCloudSnapshot,
  Stance,
  TacticalKitId,
  WallRect,
  WeaponId,
} from './types';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function sanitizeCallsign(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_PROFILE.callsign;
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 16);
  return cleaned.length > 0 ? cleaned : DEFAULT_PROFILE.callsign;
}

export function sanitizeClanTag(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
}

export function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function sanitizeMapId(raw: unknown): MapId {
  if (typeof raw === 'string' && Object.prototype.hasOwnProperty.call(MAPS, raw)) {
    return raw as MapId;
  }
  return DEFAULT_PROFILE.mapId;
}

export function sanitizeSkinId(raw: unknown): OperatorSkinId {
  if (typeof raw === 'string' && Object.prototype.hasOwnProperty.call(OPERATOR_SKINS, raw)) {
    return raw as OperatorSkinId;
  }
  return DEFAULT_PROFILE.skin;
}

export function sanitizeKitId(raw: unknown): TacticalKitId {
  if (typeof raw === 'string' && Object.prototype.hasOwnProperty.call(TACTICAL_KITS, raw)) {
    return raw as TacticalKitId;
  }
  return DEFAULT_PROFILE.kit;
}

export function sanitizeNameColor(raw: unknown): NameColorId {
  if (typeof raw === 'string' && Object.prototype.hasOwnProperty.call(NAME_COLORS, raw)) {
    return raw as NameColorId;
  }
  return DEFAULT_PROFILE.nameColor;
}

export function sanitizeEmblemId(raw: unknown): EmblemId {
  if (typeof raw === 'string' && Object.prototype.hasOwnProperty.call(EMBLEMS, raw)) {
    return raw as EmblemId;
  }
  return DEFAULT_PROFILE.emblem;
}

export function sanitizeProfile(raw: Partial<PlayerProfile> | null | undefined): PlayerProfile {
  return {
    callsign: sanitizeCallsign(raw?.callsign),
    clanTag: sanitizeClanTag(raw?.clanTag),
    skin: sanitizeSkinId(raw?.skin),
    kit: sanitizeKitId(raw?.kit),
    nameColor: sanitizeNameColor(raw?.nameColor),
    emblem: sanitizeEmblemId(raw?.emblem),
    mapId: sanitizeMapId(raw?.mapId),
  };
}

export function formatOperatorName(name: string, clanTag?: string): string {
  const cleanName = sanitizeCallsign(name);
  const cleanTag = sanitizeClanTag(clanTag);
  return cleanTag ? `[${cleanTag}] ${cleanName}` : cleanName;
}

export function isValidWeaponId(raw: unknown): raw is WeaponId {
  return typeof raw === 'string' && Object.prototype.hasOwnProperty.call(WEAPONS, raw);
}

export function computeBountyTier(kills: number): number {
  if (kills >= 3) return 3;
  if (kills === 2) return 2;
  if (kills === 1) return 1;
  return 0;
}

export function getBountyLabel(tier: number, isHvt: boolean): string {
  if (isHvt) return 'APEX HVT';
  if (tier >= 3) return 'APEX';
  if (tier === 2) return 'BOUNTY';
  if (tier === 1) return 'HEAT';
  return '';
}

/**
 * Resolves a circle against map boundaries and solid rectangular walls.
 */
export function resolveCircleWalls(
  x: number,
  y: number,
  radius: number,
  walls: WallRect[],
  mapSize: number = MAP_SIZE,
  margin: number = MAP_MARGIN,
): { x: number; y: number; collided: boolean } {
  let nx = clamp(x, margin + radius, mapSize - margin - radius);
  let ny = clamp(y, margin + radius, mapSize - margin - radius);
  let collided = nx !== x || ny !== y;

  for (let i = 0; i < walls.length; i++) {
    const obs = walls[i];
    const closestX = clamp(nx, obs.x, obs.x + obs.w);
    const closestY = clamp(ny, obs.y, obs.y + obs.h);
    const dx = nx - closestX;
    const dy = ny - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < radius * radius) {
      collided = true;
      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        nx += (dx / dist) * push;
        ny += (dy / dist) * push;
      } else {
        const leftPen = nx - obs.x;
        const rightPen = obs.x + obs.w - nx;
        const topPen = ny - obs.y;
        const bottomPen = obs.y + obs.h - ny;
        const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
        if (minPen === leftPen) nx = obs.x - radius;
        else if (minPen === rightPen) nx = obs.x + obs.w + radius;
        else if (minPen === topPen) ny = obs.y - radius;
        else ny = obs.y + obs.h + radius;
      }
    }
  }

  nx = clamp(nx, margin + radius, mapSize - margin - radius);
  ny = clamp(ny, margin + radius, mapSize - margin - radius);
  return { x: nx, y: ny, collided };
}

export function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rect: WallRect,
): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - rect.x, rect.x + rect.w - x1, y1 - rect.y, rect.y + rect.h - y1];

  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-8) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}

export function hasLineOfSight(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  walls: WallRect[],
): boolean {
  for (let i = 0; i < walls.length; i++) {
    if (walls[i].blocksBullets && segmentIntersectsRect(ax, ay, bx, by, walls[i])) {
      return false;
    }
  }
  return true;
}

export function segmentIntersectsCircle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  r: number,
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    return Math.hypot(x1 - cx, y1 - cy) <= r;
  }
  const t = clamp(((cx - x1) * dx + (cy - y1) * dy) / lenSq, 0, 1);
  const closestX = x1 + t * dx;
  const closestY = y1 + t * dy;
  const ddx = closestX - cx;
  const ddy = closestY - cy;
  return ddx * ddx + ddy * ddy <= r * r;
}

export function isLineBlockedBySmoke(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  smokes: Pick<SmokeCloudSnapshot, 'x' | 'y' | 'radius'>[],
): boolean {
  for (let i = 0; i < smokes.length; i++) {
    const s = smokes[i];
    if (segmentIntersectsCircle(ax, ay, bx, by, s.x, s.y, s.radius * 0.85)) {
      return true;
    }
  }
  return false;
}

export function findBuildingContaining(
  x: number,
  y: number,
  buildings: BuildingZone[],
): BuildingZone | null {
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      return b;
    }
  }
  return null;
}

export function isPointInBush(x: number, y: number, bushes: FoliageBush[]): boolean {
  for (let i = 0; i < bushes.length; i++) {
    const b = bushes[i];
    const dx = x - b.x;
    const dy = y - b.y;
    if (dx * dx + dy * dy <= b.radius * b.radius) {
      return true;
    }
  }
  return false;
}

/**
 * Computes realistic weapon spread (in radians) based on stance, ADS, and movement speed.
 */
export function computeWeaponSpread(
  weaponId: WeaponId,
  stance: Stance,
  ads: boolean,
  moving: boolean,
): number {
  const spec = WEAPONS[weaponId];
  let spread = spec.baseSpreadRad;
  if (ads) spread *= spec.adsSpreadMult;
  if (stance === 'crouch') spread *= spec.crouchSpreadMult;
  if (stance === 'sprint') spread *= 1.55;
  if (moving) spread += spec.moveSpreadAdd * (ads ? 0.55 : 1);
  return spread;
}

/**
 * Applies Vest + Helmet ballistic armor mitigation and degrades durability cleanly.
 */
export function applyArmoredBulletDamage(params: {
  rawDamage: number;
  helmetLevel: number;
  helmetDurability: number;
  vestLevel: number;
  vestDurability: number;
  isHeadshot: boolean;
}): {
  hpDamage: number;
  helmetLevel: number;
  helmetDurability: number;
  vestLevel: number;
  vestDurability: number;
  armored: boolean;
} {
  let { helmetLevel, helmetDurability, vestLevel, vestDurability } = params;
  const baseDamage = params.isHeadshot ? params.rawDamage * 1.45 : params.rawDamage;

  if (params.isHeadshot && helmetLevel > 0 && helmetDurability > 0) {
    const reduction = ARMOR_REDUCTION[helmetLevel] ?? 0;
    const hpDamage = Math.max(1, Math.round(baseDamage * (1 - reduction)));
    const absorbed = Math.max(4, Math.round(baseDamage * reduction * 1.15));
    helmetDurability = Math.max(0, helmetDurability - absorbed);
    if (helmetDurability <= 0) helmetLevel = 0;
    return { hpDamage, helmetLevel, helmetDurability, vestLevel, vestDurability, armored: true };
  }

  if (!params.isHeadshot && vestLevel > 0 && vestDurability > 0) {
    const reduction = ARMOR_REDUCTION[vestLevel] ?? 0;
    const hpDamage = Math.max(1, Math.round(baseDamage * (1 - reduction)));
    const absorbed = Math.max(4, Math.round(baseDamage * reduction * 1.1));
    vestDurability = Math.max(0, vestDurability - absorbed);
    if (vestDurability <= 0) vestLevel = 0;
    return { hpDamage, helmetLevel, helmetDurability, vestLevel, vestDurability, armored: true };
  }

  return {
    hpDamage: Math.max(1, Math.round(baseDamage)),
    helmetLevel,
    helmetDurability,
    vestLevel,
    vestDurability,
    armored: false,
  };
}

export function isOutsideSafeZone(x: number, y: number, zone: SafeZoneState): boolean {
  const dist = Math.hypot(x - zone.currentX, y - zone.currentY);
  return dist > zone.currentRadius;
}

export function computeGrenadeDamage(
  distance: number,
  blastRadius: number,
  maxDamage: number,
): number {
  if (distance >= blastRadius) return 0;
  const falloff = 1 - distance / blastRadius;
  return Math.round(maxDamage * (0.25 + 0.75 * falloff));
}

export function computeAccuracyPct(shotsFired: number, shotsHit: number): number {
  if (shotsFired <= 0) return 0;
  return clamp(Math.round((shotsHit / shotsFired) * 100), 0, 100);
}

export function angleToCompassHeading(angleRad: number): number {
  const deg = (angleRad * 180) / Math.PI + 90;
  return ((Math.round(deg) % 360) + 360) % 360;
}
