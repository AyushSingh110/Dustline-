import { useState } from 'react';
import {
  EMBLEM_LIST,
  EMBLEMS,
  MAP_LIST,
  NAME_COLOR_LIST,
  NAME_COLORS,
  OPERATOR_SKIN_LIST,
  OPERATOR_SKINS,
  TACTICAL_KIT_LIST,
  TACTICAL_KITS,
} from '../game/config';
import { formatOperatorName, sanitizeClanTag } from '../game/rules';
import type { MapId, PlayerProfile } from '../game/types';
import { OperatorPreviewCanvas } from './OperatorPreviewCanvas';

interface TitleScreenProps {
  profile: PlayerProfile;
  initialRoomCode: string;
  errorMessage: string | null;
  onUpdateProfile: (patch: Partial<PlayerProfile>) => void;
  onQuickMatch: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (roomCode: string) => void;
}

const MAP_FALLBACK_GRADIENTS: Record<MapId, string> = {
  dustline: 'linear-gradient(135deg, #52543F 0%, #2D3125 100%)',
  mirage: 'linear-gradient(135deg, #8A5A36 0%, #3E2819 100%)',
  frostbite: 'linear-gradient(135deg, #637D91 0%, #273542 100%)',
  verdant: 'linear-gradient(135deg, #325937 0%, #172B1C 100%)',
};

