import { SoundEngine } from './audio';
import { DEFAULT_PROFILE, MAP_SIZE, TACTICAL_KITS, WEAPONS, ZONE_PHASES } from './config';
import { ParticleSystem } from './particles';
import { BattleRoyaleRenderer, type FloatingTag } from './renderer';
import {
  angleToCompassHeading,
  clamp,
  isOutsideSafeZone,
  sanitizeMapId,
  sanitizeProfile,
  sanitizeRoomCode,
} from './rules';
import type {
  ClientMessage,
  CombatantSnapshot,
  GamePhase,
  GrenadeSnapshot,
  HudSnapshot,
  KillFeedItem,
  LocalPlayerInventory,
  LootItem,
  MapId,
  MatchSummary,
  MinimapPing,
  PlayerProfile,
  ProjectileSnapshot,
  ReconWaveEffect,
  SafeZoneState,
  ServerMessage,
  SmokeCloudSnapshot,
  SupplyPodSnapshot,
} from './types';

export interface MultiplayerClientCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onMatchOver: (summary: MatchSummary) => void;
  onError: (message: string | null) => void;
}

const DEFAULT_ZONE: SafeZoneState = {
  phase: 1,
  totalPhases: ZONE_PHASES.length,
  currentX: MAP_SIZE / 2,
  currentY: MAP_SIZE / 2,
  currentRadius: 1720,
  nextX: MAP_SIZE / 2,
  nextY: MAP_SIZE / 2,
  nextRadius: ZONE_PHASES[0].targetRadius,
  shrinking: false,
  phaseTimer: ZONE_PHASES[0].waitSec,
  damagePerSec: ZONE_PHASES[0].damagePerSec,
};

