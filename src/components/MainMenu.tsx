import React, { useEffect, useRef, useState } from 'react';
import {
  Car,
  Download,
  Flag,
  Gamepad2,
  Globe,
  Play,
  RotateCcw,
  ShieldCheck,
  Sliders,
  User,
  Users,
} from 'lucide-react';
import { CHARACTER_PROFILES } from '../data/gameData';
import { ControllerStatus, inputManager } from '../engine/input';
import { useControllerMenuNav } from '../hooks/useControllerMenuNav';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { AccountProfile } from '../services/firebase';
import { CharacterId, ControllerSettings } from '../types/game';

interface MainMenuProps {
  hasSavedGame: boolean;
  savedAt: string | null;
  activeCharacter: CharacterId;
  profile: AccountProfile | null;
  controllerSettings: ControllerSettings;
  isMultiplayer: boolean;
  serverName: string | null;
  unreadSocialCount: number;
  onContinue: () => void;
  onNewGame: () => void;
  onOpenCharacterSelect: () => void;
  onOpenMultiplayer: () => void;
  onOpenSocial: () => void;
  onOpenMissions: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onToast: (msg: string) => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  hasSavedGame,
  savedAt,
  activeCharacter,
  profile,
  controllerSettings,
  isMultiplayer,
  serverName,
  unreadSocialCount,
  onContinue,
  onNewGame,
  onOpenCharacterSelect,
  onOpenMultiplayer,
  onOpenSocial,
  onOpenMissions,
  onOpenGarage,
  onOpenSettings,
  onToast,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [padStatus, setPadStatus] = useState<ControllerStatus>(inputManager.getControllerStatus());

