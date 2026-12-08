import { useEffect, useState, type RefObject } from 'react';
import { EMBLEMS, getMapDefinition, NAME_COLORS, TACTICAL_KITS, WEAPONS } from '../game/config';
import { formatOperatorName, getBountyLabel } from '../game/rules';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  minimapRef: RefObject<HTMLCanvasElement | null>;
  onSelectSlot: (slot: number) => void;
  onUseItem: (item: 'medkit' | 'boost') => void;
  onUseKit: () => void;
  onThrowGrenade: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function getCardinalLabel(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export function GameHud({
  hud,
  minimapRef,
  onSelectSlot,
  onUseItem,
  onUseKit,
  onThrowGrenade,
  onToggleMute,
  onPause,
}: GameHudProps) {
  const [ghostHp, setGhostHp] = useState(hud.hp);
  const [copiedRoom, setCopiedRoom] = useState(false);

  useEffect(() => {
    if (hud.hp >= ghostHp) {
      setGhostHp(hud.hp);
      return;
    }
    const timer = window.setTimeout(() => setGhostHp(hud.hp), 260);
    return () => window.clearTimeout(timer);
  }, [hud.hp, ghostHp]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (ghostHp / hud.maxHp) * 100));
  const isCritical = hud.hp <= 30;
  const mapDef = getMapDefinition(hud.mapId);
  const accentHex = NAME_COLORS[hud.nameColor]?.hex ?? '#FBBF24';
  const emblemGlyph = EMBLEMS[hud.emblem]?.glyph ?? '⌖';
  const operatorLabel = formatOperatorName(hud.callsign, hud.clanTag);
  const kitSpec = TACTICAL_KITS[hud.kit] ?? TACTICAL_KITS.recon;
  const kitReady = hud.kitCooldown <= 0.05;
  const kitActive = hud.kitActiveTimer > 0.05;
  const kitChargePct = kitActive
    ? Math.max(0, Math.min(100, (hud.kitActiveTimer / Math.max(0.1, kitSpec.activeDurationSec)) * 100))
    : kitReady
      ? 100
      : Math.max(0, Math.min(100, (1 - hud.kitCooldown / Math.max(1, hud.kitMaxCooldown)) * 100));
  const bountyLabel = getBountyLabel(hud.bountyTier, hud.isHvt);

  const copyRoomCode = () => {
    if (!hud.roomCode) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${hud.roomCode}&autostart=1`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopiedRoom(true);
    window.setTimeout(() => setCopiedRoom(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3.5 sm:p-4">
      {/* TOP PERIMETER ROW */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Room Invite + Active Map + Live Kill Feed */}
        <div className="flex flex-col gap-2 max-w-[350px]">
          {hud.roomCode && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                copyRoomCode();
              }}
              aria-label={`Copy invite link for room ${hud.roomCode} on ${mapDef.name}`}
              className="pointer-events-auto self-start flex items-center gap-2 bg-[#151714]/90 hover:bg-[#232621] border border-[#3E4239] px-3 py-1.5 text-left transition-colors cursor-pointer"
            >
              <span className="text-[11px] font-semibold text-[#EAE3D5] whitespace-nowrap">
                {mapDef.name}
              </span>
              <span className="text-[#6E6B62]" aria-hidden="true">·</span>
              <span className="font-mono-num text-xs font-bold text-[#F59E0B] tracking-widest">
                {hud.roomCode}
              </span>
              <span className="text-[11px] text-[#B8B4A7] whitespace-nowrap">
                · {hud.humanPlayers} {hud.humanPlayers === 1 ? 'Player' : 'Players'}
              </span>
              <span className="text-[10px] font-semibold text-[#D6D0C4] ml-1 whitespace-nowrap">
                {copiedRoom ? 'Copied' : 'Invite'}
              </span>
            </button>
          )}

          {/* Live Kill Feed */}
          {hud.killFeed.length > 0 && (
            <div className="flex flex-col gap-1" aria-label="Kill Feed">
              {hud.killFeed.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className={`px-2.5 py-1 text-[11px] font-medium bg-[#141512]/88 border ${
                    entry.isHvtBounty
                      ? 'border-[#FBBF24] text-[#FEF3C7]'
                      : entry.isSelfInvolved
                        ? 'border-[#D97706]/80 text-[#F5EFE6]'
                        : 'border-[#383B33] text-[#CBC6BA]'
                  }`}
                >
                  {entry.isHvtBounty && (
                    <span className="font-mono-num text-[10px] font-bold text-[#FBBF24] mr-1.5">
                      ★ HVT
                    </span>
                  )}
                  <span className={entry.isZone ? 'text-[#60A5FA]' : 'text-[#FDE68A]'}>
                    {entry.killerName}
                  </span>{' '}
                  <span className="text-[#8E8B80]">[{entry.weaponLabel}]</span>{' '}
                  <span className="text-[#F87171]">✕</span>{' '}
                  <span>{entry.victimName}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top-Center: Tactical Heading Compass + Alive & Kills Counter + Live World Events */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-4 bg-[#151714]/92 border border-[#3F433A] px-4 py-1.5 shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-num text-xl font-bold leading-none text-[#F5EFE6]">
                {hud.aliveCount}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#9C988B]">
                Alive
              </span>
            </div>

            <div className="w-px h-5 bg-[#383B33]" aria-hidden="true" />

            {/* Tactical Heading Compass */}
            <div className="flex items-center gap-2 min-w-[92px] justify-center">
              <span className="font-display text-base font-bold tracking-wider text-[#F59E0B]">
                {getCardinalLabel(hud.aimHeadingDeg)}
              </span>
              <span className="font-mono-num text-xs font-bold text-[#D6D0C4]">
                {String(hud.aimHeadingDeg).padStart(3, '0')}°
              </span>
            </div>

            <div className="w-px h-5 bg-[#383B33]" aria-hidden="true" />

            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-num text-xl font-bold leading-none text-[#F59E0B]">
                {hud.kills}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#9C988B]">
                Kills
              </span>
            </div>

            {bountyLabel && (
              <>
                <div className="w-px h-5 bg-[#383B33]" aria-hidden="true" />
                <span
                  className={`font-mono-num text-[11px] font-bold tracking-wider whitespace-nowrap ${
                    hud.isHvt ? 'text-[#FBBF24]' : 'text-[#FB923C]'
                  }`}
                >
                  {bountyLabel}
                </span>
              </>
            )}
          </div>

          {hud.inBlueZone && (
            <div className="bg-[#1D4ED8]/92 border border-[#93C5FD] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
              Outside Perimeter — Stormfront Damage
            </div>
          )}

          {!hud.inBlueZone && hud.activeSupplyPod && (
            <div className="bg-[#181713]/92 border border-[#F59E0B]/85 px-3 py-0.5 text-[11px] font-semibold tracking-wider text-[#FDE68A] flex items-center gap-2">
              <span className="font-mono-num font-bold text-[#F59E0B]">◆ SUPPLY POD</span>
              <span>
                {hud.activeSupplyPod.status === 'incoming'
                  ? `Dropping in ${Math.max(1, Math.ceil(hud.activeSupplyPod.countdown))}s`
                  : 'Landed — Marked on Radar'}
              </span>
            </div>
          )}
        </div>

        {/* Top-Right: Tactical Minimap + Stormfront Countdown + Utility Controls */}
        <div className="flex items-start gap-2">
          <div className="flex flex-col items-end gap-1.5">
            <div className="bg-[#151714]/92 border border-[#44483E] p-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.5)]">
              <canvas
                ref={minimapRef}
                width={156}
                height={156}
                data-testid="tactical-minimap"
                className="block w-[136px] h-[136px] sm:w-[156px] sm:h-[156px]"
              />
              <div className="flex items-center justify-between gap-2 pt-1.5 px-0.5 text-[11px]">
                <span
                  className={`font-semibold uppercase tracking-wider ${
                    hud.zone.shrinking ? 'text-[#60A5FA]' : 'text-[#CBC6BA]'
                  }`}
                >
                  {hud.zone.shrinking
                    ? `Storm ${hud.zone.phase} Closing`
                    : `Perimeter ${hud.zone.phase}`}
                </span>
                <span className="font-mono-num font-bold text-[#F5EFE6]">
                  {formatTimer(hud.zone.phaseTimer)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-9 h-9 flex items-center justify-center bg-[#151714]/92 hover:bg-[#262923] border border-[#42463D] text-[#E6E0D3] cursor-pointer"
            >
              {hud.muted ? (
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                  <path d="M19 5a9 9 0 0 1 0 14" />
                </svg>
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause menu (Esc)"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-9 h-9 flex items-center justify-center bg-[#151714]/92 hover:bg-[#262923] border border-[#42463D] text-[#E6E0D3] cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" />
                <rect x="14" y="5" width="4" height="14" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM-CENTER TACTICAL COMMAND DOCK */}
      <div className="flex flex-col items-center gap-2">
        {/* Contextual Loot / Supply Pod / Healing Channel Prompt */}
        {hud.healingKind && (
          <div className="bg-[#151714]/92 border border-[#10B981] px-4 py-1.5 text-xs font-semibold text-[#F5EFE6]">
            {hud.healingKind === 'medkit' ? 'Applying Trauma Kit' : 'Injecting Adrenaline Stim'} ·{' '}
            <span className="font-mono-num text-[#34D399]">
              {Math.round(hud.healProgress * 100)}%
            </span>
          </div>
        )}

        {!hud.healingKind && hud.nearbySupplyPod && (
          <div className="bg-[#191712]/94 border border-[#F59E0B] px-3.5 py-1 text-xs font-semibold text-[#FEF3C7]">
            Press <span className="font-mono-num font-bold text-white">[F]</span> to crack Orbital Supply Pod
          </div>
        )}

        {!hud.healingKind && !hud.nearbySupplyPod && hud.nearbyLoot && (
          <div className="bg-[#151714]/92 border border-[#D97706] px-3.5 py-1 text-xs font-semibold text-[#FDE68A]">
            Press <span className="font-mono-num font-bold text-white">[F]</span> to pick up{' '}
            {hud.nearbyLoot.label}
          </div>
        )}

        {/* Main Vitality + Armor + Field Kit + Tactical Consumables Row */}
        <div className="flex items-end gap-2 flex-wrap justify-center">
          {/* Helmet & Vest Tier Readout */}
          <div className="flex items-center gap-2 bg-[#151714]/92 border border-[#3E4239] px-3 py-2">
            <div className="flex items-center gap-1.5" aria-label={`Helmet Level ${hud.helmetLevel}`}>
              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                <path
                  d="M4 13a8 8 0 0 1 16 0v3H4v-3z"
                  fill={hud.helmetLevel > 0 ? '#E5DFD2' : '#4A4D45'}
                  stroke="#121311"
                  strokeWidth="1.8"
                />
              </svg>
              <span className="font-mono-num text-xs font-bold text-[#F5EFE6]">
                Lv.{hud.helmetLevel}
              </span>
            </div>
            <div className="w-px h-4 bg-[#383B33]" aria-hidden="true" />
            <div className="flex items-center gap-1.5" aria-label={`Vest Level ${hud.vestLevel}`}>
              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                <path
                  d="M6 4h4l2 3 2-3h4l2 5-2 2v9H6v-9L4 9l2-5z"
                  fill={hud.vestLevel > 0 ? '#E5DFD2' : '#4A4D45'}
                  stroke="#121311"
                  strokeWidth="1.6"
                />
              </svg>
              <span className="font-mono-num text-xs font-bold text-[#F5EFE6]">
                Lv.{hud.vestLevel}
              </span>
            </div>
          </div>

          {/* Center Health + Adrenaline Boost + Stance Panel */}
          <div
            className="bg-[#151714]/92 border border-[#44483E] px-3.5 py-2 min-w-[250px] sm:min-w-[290px]"
            aria-label={`Health ${hud.hp} of ${hud.maxHp}`}
          >
            {/* Thin Adrenaline Boost Bar */}
            <div className="h-1 w-full bg-[#242722] mb-1.5 overflow-hidden">
              <div
                className="h-full bg-[#F59E0B] transition-all duration-150"
                style={{ width: `${Math.min(100, hud.boost)}%` }}
              />
            </div>

            {/* Health Bar with trailing damage ghost */}
            <div className="relative h-4 w-full bg-[#242722] overflow-hidden mb-1.5">
              <div
                className="absolute inset-y-0 left-0 bg-[#FDE68A]/80 transition-all duration-300"
                style={{ width: `${ghostPct}%` }}
              />
              <div
                className={`absolute inset-y-0 left-0 transition-all duration-100 ${
                  isCritical ? 'bg-[#DC2626]' : 'bg-[#EAE5D9]'
                }`}
                style={{ width: `${hpPct}%` }}
              />
              <div className="absolute inset-0 flex items-center justify-between px-2 text-[11px] font-mono-num font-bold">
                <span className={hpPct > 35 ? 'text-[#141512]' : 'text-[#F5EFE6]'}>
                  {hud.hp} HP
                </span>
                <span className={hpPct > 82 ? 'text-[#141512]' : 'text-[#C7C1B5]'}>
                  {hud.ads ? 'ADS' : hud.stance.toUpperCase()}
                </span>
              </div>
            </div>

            {/* Operator Identity & Stamina bar */}
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span
                className="font-semibold truncate max-w-[165px]"
                style={{ color: accentHex }}
                title={operatorLabel}
              >
                <span aria-hidden="true" className="mr-1">
                  {emblemGlyph}
                </span>
                {operatorLabel}
              </span>
              <div className="flex items-center gap-1.5 shrink-0 text-[#9A968A]">
                <span>STA</span>
                <div className="w-20 sm:w-24 h-1 bg-[#242722] overflow-hidden">
                  <div
                    className="h-full bg-[#84CC16]"
                    style={{ width: `${Math.min(100, hud.stamina)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Signature Field Kit [E] + Consumables Pouch */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              data-testid="field-kit-btn"
              aria-label={`Activate ${kitSpec.name} Field Kit (E) — ${
                kitActive ? 'Active' : kitReady ? 'Ready' : `${Math.ceil(hud.kitCooldown)}s cooldown`
              }`}
              onClick={(e) => {
                e.currentTarget.blur();
                onUseKit();
              }}
              className={`relative min-w-[82px] px-2.5 py-2 border text-left transition-colors cursor-pointer ${
                kitActive
                  ? 'bg-[#212A24]/95 border-[#34D399]'
                  : kitReady
                    ? 'bg-[#1A1D19]/95 hover:bg-[#262B24] border-[#5B6052]'
                    : 'bg-[#141613]/88 border-[#343830] opacity-85'
              }`}
              style={kitReady || kitActive ? { borderColor: kitSpec.accentHex } : undefined}
            >
              <div
                className="text-[10px] font-mono-num font-bold whitespace-nowrap"
                style={{ color: kitSpec.accentHex }}
              >
                [E] {kitSpec.shortLabel}
              </div>
              <div className="font-mono-num text-xs font-bold text-[#F5EFE6] whitespace-nowrap">
                {kitActive
                  ? `${hud.kitActiveTimer.toFixed(1)}s`
                  : kitReady
                    ? 'READY'
                    : `${Math.ceil(hud.kitCooldown)}s`}
              </div>
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#242722]">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${kitChargePct}%`,
                    backgroundColor: kitSpec.accentHex,
                  }}
                />
              </div>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={`Use Trauma Kit (H) — ${hud.medkits} left`}
              onClick={(e) => {
                e.currentTarget.blur();
                onUseItem('medkit');
              }}
              className="px-2.5 py-2 bg-[#151714]/92 hover:bg-[#232621] border border-[#3E4239] text-left cursor-pointer"
            >
              <div className="text-[10px] font-mono-num text-[#10B981] font-bold">[H] TRAUMA</div>
              <div className="font-mono-num text-xs font-bold text-[#F5EFE6]">{hud.medkits}</div>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Use Adrenaline Stim (5) — ${hud.boosts} left`}
              onClick={(e) => {
                e.currentTarget.blur();
                onUseItem('boost');
              }}
              className="px-2.5 py-2 bg-[#151714]/92 hover:bg-[#232621] border border-[#3E4239] text-left cursor-pointer"
            >
              <div className="text-[10px] font-mono-num text-[#38BDF8] font-bold">[5] STIM</div>
              <div className="font-mono-num text-xs font-bold text-[#F5EFE6]">{hud.boosts}</div>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Throw Shock Frag (G) — ${hud.grenades} left`}
              onClick={(e) => {
                e.currentTarget.blur();
                onThrowGrenade();
              }}
              className="px-2.5 py-2 bg-[#151714]/92 hover:bg-[#232621] border border-[#3E4239] text-left cursor-pointer"
            >
              <div className="text-[10px] font-mono-num text-[#FB923C] font-bold">[G] FRAG</div>
              <div className="font-mono-num text-xs font-bold text-[#F5EFE6]">{hud.grenades}</div>
            </button>
          </div>
        </div>

        {/* 3-Slot Weapon Strip */}
        <div
          className="flex items-stretch gap-2 pointer-events-auto"
          role="group"
          aria-label="Weapon Slots"
        >
          {[0, 1, 2].map((slotIdx) => {
            const slot = hud.slots[slotIdx];
            const active = hud.activeSlot === slotIdx;
            const spec = slot ? WEAPONS[slot.weaponId] : null;
            const reserve = spec ? hud.ammo[spec.caliber] : 0;

            return (
              <button
                key={slotIdx}
                type="button"
                tabIndex={-1}
                disabled={!slot}
                aria-pressed={active}
                aria-label={
                  spec && slot
                    ? `Slot ${slotIdx + 1}: ${spec.name} (${slot.ammo} loaded, ${reserve} reserve)`
                    : `Slot ${slotIdx + 1}: Empty`
                }
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (slot) onSelectSlot(slotIdx);
                }}
                className={`relative min-w-[138px] sm:min-w-[162px] px-3 py-1.5 text-left border transition-colors ${
                  !slot
                    ? 'bg-[#151714]/82 border-[#34382F] text-[#9A968A] cursor-default'
                    : active
                      ? 'bg-[#22241E]/95 border-[#D97706] cursor-pointer'
                      : 'bg-[#151714]/90 border-[#3A3E36] hover:border-[#63685B] cursor-pointer'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`font-mono-num text-[10px] font-bold px-1 py-0.5 leading-none ${
                        active ? 'bg-[#D97706] text-[#141311]' : 'bg-[#262923] text-[#ABA699]'
                      }`}
                    >
                      {slotIdx + 1}
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        active ? 'text-[#F5EFE6]' : slot ? 'text-[#C2BDB1]' : 'text-[#9A968A]'
                      }`}
                    >
                      {spec ? spec.name : 'Empty'}
                    </span>
                  </div>
                  {spec && (
                    <span className="text-[10px] text-[#8E8A7F]">{spec.caliberLabel}</span>
                  )}
                </div>

                <div className="flex items-baseline justify-between gap-2 mt-0.5">
                  <span className="text-[10px] text-[#8E8A7F] whitespace-nowrap">
                    {spec ? spec.role : 'Loot Weapon'}
                  </span>
                  {slot && spec && (
                    <span className="font-mono-num text-xs font-bold text-[#F5EFE6] whitespace-nowrap">
                      {active && hud.reloading ? (
                        <span className="text-[#F59E0B]">RELOAD</span>
                      ) : (
                        <>
                          {slot.ammo}
                          <span className="text-[#8E8A7F]"> / {reserve}</span>
                        </>
                      )}
                    </span>
                  )}
                </div>

                {active && hud.reloading && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#2B2E27]">
                    <div
                      className="h-full bg-[#F59E0B]"
                      style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                    />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