export class MultiplayerGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private renderer = new BattleRoyaleRenderer();
  private audio = new SoundEngine();
  private particles = new ParticleSystem(512, 160);
  private callbacks: MultiplayerClientCallbacks;

  private ws: WebSocket | null = null;
  private connected = false;
  private destroyed = false;
  private rafId: number | null = null;
  private paceTimerId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private lastFrameMs = 0;
  private viewW = 1280;
  private viewH = 720;
  private time = 0;

  private phase: GamePhase = 'title';
  private profile: PlayerProfile = { ...DEFAULT_PROFILE };
  private activeMapId: MapId = DEFAULT_PROFILE.mapId;
  private roomCode = '';
  private localPlayerId: string | null = null;
  private humanPlayers = 1;
  private aliveCount = 16;
  private totalPlayers = 16;
  private damageDealt = 0;

  private players: CombatantSnapshot[] = [];
  private renderPos = new Map<string, { x: number; y: number; angle: number }>();
  private walkPhases = new Map<string, number>();
  private inventory: LocalPlayerInventory = {
    ammo: { '45acp': 36, '556': 0, '762': 0, '12g': 0 },
    medkits: 1,
    boosts: 1,
    grenades: 1,
    stamina: 100,
  };
  private loot: LootItem[] = [];
  private projectiles: ProjectileSnapshot[] = [];
  private grenades: GrenadeSnapshot[] = [];
  private smokes: SmokeCloudSnapshot[] = [];
  private supplyPods: SupplyPodSnapshot[] = [];
  private reconWaves: ReconWaveEffect[] = [];
  private zone: SafeZoneState = { ...DEFAULT_ZONE };
  private killFeed: KillFeedItem[] = [];
  private minimapPings: MinimapPing[] = [];
  private floatingTags: FloatingTag[] = [];
  private nextPingId = 1;

  private camX = MAP_SIZE / 2;
  private camY = MAP_SIZE / 2;
  private trauma = 0;
  private recoilOffset = 0;
  private damageIndicatorAngle: number | null = null;
  private damageIndicatorAlpha = 0;

  private keysHeld = new Set<string>();
  private crouching = false;
  private mouseLeftDown = false;
  private mouseRightDown = false;
  private mouseClientX = 0;
  private mouseClientY = 0;
  private mouseWorldX = MAP_SIZE / 2 + 160;
  private mouseWorldY = MAP_SIZE / 2;
  private hasPointerMoved = false;

  private inputSendAccum = 0;
  private hudEmitAccum = 0;
  private minimapAccum = 1;
  private lastHudKey = '';
  private footprintAccum = 0;

  private pendingJoin: Extract<ClientMessage, { type: 'join' }> | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: MultiplayerClientCallbacks,
    initialProfile?: Partial<PlayerProfile>,
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('2D canvas unavailable');
    this.ctx = context;
    this.callbacks = callbacks;

    this.profile = sanitizeProfile(initialProfile);
    this.activeMapId = this.profile.mapId;

    this.setupTitleDemoActors();
    this.syncBodyState();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
  }

  /**
   * Live-updates the title screen background world & showcased operator whenever
   * the user switches maps or edits their callsign, clan tag, skin, color, or emblem.
   */
  public setPreviewProfile(nextProfile: PlayerProfile): void {
    this.profile = sanitizeProfile(nextProfile);
    if (this.phase === 'title') {
      this.activeMapId = this.profile.mapId;
      if (this.players[0]) {
        this.players[0].name = this.profile.callsign;
        this.players[0].clanTag = this.profile.clanTag;
        this.players[0].skin = this.profile.skin;
        this.players[0].kit = this.profile.kit;
        this.players[0].nameColor = this.profile.nameColor;
        this.players[0].emblem = this.profile.emblem;
      }
      this.emitHud(true);
    }
  }

  private setupTitleDemoActors(): void {
    this.activeMapId = this.profile.mapId;
    this.players = [
      {
        id: 'demo-hero',
        name: this.profile.callsign,
        clanTag: this.profile.clanTag,
        skin: this.profile.skin,
        kit: this.profile.kit,
        nameColor: this.profile.nameColor,
        emblem: this.profile.emblem,
        isBot: false,
        x: 1755,
        y: 1340,
        vx: 0,
        vy: 0,
        angle: -0.35,
        hp: 100,
        maxHp: 100,
        boost: 0,
        helmetLevel: 2,
        helmetDurability: 140,
        vestLevel: 2,
        vestDurability: 140,
        alive: true,
        stance: 'stand',
        ads: false,
        activeSlot: 0,
        slots: [{ weaponId: 'm416', ammo: 30 }, null, { weaponId: 'p1911', ammo: 12 }],
        reloading: false,
        reloadProgress: 1,
        healingKind: null,
        healProgress: 0,
        kills: 0,
        bountyTier: 0,
        isHvt: false,
        kitCooldown: 0,
        kitMaxCooldown: TACTICAL_KITS[this.profile.kit].cooldownSec,
        kitActiveTimer: 0,
        reconRevealed: false,
        hitFlash: 0,
        muzzleFlash: 0,
        inBush: false,
      },
      {
        id: 'demo-ally',
        name: 'Sable',
        clanTag: 'ARC',
        skin: 'ghost',
        kit: 'smoke',
        nameColor: 'ivory',
        emblem: 'wing',
        isBot: true,
        x: 1890,
        y: 1515,
        vx: 0,
        vy: 0,
        angle: 2.55,
        hp: 100,
        maxHp: 100,
        boost: 0,
        helmetLevel: 3,
        helmetDurability: 220,
        vestLevel: 3,
        vestDurability: 220,
        alive: true,
        stance: 'crouch',
        ads: true,
        activeSlot: 0,
        slots: [{ weaponId: 'kar98k', ammo: 5 }, null, null],
        reloading: false,
        reloadProgress: 1,
        healingKind: null,
        healProgress: 0,
        kills: 0,
        bountyTier: 0,
        isHvt: false,
        kitCooldown: 0,
        kitMaxCooldown: 17,
        kitActiveTimer: 0,
        reconRevealed: false,
        hitFlash: 0,
        muzzleFlash: 0,
        inBush: false,
      },
    ];
    this.loot = [
      { id: 'demo-l1', kind: 'weapon', x: 1740, y: 1480, weaponId: 'akm', label: WEAPONS.akm.name },
      { id: 'demo-l2', kind: 'medkit', x: 1620, y: 1510, label: 'Trauma Kit' },
    ];
    this.projectiles = [];
    this.grenades = [];
    this.smokes = [];
    this.supplyPods = [];
    this.reconWaves = [];
    this.zone = { ...DEFAULT_ZONE };
    this.killFeed = [];
    this.particles.clear();
    this.walkPhases.clear();
  }

  public mount(autostart: boolean = false, urlRoomCode?: string): void {
    this.updateCanvasSize();
    this.resizeObserver = new ResizeObserver(() => this.updateCanvasSize());
    this.resizeObserver.observe(this.canvas);

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: true });
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);

    this.connectSocket();

    if (autostart) {
      if (urlRoomCode) {
        this.joinMatch({ mode: 'join', profile: this.profile, roomCode: urlRoomCode });
      } else {
        this.joinMatch({ mode: 'quick', profile: this.profile });
      }
    } else {
      this.emitHud(true);
    }

    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.paceTimerId !== null) window.clearTimeout(this.paceTimerId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private connectSocket(): void {
    if (this.destroyed || typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    this.ws = ws;

    ws.onopen = () => {
      if (this.destroyed) return;
      this.connected = true;
      this.callbacks.onError(null);
      if (this.pendingJoin) {
        this.sendMessage(this.pendingJoin);
        this.pendingJoin = null;
      }
      this.emitHud(true);
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as ServerMessage;
        this.handleServerMessage(msg);
      } catch {
        // Ignore malformed message
      }
    };

    ws.onclose = () => {
      this.connected = false;
      this.emitHud(true);
      if (!this.destroyed) {
        window.setTimeout(() => this.connectSocket(), 1500);
      }
    };
  }

  private sendMessage(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public joinMatch(opts: {
    mode: 'quick' | 'create' | 'join';
    profile: PlayerProfile;
    roomCode?: string;
  }): void {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.callbacks.onError(null);
    this.clearInputs();
    this.profile = sanitizeProfile(opts.profile);
    this.activeMapId = this.profile.mapId;

    const joinPayload: Extract<ClientMessage, { type: 'join' }> = {
      type: 'join',
      mode: opts.mode,
      name: this.profile.callsign,
      clanTag: this.profile.clanTag,
      skin: this.profile.skin,
      kit: this.profile.kit,
      nameColor: this.profile.nameColor,
      emblem: this.profile.emblem,
      mapId: this.profile.mapId,
      roomCode: opts.roomCode ? sanitizeRoomCode(opts.roomCode) : undefined,
    };

    this.phase = 'playing';
    this.syncBodyState();
    this.particles.clear();
    this.floatingTags = [];
    this.minimapPings = [];
    this.reconWaves = [];
    this.smokes = [];
    this.supplyPods = [];
    this.renderPos.clear();
    this.walkPhases.clear();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendMessage(joinPayload);
    } else {
      this.pendingJoin = joinPayload;
      this.connectSocket();
    }
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.emitHud(true);
  }

  public pauseMenu(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.clearInputs();
    this.sendIdleInput();
    this.syncBodyState();
    this.emitHud(true);
  }

  public resumeMatch(): void {
    if (this.phase !== 'paused') return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.clearInputs();
    this.phase = 'playing';
    this.syncBodyState();
    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.clearInputs();
    this.sendMessage({ type: 'leave' });
    this.phase = 'title';
    this.localPlayerId = null;
    this.roomCode = '';
    this.setupTitleDemoActors();
    this.syncBodyState();
    this.emitHud(true);
  }

  public selectSlot(slot: number): void {
    if (this.phase !== 'playing') return;
    this.sendMessage({ type: 'switchSlot', slot });
  }

  public useItem(item: 'medkit' | 'boost'): void {
    if (this.phase !== 'playing') return;
    this.sendMessage({ type: 'useItem', item });
  }

  public useTacticalKit(): void {
    if (this.phase !== 'playing') return;
    this.sendMessage({ type: 'useKit' });
  }

  public triggerThrowGrenade(): void {
    if (this.phase !== 'playing') return;
    this.sendMessage({
      type: 'throwGrenade',
      targetX: this.mouseWorldX,
      targetY: this.mouseWorldY,
    });
  }

  private handleServerMessage(msg: ServerMessage): void {
    if (msg.type === 'error') {
      this.callbacks.onError(msg.message);
      if (this.phase === 'playing' && !this.localPlayerId) {
        this.phase = 'title';
        this.syncBodyState();
      }
      this.emitHud(true);
      return;
    }

    if (msg.type === 'joined') {
      this.localPlayerId = msg.playerId;
      this.roomCode = msg.roomCode;
      this.activeMapId = sanitizeMapId(msg.mapId);
      this.totalPlayers = msg.totalPlayers;
      this.phase = 'playing';
      this.syncBodyState();
      this.emitHud(true);
      return;
    }

    if (msg.type === 'state') {
      if (this.phase === 'title') return;
      this.roomCode = msg.roomCode;
      this.activeMapId = sanitizeMapId(msg.mapId);
      this.humanPlayers = msg.humanPlayers;
      this.aliveCount = msg.aliveCount;
      this.totalPlayers = msg.totalPlayers;
      this.players = msg.players;
      this.inventory = msg.inventory;
      this.loot = msg.loot;
      this.projectiles = msg.projectiles;
      this.grenades = msg.grenades;
      this.smokes = msg.smokes ?? [];
      this.supplyPods = msg.supplyPods ?? [];
      this.zone = msg.zone;
      this.killFeed = msg.killFeed;
      this.damageDealt = msg.damageDealt;

      for (const p of this.players) {
        if (!this.renderPos.has(p.id)) {
          this.renderPos.set(p.id, { x: p.x, y: p.y, angle: p.angle });
          if (p.id === this.localPlayerId) {
            this.camX = p.x;
            this.camY = p.y;
          }
        }
      }
      this.emitHud(false);
      return;
    }

    if (msg.type === 'event') {
      const ev = msg.event;
      const local = this.getLocalPlayer();
      const listenerX = local ? local.x : this.camX;
      const listenerY = local ? local.y : this.camY;

      if (ev.kind === 'shot') {
        const dist = Math.hypot(ev.x - listenerX, ev.y - listenerY);
        const spec = WEAPONS[ev.weaponId];
        const vol = clamp(1 - dist / spec.noiseRadius, 0, 1);
        this.audio.playGunshot(ev.weaponId, vol);

        this.particles.emitBurst(
          ev.x,
          ev.y,
          4,
          45,
          150,
          '#E7E2D8',
          3,
          6.5,
          0.14,
          0.32,
          'circle',
          ev.angle,
          0.55,
        );
        const ejectAngle = ev.angle + Math.PI * 0.5;
        this.particles.spawnDecal(
          'shell',
          ev.x + Math.cos(ejectAngle) * 14,
          ev.y + Math.sin(ejectAngle) * 14,
          Math.random() * Math.PI * 2,
          3.8,
          14,
        );

        if (ev.ownerId === this.localPlayerId) {
          this.recoilOffset = Math.min(14, this.recoilOffset + spec.recoilKick);
          this.trauma = Math.min(1, this.trauma + spec.cameraShake);
        } else if (dist < spec.noiseRadius * 1.15) {
          this.minimapPings.push({
            id: this.nextPingId++,
            x: ev.x,
            y: ev.y,
            createdAt: performance.now(),
            kind: 'shot',
          });
          if (this.minimapPings.length > 16) this.minimapPings.shift();
        }
      } else if (ev.kind === 'hit') {
        this.particles.emitBurst(
          ev.x,
          ev.y,
          8,
          80,
          240,
          ev.armored ? '#FDE68A' : '#DC2626',
          2.2,
          4.5,
          0.12,
          0.26,
          'spark',
        );
        if (ev.attackerId === this.localPlayerId) {
          this.audio.playHitMarker(ev.armored);
          this.floatingTags.push({
            x: ev.x,
            y: ev.y - 14,
            vy: -38,
            text: `-${ev.damage}`,
            color: ev.armored ? '#93C5FD' : '#FEF08A',
            life: 0.65,
            maxLife: 0.65,
          });
        }
      } else if (ev.kind === 'explosion') {
        const dist = Math.hypot(ev.x - listenerX, ev.y - listenerY);
        const vol = clamp(1 - dist / 1400, 0, 1);
        this.audio.playExplosion(vol);
        this.trauma = Math.min(1, this.trauma + 0.52 * vol);
        this.particles.emitShockwave(ev.x, ev.y, ev.radius, '#F97316', 0.36);
        this.particles.emitBurst(ev.x, ev.y, 28, 90, 380, '#F59E0B', 5, 12, 0.25, 0.55, 'circle');
        this.particles.emitBurst(ev.x, ev.y, 16, 150, 440, '#FEF08A', 2.5, 4.8, 0.14, 0.3, 'spark');
        this.particles.spawnDecal('scorch', ev.x, ev.y, Math.random() * Math.PI * 2, 54, 30);
        this.minimapPings.push({
          id: this.nextPingId++,
          x: ev.x,
          y: ev.y,
          createdAt: performance.now(),
          kind: 'explosion',
        });
      } else if (ev.kind === 'pickup' && ev.playerId === this.localPlayerId) {
        this.audio.playPickup();
        if (local) {
          this.floatingTags.push({
            x: local.x,
            y: local.y - 26,
            vy: -34,
            text: `+ ${ev.label}`,
            color: '#FDE68A',
            life: 0.9,
            maxLife: 0.9,
          });
        }
      } else if (ev.kind === 'hurt') {
        this.audio.playHurt();
        this.trauma = Math.min(1, this.trauma + 0.32);
        if (local) {
          this.damageIndicatorAngle = Math.atan2(ev.fromY - local.y, ev.fromX - local.x);
          this.damageIndicatorAlpha = 1;
        }
      } else if (ev.kind === 'kit') {
        const dist = Math.hypot(ev.x - listenerX, ev.y - listenerY);
        const vol = clamp(1 - dist / 1100, 0, 1);
        this.audio.playKitTrigger(ev.kit, ev.ownerId === this.localPlayerId ? 1 : vol);
        if (ev.kit === 'recon') {
          this.reconWaves.push({
            x: ev.x,
            y: ev.y,
            radius: 20,
            maxRadius: ev.radius ?? 680,
            age: 0,
            duration: 0.72,
          });
          if (ev.ownerId === this.localPlayerId) {
            this.floatingTags.push({
              x: ev.x,
              y: ev.y - 30,
              vy: -30,
              text: 'RECON PULSE',
              color: '#38BDF8',
              life: 0.9,
              maxLife: 0.9,
            });
          }
        } else if (ev.kit === 'dash') {
          this.particles.emitBurst(ev.x, ev.y, 12, 60, 210, '#FDE68A', 3, 7, 0.16, 0.32, 'circle');
        } else if (ev.kit === 'smoke') {
          this.particles.emitBurst(ev.x, ev.y, 14, 30, 140, '#CBD5E1', 8, 18, 0.35, 0.65, 'circle');
        } else if (ev.kit === 'aegis') {
          this.particles.emitShockwave(ev.x, ev.y, 72, '#34D399', 0.34);
          if (ev.ownerId === this.localPlayerId) {
            this.floatingTags.push({
              x: ev.x,
              y: ev.y - 30,
              vy: -30,
              text: 'AEGIS OVERDRIVE',
              color: '#34D399',
              life: 0.95,
              maxLife: 0.95,
            });
          }
        }
      } else if (ev.kind === 'supplyPod') {
        this.audio.playSupplyPod(ev.status);
        if (ev.status === 'landed') {
          this.particles.emitShockwave(ev.x, ev.y, 120, '#F59E0B', 0.45);
          this.particles.emitBurst(ev.x, ev.y, 18, 60, 240, '#FDE68A', 4, 9, 0.25, 0.5, 'circle');
        } else if (ev.status === 'opened') {
          this.particles.emitBurst(ev.x, ev.y, 16, 50, 190, '#FBBF24', 3, 6, 0.2, 0.4, 'spark');
          this.floatingTags.push({
            x: ev.x,
            y: ev.y - 26,
            vy: -32,
            text: 'SUPPLY POD CRACKED',
            color: '#FBBF24',
            life: 1.1,
            maxLife: 1.1,
          });
        }
      } else if (ev.kind === 'bounty') {
        this.audio.playBountySting();
        if (local && ev.killerId === this.localPlayerId) {
          this.floatingTags.push({
            x: local.x,
            y: local.y - 34,
            vy: -34,
            text: ev.label,
            color: '#FBBF24',
            life: 1.25,
            maxLife: 1.25,
          });
        }
      }
      return;
    }

    if (msg.type === 'matchOver') {
      this.phase = msg.summary.outcome;
      this.clearInputs();
      this.syncBodyState();
      this.audio.playOutcome(msg.summary.outcome === 'victory');
      this.emitHud(true);
      this.callbacks.onMatchOver(msg.summary);
    }
  }

  private updateCanvasSize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.viewW = Math.max(320, Math.round(rect.width || window.innerWidth));
    this.viewH = Math.max(240, Math.round(rect.height || window.innerHeight));
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: sx - this.viewW / 2 + this.camX,
      y: sy - this.viewH / 2 + this.camY,
    };
  }

  private clearInputs(): void {
    this.keysHeld.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.crouching = false;
  }

  private sendIdleInput(): void {
    this.sendMessage({
      type: 'input',
      moveX: 0,
      moveY: 0,
      aimAngle: this.getLocalPlayer()?.angle ?? 0,
      firing: false,
      sprinting: false,
      crouching: false,
      ads: false,
    });
  }

  private syncBodyState(): void {
    if (typeof document === 'undefined') return;
    document.body.dataset.state = this.phase === 'victory' ? 'gameover' : this.phase;
  }

  private getLocalPlayer(): CombatantSnapshot | null {
    if (!this.localPlayerId) return null;
    return this.players.find((p) => p.id === this.localPlayerId) || null;
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (
      document.activeElement instanceof HTMLInputElement ||
      document.activeElement instanceof HTMLTextAreaElement
    ) {
      return;
    }

    const code = e.code;
    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.joinMatch({ mode: 'quick', profile: this.profile });
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase === 'playing') {
      if (code === 'Escape' || code === 'KeyP') {
        e.preventDefault();
        this.pauseMenu();
        return;
      }
      if (code === 'Digit1') {
        this.selectSlot(0);
        return;
      }
      if (code === 'Digit2') {
        this.selectSlot(1);
        return;
      }
      if (code === 'Digit3') {
        this.selectSlot(2);
        return;
      }
      if (code === 'KeyR' && !e.repeat) {
        this.audio.playReload();
        this.sendMessage({ type: 'reload' });
        return;
      }
      if (code === 'KeyF' && !e.repeat) {
        this.sendMessage({ type: 'loot' });
        return;
      }
      if ((code === 'KeyH' || code === 'Digit4') && !e.repeat) {
        this.useItem('medkit');
        return;
      }
      if (code === 'Digit5' && !e.repeat) {
        this.useItem('boost');
        return;
      }
      if (code === 'KeyE' && !e.repeat) {
        this.useTacticalKit();
        return;
      }
      if (code === 'KeyG' && !e.repeat) {
        this.triggerThrowGrenade();
        return;
      }
      if (code === 'KeyC' && !e.repeat) {
        this.crouching = !this.crouching;
        return;
      }
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      this.keysHeld.add(code);
    } else if (this.phase === 'paused') {
      if (code === 'Escape' || code === 'KeyP') {
        e.preventDefault();
        this.resumeMatch();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private handleWindowBlur = (): void => {
    this.clearInputs();
    if (this.phase === 'playing') this.sendIdleInput();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
      if (this.phase === 'playing') this.sendIdleInput();
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    this.hasPointerMoved = true;
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
    const w = this.screenToWorld(e.clientX, e.clientY);
    this.mouseWorldX = w.x;
    this.mouseWorldY = w.y;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    this.hasPointerMoved = true;
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
    const w = this.screenToWorld(e.clientX, e.clientY);
    this.mouseWorldX = w.x;
    this.mouseWorldY = w.y;
    if (e.button === 0) this.mouseLeftDown = true;
    if (e.button === 2) this.mouseRightDown = true;
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseLeftDown = false;
    if (e.button === 2) this.mouseRightDown = false;
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    const local = this.getLocalPlayer();
    if (!local) return;
    const available = [0, 1, 2].filter((idx) => local.slots[idx] !== null);
    if (available.length <= 1) return;
    const curPos = available.indexOf(local.activeSlot);
    const dir = e.deltaY > 0 ? 1 : -1;
    const nextSlot = available[(curPos + dir + available.length) % available.length];
    this.selectSlot(nextSlot);
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private loop = (nowMs: number): void => {
    if (this.destroyed) return;
    const frameStart = performance.now();
    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    const dt = clamp(rawDt, 0.001, 0.05);

    this.time += dt;
    this.trauma = Math.max(0, this.trauma - dt * 2.6);
    this.recoilOffset = Math.max(0, this.recoilOffset - dt * 36);
    this.damageIndicatorAlpha = Math.max(0, this.damageIndicatorAlpha - dt * 1.15);
    this.particles.update(dt);
    this.updateFloatingTags(dt);
    this.updateReconWaves(dt);

    if (this.phase === 'title') {
      this.updateTitleCamera(dt);
    } else if (this.phase === 'playing') {
      this.updatePlayingClient(dt);
    }

    const interpolatedPlayers = this.players.map((p) => {
      const rp = this.renderPos.get(p.id);
      if (!rp) return p;
      return {
        ...p,
        x: rp.x,
        y: rp.y,
        angle: p.id === this.localPlayerId ? this.computeLocalAimAngle(rp.x, rp.y) : rp.angle,
      };
    });

    const shakeMag = this.trauma * this.trauma * 16;
    const shakeX = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;

    const renderState = {
      phase: this.phase,
      mapId: this.activeMapId,
      time: this.time,
      camX: this.camX,
      camY: this.camY,
      shakeX,
      shakeY,
      localPlayerId: this.localPlayerId,
      players: interpolatedPlayers,
      walkPhases: this.walkPhases,
      loot: this.loot,
      projectiles: this.projectiles,
      grenades: this.grenades,
      smokes: this.smokes,
      supplyPods: this.supplyPods,
      reconWaves: this.reconWaves,
      zone: this.zone,
      particles: this.particles,
      floatingTags: this.floatingTags,
      mouseWorldX: this.mouseWorldX,
      mouseWorldY: this.mouseWorldY,
      minimapPings: this.minimapPings,
      damageIndicatorAngle: this.damageIndicatorAngle,
      damageIndicatorAlpha: this.damageIndicatorAlpha,
      recoilOffset: this.recoilOffset,
    };

    this.renderer.render(this.ctx, this.viewW, this.viewH, renderState);

    this.minimapAccum += dt;
    if (this.minimapCanvas && (this.phase === 'playing' || this.phase === 'paused') && this.minimapAccum >= 0.066) {
      this.minimapAccum = 0;
      const mCtx = this.minimapCanvas.getContext('2d');
      if (mCtx) {
        this.renderer.renderMinimap(mCtx, this.minimapCanvas.width, renderState);
      }
    }

    const frameElapsed = performance.now() - frameStart;
    if (frameElapsed > 8) {
      this.paceTimerId = window.setTimeout(() => {
        if (!this.destroyed) this.rafId = requestAnimationFrame(this.loop);
      }, 24);
    } else {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private updateTitleCamera(dt: number): void {
    const halfW = this.viewW / 2;
    const halfH = this.viewH / 2;
    // Frame the right-hand open area so the player's customized operator & landmarks shine next to the left-third lobby
    const rawX = 1520 + Math.cos(this.time * 0.16) * 210;
    const rawY = 1410 + Math.sin(this.time * 0.2) * 150;
    const targetX = clamp(rawX, halfW + 12, MAP_SIZE - halfW - 12);
    const targetY = clamp(rawY, halfH + 12, MAP_SIZE - halfH - 12);
    this.camX += (targetX - this.camX) * Math.min(1, dt * 2.5);
    this.camY += (targetY - this.camY) * Math.min(1, dt * 2.5);
    if (this.players[0]) {
      this.players[0].angle = -0.35 + Math.sin(this.time * 0.65) * 0.42;
    }
  }

  private computeLocalAimAngle(px: number, py: number): number {
    if (!this.hasPointerMoved) return 0;
    return Math.atan2(this.mouseWorldY - py, this.mouseWorldX - px);
  }

  private updatePlayingClient(dt: number): void {
    for (const p of this.players) {
      const rp = this.renderPos.get(p.id);
      if (!rp) {
        this.renderPos.set(p.id, { x: p.x, y: p.y, angle: p.angle });
        continue;
      }
      const prevX = rp.x;
      const prevY = rp.y;
      const lerpFactor = Math.min(1, dt * (p.id === this.localPlayerId ? 20 : 14));
      rp.x += (p.x + p.vx * 0.025 - rp.x) * lerpFactor;
      rp.y += (p.y + p.vy * 0.025 - rp.y) * lerpFactor;
      rp.angle = p.angle;

      // Gait-synced boot stride animation driven strictly by world distance moved
      const movedDist = Math.hypot(rp.x - prevX, rp.y - prevY);
      if (movedDist > 0.15) {
        const curPhase = this.walkPhases.get(p.id) ?? 0;
        this.walkPhases.set(p.id, curPhase + movedDist * 0.12);
      }

      if (p.id === this.localPlayerId) {
        this.footprintAccum += movedDist;
        if (this.footprintAccum >= 38) {
          this.footprintAccum = 0;
          this.particles.spawnDecal('footprint', rp.x, rp.y + 8, Math.atan2(p.vy, p.vx), 4.2, 5.5);
        }
      }
    }

    for (const proj of this.projectiles) {
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
    }

    const local = this.getLocalPlayer();
    const localRender = this.localPlayerId ? this.renderPos.get(this.localPlayerId) : null;
    const focusX = localRender ? localRender.x : local ? local.x : this.camX;
    const focusY = localRender ? localRender.y : local ? local.y : this.camY;

    if (this.hasPointerMoved) {
      const w = this.screenToWorld(this.mouseClientX, this.mouseClientY);
      this.mouseWorldX = w.x;
      this.mouseWorldY = w.y;
    } else {
      this.mouseWorldX = focusX + 190;
      this.mouseWorldY = focusY;
    }

    const activeWepId = local?.slots[local.activeSlot]?.weaponId ?? 'p1911';
    const lookCap = this.mouseRightDown ? WEAPONS[activeWepId].adsLookAhead : 86;
    const lookMult = this.mouseRightDown ? 0.38 : 0.14;
    const lookX = clamp((this.mouseWorldX - focusX) * lookMult, -lookCap, lookCap);
    const lookY = clamp((this.mouseWorldY - focusY) * lookMult, -lookCap * 0.72, lookCap * 0.72);

    const halfW = this.viewW / 2;
    const halfH = this.viewH / 2;
    const targetCamX = clamp(focusX + lookX, halfW, MAP_SIZE - halfW);
    const targetCamY = clamp(focusY + lookY, halfH, MAP_SIZE - halfH);
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 9);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 9);

    this.inputSendAccum += dt;
    if (this.inputSendAccum >= 0.04) {
      this.inputSendAccum = 0;
      let moveX = 0;
      let moveY = 0;
      if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveY -= 1;
      if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveY += 1;
      if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveX -= 1;
      if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveX += 1;
      const len = Math.hypot(moveX, moveY);
      if (len > 0) {
        moveX /= len;
        moveY /= len;
      }

      const sprinting = this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight');
      if (sprinting) this.crouching = false;

      this.sendMessage({
        type: 'input',
        moveX,
        moveY,
        aimAngle: this.computeLocalAimAngle(focusX, focusY),
        firing: this.mouseLeftDown,
        sprinting,
        crouching: this.crouching,
        ads: this.mouseRightDown,
      });
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.09) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }
  }

  private updateFloatingTags(dt: number): void {
    for (let i = this.floatingTags.length - 1; i >= 0; i--) {
      const t = this.floatingTags[i];
      t.y += t.vy * dt;
      t.life -= dt;
      if (t.life <= 0) this.floatingTags.splice(i, 1);
    }
  }

  private updateReconWaves(dt: number): void {
    for (let i = this.reconWaves.length - 1; i >= 0; i--) {
      const w = this.reconWaves[i];
      w.age += dt;
      const t = clamp(w.age / w.duration, 0, 1);
      w.radius = 24 + (w.maxRadius - 24) * (1 - (1 - t) * (1 - t));
      if (w.age >= w.duration) {
        this.reconWaves.splice(i, 1);
      }
    }
  }

  private emitHud(force: boolean): void {
    const local = this.getLocalPlayer();
    const localRender = this.localPlayerId ? this.renderPos.get(this.localPlayerId) : null;
    const px = localRender ? localRender.x : local?.x ?? MAP_SIZE / 2;
    const py = localRender ? localRender.y : local?.y ?? MAP_SIZE / 2;
    const aimAngle = this.computeLocalAimAngle(px, py);

    let nearbyLoot: LootItem | null = null;
    let nearbySupplyPod: SupplyPodSnapshot | null = null;
    if (local) {
      for (const pod of this.supplyPods) {
        if (pod.status === 'landed' && Math.hypot(pod.x - local.x, pod.y - local.y) <= 86) {
          nearbySupplyPod = pod;
          break;
        }
      }
      let bestDist = 72;
      for (const item of this.loot) {
        const d = Math.hypot(item.x - local.x, item.y - local.y);
        if (d < bestDist) {
          bestDist = d;
          nearbyLoot = item;
        }
      }
    }

    const activeSupplyPod =
      this.supplyPods.find((p) => p.status === 'incoming') ||
      this.supplyPods.find((p) => p.status === 'landed') ||
      null;

    const kitId = local ? local.kit : this.profile.kit;
    const snapshot: HudSnapshot = {
      phase: this.phase,
      connected: this.connected,
      roomCode: this.roomCode,
      mapId: this.activeMapId,
      humanPlayers: this.humanPlayers,
      aliveCount: this.aliveCount,
      totalPlayers: this.totalPlayers,
      callsign: local ? local.name : this.profile.callsign,
      clanTag: local ? local.clanTag : this.profile.clanTag,
      nameColor: local ? local.nameColor : this.profile.nameColor,
      emblem: local ? local.emblem : this.profile.emblem,
      skin: local ? local.skin : this.profile.skin,
      kit: kitId,
      kitCooldown: local ? Math.ceil(local.kitCooldown) : 0,
      kitMaxCooldown: local ? local.kitMaxCooldown : TACTICAL_KITS[kitId].cooldownSec,
      kitActiveTimer: local ? Math.round(local.kitActiveTimer * 10) / 10 : 0,
      bountyTier: local ? local.bountyTier : 0,
      isHvt: local ? local.isHvt : false,
      hp: local ? local.hp : 100,
      maxHp: local ? local.maxHp : 100,
      boost: local ? local.boost : 0,
      stamina: this.inventory.stamina,
      helmetLevel: local ? local.helmetLevel : 0,
      helmetDurability: local ? local.helmetDurability : 0,
      vestLevel: local ? local.vestLevel : 0,
      vestDurability: local ? local.vestDurability : 0,
      stance: local ? local.stance : 'stand',
      ads: local ? local.ads : false,
      aimHeadingDeg: angleToCompassHeading(aimAngle),
      kills: local ? local.kills : 0,
      damageDealt: this.damageDealt,
      activeSlot: local ? local.activeSlot : 2,
      slots: local
        ? local.slots
        : [null, null, { weaponId: 'p1911', ammo: WEAPONS.p1911.magSize }],
      ammo: { ...this.inventory.ammo },
      medkits: this.inventory.medkits,
      boosts: this.inventory.boosts,
      grenades: this.inventory.grenades,
      reloading: local ? local.reloading : false,
      reloadProgress: local ? Math.round(local.reloadProgress * 20) / 20 : 1,
      healingKind: local ? local.healingKind : null,
      healProgress: local ? Math.round(local.healProgress * 20) / 20 : 0,
      nearbyLoot,
      nearbySupplyPod,
      activeSupplyPod: activeSupplyPod
        ? { ...activeSupplyPod, countdown: Math.ceil(activeSupplyPod.countdown) }
        : null,
      zone: {
        ...this.zone,
        phaseTimer: Math.ceil(this.zone.phaseTimer),
      },
      inBlueZone: local ? isOutsideSafeZone(local.x, local.y, this.zone) : false,
      killFeed: this.killFeed,
      muted: this.audio.isMuted(),
      damageIndicatorAngle: this.damageIndicatorAngle,
      damageIndicatorAlpha: Math.round(this.damageIndicatorAlpha * 10) / 10,
    };

    const key = JSON.stringify(snapshot);
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.callbacks.onHudUpdate(snapshot);
  }
}
