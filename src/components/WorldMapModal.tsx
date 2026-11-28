import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Compass, Navigation, Search, X, ZoomIn, ZoomOut } from 'lucide-react';
import { DISTRICTS, MISSIONS } from '../data/gameData';
import { useControllerMenuNav } from '../hooks/useControllerMenuNav';
import { BuildingDef, ControllerSettings, GameHUDState, MarkerCategory } from '../types/game';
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
import { drawMapCategoryIcon, getCategoryMeta, MapCategorySvgIcon } from './MapIconRenderer';

interface WorldMapModalProps {
  hud: GameHUDState;
  remotePlayers: RemotePlayerState[];
  controllerSettings: ControllerSettings;
  onSetGps: (label: string, x: number, z: number) => void;
  onClearGps: () => void;
  onClose: () => void;
}

const FILTER_OPTIONS: Array<['all' | MarkerCategory, string]> = [
  ['all', 'All Locations'],
  ['clothing_store', 'Clothing'],
  ['shoe_store', 'Shoes'],
  ['gun_shop', 'Gun Shop'],
  ['smartphone_store', 'Phone Store'],
  ['barber', 'Barber'],
  ['car_wash', 'Car Wash'],
  ['hotel', 'Hotels'],
  ['girlfriend_house', 'Girlfriend'],
  ['dealer', 'Dealer'],
  ['restaurant', 'Dining'],
  ['grocery_store', 'Grocery'],
  ['bank', 'Bank'],
  ['hospital', 'Hospital'],
  ['police', 'Police'],
  ['prison', 'Prison'],
  ['garage', 'Garage'],
  ['fuel', 'Fuel'],
  ['airport', 'Airport'],
  ['helipad', 'Helipad'],
  ['marina', 'Marina'],
  ['dealership', 'Vehicles'],
  ['gym', 'Gym'],
  ['cinema', 'Cinema'],
  ['nightclub', 'Nightclub'],
  ['atm', 'ATM'],
  ['house', 'Safehouses'],
  ['mission', 'Missions'],
];

