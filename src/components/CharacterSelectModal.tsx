import React, { useRef, useState } from 'react';
import { Check, RotateCw, Sparkles, UserCheck, X } from 'lucide-react';
import { CHARACTER_PROFILES } from '../data/gameData';
import { useControllerMenuNav } from '../hooks/useControllerMenuNav';
import { CharacterId, ControllerSettings, PreviewCameraZoom } from '../types/game';
import { PlayerAnimState } from '../types/multiplayer';

interface CharacterSelectModalProps {
  activeCharacter: CharacterId;
  previewCharacter: CharacterId;
  previewAnim: PlayerAnimState | 'speak';
  previewZoom: PreviewCameraZoom;
  controllerSettings: ControllerSettings;
  onPreviewCharacter: (id: CharacterId, anim: PlayerAnimState | 'speak') => void;
  onChangePreviewZoom: (zoom: PreviewCameraZoom) => void;
  onRotatePreview: (deltaYaw: number) => void;
  onSelectAndPlay: (id: CharacterId) => void;
  onClose: () => void;
}

const PREVIEW_ANIMS: Array<{ id: PlayerAnimState | 'speak'; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'fight', label: 'Fight' },
  { id: 'speak', label: 'Speak' },
  { id: 'drive', label: 'Drive' },
];

export const CharacterSelectModal: React.FC<CharacterSelectModalProps> = ({
  activeCharacter,
  previewCharacter,
  previewAnim,
  previewZoom,
  controllerSettings,
  onPreviewCharacter,
  onChangePreviewZoom,
  onRotatePreview,
  onSelectAndPlay,
  onClose,
}) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const [dragging, setDragging] = useState(false);

  useControllerMenuNav({
    enabled: true,
    containerRef: modalRef,
    controllerSettings,
    onBack: onClose,
  });

  const currentProfile = CHARACTER_PROFILES[previewCharacter];

  return (
    <div className="fixed inset-0 z-40 flex flex-col md:flex-row pointer-events-auto">
      {/* Left Selection & Profile Drawer */}
      <div
        ref={modalRef}
        className="w-full md:w-[410px] lg:w-[440px] h-auto max-h-[58dvh] md:max-h-none md:h-full bg-[#090d16]/95 border-b md:border-b-0 md:border-r border-white/15 flex flex-col overflow-hidden shadow-2xl z-10"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display font-bold text-lg text-slate-100">
                Select Protagonist
              </h2>
              <p className="text-[11px] text-slate-400">
                Switch between Jason Mercer &amp; Lucia Vega anytime
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Protagonist Slot Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            {(['jason', 'lucia'] as CharacterId[]).map((cid) => {
              const prof = CHARACTER_PROFILES[cid];
              const isSelected = previewCharacter === cid;
              const isCurrent = activeCharacter === cid;
              return (
                <button
                  key={cid}
                  onClick={() => onPreviewCharacter(cid, previewAnim)}
                  className={`text-left rounded-xl p-3.5 border transition-all ${
                    isSelected
                      ? 'bg-slate-800/95 border-amber-400 shadow-lg'
                      : 'bg-slate-900/75 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded"
                      style={{
                        backgroundColor: `${prof.accentColor}22`,
                        color: prof.accentColor,
                      }}
                    >
                      {prof.firstName}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] font-semibold text-emerald-400 flex items-center gap-0.5">
                        <Check className="w-3 h-3" /> Active
                      </span>
                    )}
                  </div>
                  <div className="font-display font-bold text-sm text-slate-100 mt-2">
                    {prof.fullName}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 truncate">{prof.role}</div>
                </button>
              );
            })}
          </div>

          {/* Bio & Traits */}
          <div className="bg-slate-900/80 border border-white/10 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-slate-100">
                {currentProfile.fullName}
              </h3>
              <span className="text-[11px] text-slate-400">{currentProfile.origin}</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{currentProfile.bio}</p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {currentProfile.traits.map((trait) => (
                <span
                  key={trait}
                  className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-slate-800 border border-white/10 text-slate-200 flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  {trait}
                </span>
              ))}
            </div>
          </div>

          {/* Live 3D Animation Pose Switcher */}
          <div className="space-y-2">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              3D Animation Preview
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {PREVIEW_ANIMS.map((a) => (
                <button
                  key={a.id}
                  onClick={() => onPreviewCharacter(previewCharacter, a.id)}
                  className={`py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    previewAnim === a.id
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-900 text-slate-300 border-white/10 hover:bg-slate-800'
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3D Camera Inspection Zoom */}
          <div className="space-y-2">
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Inspect 3D Detail Zoom
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  ['full', 'Full Body'],
                  ['face', 'Face'],
                  ['hands', 'Hands'],
                  ['outfit', 'Outfit'],
                ] as const
              ).map(([zId, zLabel]) => (
                <button
                  key={zId}
                  onClick={() => onChangePreviewZoom(zId)}
                  className={`py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    previewZoom === zId
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-slate-900 text-slate-300 border-white/10 hover:bg-slate-800'
                  }`}
                >
                  {zLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-white/10 bg-[#070b12]">
          <button
            onClick={() => onSelectAndPlay(previewCharacter)}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm shadow-lg transition-colors"
          >
            Select {currentProfile.firstName} &amp; Enter City
          </button>
        </div>
      </div>

      {/* Right Interactive 3D Showcase Viewport (Transparent so live WebGL previewStage shines through) */}
      <div
        className={`flex-1 relative select-none touch-none bg-gradient-to-t from-[#060911]/55 via-transparent to-[#060911]/35 ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        onPointerDown={(e) => {
          draggingRef.current = true;
          lastXRef.current = e.clientX;
          setDragging(true);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          const dx = e.clientX - lastXRef.current;
          lastXRef.current = e.clientX;
          onRotatePreview(dx * 0.012);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
          setDragging(false);
        }}
        onPointerLeave={() => {
          draggingRef.current = false;
          setDragging(false);
        }}
      >
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-[#0b0f17]/85 border border-white/15 rounded-lg px-3.5 py-2 text-xs text-slate-200 pointer-events-none">
          <RotateCw className="w-3.5 h-3.5 text-amber-400" />
          <span>Drag to rotate 3D character · Realistic skin, face &amp; clothing</span>
        </div>
      </div>
    </div>
  );
};
