import { getMapDefinition } from '../game/config';
import type { GamePhase, MapId, MatchSummary } from '../game/types';

interface StatusModalsProps {
  phase: GamePhase;
  roomCode: string;
  mapId: MapId;
  summary: MatchSummary | null;
  onResume: () => void;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function StatusModals({
  phase,
  roomCode,
  mapId,
  summary,
  onResume,
  onPlayAgain,
  onReturnTitle,
}: StatusModalsProps) {
  const activeMapName = getMapDefinition(summary?.mapId ?? mapId).name;

  if (phase === 'paused') {
    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#10120F]/76 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-modal-title"
      >
        <div className="w-full max-w-[380px] bg-[#181A16] border-2 border-[#464A40] p-6 shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
          <div className="border-b border-[#32362E] pb-3 mb-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2
                id="pause-modal-title"
                className="font-display text-4xl font-extrabold uppercase tracking-wider text-[#F5EFE6]"
              >
                Tactical Menu
              </h2>
              {roomCode && (
                <span className="font-mono-num text-xs font-bold text-[#F59E0B]">
                  {roomCode}
                </span>
              )}
            </div>
            <p className="text-xs text-[#9C988B] mt-1">
              {activeMapName} · Live multiplayer match remains active.
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 px-5 bg-[#D97706] hover:bg-[#F59E0B] text-[#141311] font-display text-xl font-extrabold uppercase tracking-wider cursor-pointer transition-colors"
            >
              Resume Match
            </button>
            <button
              type="button"
              onClick={onPlayAgain}
              className="w-full py-2.5 px-5 bg-[#252822] hover:bg-[#32362E] text-[#F5EFE6] border border-[#464A40] text-sm font-semibold cursor-pointer transition-colors"
            >
              Drop Into New Match
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="w-full py-2.5 px-5 bg-transparent hover:bg-[#22251F] text-[#B8B4A7] text-sm font-medium cursor-pointer transition-colors"
            >
              Leave to Lobby
            </button>
          </div>
        </div>
      </div>
    );
  }

  if ((phase === 'victory' || phase === 'gameover') && summary) {
    const isVictory = summary.outcome === 'victory';

    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#10120F]/82 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="outcome-modal-title"
      >
        <div className="w-full max-w-[460px] bg-[#181A16] border-2 border-[#464A40] p-6 sm:p-7 shadow-[0_20px_48px_rgba(0,0,0,0.72)]">
          <div className="border-b border-[#32362E] pb-4 mb-5">
            <div className="flex items-baseline justify-between gap-2">
              <span
                className={`font-mono-num text-2xl font-bold ${
                  isVictory ? 'text-[#F59E0B]' : 'text-[#EAE3D5]'
                }`}
              >
                #{summary.placement}
                <span className="text-sm text-[#8E8A7F]"> / {summary.totalPlayers}</span>
              </span>
              <span className="font-mono-num text-xs text-[#9C988B]">
                {activeMapName} · {summary.roomCode}
              </span>
            </div>

            <h2
              id="outcome-modal-title"
              className={`font-display text-4xl font-extrabold uppercase tracking-wider mt-1 ${
                isVictory ? 'text-[#F59E0B]' : 'text-[#EF4444]'
              }`}
            >
              {isVictory ? 'Apex Survivor' : 'Signal Lost'}
            </h2>

            <p className="text-sm text-[#C2BDB1] mt-1">
              {isVictory
                ? `${summary.callsign} — last operator standing.`
                : summary.killerName
                  ? `${summary.callsign} eliminated by ${summary.killerName}${summary.weaponUsed ? ` (${summary.weaponUsed})` : ''}.`
                  : `${summary.callsign} eliminated in combat.`}
            </p>
          </div>

          {/* 3 Tabular Match Stat Tiles */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="bg-[#21241E] border border-[#383C33] p-3">
              <div className="text-[11px] uppercase tracking-wider text-[#9C988B]">Kills</div>
              <div className="font-mono-num text-2xl font-bold text-[#F59E0B] mt-0.5">
                {summary.kills}
              </div>
              <div className="font-mono-num text-[11px] text-[#8E8A7F] mt-0.5">
                {summary.accuracy}% acc
              </div>
            </div>

            <div className="bg-[#21241E] border border-[#383C33] p-3">
              <div className="text-[11px] uppercase tracking-wider text-[#9C988B]">Damage</div>
              <div className="font-mono-num text-2xl font-bold text-[#F5EFE6] mt-0.5">
                {summary.damageDealt}
              </div>
              <div className="font-mono-num text-[11px] text-[#8E8A7F] mt-0.5">
                Dealt
              </div>
            </div>

            <div className="bg-[#21241E] border border-[#383C33] p-3">
              <div className="text-[11px] uppercase tracking-wider text-[#9C988B]">Survived</div>
              <div className="font-mono-num text-2xl font-bold text-[#F5EFE6] mt-0.5">
                {formatTime(summary.survivalTimeSec)}
              </div>
              <div className="font-mono-num text-[11px] text-[#8E8A7F] mt-0.5">
                Rank #{summary.placement}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="flex-1 py-3 px-5 bg-[#D97706] hover:bg-[#F59E0B] text-[#141311] font-display text-xl font-extrabold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap"
            >
              Play Again
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="py-3 px-5 bg-[#252822] hover:bg-[#32362E] text-[#F5EFE6] border border-[#464A40] text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap"
            >
              Lobby
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
