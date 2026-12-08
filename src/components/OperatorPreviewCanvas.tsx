import { useEffect, useRef, useState } from 'react';
import { EMBLEMS, getMapDefinition, NAME_COLORS, OPERATOR_SKINS, TACTICAL_KITS, WEAPONS } from '../game/config';
import { drawDetailedOperator } from '../game/renderer';
import { formatOperatorName } from '../game/rules';
import type { PlayerProfile, WeaponId } from '../game/types';

interface OperatorPreviewCanvasProps {
  profile: PlayerProfile;
}

const PREVIEW_WEAPONS: WeaponId[] = ['m416', 'akm', 'kar98k', 's12k'];

export function OperatorPreviewCanvas({ profile }: OperatorPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [weaponIdx, setWeaponIdx] = useState(0);
  const [armorTier, setArmorTier] = useState<0 | 2 | 3>(2);

  const weaponId = PREVIEW_WEAPONS[weaponIdx];
  const skinSpec = OPERATOR_SKINS[profile.skin];
  const kitSpec = TACTICAL_KITS[profile.kit];
  const accentHex = NAME_COLORS[profile.nameColor].hex;
  const emblemGlyph = EMBLEMS[profile.emblem].glyph;
  const displayName = formatOperatorName(profile.callsign, profile.clanTag);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mapDef = getMapDefinition(profile.mapId);
    let rafId = 0;
    let timerId = 0;
    let cancelled = false;
    let angle = -0.35;
    let walkPhase = 0;
    let lastMs = performance.now();

    const draw = (nowMs: number) => {
      if (cancelled) return;
      const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
      lastMs = nowMs;
      angle += dt * 0.55;
      walkPhase += dt * 3.2;

      const w = canvas.width;
      const h = canvas.height;

      // Biome-matched tactical floor pad
      ctx.fillStyle = mapDef.theme.groundBase;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(14, 16, 14, 0.52)';
      ctx.fillRect(0, 0, w, h);

      // Subtle tactical grid ring under operator
      ctx.strokeStyle = 'rgba(245, 239, 230, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2 + 8, 50, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `${accentHex}55`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(w / 2, h / 2 + 8, 60, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.save();
      ctx.translate(w / 2, h / 2 + 8);
      ctx.rotate(angle);
      drawDetailedOperator(
        ctx,
        {
          skin: profile.skin,
          helmetLevel: armorTier,
          vestLevel: armorTier,
          weaponId,
          stance: 'stand',
          walkPhase,
          recoil: 0,
          hitFlash: 0,
          muzzleFlash: 0,
          isLocal: true,
          nameColor: profile.nameColor,
          emblem: profile.emblem,
          name: profile.callsign,
          clanTag: profile.clanTag,
          hp: 100,
          maxHp: 100,
          isBot: false,
        },
        { showNameplate: false, scale: 1.72 },
      );
      ctx.restore();

      timerId = window.setTimeout(() => {
        if (!cancelled) rafId = requestAnimationFrame(draw);
      }, 33);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [profile, weaponId, armorTier, accentHex]);

  return (
    <div className="bg-[#181A16] border border-[#3E4239] p-2.5">
      <div className="flex items-center gap-3.5">
        <div className="relative shrink-0 border border-[#343830] bg-[#131512]">
          <canvas
            ref={canvasRef}
            width={148}
            height={120}
            aria-label={`Live preview of ${displayName} wearing ${skinSpec.name} uniform`}
            className="block w-[148px] h-[120px]"
          />
        </div>

        <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch py-0.5">
          <div>
            <div className="text-[11px] text-[#9A968A]">Live Nameplate</div>
            <div
              className="mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#111310] border text-xs font-bold truncate max-w-full"
              style={{ borderColor: accentHex, color: accentHex }}
            >
              <span aria-hidden="true">{emblemGlyph}</span>
              <span className="truncate">{displayName}</span>
            </div>
            <div className="mt-1 text-[11px] text-[#B8B4A7] truncate">
              {skinSpec.name} · {skinSpec.role}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#EAE3D5] truncate">
              <span
                aria-hidden="true"
                className="w-2 h-2 shrink-0"
                style={{ backgroundColor: kitSpec.accentHex }}
              />
              <span className="font-semibold truncate">Kit: {kitSpec.name}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            <button
              type="button"
              onClick={() => setWeaponIdx((i) => (i + 1) % PREVIEW_WEAPONS.length)}
              className="px-2 py-1 bg-[#242721] hover:bg-[#32362D] border border-[#42463D] text-[11px] font-semibold text-[#EAE3D5] cursor-pointer whitespace-nowrap"
            >
              Rifle: {WEAPONS[weaponId].name}
            </button>
            <button
              type="button"
              onClick={() => setArmorTier((t) => (t === 0 ? 2 : t === 2 ? 3 : 0))}
              className="px-2 py-1 bg-[#242721] hover:bg-[#32362D] border border-[#42463D] text-[11px] font-semibold text-[#EAE3D5] cursor-pointer whitespace-nowrap"
            >
              Gear: {armorTier === 0 ? 'Base' : `Lv.${armorTier}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
