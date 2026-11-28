import React, { useRef, useState } from 'react';
import {
  Camera,
  Car,
  CloudFog,
  CloudRain,
  Compass,
  Crosshair,
  Flashlight,
  Gamepad2,
  HeartPlus,
  Map as MapIcon,
  MessageSquare,
  Moon,
  Pause,
  Phone,
  PhoneOff,
  RotateCw,
  Send,
  ShieldAlert,
  Smartphone,
  Smile,
  Sun,
  UserCheck,
  Users,
  Wifi,
} from 'lucide-react';
import { CHARACTER_PROFILES } from '../data/gameData';
import { getButtonLabel, inputManager } from '../engine/input';
import { SocialStoreSnapshot } from '../services/socialClient';
import { EquipmentId, GameHUDState } from '../types/game';
import { ChatMessage, EmoteId, RemotePlayerState } from '../types/multiplayer';
import { MinimapCanvas } from './MinimapCanvas';

interface GameHUDProps {
  hud: GameHUDState;
  remotePlayers: RemotePlayerState[];
  isMultiplayer: boolean;
  serverName: string | null;
  pingMs: number;
  chatMessages: ChatMessage[];
  social: SocialStoreSnapshot;
  cashDelta: { amount: number; key: number } | null;
  touchSettings: {
    hudScale: number;
    buttonSize: number;
    joystickSize: number;
    showTouchControlsAlways?: boolean;
    minimapScale?: number;
    joystickAnchor?: 'below' | 'right';
    joystickOffset?: number;
  };
  onSendChat: (text: string) => void;
  onTriggerEmote: (emote: EmoteId) => void;
  onOpenMap: () => void;
  onOpenPause: () => void;
  onOpenMissions: () => void;
  onOpenGarage: () => void;
  onOpenMultiplayer: () => void;
  onOpenCharacterSelect: () => void;
  onOpenPhone: () => void;
  onSelectEquipment: (index: number) => void;
  onUseEquipment: () => void;
  onReloadEquipment: () => void;
  onAcceptCall: () => void;
  onRejectCall: () => void;
  onEndCall: () => void;
  onCycleCamera: () => void;
}