interface InspectedPlace {
  label: string;
  category: MarkerCategory;
  x: number;
  z: number;
  district: string;
  openingHours: string;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  hud,
  remotePlayers,
  controllerSettings,
  onSetGps,
  onClearGps,
  onClose,
}) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(1.0);
  const [pan, setPan] = useState({ x: 0, z: 0 });
  const [filter, setFilter] = useState<'all' | MarkerCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspected, setInspected] = useState<InspectedPlace | null>(null);
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  useControllerMenuNav({
    enabled: true,
    containerRef: modalRef,
    controllerSettings,
    onBack: onClose,
  });

  const matchingBuildings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BUILDINGS.filter((b) => {
      if (filter !== 'all' && b.category !== filter) return false;
      if (!q) return true;
      const metaLabel = getCategoryMeta(b.category).label.toLowerCase();
      return (
        b.name.toLowerCase().includes(q) ||
        b.district.toLowerCase().includes(q) ||
        metaLabel.includes(q)
      );
    });
  }, [filter, searchQuery]);

  const inspectBuilding = (b: BuildingDef) => {
    const meta = getCategoryMeta(b.category);
    const distObj = DISTRICTS.find((d) => d.id === b.district);
    setInspected({
      label: b.name,
      category: b.category,
      x: b.x,
      z: b.z,
      district: distObj?.name || b.district,
      openingHours: b.openingHours || meta.defaultHours,
    });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scale = 0.62 * zoom;

    const toScreen = (wx: number, wz: number) => ({
      sx: w * 0.5 + (wx - pan.x) * scale,
      sy: h * 0.5 + (wz - pan.z) * scale,
    });

    // Ocean
    ctx.fillStyle = '#091426';
    ctx.fillRect(0, 0, w, h);

    // Island Landmass
    const topLeft = toScreen(-405, -405);
    const botRight = toScreen(405, 405);
    ctx.fillStyle = '#182234';
    ctx.fillRect(topLeft.sx, topLeft.sy, botRight.sx - topLeft.sx, botRight.sy - topLeft.sy);

    // District Zones & Labels
    for (const d of DISTRICTS) {
      const p1 = toScreen(d.bounds.minX, d.bounds.minZ);
      const p2 = toScreen(d.bounds.maxX, d.bounds.maxZ);
      ctx.fillStyle = `${d.color}16`;
      ctx.fillRect(p1.sx, p1.sy, p2.sx - p1.sx, p2.sy - p1.sy);
      ctx.strokeStyle = `${d.color}38`;
      ctx.lineWidth = 1;
      ctx.strokeRect(p1.sx, p1.sy, p2.sx - p1.sx, p2.sy - p1.sy);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
      ctx.font = '600 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.name, (p1.sx + p2.sx) * 0.5, (p1.sy + p2.sy) * 0.5);
    }

    // Coastal River Channel
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = Math.max(4, 15 * scale);
    ctx.beginPath();
    for (let x = -405; x <= 405; x += 25) {
      const p = toScreen(x, riverCenterZ(x));
      if (x === -405) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    }
    ctx.stroke();

    // Perimeter Highway Ring
    const hwy1 = toScreen(-PERIMETER_HIGHWAY, -PERIMETER_HIGHWAY);
    const hwy2 = toScreen(PERIMETER_HIGHWAY, PERIMETER_HIGHWAY);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = Math.max(2.5, 11 * scale);
    ctx.strokeRect(hwy1.sx, hwy1.sy, hwy2.sx - hwy1.sx, hwy2.sy - hwy1.sy);

    // Road Grid
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = Math.max(2, 10 * scale);
    for (const rx of ROAD_X) {
      const a = toScreen(rx, -PERIMETER_HIGHWAY);
      const b = toScreen(rx, PERIMETER_HIGHWAY);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
    for (const rz of ROAD_Z) {
      const a = toScreen(-PERIMETER_HIGHWAY, rz);
      const b = toScreen(PERIMETER_HIGHWAY, rz);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }

    // Bridges
    ctx.fillStyle = '#94a3b8';
    for (const br of BRIDGES) {
      const p = toScreen(br.x, br.z);
      ctx.fillRect(
        p.sx - br.width * 0.5 * scale,
        p.sy - br.length * 0.5 * scale,
        br.width * scale,
        br.length * scale
      );
    }

    // Street Names when zoomed in
    if (zoom >= 0.9) {
      ctx.fillStyle = 'rgba(203, 213, 225, 0.55)';
      ctx.font = '500 8px sans-serif';
      ctx.textAlign = 'center';
      for (const st of STREET_NAMES) {
        const p = toScreen(st.x, st.z);
        ctx.fillText(st.name, p.sx, p.sy - 4);
      }
    }

    // Building footprints
    for (const b of BUILDINGS) {
      const pos = toScreen(b.x, b.z);
      ctx.fillStyle = b.enterable ? '#334155' : '#243044';
      const bw = b.width * scale;
      const bd = b.depth * scale;
      ctx.fillRect(pos.sx - bw * 0.5, pos.sy - bd * 0.5, bw, bd);
    }

    // 28 Distinct Recognizable Vector Map Icons
    const iconSize = zoom >= 1.3 ? 20 : 16;
    for (const b of matchingBuildings) {
      const isLandmark = b.enterable || b.category !== 'office';
      if (!isLandmark && filter === 'all' && !searchQuery) continue;
      const pos = toScreen(b.x, b.z);
      const isSel = inspected?.label === b.name;
      drawMapCategoryIcon(ctx, b.category, pos.sx, pos.sy, iconSize, isSel);
      if ((b.enterable || isSel || searchQuery.trim()) && zoom >= 1.05) {
        ctx.fillStyle = isSel ? '#fbbf24' : '#f8fafc';
        ctx.font = isSel ? '700 10px sans-serif' : '500 9px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(b.name, pos.sx + iconSize * 0.65, pos.sy + 3);
      }
    }

    // Mission Starters
    if (filter === 'all' || filter === 'mission') {
      for (const m of MISSIONS) {
        if (searchQuery && !m.title.toLowerCase().includes(searchQuery.toLowerCase())) continue;
        const pos = toScreen(m.startX, m.startZ);
        drawMapCategoryIcon(ctx, 'mission', pos.sx, pos.sy, 17, false);
      }
    }

    // Active GPS Route
    if (hud.gpsTarget && hud.gpsTarget.routePoints.length > 1) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      hud.gpsTarget.routePoints.forEach((pt, idx) => {
        const p = toScreen(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      });
      ctx.stroke();
    }

    // Remote Multiplayer Teammates
    for (const rp of remotePlayers) {
      const p = toScreen(rp.x, rp.z);
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player Marker
    const pl = toScreen(hud.playerPos.x, hud.playerPos.z);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(pl.sx, pl.sy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }, [zoom, pan, filter, searchQuery, matchingBuildings, inspected, hud, remotePlayers]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.moved) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const scale = 0.62 * zoom;
    const wx = pan.x + (cx - canvas.width * 0.5) / scale;
    const wz = pan.z + (cy - canvas.height * 0.5) / scale;

    // Snap to closest matching building icon within 20m
    let closest: BuildingDef | null = null;
    let bestD = 20;
    for (const b of matchingBuildings) {
      const d = Math.hypot(b.x - wx, b.z - wz);
      if (d < bestD) {
        bestD = d;
        closest = b;
      }
    }

    if (closest) {
      inspectBuilding(closest);
    } else {
      setInspected({
        label: `Custom Pin (${Math.round(wx)}, ${Math.round(wz)})`,
        category: 'mission',
        x: wx,
        z: wz,
        district: 'Meridian City',
        openingHours: 'Always Accessible',
      });
      onSetGps(`Waypoint (${Math.round(wx)}, ${Math.round(wz)})`, wx, wz);
    }
  };

  const inspectedDist = inspected
    ? Math.round(Math.hypot(inspected.x - hud.playerPos.x, inspected.z - hud.playerPos.z))
    : 0;
  const isCurrentGps = Boolean(
    inspected &&
      hud.gpsTarget &&
      Math.hypot(hud.gpsTarget.x - inspected.x, hud.gpsTarget.z - inspected.z) < 5
  );

  return (
    <div className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-2 sm:p-5">
      <div
        ref={modalRef}
        className="w-full max-w-6xl h-[90dvh] bg-[#0f172a] border border-white/15 rounded-xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-3">
            <Compass className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg text-slate-100">
                Meridian City Interactive Atlas
              </h2>
              <p className="text-xs text-slate-400">
                Discovered {hud.discoveredLocations.length}/14 Districts · Tap any icon to inspect & route GPS
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search shops, gun, bank, barber..."
                className="w-48 sm:w-64 bg-slate-900 border border-white/15 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
              />
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 28-Category Filter Strip */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-white/10 overflow-x-auto bg-[#0b0f17]">
          {FILTER_OPTIONS.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:ring-2 focus-visible:ring-amber-400 ${
                filter === key
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {key !== 'all' && <MapCategorySvgIcon category={key} className="w-3.5 h-3.5" />}
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="relative flex-1 bg-[#091426] overflow-hidden">
          <canvas
            ref={canvasRef}
            width={1020}
            height={580}
            onClick={handleCanvasClick}
            onMouseDown={(e) => (dragRef.current = { x: e.clientX, y: e.clientY, moved: false })}
            onMouseMove={(e) => {
              if (!dragRef.current) return;
              const dx = e.clientX - dragRef.current.x;
              const dy = e.clientY - dragRef.current.y;
              if (Math.hypot(dx, dy) > 3) dragRef.current.moved = true;
              dragRef.current.x = e.clientX;
              dragRef.current.y = e.clientY;
              setPan((p) => ({ x: p.x - dx / (0.62 * zoom), z: p.z - dy / (0.62 * zoom) }));
            }}
            onMouseUp={() => {
              window.setTimeout(() => {
                dragRef.current = null;
              }, 0);
            }}
            className="w-full h-full object-contain cursor-crosshair"
          />

          {/* Zoom & Quick Center */}
          <div className="absolute right-3 top-3 flex flex-col gap-1.5">
            <button
              onClick={() => setZoom((z) => Math.min(2.8, z + 0.35))}
              className="p-2 rounded-lg bg-[#0b0f17]/92 border border-white/15 text-slate-200 hover:bg-slate-800"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoom((z) => Math.max(0.6, z - 0.35))}
              className="p-2 rounded-lg bg-[#0b0f17]/92 border border-white/15 text-slate-200 hover:bg-slate-800"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setPan({ x: hud.playerPos.x, z: hud.playerPos.z });
                setZoom(1.35);
              }}
              className="px-2 py-1.5 rounded-lg bg-[#0b0f17]/92 border border-white/15 text-[11px] text-amber-400 hover:bg-slate-800"
            >
              Center
            </button>
          </div>

          {/* Location Inspector Card */}
          {inspected && (
            <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-96 bg-[#0b0f17]/95 border border-amber-400/40 rounded-xl p-3.5 shadow-2xl flex flex-col gap-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center border border-white/15 bg-slate-900"
                    style={{ color: getCategoryMeta(inspected.category).color }}
                  >
                    <MapCategorySvgIcon category={inspected.category} className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-display font-bold text-sm text-slate-100">
                      {inspected.label}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {getCategoryMeta(inspected.category).label} · {inspected.district}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setInspected(null)}
                  className="p-1 rounded bg-slate-800 text-slate-400 hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-300 border-t border-white/10 pt-2">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  {inspected.openingHours}
                </span>
                <span className="font-mono-num text-sky-400 font-semibold">{inspectedDist}m away</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => onSetGps(inspected.label, inspected.x, inspected.z)}
                  className="flex-1 min-h-[36px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  {isCurrentGps ? 'GPS Route Active' : 'Set GPS Route'}
                </button>
                {(hud.gpsTarget || isCurrentGps) && (
                  <button
                    onClick={() => {
                      onClearGps();
                      setInspected(null);
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                  >
                    Remove GPS
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Active GPS Bar when no inspector is open */}
          {!inspected && hud.gpsTarget && (
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between bg-[#0b0f17]/92 border border-sky-500/40 rounded-lg px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs text-slate-200">
                <Navigation className="w-4 h-4 text-sky-400" />
                <span className="font-semibold">{hud.gpsTarget.label}</span>
                <span className="text-sky-400 font-mono-num">({hud.gpsTarget.distance}m)</span>
              </div>
              <button
                onClick={onClearGps}
                className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
              >
                Remove GPS
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
