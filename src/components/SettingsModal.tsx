import React, { useEffect, useRef, useState } from 'react';
import { Gamepad2, Monitor, RotateCcw, Sliders, Volume2, X } from 'lucide-react';
import { DEFAULT_SETTINGS } from '../data/gameData';
import { ControllerStatus, getButtonLabel, inputManager } from '../engine/input';
import { useControllerMenuNav } from '../hooks/useControllerMenuNav';
import { GameAction, GameSettings, GraphicsPreset, WeatherType } from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  timeOfDay: number;
  weather: WeatherType;
  onUpdateSettings: (next: GameSettings) => void;
  onSetTimeOfDay: (h: number) => void;
  onSetWeather: (w: WeatherType) => void;
  onClose: () => void;
}

const REMAP_ACTIONS: Array<{ action: GameAction; label: string }> = [
  { action: 'jump', label: 'Jump / Confirm / Handbrake' },
  { action: 'back', label: 'Back / Cancel / Camera View' },
  { action: 'interact', label: 'Interact / Enter Vehicle' },
  { action: 'exitVehicle', label: 'Exit Vehicle / Change Action' },
  { action: 'prevEquip', label: 'Previous Equipment (LB / L1)' },
  { action: 'nextEquip', label: 'Next Equipment (RB / R1)' },
  { action: 'secondary', label: 'Secondary / Brake (LT / L2)' },
  { action: 'primary', label: 'Primary / Gas (RT / R2)' },
  { action: 'sprint', label: 'Sprint (L3)' },
  { action: 'cameraReset', label: 'Camera Control (R3)' },
  { action: 'openMap', label: 'Open Map (View / Share)' },
  { action: 'pause', label: 'Pause Menu (Menu / Options)' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  timeOfDay,
  weather,
  onUpdateSettings,
  onSetTimeOfDay,
  onSetWeather,
  onClose,
}) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const [tab, setTab] = useState<'graphics' | 'controller' | 'audio'>('graphics');
  const [listeningAction, setListeningAction] = useState<GameAction | null>(null);
  const [padStatus, setPadStatus] = useState<ControllerStatus>(inputManager.getControllerStatus());

  useControllerMenuNav({
    enabled: !listeningAction,
    containerRef: modalRef,
    controllerSettings: settings.controller,
    onBack: onClose,
    onPrevTab: () =>
      setTab((t) => (t === 'graphics' ? 'audio' : t === 'audio' ? 'controller' : 'graphics')),
    onNextTab: () =>
      setTab((t) => (t === 'graphics' ? 'controller' : t === 'controller' ? 'audio' : 'graphics')),
  });

  // Poll live controller status on Controller tab
  useEffect(() => {
    const id = window.setInterval(() => {
      setPadStatus(inputManager.getControllerStatus());
    }, 100);
    return () => clearInterval(id);
  }, []);

  // Listen for next gamepad button when remapping
  useEffect(() => {
    if (!listeningAction) return;
    const unsub = inputManager.onNextGamepadButton((btnIdx) => {
      onUpdateSettings({
        ...settings,
        controller: {
          ...settings.controller,
          mapping: {
            ...settings.controller.mapping,
            [listeningAction]: btnIdx,
          },
        },
      });
      setListeningAction(null);
    });
    return unsub;
  }, [listeningAction, settings, onUpdateSettings]);

  const applyPreset = (preset: GraphicsPreset) => {
    const map: Record<GraphicsPreset, Partial<GameSettings['graphics']>> = {
      low: {
        preset: 'low',
        resolutionScale: 0.65,
        shadowQuality: 'off',
        textureQuality: 'low',
        drawDistance: 200,
        antiAliasing: false,
        reflectionQuality: 'low',
        crowdDensity: 0.35,
        trafficDensity: 0.35,
      },
      medium: {
        preset: 'medium',
        resolutionScale: 0.85,
        shadowQuality: 'low',
        textureQuality: 'medium',
        drawDistance: 280,
        antiAliasing: false,
        reflectionQuality: 'medium',
        crowdDensity: 0.6,
        trafficDensity: 0.6,
      },
      high: {
        preset: 'high',
        resolutionScale: 1.0,
        shadowQuality: 'medium',
        textureQuality: 'high',
        drawDistance: 360,
        antiAliasing: true,
        reflectionQuality: 'medium',
        crowdDensity: 0.8,
        trafficDensity: 0.8,
      },
      ultra: {
        preset: 'ultra',
        resolutionScale: 1.25,
        shadowQuality: 'high',
        textureQuality: 'high',
        drawDistance: 480,
        antiAliasing: true,
        reflectionQuality: 'high',
        crowdDensity: 1.0,
        trafficDensity: 1.0,
      },
    };
    onUpdateSettings({
      ...settings,
      graphics: { ...settings.graphics, ...map[preset] },
    });
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3 sm:p-6">
      <div
        ref={modalRef}
        className="w-full max-w-4xl max-h-[88dvh] bg-[#0f172a] border border-white/15 rounded-xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-amber-400" />
            <h2 className="font-display font-bold text-lg text-slate-100">
              System, Graphics & Controller Settings
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-white/10 bg-[#0b0f17]">
          <button
            onClick={() => setTab('graphics')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-amber-400 ${
              tab === 'graphics' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Monitor className="w-4 h-4" /> Graphics
          </button>
          <button
            onClick={() => setTab('controller')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-amber-400 ${
              tab === 'controller' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Gamepad2 className="w-4 h-4" /> Controller
          </button>
          <button
            onClick={() => setTab('audio')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-amber-400 ${
              tab === 'audio' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Volume2 className="w-4 h-4" /> Audio & World
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
          {tab === 'graphics' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs text-slate-400 mb-2">Android & Desktop Quality Preset</div>
                <div className="grid grid-cols-4 gap-2">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsPreset[]).map((p) => (
                    <button
                      key={p}
                      onClick={() => applyPreset(p)}
                      className={`py-2 rounded-lg text-xs font-semibold capitalize border transition-colors ${
                        settings.graphics.preset === p
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Resolution Scale</span>
                    <span className="font-mono-num text-amber-400">
                      {Math.round(settings.graphics.resolutionScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.25}
                    step={0.05}
                    value={settings.graphics.resolutionScale}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        graphics: { ...settings.graphics, resolutionScale: Number(e.target.value) },
                      })
                    }
                  />
                </label>

                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Draw Distance (World Streaming)</span>
                    <span className="font-mono-num text-amber-400">
                      {settings.graphics.drawDistance}m
                    </span>
                  </div>
                  <input
                    type="range"
                    min={180}
                    max={520}
                    step={20}
                    value={settings.graphics.drawDistance}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        graphics: { ...settings.graphics, drawDistance: Number(e.target.value) },
                      })
                    }
                  />
                </label>

                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Crowd Density</span>
                    <span className="font-mono-num text-amber-400">
                      {Math.round(settings.graphics.crowdDensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1.0}
                    step={0.1}
                    value={settings.graphics.crowdDensity}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        graphics: { ...settings.graphics, crowdDensity: Number(e.target.value) },
                      })
                    }
                  />
                </label>

                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Traffic Density</span>
                    <span className="font-mono-num text-amber-400">
                      {Math.round(settings.graphics.trafficDensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1.0}
                    step={0.1}
                    value={settings.graphics.trafficDensity}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        graphics: { ...settings.graphics, trafficDensity: Number(e.target.value) },
                      })
                    }
                  />
                </label>

                <div className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex items-center justify-between">
                  <span className="text-xs text-slate-300">Shadow Quality</span>
                  <div className="flex gap-1">
                    {(['off', 'low', 'medium', 'high'] as const).map((sq) => (
                      <button
                        key={sq}
                        onClick={() =>
                          onUpdateSettings({
                            ...settings,
                            graphics: { ...settings.graphics, shadowQuality: sq },
                          })
                        }
                        className={`px-2 py-1 rounded text-xs capitalize ${
                          settings.graphics.shadowQuality === sq
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {sq}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex items-center justify-between">
                  <span className="text-xs text-slate-300">Anti-Aliasing</span>
                  <button
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        graphics: {
                          ...settings.graphics,
                          antiAliasing: !settings.graphics.antiAliasing,
                        },
                      })
                    }
                    className={`px-3 py-1 rounded text-xs font-semibold ${
                      settings.graphics.antiAliasing
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {settings.graphics.antiAliasing ? 'ON' : 'OFF'}
                  </button>
                </div>

                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">3D Grass & Foliage Density</span>
                    <span className="font-mono-num text-amber-400">
                      {Math.round((settings.graphics.grassDensity ?? 0.85) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.graphics.grassDensity ?? 0.85}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        graphics: { ...settings.graphics, grassDensity: Number(e.target.value) },
                      })
                    }
                  />
                </label>

                <div className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex items-center justify-between">
                  <span className="text-xs text-slate-300">Shader & Lighting Quality</span>
                  <div className="flex gap-1">
                    {(['standard', 'enhanced'] as const).map((sq) => (
                      <button
                        key={sq}
                        onClick={() =>
                          onUpdateSettings({
                            ...settings,
                            graphics: { ...settings.graphics, shaderQuality: sq },
                          })
                        }
                        className={`px-2.5 py-1 rounded text-xs capitalize ${
                          (settings.graphics.shaderQuality ?? 'enhanced') === sq
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {sq}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'controller' && (
            <div className="space-y-4">
              {/* Live Controller Detection Card */}
              <div className="bg-slate-900/90 border border-white/15 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-400">Controller Detected Status</div>
                  <div className="text-sm font-semibold text-slate-100 mt-0.5">
                    {padStatus.connected ? (
                      <span className="text-emerald-400">
                        Connected · {padStatus.vendor.toUpperCase()} ({padStatus.idName.slice(0, 42)})
                      </span>
                    ) : (
                      <span className="text-slate-400">
                        No Bluetooth/USB controller active — press any button on Xbox or PlayStation pad to connect
                      </span>
                    )}
                  </div>
                  {padStatus.connected && (
                    <div className="text-[11px] font-mono-num text-sky-400 mt-1">
                      L-Stick ({padStatus.axes[0]?.toFixed(2) || '0.00'},{' '}
                      {padStatus.axes[1]?.toFixed(2) || '0.00'}) · R-Stick (
                      {padStatus.axes[2]?.toFixed(2) || '0.00'},{' '}
                      {padStatus.axes[3]?.toFixed(2) || '0.00'}) · Active Buttons:{' '}
                      {padStatus.pressedButtons.length > 0
                        ? padStatus.pressedButtons.join(', ')
                        : 'None'}
                    </div>
                  )}
                </div>

                <button
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      controller: structuredClone(DEFAULT_SETTINGS.controller),
                    })
                  }
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Restore Defaults
                </button>
              </div>

              {/* Sensitivity & Vibration Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Stick Sensitivity</span>
                    <span className="font-mono-num text-amber-400">
                      {settings.controller.stickSensitivity.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.05}
                    value={settings.controller.stickSensitivity}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        controller: { ...settings.controller, stickSensitivity: Number(e.target.value) },
                      })
                    }
                  />
                </label>

                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Camera Sensitivity</span>
                    <span className="font-mono-num text-amber-400">
                      {settings.controller.cameraSensitivity.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.5}
                    step={0.05}
                    value={settings.controller.cameraSensitivity}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        controller: { ...settings.controller, cameraSensitivity: Number(e.target.value) },
                      })
                    }
                  />
                </label>

                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Analog Dead Zone</span>
                    <span className="font-mono-num text-amber-400">
                      {Math.round(settings.controller.deadZone * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={0.35}
                    step={0.01}
                    value={settings.controller.deadZone}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        controller: { ...settings.controller, deadZone: Number(e.target.value) },
                      })
                    }
                  />
                </label>

                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Vibration Intensity</span>
                    <span className="font-mono-num text-amber-400">
                      {Math.round(settings.controller.vibrationIntensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.controller.vibrationIntensity}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        controller: {
                          ...settings.controller,
                          vibrationIntensity: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>

                <div className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex items-center justify-between">
                  <span className="text-xs text-slate-300">Controller Vibration</span>
                  <button
                    onClick={() => {
                      const next = !settings.controller.vibrationEnabled;
                      onUpdateSettings({
                        ...settings,
                        controller: { ...settings.controller, vibrationEnabled: next },
                      });
                      if (next) inputManager.rumble({ ...settings.controller, vibrationEnabled: true });
                    }}
                    className={`px-3 py-1 rounded text-xs font-semibold ${
                      settings.controller.vibrationEnabled
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {settings.controller.vibrationEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex items-center justify-between">
                  <span className="text-xs text-slate-300">Invert Camera Y-Axis</span>
                  <button
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        controller: {
                          ...settings.controller,
                          invertY: !settings.controller.invertY,
                        },
                      })
                    }
                    className={`px-3 py-1 rounded text-xs font-semibold ${
                      settings.controller.invertY
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {settings.controller.invertY ? 'INVERTED' : 'NORMAL'}
                  </button>
                </div>
              </div>

              {/* Custom Button Remapping */}
              <div>
                <div className="text-xs text-slate-400 mb-2">
                  Custom Button Remapping (Click an action, then press a button on your Xbox or PlayStation controller)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {REMAP_ACTIONS.map(({ action, label }) => {
                    const idx = settings.controller.mapping[action];
                    const sym = getButtonLabel(
                      action,
                      padStatus.vendor === 'none' ? 'xbox' : padStatus.vendor
                    );
                    const isListening = listeningAction === action;
                    return (
                      <button
                        key={action}
                        onClick={() => setListeningAction(isListening ? null : action)}
                        className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs transition-colors ${
                          isListening
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-slate-900/70 border-white/10 text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <span>{label}</span>
                        <span className="font-mono-num px-2 py-0.5 rounded bg-slate-800 text-sky-400">
                          {isListening ? 'Press Button...' : `Btn ${idx} (${sym})`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'audio' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(
                  [
                    ['masterVolume', 'Master Volume'],
                    ['sfxVolume', 'Footsteps, Horns & Sirens'],
                    ['ambientVolume', 'Rain, Thunder & City Ambience'],
                    ['engineVolume', 'Vehicle Engines'],
                  ] as const
                ).map(([k, label]) => (
                  <label
                    key={k}
                    className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5"
                  >
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">{label}</span>
                      <span className="font-mono-num text-amber-400">
                        {Math.round(settings.audio[k] * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings.audio[k]}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          audio: { ...settings.audio, [k]: Number(e.target.value) },
                        })
                      }
                    />
                  </label>
                ))}

                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Touch Look Sensitivity</span>
                    <span className="font-mono-num text-amber-400">
                      {settings.gameplay.touchSensitivity.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={2.0}
                    step={0.1}
                    value={settings.gameplay.touchSensitivity}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        gameplay: {
                          ...settings.gameplay,
                          touchSensitivity: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>

                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">HUD Scale</span>
                    <span className="font-mono-num text-amber-400">
                      {Math.round((settings.gameplay.hudScale ?? 1) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.75}
                    max={1.25}
                    step={0.05}
                    value={settings.gameplay.hudScale ?? 1}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        gameplay: {
                          ...settings.gameplay,
                          hudScale: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>

                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Touch Button Size</span>
                    <span className="font-mono-num text-amber-400">
                      {Math.round((settings.gameplay.buttonSize ?? 1) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.8}
                    max={1.3}
                    step={0.05}
                    value={settings.gameplay.buttonSize ?? 1}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        gameplay: {
                          ...settings.gameplay,
                          buttonSize: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>

                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Virtual Joystick Size</span>
                    <span className="font-mono-num text-amber-400">
                      {Math.round((settings.gameplay.joystickSize ?? 1) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.8}
                    max={1.3}
                    step={0.05}
                    value={settings.gameplay.joystickSize ?? 1}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        gameplay: {
                          ...settings.gameplay,
                          joystickSize: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>

                <div className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex items-center justify-between">
                  <span className="text-xs text-slate-300">Always Show Touch Controls</span>
                  <button
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        gameplay: {
                          ...settings.gameplay,
                          showTouchControlsAlways: !settings.gameplay.showTouchControlsAlways,
                        },
                      })
                    }
                    className={`px-3 py-1 rounded text-xs font-semibold ${
                      settings.gameplay.showTouchControlsAlways
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {settings.gameplay.showTouchControlsAlways ? 'ON' : 'AUTO'}
                  </button>
                </div>

                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Circular Minimap Scale</span>
                    <span className="font-mono-num text-amber-400">
                      {Math.round((settings.gameplay.minimapScale ?? 1) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.75}
                    max={1.35}
                    step={0.05}
                    value={settings.gameplay.minimapScale ?? 1}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        gameplay: { ...settings.gameplay, minimapScale: Number(e.target.value) },
                      })
                    }
                  />
                </label>

                <div className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex items-center justify-between">
                  <span className="text-xs text-slate-300">Touch Joystick Position</span>
                  <div className="flex gap-1">
                    {(
                      [
                        ['below', 'Below Minimap'],
                        ['right', 'Right of Minimap'],
                      ] as const
                    ).map(([anchor, label]) => (
                      <button
                        key={anchor}
                        onClick={() =>
                          onUpdateSettings({
                            ...settings,
                            gameplay: { ...settings.gameplay, joystickAnchor: anchor },
                          })
                        }
                        className={`px-2.5 py-1 rounded text-xs ${
                          (settings.gameplay.joystickAnchor ?? 'below') === anchor
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Joystick Spacing Offset</span>
                    <span className="font-mono-num text-amber-400">
                      {settings.gameplay.joystickOffset ?? 0}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-12}
                    max={32}
                    step={2}
                    value={settings.gameplay.joystickOffset ?? 0}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        gameplay: { ...settings.gameplay, joystickOffset: Number(e.target.value) },
                      })
                    }
                  />
                </label>

                <label className="bg-slate-900/70 border border-white/10 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Time of Day (24h Clock)</span>
                    <span className="font-mono-num text-amber-400">
                      {Math.floor(timeOfDay).toString().padStart(2, '0')}:00
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={23.9}
                    step={0.5}
                    value={timeOfDay}
                    onChange={(e) => onSetTimeOfDay(Number(e.target.value))}
                  />
                </label>
              </div>

              <div>
                <div className="text-xs text-slate-400 mb-2">Dynamic Weather Override</div>
                <div className="flex flex-wrap gap-2">
                  {(
                    ['clear', 'cloudy', 'rain', 'heavy_rain', 'fog', 'thunderstorm'] as WeatherType[]
                  ).map((w) => (
                    <button
                      key={w}
                      onClick={() => onSetWeather(w)}
                      className={`px-3 py-1.5 rounded-lg text-xs capitalize border ${
                        weather === w
                          ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      {w.replace('_', ' ')}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      onSetTimeOfDay(23);
                      onSetWeather('fog');
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs border bg-cyan-500/15 text-cyan-300 border-cyan-400/40 hover:bg-cyan-500/25 font-semibold"
                  >
                    Nighttime Lowland Fog (23:00)
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
