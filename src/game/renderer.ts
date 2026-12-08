import {
  EMBLEMS,
  getMapDefinition,
  MAP_MARGIN,
  MAP_SIZE,
  NAME_COLORS,
  OPERATOR_SKINS,
  PLAYER_RADIUS,
} from './config';
import type { ParticleSystem } from './particles';
import { computeWeaponSpread, findBuildingContaining, formatOperatorName, isOutsideSafeZone } from './rules';
import type {
  CombatantSnapshot,
  EmblemId,
  GamePhase,
  GrenadeSnapshot,
  LootItem,
  MapDefinition,
  MapId,
  MinimapPing,
  NameColorId,
  OperatorSkinId,
  ProjectileSnapshot,
  ReconWaveEffect,
  SafeZoneState,
  SmokeCloudSnapshot,
  SupplyPodSnapshot,
  WeaponId,
} from './types';

export interface FloatingTag {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface BattleRenderState {
  phase: GamePhase;
  mapId: MapId;
  time: number;
  camX: number;
  camY: number;
  shakeX: number;
  shakeY: number;
  localPlayerId: string | null;
  players: CombatantSnapshot[];
  walkPhases: Map<string, number>;
  loot: LootItem[];
  projectiles: ProjectileSnapshot[];
  grenades: GrenadeSnapshot[];
  smokes: SmokeCloudSnapshot[];
  supplyPods: SupplyPodSnapshot[];
  reconWaves: ReconWaveEffect[];
  zone: SafeZoneState;
  particles: ParticleSystem;
  floatingTags: FloatingTag[];
  mouseWorldX: number;
  mouseWorldY: number;
  minimapPings: MinimapPing[];
  damageIndicatorAngle: number | null;
  damageIndicatorAlpha: number;
  recoilOffset: number;
}

export interface OperatorVisualSpec {
  skin: OperatorSkinId;
  helmetLevel: number;
  vestLevel: number;
  weaponId: WeaponId;
  stance: 'stand' | 'crouch' | 'sprint';
  walkPhase: number;
  recoil: number;
  hitFlash: number;
  muzzleFlash: number;
  isLocal: boolean;
  nameColor: NameColorId;
  emblem: EmblemId;
  name: string;
  clanTag: string;
  hp: number;
  maxHp: number;
  isBot: boolean;
}

/**
 * Shared hyper-detailed top-down tactical operator renderer used both in the
 * live battlefield and the interactive Lobby Operator Customizer preview.
 */
export function drawDetailedOperator(
  ctx: CanvasRenderingContext2D,
  spec: OperatorVisualSpec,
  options?: { showNameplate?: boolean; scale?: number; alpha?: number },
): void {
  const skinSpec = OPERATOR_SKINS[spec.skin] || OPERATOR_SKINS.ranger;
  const scale = options?.scale ?? 1;
  const alpha = options?.alpha ?? 1;
  const stanceScale = spec.stance === 'crouch' ? 0.88 : 1;
  const flash = spec.hitFlash > 0;
  const stride = Math.sin(spec.walkPhase) * (spec.stance === 'sprint' ? 6.5 : spec.stance === 'crouch' ? 2.5 : 4.5);

  ctx.save();
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  // Ground ambient contact shadow
  ctx.fillStyle = 'rgba(14, 16, 14, 0.42)';
  ctx.beginPath();
  ctx.ellipse(
    4,
    7,
    (PLAYER_RADIUS + 2) * stanceScale,
    (PLAYER_RADIUS * 0.9) * stanceScale,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  ctx.save();
  ctx.scale(stanceScale, stanceScale);

  // 1. Striding Tactical Combat Boots
  ctx.fillStyle = '#1B1C1A';
  ctx.strokeStyle = '#0D0E0D';
  ctx.lineWidth = 1.4;
  // Left boot
  ctx.beginPath();
  ctx.roundRect(-4 + stride, -12, 10, 5.5, 2.5);
  ctx.fill();
  ctx.stroke();
  // Right boot
  ctx.beginPath();
  ctx.roundRect(-4 - stride, 6.5, 10, 5.5, 2.5);
  ctx.fill();
  ctx.stroke();

  // 2. Tactical Rucksack / Field Backpack (behind torso)
  ctx.fillStyle = flash ? '#FFFFFF' : skinSpec.packColor;
  ctx.strokeStyle = '#131513';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-16.5, -10.5, 9.5, 21, 3.5);
  ctx.fill();
  ctx.stroke();
  // Pack top pouch + cinch straps
  ctx.fillStyle = flash ? '#F8FAFC' : skinSpec.gearColor;
  ctx.fillRect(-15.5, -7, 3.5, 14);
  ctx.strokeStyle = 'rgba(15, 17, 15, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-16, -4);
  ctx.lineTo(-7.5, -4);
  ctx.moveTo(-16, 4);
  ctx.lineTo(-7.5, 4);
  ctx.stroke();

  // 3. Broad Tactical Torso & Shoulder Fatigues
  ctx.fillStyle = flash ? '#FFFFFF' : skinSpec.uniformPrimary;
  ctx.strokeStyle = '#121412';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(-1.5, 0, 12.5, 18.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Camo shoulder accents or Ghillie leaf scrim
  if (!flash) {
    ctx.fillStyle = skinSpec.uniformSecondary;
    ctx.beginPath();
    ctx.ellipse(-2, -11.5, 7, 5, -0.3, 0, Math.PI * 2);
    ctx.ellipse(-2, 11.5, 7, 5, 0.3, 0, Math.PI * 2);
    ctx.fill();

    if (skinSpec.ghillieScrim) {
      ctx.fillStyle = '#537D41';
      for (let i = -14; i <= 14; i += 7) {
        ctx.beginPath();
        ctx.arc(-8 + (Math.abs(i) % 3), i, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 4. Ballistic Plate Carrier / Armor Vest (Lv 0-3)
  if (spec.vestLevel > 0) {
    const vestBase =
      spec.vestLevel === 3 ? '#1D2228' : spec.vestLevel === 2 ? '#3F4B3B' : '#6A6252';
    const vestTrim =
      spec.vestLevel === 3 ? '#D97706' : spec.vestLevel === 2 ? '#232B21' : '#3C362C';
    ctx.fillStyle = flash ? '#FFFFFF' : vestBase;
    ctx.strokeStyle = vestTrim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-8, -14.5, 13.5, 29, 3);
    ctx.fill();
    ctx.stroke();

    // MOLLE Magazine Pouches across front chest
    if (!flash) {
      ctx.fillStyle = spec.vestLevel === 3 ? '#323A44' : '#2C3028';
      ctx.fillRect(1, -10, 3.5, 5.5);
      ctx.fillRect(1, -2.5, 3.5, 5.5);
      ctx.fillRect(1, 5, 3.5, 5.5);
      if (spec.vestLevel === 3) {
        // Heavy shoulder pauldrons
        ctx.fillStyle = '#252B33';
        ctx.fillRect(-5, -17.5, 9, 4);
        ctx.fillRect(-5, 13.5, 9, 4);
      }
    }
  } else if (!flash) {
    // Standard tactical webbing harness
    ctx.strokeStyle = skinSpec.gearColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.lineTo(5, -6);
    ctx.moveTo(-6, 12);
    ctx.lineTo(5, 6);
    ctx.stroke();
  }

  // 5. Articulated Arms, Tactical Sleeves, Gloved Hands & Detailed Weapon
  ctx.save();
  ctx.translate(-spec.recoil, 0);

  const isPistol = spec.weaponId === 'p1911';
  // Left support arm reaching forward onto handguard / pistol support
  ctx.strokeStyle = '#121412';
  ctx.lineWidth = 7.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(isPistol ? 12 : 16, isPistol ? 2.5 : 3.5);
  ctx.stroke();

  ctx.strokeStyle = flash ? '#FFFFFF' : skinSpec.sleeveColor;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(isPistol ? 12 : 16, isPistol ? 2.5 : 3.5);
  ctx.stroke();

  // Right trigger arm
  ctx.strokeStyle = '#121412';
  ctx.lineWidth = 7.4;
  ctx.beginPath();
  ctx.moveTo(0, 13);
  ctx.lineTo(10, 7.5);
  ctx.stroke();

  ctx.strokeStyle = flash ? '#FFFFFF' : skinSpec.sleeveColor;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(0, 13);
  ctx.lineTo(10, 7.5);
  ctx.stroke();

  // Detailed Military Weapon Model
  if (spec.weaponId === 'p1911') {
    ctx.fillStyle = '#26292E';
    ctx.strokeStyle = '#101214';
    ctx.lineWidth = 1.2;
    ctx.fillRect(10, 3.8, 16, 4.4);
    ctx.strokeRect(10, 3.8, 16, 4.4);
    ctx.fillStyle = '#525860';
    ctx.fillRect(13, 4.7, 10, 2.2);
  } else if (spec.weaponId === 'm416') {
    // Stock
    ctx.fillStyle = '#2A2E33';
    ctx.fillRect(-1, 4.4, 9, 4.8);
    // Receiver & RIS quad-rail handguard
    ctx.fillStyle = '#1C1F23';
    ctx.fillRect(7, 4, 21, 5.6);
    ctx.fillStyle = '#4B525A';
    ctx.fillRect(14, 4.8, 11, 3.8);
    // Extended barrel & flash hider
    ctx.fillStyle = '#15181B';
    ctx.fillRect(28, 5.5, 7, 2.5);
    // Holographic Red Dot Optic
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(10, 3.1, 6, 3);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(12.5, 4.1, 1.5, 1.2);
  } else if (spec.weaponId === 'akm') {
    // Classic wood buttstock & foregrip
    ctx.fillStyle = '#7C4A28';
    ctx.fillRect(-1, 4.5, 10, 4.8);
    ctx.fillRect(15, 4.5, 9, 4.8);
    // Stamped steel receiver + barrel + slant compensator
    ctx.fillStyle = '#222529';
    ctx.fillRect(8, 4.2, 10, 5.4);
    ctx.fillRect(24, 5.5, 11, 2.8);
    // Curved banana magazine peeking slightly
    ctx.fillStyle = '#3B3026';
    ctx.fillRect(13, 8.8, 4.5, 3.2);
  } else if (spec.weaponId === 's12k') {
    // Tactical shotgun frame + box mag + vented barrel shroud
    ctx.fillStyle = '#23262A';
    ctx.fillRect(1, 3.8, 28, 6.8);
    ctx.fillStyle = '#5E5346';
    ctx.fillRect(11, 4.8, 10, 4.8);
    ctx.fillStyle = '#141618';
    ctx.fillRect(29, 5.2, 4, 4);
  } else {
    // Kar98k long walnut rifle + bolt handle + 4x glass optic
    ctx.fillStyle = '#7A4F2B';
    ctx.fillRect(-2, 4.8, 22, 4.6);
    ctx.fillStyle = '#191C20';
    ctx.fillRect(19, 5.6, 22, 3);
    // 4x Sniper Scope with blue-tinted lens glint
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(8, 2.8, 14, 3.4);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(20.5, 3.4, 2, 2.2);
  }

  // Tactical gloved hands holding weapon
  ctx.fillStyle = '#1D1F22';
  ctx.beginPath();
  ctx.arc(isPistol ? 12 : 16.5, isPistol ? 5.8 : 6.4, 3.1, 0, Math.PI * 2);
  ctx.arc(9.5, 7.6, 3.1, 0, Math.PI * 2);
  ctx.fill();

  // Realistic two-layer muzzle flash + subtle light spill
  if (spec.muzzleFlash > 0) {
    const tipX = spec.weaponId === 'kar98k' ? 42 : isPistol ? 27 : 36;
    const tipY = 6.7;
    const glow = ctx.createRadialGradient(tipX + 6, tipY, 2, tipX + 6, tipY, 34);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.52)');
    glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(tipX + 6, tipY, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FDBA74';
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + 18, tipY - 6);
    ctx.lineTo(tipX + 12, tipY);
    ctx.lineTo(tipX + 18, tipY + 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + 12, tipY - 3);
    ctx.lineTo(tipX + 9, tipY);
    ctx.lineTo(tipX + 12, tipY + 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 6. Operator Head, Headset / Balaclava & Tactical Helmets Lv.0–3
  const helmColor = flash
    ? '#FFFFFF'
    : spec.helmetLevel === 3
      ? '#1E242B'
      : spec.helmetLevel === 2
        ? '#45543E'
        : spec.helmetLevel === 1
          ? '#7B7361'
          : skinSpec.headBase;

  ctx.fillStyle = helmColor;
  ctx.strokeStyle = '#121412';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.arc(0, 0, 10.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    if (spec.helmetLevel === 3) {
      // Iconic Spetsnaz Lv.3 heavy steel visor + crown specular band
      ctx.fillStyle = '#333C47';
      ctx.beginPath();
      ctx.arc(-1, 0, 7.6, Math.PI * 0.6, Math.PI * 1.4);
      ctx.fill();
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(5.2, -5.8, 4.4, 11.6);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(6.8, -4.4, 1.8, 8.8);
    } else if (spec.helmetLevel === 2) {
      // Military PASGT helmet + camo scrim band & tinted goggles
      ctx.strokeStyle = '#252E22';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, -1.2, 1.2);
      ctx.stroke();
      ctx.fillStyle = '#1F2937';
      ctx.fillRect(4.8, -5.2, 3.6, 10.4);
    } else if (spec.helmetLevel === 1) {
      // Motorcycle helmet with racing stripe & open visor rim
      ctx.fillStyle = '#D6CFC0';
      ctx.fillRect(-9, -1.6, 14, 3.2);
      ctx.fillStyle = '#1C1E22';
      ctx.fillRect(5.2, -5, 3.4, 10);
    } else {
      // Unarmored skin head: tactical headset earcups + cap/balaclava + eyewear
      ctx.fillStyle = skinSpec.headDetail;
      ctx.beginPath();
      ctx.arc(-1.5, 0, 8.8, Math.PI * 0.48, Math.PI * 1.52);
      ctx.fill();
      // Comms headset ear cups
      ctx.fillStyle = '#1A1D20';
      ctx.fillRect(-3.5, -11.5, 5.5, 2.8);
      ctx.fillRect(-3.5, 8.7, 5.5, 2.8);
      // Tactical eyewear / visor strip
      ctx.fillStyle = spec.isLocal ? skinSpec.visorAccent : '#1E242B';
      ctx.fillRect(4.6, -4.8, 3.6, 9.6);
    }
  }

  ctx.restore();
  ctx.restore();

  // Optional world-space nameplate with [TAG], emblem glyph, chosen color, and HP bar
  if (options?.showNameplate && alpha > 0.5) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const emblemGlyph = EMBLEMS[spec.emblem]?.glyph ?? '⌖';
    const accentHex = NAME_COLORS[spec.nameColor]?.hex ?? '#FBBF24';
    const displayLabel = `${emblemGlyph} ${formatOperatorName(spec.name, spec.clanTag)}`;

    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(displayLabel).width + 14;
    ctx.fillStyle = 'rgba(14, 15, 13, 0.84)';
    ctx.fillRect(-tw / 2, -37, tw, 16);
    ctx.strokeStyle = spec.isBot ? 'rgba(255,255,255,0.14)' : accentHex;
    ctx.lineWidth = 1;
    ctx.strokeRect(-tw / 2, -37, tw, 16);

    ctx.fillStyle = spec.isBot ? '#E5DFD2' : accentHex;
    ctx.fillText(displayLabel, 0, -25.5);

    if (spec.hp < spec.maxHp) {
      ctx.fillStyle = 'rgba(14, 15, 13, 0.84)';
      ctx.fillRect(-19, -19, 38, 4.5);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-19, -19, 38 * Math.max(0, spec.hp / spec.maxHp), 4.5);
    }
    ctx.restore();
  }
}

export class BattleRoyaleRenderer {
  private terrainCache: HTMLCanvasElement | null = null;
  private terrainCacheId: MapId | null = null;
  private vignetteCache: HTMLCanvasElement | null = null;
  private vigW = 0;
  private vigH = 0;

  private ensureVignetteCache(viewW: number, viewH: number): HTMLCanvasElement {
    if (this.vignetteCache && this.vigW === viewW && this.vigH === viewH) {
      return this.vignetteCache;
    }
    const c = document.createElement('canvas');
    c.width = viewW;
    c.height = viewH;
    const ctx = c.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(
        viewW / 2,
        viewH / 2,
        Math.min(viewW, viewH) * 0.36,
        viewW / 2,
        viewH / 2,
        Math.max(viewW, viewH) * 0.76,
      );
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(10,12,11,0.38)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, viewW, viewH);
    }
    this.vignetteCache = c;
    this.vigW = viewW;
    this.vigH = viewH;
    return c;
  }

  private ensureTerrainCache(mapDef: MapDefinition): HTMLCanvasElement {
    if (this.terrainCache && this.terrainCacheId === mapDef.id) {
      return this.terrainCache;
    }

    const c = this.terrainCache ?? document.createElement('canvas');
    if (c.width !== MAP_SIZE || c.height !== MAP_SIZE) {
      c.width = MAP_SIZE;
      c.height = MAP_SIZE;
    }
    const ctx = c.getContext('2d');
    if (!ctx) return c;

    const theme = mapDef.theme;

    // 1. Base ground surface
    ctx.fillStyle = theme.groundBase;
    ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);

    let seed = mapDef.seed;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // 2. Organic geological elevation patches, soil tone bands & wind ripples
    for (let i = 0; i < 130; i++) {
      const x = rand() * MAP_SIZE;
      const y = rand() * MAP_SIZE;
      const rx = 110 + rand() * 310;
      const ry = 70 + rand() * 220;
      const rot = (rand() - 0.5) * Math.PI;
      const roll = rand();
      ctx.fillStyle =
        roll < 0.36
          ? theme.patchColors[0]
          : roll < 0.72
            ? theme.patchColors[1]
            : theme.patchColors[2];
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine pebbles, grass blades, snow drifts, or desert grit
    for (let i = 0; i < 1100; i++) {
      const x = MAP_MARGIN + rand() * (MAP_SIZE - MAP_MARGIN * 2);
      const y = MAP_MARGIN + rand() * (MAP_SIZE - MAP_MARGIN * 2);
      const r = 1.2 + rand() * 3.4;
      ctx.fillStyle = rand() > 0.5 ? theme.pebbleDark : theme.pebbleLight;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Special terrain aprons (water rivers, frozen cracked ice lake, salt flats, airfield tarmac, bridges)
    for (const apron of mapDef.aprons) {
      if (apron.style === 'water') {
        // Muddy riverbanks
        ctx.fillStyle = 'rgba(72, 62, 44, 0.72)';
        ctx.fillRect(apron.x, apron.y - 16, apron.w, apron.h + 32);
        // Deep jade water gradient
        const wg = ctx.createLinearGradient(0, apron.y, 0, apron.y + apron.h);
        wg.addColorStop(0, '#225954');
        wg.addColorStop(0.5, apron.color);
        wg.addColorStop(1, '#1E4F4A');
        ctx.fillStyle = wg;
        ctx.fillRect(apron.x, apron.y, apron.w, apron.h);
        // Subtle water current streaks
        ctx.strokeStyle = 'rgba(186, 230, 224, 0.22)';
        ctx.lineWidth = 2;
        for (let wx = apron.x + 30; wx < apron.x + apron.w - 60; wx += 95) {
          const wy = apron.y + 20 + ((wx * 13) % Math.max(20, apron.h - 40));
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + 46, wy);
          ctx.stroke();
        }
      } else if (apron.style === 'ice') {
        // Frozen alpine lake with snow shoreline & glacial cracks
        ctx.save();
        ctx.fillStyle = 'rgba(166, 188, 204, 0.55)';
        ctx.beginPath();
        ctx.roundRect(apron.x - 16, apron.y - 16, apron.w + 32, apron.h + 32, 95);
        ctx.fill();

        const ig = ctx.createRadialGradient(
          apron.x + apron.w * 0.45,
          apron.y + apron.h * 0.45,
          40,
          apron.x + apron.w * 0.5,
          apron.y + apron.h * 0.5,
          apron.w * 0.65,
        );
        ig.addColorStop(0, '#A7C7DB');
        ig.addColorStop(1, '#789CB5');
        ctx.fillStyle = ig;
        ctx.beginPath();
        ctx.roundRect(apron.x, apron.y, apron.w, apron.h, 80);
        ctx.fill();

        // Crisp ice fracture lines
        ctx.strokeStyle = 'rgba(235, 246, 255, 0.52)';
        ctx.lineWidth = 2;
        for (let k = 0; k < 14; k++) {
          const sx = apron.x + 80 + rand() * (apron.w - 160);
          const sy = apron.y + 80 + rand() * (apron.h - 160);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + (rand() - 0.5) * 180, sy + (rand() - 0.5) * 180);
          ctx.stroke();
        }
        ctx.restore();
      } else if (apron.style === 'saltflat') {
        ctx.fillStyle = apron.color;
        ctx.beginPath();
        ctx.roundRect(apron.x, apron.y, apron.w, apron.h, 64);
        ctx.fill();
        ctx.strokeStyle = 'rgba(136, 102, 68, 0.28)';
        ctx.lineWidth = 1.5;
        for (let gx = apron.x + 40; gx < apron.x + apron.w - 40; gx += 58) {
          ctx.beginPath();
          ctx.moveTo(gx, apron.y + 24);
          ctx.lineTo(gx + 14, apron.y + apron.h - 24);
          ctx.stroke();
        }
      } else if (apron.style === 'airfield') {
        ctx.fillStyle = apron.color;
        ctx.fillRect(apron.x, apron.y, apron.w, apron.h);
        ctx.strokeStyle = 'rgba(226, 224, 214, 0.36)';
        ctx.lineWidth = 5;
        ctx.strokeRect(apron.x + 20, apron.y + 20, apron.w - 40, apron.h - 40);
        ctx.fillStyle = 'rgba(224, 184, 78, 0.42)';
        for (let x = apron.x + 90; x <= apron.x + apron.w - 120; x += 120) {
          ctx.fillRect(x, apron.y + apron.h - 95, 58, 14);
        }
      } else if (apron.style === 'concrete' || apron.style === 'courtyard') {
        ctx.fillStyle = apron.color;
        ctx.fillRect(apron.x, apron.y, apron.w, apron.h);
        ctx.strokeStyle = 'rgba(38, 36, 32, 0.26)';
        ctx.lineWidth = 2;
        for (let x = apron.x; x <= apron.x + apron.w; x += 65) {
          ctx.beginPath();
          ctx.moveTo(x, apron.y);
          ctx.lineTo(x, apron.y + apron.h);
          ctx.stroke();
        }
      }
    }

    // 4. Weathered Asphalt / Dirt Military Highways
    for (const road of mapDef.roads) {
      ctx.fillStyle = theme.roadShoulder;
      ctx.fillRect(road.x - 16, road.y - 16, road.w + 32, road.h + 32);
      ctx.fillStyle = theme.roadColor;
      ctx.fillRect(road.x, road.y, road.w, road.h);
      ctx.fillStyle = 'rgba(24, 24, 22, 0.22)';
      if (road.vertical) {
        ctx.fillRect(road.x + 18, road.y, 20, road.h);
        ctx.fillRect(road.x + road.w - 38, road.y, 20, road.h);
      } else {
        ctx.fillRect(road.x, road.y + 18, road.w, 20);
        ctx.fillRect(road.x, road.y + road.h - 38, road.w, 20);
      }
      ctx.strokeStyle = theme.roadLineColor;
      ctx.lineWidth = 4;
      ctx.setLineDash([34, 28]);
      ctx.beginPath();
      if (road.vertical) {
        ctx.moveTo(road.x + road.w / 2, road.y);
        ctx.lineTo(road.x + road.w / 2, road.y + road.h);
      } else {
        ctx.moveTo(road.x, road.y + road.h / 2);
        ctx.lineTo(road.x + road.w, road.y + road.h / 2);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Draw bridges OVER rivers & roads so steel trusses sit cleanly on top
    for (const apron of mapDef.aprons) {
      if (apron.style !== 'bridge') continue;
      ctx.fillStyle = '#5B5951';
      ctx.fillRect(apron.x, apron.y, apron.w, apron.h);
      // Deck planks
      ctx.strokeStyle = 'rgba(26, 26, 22, 0.34)';
      ctx.lineWidth = 2;
      for (let by = apron.y + 12; by < apron.y + apron.h; by += 14) {
        ctx.beginPath();
        ctx.moveTo(apron.x + 8, by);
        ctx.lineTo(apron.x + apron.w - 8, by);
        ctx.stroke();
      }
      // Steel side girders
      ctx.fillStyle = '#3B4539';
      ctx.fillRect(apron.x, apron.y, 10, apron.h);
      ctx.fillRect(apron.x + apron.w - 10, apron.y, 10, apron.h);
    }

    // 5. Building Foundations & Interior Tiled Concrete Floors
    for (const b of mapDef.buildings) {
      ctx.fillStyle = 'rgba(42, 40, 36, 0.34)';
      ctx.fillRect(b.x - 14, b.y - 14, b.w + 28, b.h + 28);
      ctx.fillStyle = b.floorColor;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(34, 32, 28, 0.22)';
      ctx.lineWidth = 1.5;
      for (let tx = b.x + 40; tx < b.x + b.w; tx += 40) {
        ctx.beginPath();
        ctx.moveTo(tx, b.y);
        ctx.lineTo(tx, b.y + b.h);
        ctx.stroke();
      }
      for (let ty = b.y + 40; ty < b.y + b.h; ty += 40) {
        ctx.beginPath();
        ctx.moveTo(b.x, ty);
        ctx.lineTo(b.x + b.w, ty);
        ctx.stroke();
      }
    }

    // 6. Outer Map Perimeter Trench Border
    ctx.fillStyle = theme.perimeterFill;
    ctx.fillRect(0, 0, MAP_SIZE, MAP_MARGIN);
    ctx.fillRect(0, MAP_SIZE - MAP_MARGIN, MAP_SIZE, MAP_MARGIN);
    ctx.fillRect(0, 0, MAP_MARGIN, MAP_SIZE);
    ctx.fillRect(MAP_SIZE - MAP_MARGIN, 0, MAP_MARGIN, MAP_SIZE);

    ctx.strokeStyle = theme.perimeterStroke;
    ctx.lineWidth = 4;
    ctx.strokeRect(MAP_MARGIN, MAP_MARGIN, MAP_SIZE - MAP_MARGIN * 2, MAP_SIZE - MAP_MARGIN * 2);

    this.terrainCache = c;
    this.terrainCacheId = mapDef.id;
    return c;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    state: BattleRenderState,
  ): void {
    const mapDef = getMapDefinition(state.mapId);
    const terrain = this.ensureTerrainCache(mapDef);
    ctx.fillStyle = mapDef.theme.perimeterFill;
    ctx.fillRect(0, 0, viewW, viewH);

    const localPlayer = state.players.find((p) => p.id === state.localPlayerId) || null;
    const insideBuilding = localPlayer
      ? findBuildingContaining(localPlayer.x, localPlayer.y, mapDef.buildings)
      : null;

    ctx.save();
    const offsetX = Math.round(viewW / 2 - state.camX + state.shakeX);
    const offsetY = Math.round(viewH / 2 - state.camY + state.shakeY);
    ctx.translate(offsetX, offsetY);

    // 1. Visible sub-rect of cached map terrain
    const sx = Math.max(0, Math.floor(-offsetX));
    const sy = Math.max(0, Math.floor(-offsetY));
    const sw = Math.min(MAP_SIZE - sx, Math.ceil(viewW - Math.max(0, offsetX)));
    const sh = Math.min(MAP_SIZE - sy, Math.ceil(viewH - Math.max(0, offsetY)));
    if (sw > 0 && sh > 0) {
      ctx.drawImage(terrain, sx, sy, sw, sh, sx, sy, sw, sh);
    }

    // 2. Floor decals (scorch craters, brass shell casings, boot footprints)
    this.drawDecals(ctx, state.particles);

    // 3. Ground loot items & death crates
    this.drawLoot(ctx, state.loot, state.time, localPlayer);

    // 4. Walls, shipping containers, armored trucks, sandbags, biome rocks
    this.drawWalls(ctx, mapDef);

    // 4b. Orbital Supply Pods (incoming target reticles & landed armored drop crates)
    this.drawSupplyPods(ctx, state.supplyPods, state.time, localPlayer);

    // 5. Realistic Detailed Operators & Bots
    for (const p of state.players) {
      if (!p.alive) continue;
      const isLocal = p.id === state.localPlayerId;
      const dist = localPlayer ? Math.hypot(p.x - localPlayer.x, p.y - localPlayer.y) : 0;
      const bushCamo = !isLocal && p.inBush && p.stance === 'crouch' && dist > 180 && !p.reconRevealed ? 0.35 : 1;
      const activeWeaponId: WeaponId = p.slots[p.activeSlot]?.weaponId ?? 'p1911';
      const walkPhase = state.walkPhases.get(p.id) ?? 0;

      ctx.save();
      ctx.translate(p.x, p.y);

      // Active Tactical Field Kit visual aura (Field Aegis shield ring or Kinetic Dash burst ring)
      if (p.kit === 'aegis' && p.kitActiveTimer > 0) {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.78)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, PLAYER_RADIUS + 8 + Math.sin(state.time * 12) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kit === 'dash' && p.kitActiveTimer > 0) {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, PLAYER_RADIUS + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.save();
      ctx.rotate(p.angle);
      drawDetailedOperator(
        ctx,
        {
          skin: p.skin,
          helmetLevel: p.helmetLevel,
          vestLevel: p.vestLevel,
          weaponId: activeWeaponId,
          stance: p.stance,
          walkPhase,
          recoil: isLocal ? state.recoilOffset : 0,
          hitFlash: p.hitFlash,
          muzzleFlash: p.muzzleFlash,
          isLocal,
          nameColor: p.nameColor,
          emblem: p.emblem,
          name: p.name,
          clanTag: p.clanTag,
          hp: p.hp,
          maxHp: p.maxHp,
          isBot: p.isBot,
        },
        { showNameplate: false, alpha: bushCamo },
      );
      ctx.restore();

      // Draw upright nameplate cleanly over remote players (and over preview hero on Title Screen)
      const showTag = (!isLocal || state.phase === 'title') && bushCamo > 0.5;
      if (showTag) {
        this.drawCombatantNameplate(ctx, p, bushCamo);
      }
      ctx.restore();
    }

    // 6. Biome-specific swaying foliage (scrub, snow-dusted pine, tropical palm, desert cactus)
    this.drawBushes(ctx, mapDef, state.time, localPlayer);

    // 7. Building Roofs (solid from outside; smooth cutaway when inside)
    this.drawBuildingRoofs(ctx, mapDef, insideBuilding?.id ?? null);

    // 7b. Volumetric Smoke Screen clouds (obscures sightlines above roofs & ground)
    this.drawSmokeClouds(ctx, state.smokes, state.time);

    // 7c. Recon Pulse sonar rings & through-wall hostile target locks
    this.drawReconOverlay(ctx, state.reconWaves, state.players, state.localPlayerId, state.time);

    // 8. Bouncing Shock Frags
    this.drawGrenades(ctx, state.grenades, state.time);

    // 9. Ballistic Projectiles & Tracers
    this.drawProjectiles(ctx, state.projectiles);

    // 10. Active Pooled Particles
    this.drawParticles(ctx, state.particles);

    // 11. Shrinking Stormfront & White Safe Zone Ring
    this.drawSafeZone(ctx, state.zone, state.time, state.camX, state.camY, viewW, viewH);

    // 12. Floating hit/pickup/bounty tags
    this.drawFloatingTags(ctx, state.floatingTags);

    // 13. Tactical dynamic crosshair (active playing only)
    if (state.phase === 'playing' && localPlayer) {
      this.drawTacticalReticle(ctx, state.mouseWorldX, state.mouseWorldY, localPlayer, state.recoilOffset);
    }

    ctx.restore();

    // 14. Screen-space biome weather particles & atmospheric tint
    this.drawWeatherAtmosphere(ctx, viewW, viewH, mapDef, state.time);

    // 15. Screen-space tactical overlays (vignette, Stormfront border, directional damage arc)
    this.drawScreenOverlays(ctx, viewW, viewH, state, localPlayer);
  }

  private drawSupplyPods(
    ctx: CanvasRenderingContext2D,
    pods: SupplyPodSnapshot[],
    time: number,
    localPlayer: CombatantSnapshot | null,
  ): void {
    for (const pod of pods) {
      ctx.save();
      ctx.translate(pod.x, pod.y);

      if (pod.status === 'incoming') {
        const pulse = 0.55 + 0.35 * Math.sin(time * 8);
        const dropFrac = Math.max(0, Math.min(1, pod.countdown / Math.max(0.1, pod.maxCountdown)));
        // Ground landing reticle
        ctx.strokeStyle = `rgba(245, 158, 11, ${pulse})`;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Closing altitude ring
        ctx.strokeStyle = 'rgba(254, 243, 199, 0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 14 + dropFrac * 56, 0, Math.PI * 2);
        ctx.stroke();

        // Flare core + countdown label
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#141512';
        ctx.fillRect(-46, -54, 92, 16);
        ctx.fillStyle = '#FDE68A';
        ctx.fillText(`POD IN ${Math.ceil(pod.countdown)}s`, 0, -42.5);
      } else {
        const near = localPlayer ? Math.hypot(localPlayer.x - pod.x, localPlayer.y - pod.y) <= 86 : false;
        // Shadow
        ctx.fillStyle = 'rgba(12, 14, 12, 0.45)';
        ctx.beginPath();
        ctx.ellipse(5, 7, 24, 20, 0, 0, Math.PI * 2);
        ctx.fill();

        // Armored hexagonal tactical supply pod
        ctx.fillStyle = pod.status === 'opened' ? '#363932' : '#262B24';
        ctx.strokeStyle = pod.status === 'opened' ? '#585C52' : near ? '#FEF08A' : '#F59E0B';
        ctx.lineWidth = near && pod.status === 'landed' ? 3 : 2.2;
        ctx.beginPath();
        for (let s = 0; s < 6; s++) {
          const a = (s * Math.PI) / 3 - Math.PI / 6;
          const rx = Math.cos(a) * 22;
          const ry = Math.sin(a) * 22;
          if (s === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Hazard stripe & beacon core
        ctx.fillStyle = pod.status === 'opened' ? '#4C5047' : '#D97706';
        ctx.fillRect(-10, -4, 20, 8);
        if (pod.status === 'landed') {
          // Rising orange tactical signal flare plume
          for (let p = 0; p < 3; p++) {
            const lift = ((time * 32 + p * 18) % 52);
            const alpha = Math.max(0, 0.42 * (1 - lift / 52));
            ctx.fillStyle = `rgba(249, 115, 22, ${alpha})`;
            ctx.beginPath();
            ctx.arc(Math.sin(time * 2 + p) * 6, -12 - lift, 7 + lift * 0.22, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(14, 15, 13, 0.86)';
          ctx.fillRect(-44, -44, 88, 15);
          ctx.fillStyle = '#FBBF24';
          ctx.fillText(near ? '[F] CRACK POD' : 'SUPPLY POD', 0, -33);
        }
      }
      ctx.restore();
    }
  }

  private drawSmokeClouds(
    ctx: CanvasRenderingContext2D,
    smokes: SmokeCloudSnapshot[],
    time: number,
  ): void {
    for (const s of smokes) {
      const fadeIn = Math.min(1, (s.maxDuration - s.remaining) / 0.45);
      const fadeOut = Math.min(1, s.remaining / 1.4);
      const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
      if (alpha <= 0.02) continue;

      ctx.save();
      ctx.translate(s.x, s.y);

      const g = ctx.createRadialGradient(0, 0, s.radius * 0.12, 0, 0, s.radius);
      g.addColorStop(0, `rgba(216, 224, 230, ${0.88 * alpha})`);
      g.addColorStop(0.65, `rgba(176, 186, 196, ${0.76 * alpha})`);
      g.addColorStop(1, 'rgba(148, 160, 172, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
      ctx.fill();

      // Billowing layered smoke lobes
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2 + time * 0.16 * (i % 2 === 0 ? 1 : -1);
        const dist = s.radius * (0.28 + (i % 3) * 0.14);
        const lobeR = s.radius * (0.34 + (i % 2) * 0.08);
        ctx.fillStyle = `rgba(202, 212, 220, ${0.32 * alpha})`;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, lobeR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawReconOverlay(
    ctx: CanvasRenderingContext2D,
    waves: ReconWaveEffect[],
    players: CombatantSnapshot[],
    localPlayerId: string | null,
    time: number,
  ): void {
    // Expanding sonar wave rings
    for (const w of waves) {
      const alpha = Math.max(0, 1 - w.age / w.duration);
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.78 * alpha})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(186, 230, 253, ${0.32 * alpha})`;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(w.x, w.y, Math.max(8, w.radius - 10), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Through-wall sonar diamond markers on recon-revealed enemies
    const pulse = 0.72 + 0.25 * Math.sin(time * 9);
    for (const p of players) {
      if (!p.alive || p.id === localPlayerId || !p.reconRevealed) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.strokeStyle = `rgba(248, 113, 113, ${pulse})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(20, 0);
      ctx.lineTo(0, 24);
      ctx.lineTo(-20, 0);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#FCA5A5';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SPOTTED', 0, -29);
      ctx.restore();
    }
  }

  private drawCombatantNameplate(
    ctx: CanvasRenderingContext2D,
    p: CombatantSnapshot,
    alpha: number,
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    const emblemGlyph = EMBLEMS[p.emblem]?.glyph ?? '⌖';
    const accentHex = p.isHvt ? '#FBBF24' : NAME_COLORS[p.nameColor]?.hex ?? '#FBBF24';
    const prefix = p.isHvt ? '★ HVT ' : `${emblemGlyph} `;
    const displayLabel = `${prefix}${formatOperatorName(p.name, p.clanTag)}`;

    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(displayLabel).width + 12;
    ctx.fillStyle = p.isHvt ? 'rgba(42, 26, 8, 0.9)' : 'rgba(14, 15, 13, 0.82)';
    ctx.fillRect(-tw / 2, -37, tw, 16);
    if (!p.isBot || p.isHvt) {
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = p.isHvt ? 1.4 : 1;
      ctx.strokeRect(-tw / 2, -37, tw, 16);
    }
    ctx.fillStyle = p.isHvt ? '#FDE68A' : p.isBot ? '#E5DFD2' : accentHex;
    ctx.fillText(displayLabel, 0, -25.5);

    if (p.hp < p.maxHp) {
      ctx.fillStyle = 'rgba(14, 15, 13, 0.82)';
      ctx.fillRect(-19, -18.5, 38, 4.5);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-19, -18.5, 38 * Math.max(0, p.hp / p.maxHp), 4.5);
    }
    ctx.restore();
  }

  private drawWeatherAtmosphere(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    mapDef: MapDefinition,
    time: number,
  ): void {
    if (mapDef.theme.ambientTint) {
      ctx.fillStyle = mapDef.theme.ambientTint;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    ctx.save();
    if (mapDef.weather === 'snow') {
      ctx.fillStyle = 'rgba(248, 252, 255, 0.72)';
      for (let i = 0; i < 42; i++) {
        const px = ((i * 197.3 + time * (26 + (i % 5) * 8) + Math.sin(time + i) * 18) % (viewW + 40)) - 20;
        const py = ((i * 131.7 + time * (42 + (i % 4) * 12)) % (viewH + 40)) - 20;
        const r = 1.4 + (i % 3) * 0.9;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mapDef.weather === 'rain') {
      ctx.strokeStyle = 'rgba(206, 232, 240, 0.28)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let i = 0; i < 48; i++) {
        const px = ((i * 173.1 + time * 180) % (viewW + 80)) - 40;
        const py = ((i * 119.3 + time * 560) % (viewH + 80)) - 40;
        ctx.moveTo(px, py);
        ctx.lineTo(px + 8, py + 22);
      }
      ctx.stroke();
    } else if (mapDef.weather === 'sandstorm') {
      ctx.fillStyle = 'rgba(245, 210, 152, 0.28)';
      for (let i = 0; i < 34; i++) {
        const px = ((i * 223.7 + time * (150 + (i % 4) * 35)) % (viewW + 120)) - 60;
        const py = ((i * 97.9 + time * 24 + Math.sin(time * 1.4 + i) * 12) % (viewH + 40)) - 20;
        ctx.fillRect(px, py, 16 + (i % 3) * 10, 1.5);
      }
    } else {
      // Subtle sunlit dust motes on Erangel Frontier
      ctx.fillStyle = 'rgba(245, 234, 200, 0.22)';
      for (let i = 0; i < 20; i++) {
        const px = ((i * 251.3 + time * (20 + (i % 3) * 7)) % (viewW + 40)) - 20;
        const py = ((i * 149.7 + Math.sin(time * 0.7 + i) * 24) % (viewH + 40)) - 20;
        ctx.beginPath();
        ctx.arc(px, py, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawDecals(ctx: CanvasRenderingContext2D, particles: ParticleSystem): void {
    for (let i = 0; i < particles.decals.length; i++) {
      const d = particles.decals[i];
      if (!d.active) continue;
      const fade = Math.min(1, d.life / Math.min(2.5, d.maxLife));
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      ctx.globalAlpha = d.alpha * fade;
      if (d.kind === 'scorch') {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, d.size);
        g.addColorStop(0, 'rgba(18, 16, 14, 0.85)');
        g.addColorStop(0.6, 'rgba(38, 32, 26, 0.45)');
        g.addColorStop(1, 'rgba(38, 32, 26, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, d.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'shell') {
        ctx.fillStyle = '#D99B38';
        ctx.fillRect(-d.size * 0.65, -d.size * 0.28, d.size * 1.3, d.size * 0.56);
      } else {
        ctx.fillStyle = '#3B3A33';
        ctx.beginPath();
        ctx.ellipse(0, 0, d.size, d.size * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawLoot(
    ctx: CanvasRenderingContext2D,
    loot: LootItem[],
    time: number,
    localPlayer: CombatantSnapshot | null,
  ): void {
    for (let i = 0; i < loot.length; i++) {
      const item = loot[i];
      ctx.save();
      ctx.translate(item.x, item.y);

      const near = localPlayer ? Math.hypot(localPlayer.x - item.x, localPlayer.y - item.y) < 74 : false;
      const pulse = 0.25 + 0.12 * Math.sin(time * 4 + i);

      ctx.fillStyle = near
        ? 'rgba(245, 158, 11, 0.36)'
        : item.kind === 'weapon'
          ? `rgba(217, 119, 6, ${pulse})`
          : item.kind === 'medkit'
            ? `rgba(16, 185, 129, ${pulse})`
            : item.kind === 'boost'
              ? `rgba(56, 189, 248, ${pulse})`
              : `rgba(235, 226, 210, ${pulse * 0.7})`;
      ctx.beginPath();
      ctx.arc(0, 0, near ? 20 : 15, 0, Math.PI * 2);
      ctx.fill();

      if (item.fromCrate) {
        ctx.fillStyle = '#5C4630';
        ctx.strokeStyle = '#241B12';
        ctx.lineWidth = 2;
        ctx.fillRect(-13, -10, 26, 20);
        ctx.strokeRect(-13, -10, 26, 20);
        // Crate cross-bracing detail
        ctx.strokeStyle = 'rgba(24, 18, 12, 0.5)';
        ctx.beginPath();
        ctx.moveTo(-13, -10);
        ctx.lineTo(13, 10);
        ctx.stroke();
      }

      if (item.kind === 'weapon') {
        ctx.fillStyle = '#1C1E21';
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-14, -4, 28, 8);
        ctx.strokeRect(-14, -4, 28, 8);
      } else if (item.kind === 'helmet') {
        ctx.fillStyle = item.level === 3 ? '#1F2937' : item.level === 2 ? '#3F4E3C' : '#6B6659';
        ctx.strokeStyle = '#F5EFE6';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (item.kind === 'vest') {
        ctx.fillStyle = item.level === 3 ? '#27272A' : item.level === 2 ? '#445040' : '#6B6456';
        ctx.strokeStyle = '#F5EFE6';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-8, -9, 16, 18);
        ctx.strokeRect(-8, -9, 16, 18);
      } else if (item.kind === 'medkit') {
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#065F46';
        ctx.lineWidth = 1.8;
        ctx.fillRect(-9, -7, 18, 14);
        ctx.strokeRect(-9, -7, 18, 14);
        ctx.fillStyle = '#10B981';
        ctx.fillRect(-2, -5, 4, 10);
        ctx.fillRect(-5, -2, 10, 4);
      } else if (item.kind === 'boost') {
        ctx.fillStyle = '#0EA5E9';
        ctx.strokeStyle = '#0C4A6E';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-5, -8, 10, 16);
        ctx.strokeRect(-5, -8, 10, 16);
      } else if (item.kind === 'grenade') {
        ctx.fillStyle = '#4B553A';
        ctx.strokeStyle = '#1C1E17';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 1, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(-2, -8, 4, 3);
      } else {
        ctx.fillStyle = '#785A28';
        ctx.strokeStyle = '#291E0B';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-8, -6, 16, 12);
        ctx.strokeRect(-8, -6, 16, 12);
      }

      if (near) {
        ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(18, 16, 14, 0.9)';
        const textW = ctx.measureText(item.label).width + 14;
        ctx.fillRect(-textW / 2, -28, textW, 17);
        ctx.fillStyle = '#FDE68A';
        ctx.fillText(item.label, 0, -16);
      }

      ctx.restore();
    }
  }

  private drawWalls(ctx: CanvasRenderingContext2D, mapDef: MapDefinition): void {
    const theme = mapDef.theme;

    ctx.fillStyle = theme.shadowColor;
    for (const w of mapDef.walls) {
      const sh = w.lowCover ? 6 : 11;
      ctx.fillRect(w.x + sh, w.y + sh, w.w, w.h);
    }

    for (const w of mapDef.walls) {
      if (w.kind === 'concrete') {
        ctx.fillStyle = '#53514B';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = '#6D6A62';
        ctx.fillRect(w.x + 2, w.y + 2, Math.max(0, w.w - 4), Math.max(0, w.h - 4));
        ctx.strokeStyle = '#262522';
        ctx.lineWidth = 2;
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      } else if (w.kind === 'container') {
        ctx.fillStyle = w.color || '#394D5E';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        if (w.w > w.h) {
          for (let rx = w.x + 10; rx < w.x + w.w - 8; rx += 14) {
            ctx.fillRect(rx, w.y + 3, 5, w.h - 6);
          }
        } else {
          for (let ry = w.y + 10; ry < w.y + w.h - 8; ry += 14) {
            ctx.fillRect(w.x + 3, ry, w.w - 6, 5);
          }
        }
        ctx.strokeStyle = '#1B1D1F';
        ctx.lineWidth = 2.4;
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      } else if (w.kind === 'sandbag') {
        ctx.fillStyle = '#9E8D6E';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = '#4B4131';
        ctx.lineWidth = 2;
        const step = 22;
        for (let sx = w.x; sx < w.x + w.w - 4; sx += step) {
          ctx.strokeRect(sx, w.y, Math.min(step, w.x + w.w - sx), w.h);
        }
      } else if (w.kind === 'vehicle') {
        // Armored military truck with tires, hood, windshield & tarp roof ribs
        ctx.fillStyle = '#181A18';
        ctx.fillRect(w.x + 12, w.y - 3, 18, w.h + 6);
        ctx.fillRect(w.x + w.w - 30, w.y - 3, 18, w.h + 6);

        ctx.fillStyle = w.color || '#4E5744';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = '#24313B';
        ctx.fillRect(w.x + w.w - 31, w.y + 6, 16, w.h - 12);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(w.x + w.w - 29, w.y + 8, 5, w.h - 16);
        ctx.fillStyle = 'rgba(24, 26, 20, 0.36)';
        ctx.fillRect(w.x + 6, w.y + 5, w.w - 44, w.h - 10);
        // Headlights
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(w.x + w.w - 3, w.y + 6, 3, 7);
        ctx.fillRect(w.x + w.w - 3, w.y + w.h - 13, 3, 7);
        ctx.strokeStyle = '#181A17';
        ctx.lineWidth = 2.4;
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      } else {
        // Biome-themed rock / mesa / alpine boulder
        ctx.fillStyle = theme.rockBase;
        ctx.beginPath();
        ctx.roundRect(w.x, w.y, w.w, w.h, 14);
        ctx.fill();
        ctx.fillStyle = theme.rockHighlight;
        ctx.beginPath();
        ctx.roundRect(w.x + 8, w.y + 6, w.w - 18, w.h - 16, 10);
        ctx.fill();
        ctx.strokeStyle = theme.rockOutline;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(w.x, w.y, w.w, w.h, 14);
        ctx.stroke();
      }
    }
  }

  private drawBuildingRoofs(
    ctx: CanvasRenderingContext2D,
    mapDef: MapDefinition,
    openBuildingId: string | null,
  ): void {
    for (const b of mapDef.buildings) {
      if (b.id === openBuildingId) continue;

      ctx.save();
      ctx.fillStyle = b.roofColor;
      ctx.fillRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8);

      // Corrugated metal roof ridge seams
      ctx.strokeStyle = 'rgba(18, 20, 22, 0.25)';
      ctx.lineWidth = 2;
      for (let rx = b.x + 24; rx < b.x + b.w - 16; rx += 26) {
        ctx.beginPath();
        ctx.moveTo(rx, b.y + 6);
        ctx.lineTo(rx, b.y + b.h - 6);
        ctx.stroke();
      }

      // Snow dusting on Vikendi roofs
      if (mapDef.id === 'frostbite') {
        ctx.fillStyle = 'rgba(235, 243, 250, 0.26)';
        ctx.fillRect(b.x + 12, b.y + 12, b.w - 24, (b.h - 24) * 0.45);
      }

      // Rooftop HVAC & skylight unit
      ctx.fillStyle = '#36393D';
      ctx.fillRect(b.x + 34, b.y + 30, 44, 32);
      ctx.strokeStyle = '#1E2022';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x + 34, b.y + 30, 44, 32);

      ctx.strokeStyle = '#222426';
      ctx.lineWidth = 3;
      ctx.strokeRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8);
      ctx.restore();
    }
  }

  private drawBushes(
    ctx: CanvasRenderingContext2D,
    mapDef: MapDefinition,
    time: number,
    localPlayer: CombatantSnapshot | null,
  ): void {
    const theme = mapDef.theme;
    for (let i = 0; i < mapDef.bushes.length; i++) {
      const b = mapDef.bushes[i];
      const sway = Math.sin(time * 1.8 + i) * 1.8;
      const localInside = localPlayer
        ? Math.hypot(localPlayer.x - b.x, localPlayer.y - b.y) < b.radius + 14
        : false;
      ctx.save();
      ctx.translate(b.x + sway, b.y);
      ctx.globalAlpha = localInside ? 0.52 : 0.93;

      // Ground shadow
      ctx.fillStyle = theme.shadowColor;
      ctx.beginPath();
      ctx.arc(6, 8, b.radius, 0, Math.PI * 2);
      ctx.fill();

      if (b.kind === 'pine') {
        // Layered jagged alpine pine silhouette with snow-dusted crown
        const drawStar = (rad: number, color: string, spikes: number, rotOffset: number) => {
          ctx.fillStyle = color;
          ctx.beginPath();
          for (let s = 0; s < spikes * 2; s++) {
            const ang = (s * Math.PI) / spikes + rotOffset;
            const rr = s % 2 === 0 ? rad : rad * 0.62;
            const px = Math.cos(ang) * rr;
            const py = Math.sin(ang) * rr;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        };
        drawStar(b.radius, theme.foliageBase, 9, i);
        drawStar(b.radius * 0.72, theme.foliageMid, 8, i + 0.35);
        drawStar(b.radius * 0.44, theme.foliageTop, 7, i + 0.7);
      } else if (b.kind === 'palm') {
        // Tropical radiating jungle canopy fronds
        ctx.fillStyle = theme.foliageBase;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius * 0.85, 0, Math.PI * 2);
        ctx.fill();
        for (let f = 0; f < 7; f++) {
          const ang = (f * Math.PI * 2) / 7 + i * 0.4;
          ctx.save();
          ctx.rotate(ang);
          ctx.fillStyle = f % 2 === 0 ? theme.foliageMid : theme.foliageTop;
          ctx.beginPath();
          ctx.ellipse(b.radius * 0.48, 0, b.radius * 0.52, b.radius * 0.22, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#1E3A1E';
        ctx.beginPath();
        ctx.arc(0, 0, b.radius * 0.16, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Layered steppe / desert scrub canopy
        ctx.fillStyle = theme.foliageBase;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = theme.foliageMid;
        ctx.beginPath();
        ctx.arc(-6, -5, b.radius * 0.68, 0, Math.PI * 2);
        ctx.arc(8, 4, b.radius * 0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = theme.foliageTop;
        ctx.beginPath();
        ctx.arc(-4, -7, b.radius * 0.38, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawGrenades(
    ctx: CanvasRenderingContext2D,
    grenades: GrenadeSnapshot[],
    time: number,
  ): void {
    for (const g of grenades) {
      ctx.save();
      ctx.translate(g.x, g.y);

      const urgency = 1 - Math.max(0, g.fuseLeft / g.maxFuse);
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.28 + urgency * 0.52})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14 + urgency * 24, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(15, 15, 12, 0.42)';
      ctx.beginPath();
      ctx.arc(3, 4, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3F4B32';
      ctx.strokeStyle = '#141711';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -g.z * 0.45, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (Math.sin(time * (14 + urgency * 28)) > 0) {
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(0, -g.z * 0.45 - 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: ProjectileSnapshot[]): void {
    for (const p of projectiles) {
      const spd = Math.hypot(p.vx, p.vy) || 1;
      const nx = p.vx / spd;
      const ny = p.vy / spd;
      const tailX = p.x - nx * p.tracerLength;
      const tailY = p.y - ny * p.tracerLength;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(20, 18, 14, 0.45)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: ParticleSystem): void {
    for (let i = 0; i < particles.particles.length; i++) {
      const p = particles.particles[i];
      if (!p.active) continue;
      const t = 1 - p.life / p.maxLife;
      const alpha = Math.max(0, 1 - t);
      const r = p.size + (p.endSize - p.size) * t;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.shape === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, 4.5 * alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, r), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.4, r);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.028, p.y - p.vy * 0.028);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.6, r), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawSafeZone(
    ctx: CanvasRenderingContext2D,
    zone: SafeZoneState,
    time: number,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
  ): void {
    if (zone.nextRadius > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(zone.nextX, zone.nextY, zone.nextRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    const left = camX - viewW / 2 - 24;
    const top = camY - viewH / 2 - 24;
    const w = viewW + 48;
    const h = viewH + 48;
    const r = Math.max(1, zone.currentRadius);
    const rSq = r * r;
    const cornersOutside =
      (left - zone.currentX) ** 2 + (top - zone.currentY) ** 2 > rSq ||
      (left + w - zone.currentX) ** 2 + (top - zone.currentY) ** 2 > rSq ||
      (left - zone.currentX) ** 2 + (top + h - zone.currentY) ** 2 > rSq ||
      (left + w - zone.currentX) ** 2 + (top + h - zone.currentY) ** 2 > rSq;

    ctx.save();
    if (cornersOutside) {
      ctx.fillStyle = 'rgba(29, 78, 216, 0.22)';
      ctx.beginPath();
      ctx.rect(left, top, w, h);
      ctx.arc(zone.currentX, zone.currentY, r, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
    }

    const pulse = 0.7 + 0.25 * Math.sin(time * 6);
    ctx.strokeStyle = `rgba(96, 165, 250, ${pulse})`;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(zone.currentX, zone.currentY, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawFloatingTags(ctx: CanvasRenderingContext2D, tags: FloatingTag[]): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    for (const t of tags) {
      ctx.globalAlpha = Math.min(1, t.life / (t.maxLife * 0.45));
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(16, 16, 14, 0.9)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }

  private drawTacticalReticle(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    player: CombatantSnapshot,
    recoil: number,
  ): void {
    const weaponId = player.slots[player.activeSlot]?.weaponId ?? 'p1911';
    const moving = Math.hypot(player.vx, player.vy) > 25;
    const spreadRad = computeWeaponSpread(weaponId, player.stance, player.ads, moving);
    const gap = Math.max(5, Math.min(28, spreadRad * 140 + recoil * 0.8));

    ctx.save();
    ctx.translate(x, y);

    if (player.reloading || player.healingKind) {
      const progress = player.healingKind ? player.healProgress : player.reloadProgress;
      const color =
        player.healingKind === 'medkit'
          ? '#10B981'
          : player.healingKind === 'boost'
            ? '#38BDF8'
            : '#F59E0B';
      ctx.strokeStyle = 'rgba(16, 16, 14, 0.72)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      ctx.stroke();
    }

    if (weaponId === 'kar98k' && player.ads) {
      ctx.strokeStyle = 'rgba(16, 16, 14, 0.88)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.moveTo(-30, 0);
      ctx.lineTo(30, 0);
      ctx.moveTo(0, -30);
      ctx.lineTo(0, 30);
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const drawTicks = (stroke: string, width: number) => {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(-gap - 8, 0);
      ctx.lineTo(-gap, 0);
      ctx.moveTo(gap, 0);
      ctx.lineTo(gap + 8, 0);
      ctx.moveTo(0, -gap - 8);
      ctx.lineTo(0, -gap);
      ctx.moveTo(0, gap);
      ctx.lineTo(0, gap + 8);
      ctx.stroke();
    };
    drawTicks('rgba(16, 16, 14, 0.85)', 3.6);
    drawTicks(player.ads ? '#FBBF24' : '#F8FAFC', 1.6);

    ctx.fillStyle = player.ads ? '#EF4444' : '#F59E0B';
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawScreenOverlays(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    state: BattleRenderState,
    localPlayer: CombatantSnapshot | null,
  ): void {
    const vig = this.ensureVignetteCache(viewW, viewH);
    ctx.drawImage(vig, 0, 0);

    if (
      state.phase === 'playing' &&
      localPlayer &&
      isOutsideSafeZone(localPlayer.x, localPlayer.y, state.zone)
    ) {
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.45)';
      ctx.lineWidth = 18;
      ctx.strokeRect(0, 0, viewW, viewH);
    }

    if (
      state.phase === 'playing' &&
      state.damageIndicatorAngle !== null &&
      state.damageIndicatorAlpha > 0.02
    ) {
      ctx.save();
      ctx.translate(viewW / 2, viewH / 2);
      ctx.rotate(state.damageIndicatorAngle);
      ctx.strokeStyle = `rgba(239, 68, 68, ${state.damageIndicatorAlpha * 0.85})`;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, 92, -0.45, 0.45);
      ctx.stroke();
      ctx.restore();
    }

    if (state.phase === 'playing' && localPlayer && localPlayer.hp > 0 && localPlayer.hp <= 30) {
      const a = (1 - localPlayer.hp / 30) * (0.26 + 0.1 * Math.sin(state.time * 7));
      ctx.strokeStyle = `rgba(185, 28, 28, ${a})`;
      ctx.lineWidth = 28;
      ctx.strokeRect(0, 0, viewW, viewH);
    }
  }

  public renderMinimap(
    ctx: CanvasRenderingContext2D,
    size: number,
    state: BattleRenderState,
  ): void {
    const mapDef = getMapDefinition(state.mapId);
    const scale = size / MAP_SIZE;
    ctx.fillStyle = mapDef.theme.minimapBg;
    ctx.fillRect(0, 0, size, size);

    // Special water/ice aprons on minimap
    for (const apron of mapDef.aprons) {
      if (apron.style === 'water' || apron.style === 'ice') {
        ctx.fillStyle = apron.color;
        ctx.fillRect(apron.x * scale, apron.y * scale, apron.w * scale, apron.h * scale);
      }
    }

    // Roads
    ctx.fillStyle = mapDef.theme.minimapRoad;
    for (const r of mapDef.roads) {
      ctx.fillRect(r.x * scale, r.y * scale, Math.max(2, r.w * scale), Math.max(2, r.h * scale));
    }

    // Buildings
    ctx.fillStyle = mapDef.theme.minimapBuilding;
    for (const b of mapDef.buildings) {
      ctx.fillRect(b.x * scale, b.y * scale, Math.max(4, b.w * scale), Math.max(4, b.h * scale));
    }

    // POI micro-labels
    ctx.fillStyle = 'rgba(242, 238, 228, 0.72)';
    ctx.font = '700 7.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    for (const poi of mapDef.pois) {
      ctx.fillText(poi.name, poi.x * scale, poi.y * scale);
    }

    // Blue Zone outer tint + border
    ctx.save();
    ctx.fillStyle = 'rgba(37, 99, 235, 0.25)';
    ctx.beginPath();
    ctx.rect(0, 0, size, size);
    ctx.arc(
      state.zone.currentX * scale,
      state.zone.currentY * scale,
      Math.max(1, state.zone.currentRadius * scale),
      0,
      Math.PI * 2,
      true,
    );
    ctx.fill('evenodd');

    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(
      state.zone.currentX * scale,
      state.zone.currentY * scale,
      Math.max(1, state.zone.currentRadius * scale),
      0,
      Math.PI * 2,
    );
    ctx.stroke();

    if (state.zone.nextRadius > 0) {
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(
        state.zone.nextX * scale,
        state.zone.nextY * scale,
        state.zone.nextRadius * scale,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    ctx.restore();

    // Smoke clouds on minimap
    for (const s of state.smokes) {
      ctx.fillStyle = 'rgba(203, 213, 225, 0.48)';
      ctx.beginPath();
      ctx.arc(s.x * scale, s.y * scale, Math.max(4, s.radius * scale), 0, Math.PI * 2);
      ctx.fill();
    }

    // Supply Pods on minimap (gold diamond crate icon)
    for (const pod of state.supplyPods) {
      if (pod.status === 'opened') continue;
      const px = pod.x * scale;
      const py = pod.y * scale;
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = pod.status === 'incoming' ? '#FDE68A' : '#F59E0B';
      ctx.strokeStyle = '#141512';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(5, 0);
      ctx.lineTo(0, 5);
      ctx.lineTo(-5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Recon-revealed enemies & HVT leader pings on minimap
    for (const p of state.players) {
      if (!p.alive || p.id === state.localPlayerId) continue;
      if (p.reconRevealed) {
        ctx.fillStyle = '#F87171';
        ctx.beginPath();
        ctx.arc(p.x * scale, p.y * scale, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.isHvt) {
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x * scale, p.y * scale, 4.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    const now = performance.now();
    for (const ping of state.minimapPings) {
      const age = (now - ping.createdAt) / 1000;
      if (age > 1.4) continue;
      const alpha = Math.max(0, 1 - age / 1.4);
      ctx.fillStyle =
        ping.kind === 'explosion'
          ? `rgba(249, 115, 22, ${alpha})`
          : ping.kind === 'recon'
            ? `rgba(56, 189, 248, ${alpha})`
            : `rgba(239, 68, 68, ${alpha})`;
      ctx.beginPath();
      ctx.arc(ping.x * scale, ping.y * scale, ping.kind === 'explosion' ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    }

    const local = state.players.find((p) => p.id === state.localPlayerId);
    if (local) {
      const accentHex = NAME_COLORS[local.nameColor]?.hex ?? '#FBBF24';
      ctx.save();
      ctx.translate(local.x * scale, local.y * scale);
      ctx.rotate(local.angle);
      ctx.fillStyle = accentHex;
      ctx.strokeStyle = '#141412';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(6.5, 0);
      ctx.lineTo(-4.5, -4);
      ctx.lineTo(-2.5, 0);
      ctx.lineTo(-4.5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