  useControllerMenuNav({
    enabled: true,
    containerRef: menuRef,
    controllerSettings,
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      setPadStatus(inputManager.getControllerStatus());
    }, 300);
    return () => clearInterval(id);
  }, []);

  const handleInstall = async () => {
    const ok = await install();
    if (ok) {
      onToast('Meridian: Open Horizon installed to your device.');
    }
  };

  return (
    <div
      ref={menuRef}
      className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 bg-gradient-to-r from-[#060911]/92 via-[#060911]/55 to-transparent pointer-events-auto overflow-y-auto"
    >
      {/* Top Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 bg-[#0b0f17]/88 border border-white/15 rounded-lg px-3.5 py-2">
          {profile ? (
            <>
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-white/20"
                />
              ) : (
                <User className="w-4 h-4 text-amber-400" />
              )}
              <div>
                <div className="flex items-center gap-1 text-xs font-semibold text-slate-100">
                  <span>{profile.displayName}</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="text-[10px] font-mono-num text-slate-400">
                  {profile.friendCode} · {isMultiplayer ? `Online: ${serverName}` : 'Offline Ready'}
                </div>
              </div>
            </>
          ) : (
            <>
              <User className="w-4 h-4 text-slate-400" />
              <div>
                <div className="text-xs font-semibold text-slate-200">Offline Citizen Mode</div>
                <div className="text-[10px] text-slate-400">
                  Play single-player offline anytime or link Google / Facebook
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-[#0b0f17]/88 border border-amber-400/30 rounded-lg px-3 py-1.5">
            <span className="text-[11px] sm:text-xs font-display font-bold tracking-[0.22em] uppercase text-amber-300">
              MADE BY YOUTUBE GAMERCHOSKU
            </span>
          </div>

          {padStatus.connected && (
            <div className="flex items-center gap-1.5 bg-sky-500/20 border border-sky-400/40 text-sky-300 px-3 py-1.5 rounded-lg text-xs font-medium">
              <Gamepad2 className="w-4 h-4" />
              <span className="capitalize">{padStatus.vendor} Controller Connected</span>
            </div>
          )}

          {isInstallable && !isInstalled && (
            <button
              onClick={handleInstall}
              className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Download className="w-3.5 h-3.5" /> Install App
            </button>
          )}
        </div>
      </div>

      {/* Main Hero & Action Column */}
      <div className="my-auto max-w-md space-y-6 py-4">
        <div className="space-y-2">
          <div className="text-xs font-display tracking-[0.26em] uppercase text-amber-400 font-semibold">
            Open-World City Sandbox
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-50 leading-[1.05]">
            MERIDIAN
            <span className="block text-sky-400 text-2xl sm:text-3xl font-semibold tracking-wider mt-1">
              OPEN HORIZON
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-sm">
            Explore 14 interconnected districts, enter shops, homes and towers, drive 11 vehicle classes, and team up across regional multiplayer servers.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          {hasSavedGame ? (
            <button
              onClick={onContinue}
              className="flex items-center justify-between px-5 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm sm:text-base shadow-lg transition-colors focus-visible:ring-2 focus-visible:ring-white"
            >
              <span className="flex items-center gap-2.5">
                <Play className="w-5 h-5 fill-current" />
                Continue Offline City
              </span>
              {savedAt && (
                <span className="text-[11px] font-sans font-medium opacity-80">
                  {new Date(savedAt).toLocaleDateString()}
                </span>
              )}
            </button>
          ) : (
            <button
              onClick={onContinue}
              className="flex items-center gap-2.5 px-5 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm sm:text-base shadow-lg transition-colors focus-visible:ring-2 focus-visible:ring-white"
            >
              <Play className="w-5 h-5 fill-current" />
              Enter Meridian City (Offline)
            </button>
          )}

          <button
            onClick={onOpenCharacterSelect}
            className="flex items-center justify-between px-5 py-3 rounded-xl bg-[#0b0f17]/90 hover:bg-slate-800 border border-amber-400/35 text-slate-100 font-semibold text-sm transition-colors focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <span className="flex items-center gap-2.5">
              <User className="w-4 h-4 text-amber-400" />
              Protagonist: {CHARACTER_PROFILES[activeCharacter].fullName}
            </span>
            <span className="text-[11px] text-amber-400">Jason / Lucia 3D</span>
          </button>

          <button
            onClick={onOpenMultiplayer}
            className="flex items-center justify-between px-5 py-3 rounded-xl bg-[#0b0f17]/90 hover:bg-slate-800 border border-sky-400/35 text-slate-100 font-semibold text-sm transition-colors focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <span className="flex items-center gap-2.5">
              <Globe className="w-4 h-4 text-sky-400" />
              Online Servers & Account
            </span>
            <span className="text-[11px] text-sky-400">
              {isMultiplayer ? 'Connected' : 'India · Asia · EU · NA'}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={onOpenMissions}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b0f17]/88 hover:bg-slate-800 border border-white/15 text-slate-200 text-xs sm:text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Flag className="w-4 h-4 text-amber-400" /> Missions
            </button>
            <button
              onClick={onOpenGarage}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b0f17]/88 hover:bg-slate-800 border border-white/15 text-slate-200 text-xs sm:text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Car className="w-4 h-4 text-amber-400" /> Garage
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={onOpenSocial}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b0f17]/88 hover:bg-slate-800 border border-sky-400/30 text-slate-200 text-xs sm:text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Users className="w-4 h-4 text-sky-400" />
              <span>Social Mode</span>
              {unreadSocialCount > 0 && (
                <span className="font-mono-num text-[11px] text-amber-400">
                  ({unreadSocialCount})
                </span>
              )}
            </button>
            <button
              onClick={onOpenSettings}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b0f17]/88 hover:bg-slate-800 border border-white/15 text-slate-200 text-xs sm:text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Sliders className="w-4 h-4 text-sky-400" /> Settings & Pad
            </button>
          </div>

          {hasSavedGame && (
            <button
              onClick={onNewGame}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b0f17]/88 hover:bg-rose-950/70 border border-white/15 text-slate-300 hover:text-rose-200 text-xs sm:text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <RotateCcw className="w-4 h-4" /> New Game
            </button>
          )}
        </div>
      </div>

      {/* Bottom Controls Hint */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>
          Supports Touch Controls · Keyboard/Mouse · Xbox & PlayStation Bluetooth/USB Controllers
        </span>
        <span className="font-mono-num">v1.0 Meridian Engine</span>
      </div>
    </div>
  );
};
