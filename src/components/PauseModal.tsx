import React, { useRef, useState } from 'react';
import {
  BarChart3,
  Car,
  CloudUpload,
  Flag,
  Globe,
  Home,
  Map as MapIcon,
  Play,
  Save,
  Shirt,
  Sliders,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { useControllerMenuNav } from '../hooks/useControllerMenuNav';
import { ControllerSettings, SaveSlotData } from '../types/game';

interface PauseModalProps {
  saveSnapshot: SaveSlotData;
  isSignedIn: boolean;
  controllerSettings: ControllerSettings;
  onResume: () => void;
  onSaveGame: () => Promise<void>;
  onLoadLocal: () => void;
  onLoadCloud: () => Promise<void>;
  onOpenMap: () => void;
  onOpenMissions: () => void;
  onOpenGarage: () => void;
  onOpenWardrobe: () => void;
  onOpenCharacterSelect: () => void;
  onOpenMultiplayer: () => void;
  onOpenSettings: () => void;
  onReturnToMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  saveSnapshot,
  isSignedIn,
  controllerSettings,
  onResume,
  onSaveGame,
  onLoadLocal,
  onLoadCloud,
  onOpenMap,
  onOpenMissions,
  onOpenGarage,
  onOpenWardrobe,
  onOpenCharacterSelect,
  onOpenMultiplayer,
  onOpenSettings,
  onReturnToMenu,
}) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState<'actions' | 'stats'>('actions');
  const [saving, setSaving] = useState(false);

  useControllerMenuNav({
    enabled: true,
    containerRef: modalRef,
    controllerSettings,
    onBack: onResume,
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveGame();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4">
      <div
        ref={modalRef}
        className="w-full max-w-2xl max-h-[88dvh] bg-[#0f172a] border border-white/15 rounded-xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div>
            <h2 className="font-display font-bold text-lg text-slate-100">Game Paused</h2>
            <p className="text-xs text-slate-400">
              Day {saveSnapshot.dayCount} · ${saveSnapshot.cash.toLocaleString()} ·{' '}
              {saveSnapshot.discoveredLocations.length}/14 Districts
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setView(view === 'actions' ? 'stats' : 'actions')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-400"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              {view === 'actions' ? 'Player Stats' : 'Menu'}
            </button>
            <button
              onClick={onResume}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {view === 'actions' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={onResume}
                className="sm:col-span-2 flex items-center justify-center gap-2 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm"
              >
                <Play className="w-4 h-4 fill-current" /> Resume City
              </button>

              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
              >
                <Save className="w-4 h-4" />
                {saving
                  ? 'Saving...'
                  : isSignedIn
                  ? 'Save Local & Cloud'
                  : 'Save Progress Locally'}
              </button>

              <button
                onClick={onLoadLocal}
                className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-semibold"
              >
                <Upload className="w-4 h-4 text-sky-400" /> Load Local Save
              </button>

              {isSignedIn && (
                <button
                  onClick={onLoadCloud}
                  className="sm:col-span-2 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-300 text-xs font-semibold"
                >
                  <CloudUpload className="w-4 h-4" /> Restore Cloud Save (Firebase)
                </button>
              )}

              <button
                onClick={onOpenMap}
                className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-semibold"
              >
                <MapIcon className="w-4 h-4 text-amber-400" /> World Map & GPS
              </button>

              <button
                onClick={onOpenMissions}
                className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-semibold"
              >
                <Flag className="w-4 h-4 text-amber-400" /> Missions & Contracts
              </button>

              <button
                onClick={onOpenGarage}
                className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-semibold"
              >
                <Car className="w-4 h-4 text-amber-400" /> Garage ({saveSnapshot.ownedVehicles.length})
              </button>

              <button
                onClick={onOpenWardrobe}
                className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-semibold"
              >
                <Shirt className="w-4 h-4 text-amber-400" /> Wardrobe & Outfits
              </button>

              <button
                onClick={onOpenCharacterSelect}
                className="sm:col-span-2 flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-300 text-xs font-semibold"
              >
                <UserCheck className="w-4 h-4" /> Switch Character (Jason / Lucia)
              </button>

              <button
                onClick={onOpenMultiplayer}
                className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-semibold"
              >
                <Globe className="w-4 h-4 text-sky-400" /> Online Servers & Account
              </button>

              <button
                onClick={onOpenSettings}
                className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-semibold"
              >
                <Sliders className="w-4 h-4 text-sky-400" /> Graphics & Controller
              </button>

              <button
                onClick={onReturnToMenu}
                className="sm:col-span-2 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/30 text-rose-200 text-xs font-semibold mt-1"
              >
                <Home className="w-4 h-4" /> Save & Return to Main Menu
              </button>
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  ['Distance Walked', `${Math.round(saveSnapshot.stats.distanceWalked)} m`],
                  ['Distance Driven', `${(saveSnapshot.stats.distanceDriven / 1000).toFixed(2)} km`],
                  ['Buildings Entered', String(saveSnapshot.stats.buildingsEntered)],
                  ['Missions Done', `${saveSnapshot.completedMissions.length}/5`],
                  ['Citizens Met', String(saveSnapshot.stats.npcsTalkedTo)],
                  ['Relics Found', `${saveSnapshot.collectedOrbIds.length}/8`],
                  ['Money Earned', `$${saveSnapshot.stats.moneyEarned.toLocaleString()}`],
                  ['Money Spent', `$${saveSnapshot.stats.moneySpent.toLocaleString()}`],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="bg-slate-900/80 border border-white/10 rounded-lg p-3"
                  >
                    <div className="text-slate-400">{label}</div>
                    <div className="font-mono-num font-bold text-base text-amber-400 mt-0.5">
                      {val}
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-slate-900/70 border border-white/10 rounded-lg p-3.5">
                <div className="text-slate-400 mb-2">
                  Discovered Districts ({saveSnapshot.discoveredLocations.length}/14)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {saveSnapshot.discoveredLocations.map((loc) => (
                    <span
                      key={loc}
                      className="px-2.5 py-1 rounded bg-slate-800 text-slate-200 text-[11px]"
                    >
                      {loc}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
