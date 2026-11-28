import React, { useEffect, useRef } from 'react';
import { GameHUDState } from '../types/game';
import { RemotePlayerState } from '../types/multiplayer';
import {
  BRIDGES,
  BUILDINGS,
  PERIMETER_HIGHWAY,
  riverCenterZ,
  ROAD_X,
  ROAD_Z,
  STREET_NAMES,
} from '../world/cityLayout';
import { drawMapCategoryIcon } from './MapIconRenderer';

interface MinimapProps {
  hud: GameHUDState;
  remotePlayers: RemotePlayerState[];
  scaleFactor?: number;
  onClickMap: () => void;
}

export const MinimapCanvas: React.FC<MinimapProps> = ({
  hud,
  remotePlayers,
  scaleFactor = 1.0,
  onClickMap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dimPx = Math.round(118 * Math.min(1.35, Math.max(0.75, scaleFactor)));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size * 0.5;
    const scale = 0.56; // pixels per meter

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    // Ocean Base
    ctx.fillStyle = '#091426';
    ctx.fillRect(0, 0, size, size);

    ctx.translate(half, half);
    // Rotate minimap opposite camera yaw so UP = camera forward
    ctx.rotate(hud.playerPos.yaw - Math.PI);

    const px = hud.playerPos.x;
    const pz = hud.playerPos.z;

    // Island Landmass
    ctx.fillStyle = '#182234';
    ctx.fillRect((-405 - px) * scale, (-405 - pz) * scale, 810 * scale, 810 * scale);

    // Coastal River Ribbon
    ctx.strokeStyle = '#0e4a73';
    ctx.lineWidth = 10 * scale * 1.6;
    ctx.beginPath();
    for (let x = -405; x <= 405; x += 30) {
      const sx = (x - px) * scale;
      const sz = (riverCenterZ(x) - pz) * scale;
      if (x === -405) ctx.moveTo(sx, sz);
      else ctx.lineTo(sx, sz);
    }
    ctx.stroke();

    // Perimeter Beltway Highway
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 7;
    ctx.strokeRect(
      (-PERIMETER_HIGHWAY - px) * scale,
      (-PERIMETER_HIGHWAY - pz) * scale,
      PERIMETER_HIGHWAY * 2 * scale,
      PERIMETER_HIGHWAY * 2 * scale
    );

    // City Road Grid
    ctx.strokeStyle = '#3c485c';
    ctx.lineWidth = 6.5;
    for (const rx of ROAD_X) {
      ctx.beginPath();
      ctx.moveTo((rx - px) * scale, (-PERIMETER_HIGHWAY - pz) * scale);
      ctx.lineTo((rx - px) * scale, (PERIMETER_HIGHWAY - pz) * scale);
      ctx.stroke();
    }
    for (const rz of ROAD_Z) {
      ctx.beginPath();
      ctx.moveTo((-PERIMETER_HIGHWAY - px) * scale, (rz - pz) * scale);
      ctx.lineTo((PERIMETER_HIGHWAY - px) * scale, (rz - pz) * scale);
      ctx.stroke();
    }

    // Bridges
    ctx.fillStyle = '#94a3b8';
    for (const br of BRIDGES) {
      const bx = (br.x - px) * scale;
      const bz = (br.z - pz) * scale;
      if (Math.abs(bx) > half + 32 || Math.abs(bz) > half + 32) continue;
      ctx.fillRect(
        bx - br.width * 0.5 * scale,
        bz - br.length * 0.5 * scale,
        br.width * scale,
        br.length * scale
      );
    }

    // Building Footprints
    for (const b of BUILDINGS) {
      const bx = (b.x - px) * scale;
      const bz = (b.z - pz) * scale;
      if (Math.abs(bx) > half + 30 || Math.abs(bz) > half + 30) continue;
      ctx.fillStyle = b.enterable ? '#3b4a62' : '#263246';
      const bw = b.width * scale;
      const bd = b.depth * scale;
      ctx.fillRect(bx - bw * 0.5, bz - bd * 0.5, bw, bd);
    }

    // 28-Category Recognizable Map Icons for Nearby Landmarks
    for (const b of BUILDINGS) {
      if (!b.enterable && b.category === 'office') continue;
      const bx = (b.x - px) * scale;
      const bz = (b.z - pz) * scale;
      if (Math.hypot(bx, bz) > half - 4) continue;
      ctx.save();
      ctx.translate(bx, bz);
      // Counter-rotate icon so glyph stays upright on rotating minimap!
      ctx.rotate(-(hud.playerPos.yaw - Math.PI));
      drawMapCategoryIcon(ctx, b.category, 0, 0, 12.5, false);
      ctx.restore();
    }

    // Nearby Street Name Labels
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.font = '600 7.5px sans-serif';
    ctx.textAlign = 'center';
    for (const st of STREET_NAMES) {
      const sx = (st.x - px) * scale;
      const sz = (st.z - pz) * scale;
      if (Math.hypot(sx, sz) > half - 14) continue;
      ctx.save();
      ctx.translate(sx, sz);
      ctx.rotate(-(hud.playerPos.yaw - Math.PI));
      ctx.fillText(st.name.replace(/ (St|Ave|Blvd|Pkwy|Dr|Rd|Way)$/, ''), 0, 3);
      ctx.restore();
    }

    // GPS Route
    if (hud.gpsTarget && hud.gpsTarget.routePoints.length > 1) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      hud.gpsTarget.routePoints.forEach((pt, idx) => {
        const mx = (pt.x - px) * scale;
        const my = (pt.z - pz) * scale;
        if (idx === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      ctx.stroke();

      const gx = (hud.gpsTarget.x - px) * scale;
      const gz = (hud.gpsTarget.z - pz) * scale;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(gx, gz, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Remote Multiplayer Players
    for (const rp of remotePlayers) {
      const rx = (rp.x - px) * scale;
      const rz = (rp.z - pz) * scale;
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(rx, rz, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Crisp GTA VI-inspired North Ring Rim
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.stroke();

    // Player Arrow at Center
    ctx.translate(half, half);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [hud, remotePlayers]);

  return (
    <button
      onClick={onClickMap}
      title="Open World Map (M)"
      style={{ width: `${dimPx}px`, height: `${dimPx}px` }}
      className="relative rounded-full border-2 border-amber-400/75 bg-[#0b0f17]/95 shadow-2xl overflow-hidden cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
    >
      <canvas ref={canvasRef} width={156} height={156} className="w-full h-full block" />
      <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-display font-bold tracking-widest text-amber-300 bg-[#0b0f17]/90 px-1.5 rounded">
        N · MAP
      </span>
    </button>
  );
};