function formatGameClock(hour: number): string {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const WeaponSilhouette: React.FC<{ id: EquipmentId }> = ({ id }) => {
  if (id === 'm9_pistol') {
    return (
      <svg viewBox="0 0 48 28" className="w-8 h-5 text-amber-300 fill-current shrink-0">
        <path d="M5 7h32v6H19l-4 11H8l3-11H5V7zm33 1h5v3h-5V8z" />
      </svg>
    );
  }
  if (id === 'medkit') {
    return <HeartPlus className="w-5 h-5 text-emerald-400 shrink-0" />;
  }
  if (id === 'flashlight') {
    return <Flashlight className="w-5 h-5 text-sky-400 shrink-0" />;
  }
  return (
    <svg viewBox="0 0 28 24" className="w-6 h-5 text-slate-300 fill-current shrink-0">
      <rect x="6" y="8" width="16" height="11" rx="3" />
      <rect x="8" y="4" width="3" height="5" rx="1" />
      <rect x="12" y="3" width="3" height="6" rx="1" />
      <rect x="16" y="4" width="3" height="5" rx="1" />
    </svg>
  );
};

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  remotePlayers,
  isMultiplayer,
  serverName,
  pingMs,
  chatMessages,
  social,
  cashDelta,
  touchSettings,
  onSendChat,
  onTriggerEmote,
  onOpenMap,
  onOpenPause,
  onOpenMissions,
  onOpenGarage,
  onOpenMultiplayer,
  onOpenCharacterSelect,
  onOpenPhone,
  onSelectEquipment,
  onUseEquipment,
  onReloadEquipment,
  onAcceptCall,
  onRejectCall,
  onEndCall,
  onCycleCamera,
}) => {
  const [chatOpen, setChatOpen] = useState(false);
  const [chatText, setChatText] = useState('');
  const [emoteMenuOpen, setEmoteMenuOpen] = useState(false);

  const joyRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const lookTouchRef = useRef<{ id: number; x: number; y: number } | null>(null);

  const showTouchControls =
    hud.inputMode === 'touch' || Boolean(touchSettings.showTouchControlsAlways);
  const vendor = hud.controllerVendor;
  const hudScale = touchSettings.hudScale || 1;
  const btnScale = touchSettings.buttonSize || 1;
  const minimapScale = touchSettings.minimapScale ?? 1.0;
  const joyAnchor = touchSettings.joystickAnchor || 'below';
  const joySpacing = Math.max(4, 10 + (touchSettings.joystickOffset ?? 0));
  const joyPx = Math.round(98 * (touchSettings.joystickSize || 1));
  const btnPx = Math.max(44, Math.round(48 * btnScale));

  const unreadPhoneAlerts = social.notifications.filter((n) => !n.read).length;

  const promptKey =
    hud.inputMode === 'controller'
      ? getButtonLabel('interact', vendor)
      : hud.inputMode === 'touch'
      ? 'TAP'
      : 'E';

  const exitKey =
    hud.inputMode === 'controller'
      ? getButtonLabel('exitVehicle', vendor)
      : hud.inputMode === 'touch'
      ? 'EXIT'
      : 'F';

  const handleJoystickMove = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.4;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    inputManager.setTouchStick(dx / maxR, -dy / maxR);
  };

  const resetJoystick = () => {
    setJoyKnob({ x: 0, y: 0 });
    inputManager.setTouchStick(0, 0);
  };

  const equipSlots = [
    { idx: 0, label: 'Fists' },
    { idx: 1, label: 'M9' },
    { idx: 2, label: 'Med' },
    { idx: 3, label: 'Light' },
  ];

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4"
      style={{ fontSize: `${hudScale}em` }}
    >
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-2.5">
        {/* Top-Left Cluster: District, Clock, Weather & Mission/GPS */}
        <div className="flex flex-col gap-1.5 max-w-[235px] sm:max-w-[310px] pointer-events-auto">
          <div className="bg-[#0b0f17]/90 border border-white/10 rounded-lg px-3 py-1.5 shadow-lg">
            <div className="flex items-center gap-2 text-xs font-medium text-amber-400">
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{hud.districtName}</span>
              {hud.currentBuildingName && (
                <>
                  <span className="text-slate-500">·</span>
                  <span className="text-sky-300 truncate">
                    {hud.currentBuildingName} ({hud.currentFloor}F)
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5 font-mono-num">
              {hud.timeOfDay >= 6 && hud.timeOfDay < 19 ? (
                <Sun className="w-3 h-3 text-amber-300" />
              ) : (
                <Moon className="w-3 h-3 text-sky-300" />
              )}
              <span>{formatGameClock(hud.timeOfDay)}</span>
              <span>·</span>
              <span className="capitalize">{hud.weather.replace('_', ' ')}</span>
              {hud.weather.includes('rain') && <CloudRain className="w-3 h-3 text-sky-400" />}
              {hud.localFogLevel > 0.16 && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-cyan-300/90 font-sans truncate max-w-[130px]">
                    <CloudFog className="w-3 h-3 shrink-0" />
                    <span className="truncate">{hud.fogZoneName || 'Lowland Mist'}</span>
                  </span>
                </>
              )}
            </div>
          </div>

          {hud.activeMission ? (
            <button
              onClick={onOpenMissions}
              className="text-left bg-[#0b0f17]/92 border border-amber-500/40 rounded-lg px-3 py-1.5 hover:border-amber-400 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-display font-semibold text-amber-400">
                <span className="truncate">{hud.activeMission.def.title}</span>
                {hud.activeMission.timeRemaining !== undefined && (
                  <span className="font-mono-num text-rose-400">
                    {Math.ceil(hud.activeMission.timeRemaining)}s
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-200 leading-snug mt-0.5">
                {hud.activeMission.def.steps[hud.activeMission.stepIndex]?.description}
              </p>
              {hud.gpsTarget && (
                <p className="text-[11px] font-mono-num text-sky-400 mt-0.5">
                  {hud.gpsTarget.distance}m away
                </p>
              )}
            </button>
          ) : hud.gpsTarget ? (
            <div className="bg-[#0b0f17]/90 border border-sky-500/35 rounded-lg px-3 py-1.5">
              <div className="text-[11px] font-medium text-sky-400 truncate">
                GPS: {hud.gpsTarget.label}
              </div>
              <div className="text-xs font-mono-num text-slate-200">
                {hud.gpsTarget.distance}m
              </div>
            </div>
          ) : null}
        </div>

        {/* Incoming / Active Phone Call Floating Banner */}
        {social.callSession.phase !== 'idle' && (
          <div className="pointer-events-auto bg-[#0b0f17]/95 border border-emerald-500/50 rounded-xl px-3.5 py-2 flex items-center gap-3 shadow-xl">
            <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="text-xs">
              <div className="font-semibold text-slate-100">{social.callSession.peerName}</div>
              <div className="text-[11px] font-mono-num text-emerald-400">
                {social.callSession.phase === 'ringing'
                  ? social.callSession.direction === 'incoming'
                    ? 'Incoming Call'
                    : 'Ringing...'
                  : social.callSession.phase === 'connected'
                  ? `Connected · ${social.callSession.elapsedSec}s`
                  : 'Ended'}
              </div>
            </div>
            {social.callSession.phase === 'ringing' && social.callSession.direction === 'incoming' ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={onAcceptCall}
                  className="min-h-[36px] px-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs"
                >
                  Answer
                </button>
                <button
                  onClick={onRejectCall}
                  className="min-h-[36px] px-2.5 rounded-lg bg-rose-600 text-white font-bold text-xs"
                >
                  Decline
                </button>
              </div>
            ) : (
              <button
                onClick={onEndCall}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-rose-600 text-white"
                title="End Call"
              >
                <PhoneOff className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Top-Right Cluster: Vitals (HP, Armor, Stamina), Cash + Delta, Weapon Card, Quick Buttons */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
          <div className="relative flex items-center gap-2 bg-[#0b0f17]/92 border border-white/10 rounded-lg px-3 py-2 shadow-lg">
            {/* HP, Armor, Stamina */}
            <div className="flex flex-col gap-1 w-24 sm:w-32">
              <div className="flex items-center justify-between text-[10px] text-slate-300 font-mono-num">
                <span>HP {hud.health}</span>
                <span className="text-cyan-400">AR {hud.armor}</span>
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${hud.health}%` }}
                />
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-cyan-400 transition-all"
                  style={{ width: `${hud.armor}%` }}
                />
              </div>
              <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{ width: `${hud.stamina}%` }}
                />
              </div>
            </div>

            <div className="h-9 w-px bg-white/10 mx-1" />

            <div className="text-right">
              <div className="text-base sm:text-lg font-display font-bold text-emerald-400 font-mono-num leading-none">
                ${hud.cash.toLocaleString()}
              </div>
              {cashDelta && (
                <div
                  key={cashDelta.key}
                  className={`text-[11px] font-mono-num font-bold mt-0.5 ${
                    cashDelta.amount >= 0 ? 'text-emerald-300' : 'text-rose-400'
                  }`}
                >
                  {cashDelta.amount >= 0
                    ? `+$${cashDelta.amount.toLocaleString()}`
                    : `-$${Math.abs(cashDelta.amount).toLocaleString()}`}
                </div>
              )}
              {hud.wantedLevel > 0 ? (
                <div className="flex items-center justify-end gap-0.5 mt-1 text-rose-400 text-[11px]">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span className="font-mono-num">{'★'.repeat(hud.wantedLevel)}</span>
                </div>
              ) : (
                <div className="text-[10px] text-slate-400 mt-1 font-mono-num">
                  {hud.fps} FPS · {hud.collectedOrbIds.length}/8 Relics
                </div>
              )}
            </div>
          </div>

          {/* Dedicated Weapon & Equipment Panel (On-Foot Only) */}
          {!hud.inVehicle && (
            <div className="flex flex-col items-end gap-1 bg-[#0b0f17]/92 border border-white/12 rounded-lg p-1.5 shadow-lg">
              <div className="flex items-center gap-2 px-1">
                <WeaponSilhouette id={hud.activeEquipment.id} />
                <div className="text-right">
                  <div className="text-[11px] font-display font-semibold text-slate-100 leading-tight">
                    {hud.activeEquipment.name}
                  </div>
                  {hud.activeEquipment.id === 'm9_pistol' ? (
                    <div className="text-[11px] font-mono-num text-amber-300 leading-tight">
                      {hud.activeEquipment.ammo} <span className="text-slate-500">/</span>{' '}
                      {hud.activeEquipment.reserve}
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 leading-tight">
                      {hud.activeEquipment.id === 'flashlight'
                        ? hud.activeEquipment.ammo
                          ? 'Beam Active'
                          : 'Standby'
                        : hud.activeEquipment.id === 'medkit'
                        ? 'Field Ready'
                        : 'Melee'}
                    </div>
                  )}
                </div>

                {hud.activeEquipment.id === 'm9_pistol' && (
                  <div className="flex items-center gap-1 ml-1">
                    <button
                      onClick={onUseEquipment}
                      className="min-h-[30px] px-2 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold flex items-center gap-1"
                      title="Fire M9 Tactical"
                    >
                      <Crosshair className="w-3 h-3" /> Fire
                    </button>
                    <button
                      onClick={onReloadEquipment}
                      className="min-h-[30px] px-2 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 text-[10px] font-semibold flex items-center gap-1"
                      title="Reload (R)"
                    >
                      <RotateCw className="w-3 h-3" /> Rld
                    </button>
                  </div>
                )}

                {hud.activeEquipment.id === 'medkit' && (
                  <button
                    onClick={onUseEquipment}
                    className="min-h-[30px] px-2 rounded bg-emerald-500 text-slate-950 text-[10px] font-bold flex items-center gap-1 ml-1"
                  >
                    <HeartPlus className="w-3 h-3" /> Heal
                  </button>
                )}

                {hud.activeEquipment.id === 'flashlight' && (
                  <button
                    onClick={onUseEquipment}
                    className="min-h-[30px] px-2 rounded bg-sky-500 text-slate-950 text-[10px] font-bold flex items-center gap-1 ml-1"
                  >
                    <Flashlight className="w-3 h-3" /> Beam
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1">
                {equipSlots.map((slot) => {
                  const active = hud.equipmentIndex === slot.idx;
                  return (
                    <button
                      key={slot.idx}
                      onClick={() => onSelectEquipment(slot.idx)}
                      className={`min-h-[28px] px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                        active
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {slot.idx + 1} {slot.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Utility Buttons */}
          <div className="flex items-center gap-1.5">
            {hud.controllerConnected && (
              <div className="flex items-center gap-1 bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[11px] px-2 py-1.5 rounded-lg">
                <Gamepad2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline capitalize">{hud.controllerVendor}</span>
              </div>
            )}

            <button
              onClick={onOpenCharacterSelect}
              className="flex items-center gap-1.5 bg-[#0b0f17]/90 border border-white/10 hover:border-amber-400/50 text-slate-200 px-2.5 py-1.5 rounded-lg text-xs transition-colors"
              title="Switch Character (Tab)"
            >
              <UserCheck className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-semibold">
                {CHARACTER_PROFILES[hud.activeCharacter]?.firstName || 'Jason'}
              </span>
            </button>

            <button
              onClick={onOpenMultiplayer}
              className="flex items-center gap-1.5 bg-[#0b0f17]/90 border border-white/10 hover:border-sky-400/50 text-slate-200 px-2.5 py-1.5 rounded-lg text-xs transition-colors"
              title="Online Servers & Friends"
            >
              {isMultiplayer ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="hidden md:inline truncate max-w-[110px]">{serverName}</span>
                  <span className="font-mono-num text-[10px] text-slate-400">{pingMs}ms</span>
                </>
              ) : (
                <>
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span className="hidden sm:inline">Offline</span>
                </>
              )}
            </button>

            <button
              onClick={onCycleCamera}
              className="flex items-center gap-1 bg-[#0b0f17]/90 border border-white/10 hover:border-sky-400/50 text-slate-200 px-2 py-1.5 rounded-lg text-[11px] font-mono-num transition-colors"
              title="Switch Camera (V)"
            >
              <Camera className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden md:inline uppercase">
                {hud.cameraMode === 'cockpit' ? '1ST' : hud.cameraMode}
              </span>
            </button>

            <button
              onClick={onOpenGarage}
              className="bg-[#0b0f17]/90 border border-white/10 hover:border-amber-400/50 text-slate-200 p-2 rounded-lg transition-colors"
              title="Garage"
            >
              <Car className="w-4 h-4" />
            </button>

            <button
              onClick={onOpenMap}
              className="bg-[#0b0f17]/90 border border-white/10 hover:border-amber-400/50 text-slate-200 p-2 rounded-lg transition-colors"
              title="World Map (M)"
            >
              <MapIcon className="w-4 h-4" />
            </button>

            <button
              onClick={() => setEmoteMenuOpen((v) => !v)}
              className="bg-[#0b0f17]/90 border border-white/10 hover:border-amber-400/50 text-slate-200 p-2 rounded-lg transition-colors"
              title="Emotes"
            >
              <Smile className="w-4 h-4" />
            </button>

            {isMultiplayer && (
              <button
                onClick={() => setChatOpen((v) => !v)}
                className="bg-[#0b0f17]/90 border border-white/10 hover:border-sky-400/50 text-slate-200 p-2 rounded-lg transition-colors"
                title="Text Chat"
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={onOpenPause}
              className="bg-[#0b0f17]/90 border border-white/10 hover:border-white/30 text-slate-100 p-2 rounded-lg transition-colors"
              title="Pause Menu (Esc)"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {emoteMenuOpen && (
            <div className="flex items-center gap-1.5 bg-[#0b0f17]/95 border border-white/15 rounded-lg p-1.5">
              {(['wave', 'cheer', 'dance', 'salute'] as EmoteId[]).map((em) => (
                <button
                  key={em}
                  onClick={() => {
                    onTriggerEmote(em);
                    setEmoteMenuOpen(false);
                  }}
                  className="px-2.5 py-1 text-xs capitalize rounded bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-100 transition-colors"
                >
                  {em}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* CENTER-LEFT MULTIPLAYER CHAT DRAWER */}
      {isMultiplayer && chatOpen && (
        <div className="pointer-events-auto self-start w-72 sm:w-80 bg-[#0b0f17]/92 border border-white/10 rounded-lg p-2.5 flex flex-col gap-2 my-auto">
          <div className="max-h-32 overflow-y-auto flex flex-col gap-1 text-xs">
            {chatMessages.slice(-15).map((m) => (
              <div key={m.id} className={m.system ? 'text-amber-300/90' : 'text-slate-200'}>
                {!m.system && <span className="font-semibold text-sky-400">{m.senderName}: </span>}
                <span>{m.text}</span>
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (chatText.trim()) {
                onSendChat(chatText);
                setChatText('');
              }
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Message city..."
              maxLength={180}
              className="flex-1 bg-slate-900 border border-white/10 rounded px-2.5 py-1 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              className="bg-sky-500 hover:bg-sky-400 text-slate-950 p-1.5 rounded transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* RIGHT-SIDE TOUCH LOOK ZONE */}
      {showTouchControls && (
        <div
          className="fixed right-0 top-28 bottom-36 w-1/2 pointer-events-auto z-0"
          onTouchStart={(e) => {
            const t = e.changedTouches[0];
            if (t) lookTouchRef.current = { id: t.identifier, x: t.clientX, y: t.clientY };
          }}
          onTouchMove={(e) => {
            if (!lookTouchRef.current) return;
            for (let i = 0; i < e.changedTouches.length; i++) {
              const t = e.changedTouches[i];
              if (t.identifier === lookTouchRef.current.id) {
                inputManager.addTouchLookDelta(
                  t.clientX - lookTouchRef.current.x,
                  t.clientY - lookTouchRef.current.y
                );
                lookTouchRef.current.x = t.clientX;
                lookTouchRef.current.y = t.clientY;
              }
            }
          }}
          onTouchEnd={() => {
            lookTouchRef.current = null;
          }}
        />
      )}

      {/* BOTTOM REGION: Bottom-Left Circular Minimap + Non-Overlapping Mobile Joystick */}
      <div className="flex items-end justify-between gap-3">
        <div
          className={`pointer-events-auto flex ${
            joyAnchor === 'right' ? 'flex-row items-end' : 'flex-col items-start'
          }`}
        >
          {/* Circular GTA VI-Style Bottom-Left Minimap */}
          <div className={joyAnchor === 'below' && showTouchControls ? 'order-1' : ''}>
            <MinimapCanvas
              hud={hud}
              remotePlayers={remotePlayers}
              scaleFactor={minimapScale}
              onClickMap={onOpenMap}
            />
          </div>

          {showTouchControls ? (
            !hud.inVehicle ? (
              <div
                style={{
                  marginTop: joyAnchor === 'below' ? `${joySpacing}px` : undefined,
                  marginLeft: joyAnchor === 'right' ? `${joySpacing}px` : undefined,
                }}
                className={joyAnchor === 'below' ? 'order-2' : ''}
              >
                <div
                  ref={joyRef}
                  onTouchStart={(e) => {
                    const t = e.changedTouches[0];
                    if (t) handleJoystickMove(t.clientX, t.clientY);
                  }}
                  onTouchMove={(e) => {
                    const t = e.changedTouches[0];
                    if (t) handleJoystickMove(t.clientX, t.clientY);
                  }}
                  onTouchEnd={resetJoystick}
                  onTouchCancel={resetJoystick}
                  style={{ width: `${joyPx}px`, height: `${joyPx}px` }}
                  className="relative rounded-full bg-slate-900/75 border-2 border-white/25 flex items-center justify-center touch-none shadow-lg"
                >
                  <div
                    className="w-11 h-11 rounded-full bg-amber-400/90 shadow-lg"
                    style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
                  />
                </div>
              </div>
            ) : (
              <div
                style={{
                  marginTop: joyAnchor === 'below' ? `${joySpacing}px` : undefined,
                  marginLeft: joyAnchor === 'right' ? `${joySpacing}px` : undefined,
                }}
                className="flex items-center gap-2 order-2"
              >
                <button
                  onTouchStart={() => inputManager.setTouchHold('steerLeft', true)}
                  onTouchEnd={() => inputManager.setTouchHold('steerLeft', false)}
                  style={{ width: `${Math.max(54, btnPx + 8)}px`, height: `${Math.max(54, btnPx + 8)}px` }}
                  className="rounded-xl bg-slate-900/85 border border-white/25 text-lg font-bold text-slate-100 active:bg-amber-500 active:text-slate-950"
                >
                  ◀
                </button>
                <button
                  onTouchStart={() => inputManager.setTouchHold('steerRight', true)}
                  onTouchEnd={() => inputManager.setTouchHold('steerRight', false)}
                  style={{ width: `${Math.max(54, btnPx + 8)}px`, height: `${Math.max(54, btnPx + 8)}px` }}
                  className="rounded-xl bg-slate-900/85 border border-white/25 text-lg font-bold text-slate-100 active:bg-amber-500 active:text-slate-950"
                >
                  ▶
                </button>
              </div>
            )
          ) : (
            <div className="hidden sm:flex items-center gap-2 bg-[#0b0f17]/88 border border-white/10 rounded-lg px-3 py-1.5 text-[11px] text-slate-300 mt-2 ml-2">
              {hud.inputMode === 'controller' ? (
                hud.inVehicle ? (
                  <span>
                    LS Steer · {getButtonLabel('primary', vendor)} Gas · {getButtonLabel('secondary', vendor)} Brake · {getButtonLabel('exitVehicle', vendor)} Exit
                  </span>
                ) : (
                  <span>
                    LS Move · RS Cam · {getButtonLabel('jump', vendor)} Jump · {getButtonLabel('interact', vendor)} Interact · {getButtonLabel('openMap', vendor)} Map
                  </span>
                )
              ) : hud.inVehicle ? (
                <span>
                  WASD Drive · {hud.inVehicle.canFly ? 'Space Ascend · C Descend · ' : 'Space Brake · '}
                  F Exit · L Lights · H Horn · V Cam
                </span>
              ) : (
                <span>WASD Move · Drag Look · Shift Sprint · K Fight · 1-4 Equip · Tab Char · E Interact · M Map</span>
              )}
            </div>
          )}
        </div>

        {/* Bottom-Center: Contextual Interaction Prompt */}
        <div className="pointer-events-auto flex flex-col items-center gap-2 mb-1">
          {hud.nearbyPrompt && (
            <button
              onClick={() => inputManager.triggerTouchAction('interact')}
              className="min-h-[44px] flex items-center gap-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-4 py-2 rounded-lg shadow-xl text-xs sm:text-sm transition-transform active:scale-95"
            >
              <span className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-400 font-mono-num text-xs">
                {promptKey}
              </span>
              <span>{hud.nearbyPrompt.label}</span>
            </button>
          )}
        </div>

        {/* Bottom-Right: Smartphone Launcher + Speedometer + Touch Action Buttons */}
        <div className="pointer-events-auto flex items-end gap-2.5">
          {hud.inVehicle && (
            <div className="bg-[#0b0f17]/92 border border-white/15 rounded-lg px-3.5 py-2 text-right">
              <div className="text-[11px] text-slate-400 truncate max-w-[140px]">
                {hud.inVehicle.name}
              </div>
              <div className="flex items-baseline justify-end gap-1 mt-0.5">
                <span className="text-2xl sm:text-3xl font-display font-bold text-amber-400 font-mono-num leading-none">
                  {hud.inVehicle.speedKmh}
                </span>
                <span className="text-[10px] text-slate-400">KM/H</span>
              </div>
              <div className="flex items-center justify-end gap-2 mt-1 text-[10px] font-mono-num text-slate-300">
                {hud.inVehicle.canFly && (
                  <>
                    <span className="text-sky-400">ALT {hud.inVehicle.altitude ?? 0}m</span>
                    <span>·</span>
                  </>
                )}
                <span>FUEL {hud.inVehicle.fuel}%</span>
                <span>·</span>
                <span>HP {hud.inVehicle.health}%</span>
              </div>
              <div className="flex items-center justify-end gap-1.5 mt-1.5">
                <button
                  onClick={() => inputManager.triggerTouchAction('headlights')}
                  className={`px-2 py-0.5 rounded text-[10px] border ${
                    hud.inVehicle.headlights
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-800 text-slate-300 border-white/10'
                  }`}
                >
                  Lights
                </button>
                <button
                  onClick={() => inputManager.triggerTouchAction('horn')}
                  className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 border border-white/10"
                >
                  Horn
                </button>
                <button
                  onClick={() => inputManager.triggerTouchAction('exitVehicle')}
                  className="px-2 py-0.5 rounded text-[10px] bg-rose-600 text-white"
                >
                  {exitKey}
                </button>
              </div>
            </div>
          )}

          <button
            onClick={onOpenPhone}
            className="relative min-w-[48px] min-h-[48px] px-3 py-2 rounded-xl bg-[#0b0f17]/92 hover:bg-slate-800 border border-sky-400/45 text-sky-300 flex flex-col items-center justify-center gap-0.5 shadow-lg transition-colors"
            title="Open Smartphone (Phone, Messages, Camera, GPS)"
          >
            <Smartphone className="w-5 h-5 text-sky-400" />
            <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-200">
              Phone
            </span>
            {unreadPhoneAlerts > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-slate-950 font-mono-num text-[10px] font-bold flex items-center justify-center">
                {unreadPhoneAlerts}
              </span>
            )}
          </button>

          {showTouchControls && (
            <div className="flex items-end gap-2">
              {!hud.inVehicle ? (
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onTouchStart={() => inputManager.setTouchHold('sprint', true)}
                    onTouchEnd={() => inputManager.setTouchHold('sprint', false)}
                    style={{ width: `${btnPx}px`, height: `${btnPx}px` }}
                    className="rounded-full bg-slate-900/85 border border-white/25 text-[11px] font-semibold text-slate-100 active:bg-sky-500 active:text-slate-950"
                  >
                    RUN
                  </button>
                  <button
                    onClick={() => inputManager.triggerTouchAction('fight')}
                    style={{ width: `${btnPx}px`, height: `${btnPx}px` }}
                    className="rounded-full bg-rose-500 text-white font-bold text-[11px] shadow-lg active:scale-95"
                  >
                    {hud.activeEquipment.id === 'm9_pistol' ? 'FIRE' : 'FIGHT'}
                  </button>
                  <button
                    onClick={() => inputManager.triggerTouchAction('jump')}
                    style={{ width: `${btnPx}px`, height: `${btnPx}px` }}
                    className="rounded-full bg-amber-500 text-slate-950 font-bold text-xs shadow-lg active:scale-95"
                  >
                    JUMP
                  </button>
                  <button
                    onClick={() => inputManager.triggerTouchAction('crouch')}
                    style={{ width: `${btnPx}px`, height: `${btnPx}px` }}
                    className="rounded-full bg-slate-900/85 border border-white/25 text-[10px] font-semibold text-slate-100"
                  >
                    CROUCH
                  </button>
                  <button
                    onClick={() => inputManager.triggerTouchAction('switchChar')}
                    style={{ width: `${btnPx}px`, height: `${btnPx}px` }}
                    className="rounded-full bg-slate-900/85 border border-amber-400/45 text-[10px] font-semibold text-amber-300"
                  >
                    CHAR
                  </button>
                  <button
                    onClick={() => inputManager.triggerTouchAction('interact')}
                    style={{ width: `${btnPx}px`, height: `${btnPx}px` }}
                    className="rounded-full bg-sky-500 text-slate-950 font-bold text-[11px] shadow-lg active:scale-95"
                  >
                    USE
                  </button>
                </div>
              ) : (
                <div className="flex items-end gap-2">
                  {hud.inVehicle.canFly && (
                    <div className="flex flex-col gap-1.5">
                      <button
                        onTouchStart={() => inputManager.setTouchHold('flyUp', true)}
                        onTouchEnd={() => inputManager.setTouchHold('flyUp', false)}
                        style={{ minWidth: '52px', minHeight: '44px' }}
                        className="px-2 py-2 rounded-xl bg-sky-500 text-slate-950 text-[10px] font-bold"
                      >
                        FLY ▲
                      </button>
                      <button
                        onTouchStart={() => inputManager.setTouchHold('flyDown', true)}
                        onTouchEnd={() => inputManager.setTouchHold('flyDown', false)}
                        style={{ minWidth: '52px', minHeight: '44px' }}
                        className="px-2 py-2 rounded-xl bg-slate-800 border border-white/20 text-slate-100 text-[10px] font-bold"
                      >
                        DN ▼
                      </button>
                    </div>
                  )}
                  <button
                    onTouchStart={() => inputManager.setTouchHold('brake', true)}
                    onTouchEnd={() => inputManager.setTouchHold('brake', false)}
                    style={{ width: `${Math.max(54, btnPx + 4)}px`, height: `${Math.max(60, btnPx + 12)}px` }}
                    className="rounded-xl bg-rose-600/85 border border-white/20 text-xs font-bold text-white active:scale-95"
                  >
                    BRAKE
                  </button>
                  <button
                    onTouchStart={() => inputManager.setTouchHold('accel', true)}
                    onTouchEnd={() => inputManager.setTouchHold('accel', false)}
                    style={{ width: `${Math.max(54, btnPx + 4)}px`, height: `${Math.max(72, btnPx + 22)}px` }}
                    className="rounded-xl bg-emerald-500/90 border border-white/20 text-xs font-bold text-slate-950 active:scale-95"
                  >
                    GAS
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
