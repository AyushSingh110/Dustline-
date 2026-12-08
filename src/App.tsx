/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { StatusModals } from './components/StatusModals';
import { TitleScreen } from './components/TitleScreen';
import { DEFAULT_PROFILE, MAP_SIZE, TACTICAL_KITS, WEAPONS, ZONE_PHASES } from './game/config';
import { MultiplayerGameEngine } from './game/engine';
import { sanitizeMapId, sanitizeProfile } from './game/rules';
import type { HudSnapshot, MatchSummary, PlayerProfile } from './game/types';

const PROFILE_STORAGE_KEY = 'dustline_profile_v2';

function loadSavedProfile(): PlayerProfile {
  if (typeof window === 'undefined') return { ...DEFAULT_PROFILE };
  const params = new URLSearchParams(window.location.search);
  const urlMap = params.get('map');
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      const profile = sanitizeProfile(parsed);
      if (urlMap) profile.mapId = sanitizeMapId(urlMap);
      return profile;
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
  const base = { ...DEFAULT_PROFILE };
  if (urlMap) base.mapId = sanitizeMapId(urlMap);
  return base;
}

function createInitialHud(profile: PlayerProfile): HudSnapshot {
  return {
    phase: 'title',
    connected: false,
    roomCode: '',
    mapId: profile.mapId,
    humanPlayers: 1,
    aliveCount: 16,
    totalPlayers: 16,
    callsign: profile.callsign,
    clanTag: profile.clanTag,
    nameColor: profile.nameColor,
    emblem: profile.emblem,
    skin: profile.skin,
    kit: profile.kit,
    kitCooldown: 0,
    kitMaxCooldown: TACTICAL_KITS[profile.kit].cooldownSec,
    kitActiveTimer: 0,
    bountyTier: 0,
    isHvt: false,
    hp: 100,
    maxHp: 100,
    boost: 0,
    stamina: 100,
    helmetLevel: 0,
    helmetDurability: 0,
    vestLevel: 0,
    vestDurability: 0,
    stance: 'stand',
    ads: false,
    aimHeadingDeg: 90,
    kills: 0,
    damageDealt: 0,
    activeSlot: 2,
    slots: [null, null, { weaponId: 'p1911', ammo: WEAPONS.p1911.magSize }],
    ammo: { '45acp': 36, '556': 0, '762': 0, '12g': 0 },
    medkits: 1,
    boosts: 1,
    grenades: 1,
    reloading: false,
    reloadProgress: 1,
    healingKind: null,
    healProgress: 0,
    nearbyLoot: null,
    nearbySupplyPod: null,
    activeSupplyPod: null,
    zone: {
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
    },
    inBlueZone: false,
    killFeed: [],
    muted: false,
    damageIndicatorAngle: null,
    damageIndicatorAlpha: 0,
  };
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MultiplayerGameEngine | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadSavedProfile());
  const [hud, setHud] = useState<HudSnapshot>(() => createInitialHud(profile));
  const [summary, setSummary] = useState<MatchSummary | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const urlParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const initialRoomCode = (urlParams?.get('room') || '').toUpperCase().slice(0, 6);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const roomParam = params.get('room') || undefined;

    const engine = new MultiplayerGameEngine(
      canvas,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onMatchOver: (matchSummary) => setSummary(matchSummary),
        onError: (msg) => setErrorMessage(msg),
      },
      profile,
    );
    engineRef.current = engine;
    engine.mount(autostart, roomParam);

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // Mount simulation engine exactly once per component lifecycle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setMinimapCanvas(
      hud.phase === 'playing' || hud.phase === 'paused' ? minimapRef.current : null,
    );
  }, [hud.phase]);

  const handleUpdateProfile = (patch: Partial<PlayerProfile>) => {
    setProfile((prev) => {
      // Allow live typing in callsign input (including temporary empty string) while keeping sanitized persisted copy
      const rawNext: PlayerProfile = { ...prev, ...patch };
      const sanitized = sanitizeProfile(rawNext);
      try {
        window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(sanitized));
      } catch {
        // Ignore storage write errors
      }
      engineRef.current?.setPreviewProfile(sanitized);
      return rawNext;
    });
  };

  const getCleanProfile = (): PlayerProfile => sanitizeProfile(profile);

  const handleQuickMatch = () => {
    const clean = getCleanProfile();
    setProfile(clean);
    setSummary(null);
    setErrorMessage(null);
    engineRef.current?.joinMatch({ mode: 'quick', profile: clean });
  };

  const handleCreateRoom = () => {
    const clean = getCleanProfile();
    setProfile(clean);
    setSummary(null);
    setErrorMessage(null);
    engineRef.current?.joinMatch({ mode: 'create', profile: clean });
  };

  const handleJoinRoom = (code: string) => {
    const clean = getCleanProfile();
    setProfile(clean);
    setSummary(null);
    setErrorMessage(null);
    engineRef.current?.joinMatch({ mode: 'join', profile: clean, roomCode: code });
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#181A16]">
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className={`block w-full h-full ${hud.phase === 'playing' ? 'playing-cursor' : ''}`}
      />

      {hud.phase === 'title' && (
        <TitleScreen
          profile={profile}
          initialRoomCode={initialRoomCode}
          errorMessage={errorMessage}
          onUpdateProfile={handleUpdateProfile}
          onQuickMatch={handleQuickMatch}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          minimapRef={minimapRef}
          onSelectSlot={(slot) => engineRef.current?.selectSlot(slot)}
          onUseItem={(item) => engineRef.current?.useItem(item)}
          onUseKit={() => engineRef.current?.useTacticalKit()}
          onThrowGrenade={() => engineRef.current?.triggerThrowGrenade()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onPause={() => engineRef.current?.pauseMenu()}
        />
      )}

      <StatusModals
        phase={hud.phase}
        roomCode={hud.roomCode}
        mapId={hud.mapId}
        summary={summary}
        onResume={() => engineRef.current?.resumeMatch()}
        onPlayAgain={handleQuickMatch}
        onReturnTitle={() => {
          setSummary(null);
          engineRef.current?.returnToTitle();
        }}
      />
    </main>
  );
}