export function TitleScreen({
  profile,
  initialRoomCode,
  errorMessage,
  onUpdateProfile,
  onQuickMatch,
  onCreateRoom,
  onJoinRoom,
}: TitleScreenProps) {
  const [activeTab, setActiveTab] = useState<'deploy' | 'customize'>('deploy');
  const [roomInput, setRoomInput] = useState(initialRoomCode);
  const [showRoomJoin, setShowRoomJoin] = useState(Boolean(initialRoomCode));
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const accentHex = NAME_COLORS[profile.nameColor].hex;
  const emblemGlyph = EMBLEMS[profile.emblem].glyph;
  const skinSpec = OPERATOR_SKINS[profile.skin];
  const kitSpec = TACTICAL_KITS[profile.kit];
  const formattedName = formatOperatorName(profile.callsign, profile.clanTag);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none overflow-y-auto"
      style={{
        background:
          'linear-gradient(96deg, rgba(14, 15, 13, 0.95) 0%, rgba(14, 15, 13, 0.86) 40%, rgba(14, 15, 13, 0.16) 72%, rgba(14, 15, 13, 0) 100%)',
      }}
    >
      {/* Left-third asymmetric tactical lobby command panel */}
      <div className="flex-1 flex items-center px-6 sm:px-12 lg:px-16 py-6">
        <div className="w-full max-w-[460px] pointer-events-auto">
          {/* Bespoke inline SVG crest & title emblem */}
          <svg
            viewBox="0 0 420 104"
            className="w-full max-w-[345px] h-auto mb-3"
            role="img"
            aria-label="DUSTLINE"
          >
            <g transform="translate(34, 50)">
              <circle cx="0" cy="0" r="22" fill="#181A16" stroke="#D97706" strokeWidth="3" />
              <circle
                cx="0"
                cy="0"
                r="13"
                fill="none"
                stroke="#F5EFE6"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />
              <line x1="-30" y1="0" x2="-15" y2="0" stroke="#D97706" strokeWidth="3" />
              <line x1="15" y1="0" x2="30" y2="0" stroke="#D97706" strokeWidth="3" />
              <line x1="0" y1="-30" x2="0" y2="-15" stroke="#D97706" strokeWidth="3" />
              <line x1="0" y1="15" x2="0" y2="30" stroke="#D97706" strokeWidth="3" />
              <circle cx="0" cy="0" r="3.8" fill="#F59E0B" />
            </g>
            <path d="M 74 78 L 392 78 L 380 86 L 74 86 Z" fill="#D97706" />
            <rect x="74" y="91" width="150" height="2" fill="#78716C" />
            <text
              x="72"
              y="68"
              fill="#F5EFE6"
              stroke="#141512"
              strokeWidth="6"
              style={{
                fontFamily: '"Barlow Condensed", sans-serif',
                fontWeight: 800,
                fontSize: '70px',
                letterSpacing: '0.06em',
                paintOrder: 'stroke fill',
              }}
            >
              DUSTLINE
            </text>
          </svg>

          {/* Lobby Mode Tabs: Deploy vs Customize */}
          <div
            role="tablist"
            aria-label="Lobby Sections"
            className="grid grid-cols-2 gap-1 p-1 bg-[#171915] border border-[#383C33] mb-4"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'deploy'}
              onClick={() => setActiveTab('deploy')}
              className={`py-2 px-3 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'deploy'
                  ? 'bg-[#2C2F27] text-[#F5EFE6] border border-[#565A4D]'
                  : 'text-[#9A968A] hover:text-[#EAE3D5] border border-transparent'
              }`}
            >
              Deploy & Maps
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'customize'}
              onClick={() => setActiveTab('customize')}
              className={`py-2 px-3 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'customize'
                  ? 'bg-[#2C2F27] text-[#F5EFE6] border border-[#565A4D]'
                  : 'text-[#9A968A] hover:text-[#EAE3D5] border border-transparent'
              }`}
            >
              Operator & Name
            </button>
          </div>

          {activeTab === 'deploy' ? (
            <div className="flex flex-col gap-3.5">
              {/* Compact Operator Identity Summary */}
              <div className="flex items-center justify-between gap-3 bg-[#191B17] border border-[#3B3F36] px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-bold truncate" style={{ color: accentHex }}>
                    <span aria-hidden="true">{emblemGlyph}</span>
                    <span className="truncate">{formattedName}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#A29B8E] mt-0.5 truncate">
                    <span>{skinSpec.name}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className="inline-block w-2 h-2 shrink-0"
                      style={{ backgroundColor: kitSpec.accentHex }}
                      aria-hidden="true"
                    />
                    <span className="text-[#EAE3D5] font-medium truncate">
                      {kitSpec.name} [E]
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('customize')}
                  className="px-3 py-1.5 bg-[#252822] hover:bg-[#32362E] border border-[#494E43] text-xs font-semibold text-[#F5EFE6] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Customize
                </button>
              </div>

              {/* 4-Map Tactical Theater Selector */}
              <div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-xs font-semibold text-[#D6D0C4]">Select Battleground</span>
                  <span className="text-[11px] text-[#9A968A]">Live preview updates map</span>
                </div>
                <div
                  className="grid grid-cols-2 gap-2"
                  role="radiogroup"
                  aria-label="Battleground Map"
                >
                  {MAP_LIST.map((m) => {
                    const selected = profile.mapId === m.id;
                    const imgFailed = failedImages[m.id];
                    return (
                      <button
                        key={m.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onUpdateProfile({ mapId: m.id })}
                        className={`group relative overflow-hidden text-left border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24] ${
                          selected
                            ? 'border-[#F59E0B] shadow-[0_0_0_1px_#F59E0B]'
                            : 'border-[#3B3F36] hover:border-[#6C7062]'
                        }`}
                        style={{ background: MAP_FALLBACK_GRADIENTS[m.id] }}
                      >
                        <div className="relative h-[86px] w-full overflow-hidden">
                          {!imgFailed && (
                            <img
                              src={m.previewImage}
                              alt={`${m.name} — ${m.region}`}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((prev) => ({ ...prev, [m.id]: true }))
                              }
                              className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                            />
                          )}
                          <div
                            className="absolute inset-0"
                            style={{
                              background:
                                'linear-gradient(180deg, rgba(12,13,11,0.02) 0%, rgba(12,13,11,0.28) 46%, rgba(12,13,11,0.9) 100%)',
                            }}
                          />
                          <div className="absolute inset-x-0 bottom-0 p-2">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-[#F5EFE6] truncate">
                                {m.name}
                              </span>
                              {selected && (
                                <span className="text-[10px] font-mono-num font-bold text-[#FBBF24] shrink-0">
                                  ACTIVE
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-[#C8C3B8] truncate">
                              {m.region}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary CTA: Quick Match Multiplayer */}
              <button
                type="button"
                data-start="true"
                onClick={onQuickMatch}
                className="flex items-center justify-between px-6 py-3.5 bg-[#D97706] hover:bg-[#F59E0B] active:translate-y-[1px] text-[#141311] font-display text-2xl font-extrabold tracking-wider uppercase border-2 border-[#FEF3C7]/35 shadow-[0_5px_0_#78350F] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24] whitespace-nowrap"
              >
                <span>Play Match</span>
                <span className="font-mono-num text-xs font-bold tracking-normal text-[#291505]">
                  ENTER
                </span>
              </button>

              {/* Secondary Multiplayer Room Actions */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onCreateRoom}
                  className="py-2.5 px-3 bg-[#22251F] hover:bg-[#2E322A] border border-[#42463D] text-xs font-semibold text-[#EAE3D5] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Create Room
                </button>
                <button
                  type="button"
                  onClick={() => setShowRoomJoin((prev) => !prev)}
                  className={`py-2.5 px-3 border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    showRoomJoin
                      ? 'bg-[#343026] border-[#D97706] text-[#FDE68A]'
                      : 'bg-[#22251F] hover:bg-[#2E322A] border-[#42463D] text-[#EAE3D5]'
                  }`}
                >
                  Join Code
                </button>
              </div>

              {showRoomJoin && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onJoinRoom(roomInput);
                  }}
                  className="flex gap-2"
                >
                  <label htmlFor="room-code-input" className="sr-only">
                    Room Code
                  </label>
                  <input
                    id="room-code-input"
                    type="text"
                    maxLength={6}
                    value={roomInput}
                    onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                    placeholder="Room code (e.g. K7M2)"
                    className="flex-1 px-3 py-2 bg-[#1B1D19] border border-[#42453C] focus:border-[#D97706] focus:outline-none font-mono-num text-sm uppercase tracking-wider text-[#F5EFE6] placeholder:text-[#6E6B62]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#3A352C] hover:bg-[#4E4639] border border-[#6E6250] text-xs font-bold uppercase tracking-wider text-[#F5EFE6] cursor-pointer whitespace-nowrap"
                  >
                    Join
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {/* Live Interactive Operator Canvas Preview */}
              <OperatorPreviewCanvas profile={profile} />

              {/* Callsign + Squad Tag Inputs */}
              <div className="grid grid-cols-[1fr_112px] gap-2.5">
                <div>
                  <label
                    htmlFor="callsign-input"
                    className="block text-[11px] font-semibold text-[#B8B4A7] mb-1"
                  >
                    Callsign
                  </label>
                  <input
                    id="callsign-input"
                    type="text"
                    maxLength={16}
                    value={profile.callsign}
                    onChange={(e) => onUpdateProfile({ callsign: e.target.value })}
                    placeholder="Drifter"
                    className="w-full px-3 py-1.5 bg-[#1B1D19] border border-[#42453C] focus:border-[#D97706] focus:outline-none text-sm font-semibold text-[#F5EFE6] placeholder:text-[#6E6B62]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="clantag-input"
                    className="block text-[11px] font-semibold text-[#B8B4A7] mb-1"
                  >
                    Squad Tag
                  </label>
                  <input
                    id="clantag-input"
                    type="text"
                    maxLength={4}
                    value={profile.clanTag}
                    onChange={(e) => onUpdateProfile({ clanTag: sanitizeClanTag(e.target.value) })}
                    placeholder="VEX"
                    className="w-full px-3 py-1.5 bg-[#1B1D19] border border-[#42453C] focus:border-[#D97706] focus:outline-none font-mono-num text-sm uppercase font-bold tracking-wider text-[#F5EFE6] placeholder:text-[#6E6B62]"
                  />
                </div>
              </div>

              {/* Signature Tactical Field Kit [E] Selector */}
              <div>
                <div className="flex items-baseline justify-between mb-1">
                  <span className="text-[11px] font-semibold text-[#B8B4A7]">
                    Tactical Field Kit [E]
                  </span>
                  <span className="text-[10px] text-[#9A968A] truncate max-w-[265px]">
                    {kitSpec.summary}
                  </span>
                </div>
                <div
                  className="grid grid-cols-2 gap-1.5"
                  role="radiogroup"
                  aria-label="Tactical Field Kit"
                >
                  {TACTICAL_KIT_LIST.map((k) => {
                    const selected = profile.kit === k.id;
                    return (
                      <button
                        key={k.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onUpdateProfile({ kit: k.id })}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#282B24] text-[#F5EFE6]'
                            : 'bg-[#191B17] border-[#383C33] text-[#BEB9AD] hover:border-[#606558]'
                        }`}
                        style={selected ? { borderColor: k.accentHex } : undefined}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            aria-hidden="true"
                            className="w-2.5 h-2.5 shrink-0"
                            style={{ backgroundColor: k.accentHex }}
                          />
                          <span className="text-xs font-bold truncate">{k.name}</span>
                        </span>
                        <span className="font-mono-num text-[10px] text-[#9A968A] shrink-0">
                          {k.cooldownSec}s
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Operator Uniform / Skin Selector */}
              <div>
                <div className="text-[11px] font-semibold text-[#B8B4A7] mb-1">
                  Operator Uniform
                </div>
                <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Operator Uniform">
                  {OPERATOR_SKIN_LIST.map((s) => {
                    const selected = profile.skin === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onUpdateProfile({ skin: s.id })}
                        className={`flex items-center gap-2 px-2.5 py-2 border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#2B2E26] border-[#F59E0B] text-[#F5EFE6]'
                            : 'bg-[#191B17] border-[#383C33] text-[#BEB9AD] hover:border-[#606558]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-3.5 h-3.5 shrink-0 border border-black/50"
                          style={{ backgroundColor: s.uniformPrimary }}
                        />
                        <span className="text-xs font-semibold truncate">{s.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Nameplate Accent Color & Emblem Row */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[11px] font-semibold text-[#B8B4A7] mb-1.5">
                    Nameplate Color
                  </div>
                  <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Nameplate Color">
                    {NAME_COLOR_LIST.map((c) => {
                      const selected = profile.nameColor === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          aria-label={c.label}
                          onClick={() => onUpdateProfile({ nameColor: c.id })}
                          className={`w-7 h-7 border-2 transition-transform cursor-pointer ${
                            selected ? 'border-white scale-110' : 'border-[#2E312B] hover:border-[#7B7F73]'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-[#B8B4A7] mb-1.5">
                    Callsign Emblem
                  </div>
                  <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Callsign Emblem">
                    {EMBLEM_LIST.map((e) => {
                      const selected = profile.emblem === e.id;
                      return (
                        <button
                          key={e.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          aria-label={e.label}
                          onClick={() => onUpdateProfile({ emblem: e.id })}
                          className={`w-7 h-7 flex items-center justify-center border text-xs font-bold transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#2E3128] border-[#F59E0B] text-[#FDE68A]'
                              : 'bg-[#191B17] border-[#383C33] text-[#B8B4A7] hover:border-[#63685B]'
                          }`}
                        >
                          {e.glyph}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-[1fr_auto] gap-2 pt-1">
                <button
                  type="button"
                  data-start="true"
                  onClick={onQuickMatch}
                  className="py-3 px-5 bg-[#D97706] hover:bg-[#F59E0B] text-[#141311] font-display text-xl font-extrabold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap"
                >
                  Save & Play Match
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('deploy')}
                  className="py-3 px-4 bg-[#22251F] hover:bg-[#2E322A] border border-[#42463D] text-xs font-semibold text-[#EAE3D5] cursor-pointer whitespace-nowrap"
                >
                  Maps
                </button>
              </div>
            </div>
          )}

          {errorMessage && (
            <p role="alert" className="text-xs font-medium text-[#F87171] mt-3">
              {errorMessage}
            </p>
          )}
        </div>
      </div>

      {/* Single flat borderless control hint line */}
      <div className="px-6 sm:px-12 lg:px-16 pb-5 text-xs text-[#C7C1B5]">
        <p className="hud-text-stroke tracking-wide">
          WASD Move · LMB Fire · RMB Aim · E Field Kit · Shift Sprint · C Crouch · F Loot / Pod · G Frag · H Trauma · 5 Stim · 1–3 Weapons · Esc Pause
        </p>
      </div>
    </div>
  );
}
