import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  Camera,
  Check,
  ChevronLeft,
  Copy,
  Image as ImageIcon,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneOff,
  Search,
  Send,
  Settings,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useControllerMenuNav } from '../hooks/useControllerMenuNav';
import { socialClient, SocialStoreSnapshot } from '../services/socialClient';
import { ControllerSettings, GameHUDState } from '../types/game';
import { OnlineDirectoryUser } from '../types/multiplayer';

type PhoneAppId =
  | 'home'
  | 'phone'
  | 'contacts'
  | 'messages'
  | 'friends'
  | 'camera'
  | 'gallery'
  | 'gps'
  | 'notifications'
  | 'settings';

interface SmartphoneModalProps {
  hud: GameHUDState;
  social: SocialStoreSnapshot;
  controllerSettings: ControllerSettings;
  onCapturePhoto: () => Promise<string | null> | string | null;
  onSetGps: (label: string, x: number, z: number) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const QUICK_GPS_SPOTS: Array<{ label: string; x: number; z: number; zone: string }> = [
  { label: 'Prestige Auto Dealership', x: -150, z: -26, zone: 'Downtown' },
  { label: 'Coral Bay Beachfront', x: 0, z: 245, zone: 'Waterfront' },
  { label: 'Meridian Central Hospital', x: 75, z: -70, zone: 'Civic Plaza' },
  { label: 'International Airport Terminal', x: -245, z: 255, zone: 'Airport' },
  { label: 'Highland Crest Villa', x: -235, z: -200, zone: 'Luxury Hills' },
  { label: 'Harbor Pier & Yacht Docks', x: 240, z: 270, zone: 'Port' },
];

export const SmartphoneModal: React.FC<SmartphoneModalProps> = ({
  hud,
  social,
  controllerSettings,
  onCapturePhoto,
  onSetGps,
  onClose,
  onToast,
}) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const [app, setApp] = useState<PhoneAppId>(
    social.callSession.phase !== 'idle' ? 'phone' : 'home'
  );
  const [activePeerCode, setActivePeerCode] = useState<string>(
    social.friends[0]?.friendCode || ''
  );
  const [dmText, setDmText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<OnlineDirectoryUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [manualFriendCode, setManualFriendCode] = useState('');
  const [cameraPreviewUrl, setCameraPreviewUrl] = useState<string | null>(null);
  const [photoCaption, setPhotoCaption] = useState('');
  const [editName, setEditName] = useState(social.displayName);

  useControllerMenuNav({
    enabled: true,
    containerRef: modalRef,
    controllerSettings,
    onBack: onClose,
  });

  const unreadNotifs = social.notifications.filter((n) => !n.read).length;

  const activeThreadMessages = useMemo(() => {
    if (!activePeerCode) return [];
    return social.messages.filter(
      (m) =>
        (m.fromCode === social.friendCode && m.toCode === activePeerCode) ||
        (m.fromCode === activePeerCode && m.toCode === social.friendCode)
    );
  }, [social.messages, social.friendCode, activePeerCode]);

  const handleOpenApp = (nextApp: PhoneAppId) => {
    setApp(nextApp);
    if (nextApp === 'notifications') {
      socialClient.markNotificationsRead();
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(true);
    const list = await socialClient.searchDirectory(searchQuery);
    setSearchResults(list);
    setSearching(false);
  };

  const handleSnapPhoto = async () => {
    const dataUrl = await onCapturePhoto();
    if (!dataUrl) {
      onToast('Camera capture failed on current frame');
      return;
    }
    setCameraPreviewUrl(dataUrl);
  };

  const handleSaveCapturedPhoto = () => {
    if (!cameraPreviewUrl) return;
    socialClient.addPhoto(cameraPreviewUrl, photoCaption, hud.districtName);
    setPhotoCaption('');
    setCameraPreviewUrl(null);
    onToast('Photo saved to Phone Gallery');
    setApp('gallery');
  };

  const formatCallTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const activePeer =
    social.friends.find((f) => f.friendCode === activePeerCode) || null;

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3 sm:p-6">
      <div
        ref={modalRef}
        className="w-full max-w-[420px] h-[86dvh] max-h-[740px] bg-[#0b0f17] border-2 border-slate-700/80 rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Phone Top Status Bar */}
        <div className="flex items-center justify-between px-5 py-3 bg-[#070a10] border-b border-white/10">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-sky-400" />
            <span className="text-xs font-semibold text-slate-200">Meridian OS</span>
            <span className="text-[11px] font-mono-num text-slate-400">
              · {social.connected ? '5G Online' : 'Offline'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {app !== 'home' && (
              <button
                type="button"
                onClick={() => setApp('home')}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Home
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Smartphone"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Active Call Status Strip if Ringing/Connected */}
        {social.callSession.phase !== 'idle' && app !== 'phone' && (
          <button
            type="button"
            onClick={() => setApp('phone')}
            className="px-4 py-2 bg-emerald-600/25 border-b border-emerald-500/40 flex items-center justify-between text-xs text-emerald-200"
          >
            <span className="flex items-center gap-2 font-semibold">
              <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
              {social.callSession.phase === 'ringing'
                ? `Call: ${social.callSession.peerName}`
                : `In Call · ${social.callSession.peerName} (${formatCallTime(
                    social.callSession.elapsedSec
                  )})`}
            </span>
            <span className="underline">Open</span>
          </button>
        )}

        {/* Phone Screen Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {app === 'home' && (
            <div className="space-y-4">
              <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">Citizen Identity</div>
                  <div className="font-display font-bold text-base text-slate-100">
                    {social.displayName}
                  </div>
                  <div className="text-xs font-mono-num text-amber-400 mt-0.5">
                    ID: {social.friendCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(social.friendCode).catch(() => {});
                    onToast(`Copied Friend ID: ${social.friendCode}`);
                  }}
                  className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {(
                  [
                    { id: 'phone', label: 'Phone', icon: Phone, color: 'text-emerald-400', badge: social.callSession.phase !== 'idle' ? 1 : 0 },
                    { id: 'messages', label: 'Messages', icon: MessageSquare, color: 'text-sky-400', badge: 0 },
                    { id: 'contacts', label: 'Contacts', icon: Users, color: 'text-amber-400', badge: 0 },
                    { id: 'friends', label: 'Find Friends', icon: UserPlus, color: 'text-cyan-400', badge: 0 },
                    { id: 'camera', label: 'Camera', icon: Camera, color: 'text-rose-400', badge: 0 },
                    { id: 'gallery', label: 'Gallery', icon: ImageIcon, color: 'text-indigo-400', badge: social.photos.length },
                    { id: 'gps', label: 'Quick GPS', icon: MapPin, color: 'text-amber-300', badge: 0 },
                    { id: 'notifications', label: 'Alerts', icon: Bell, color: 'text-yellow-400', badge: unreadNotifs },
                    { id: 'settings', label: 'Profile', icon: Settings, color: 'text-slate-300', badge: 0 },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenApp(item.id)}
                      className="relative min-h-[82px] bg-slate-900/85 hover:bg-slate-800 border border-white/10 rounded-2xl p-3 flex flex-col items-center justify-center gap-2 transition-colors"
                    >
                      <Icon className={`w-6 h-6 ${item.color}`} />
                      <span className="text-xs font-medium text-slate-200">{item.label}</span>
                      {item.badge > 0 && (
                        <span className="absolute top-2 right-2 text-[10px] font-mono-num font-bold text-amber-400">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="bg-slate-900/70 border border-white/10 rounded-xl p-3 flex items-center justify-between text-xs">
                <span className="text-slate-400">Location</span>
                <span className="font-medium text-slate-200 truncate max-w-[200px]">
                  {hud.districtName}
                  {hud.currentBuildingName ? ` · ${hud.currentBuildingName}` : ''}
                </span>
              </div>
            </div>
          )}

          {app === 'phone' && (
            <div className="space-y-4">
              {social.callSession.phase === 'ringing' && (
                <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl p-5 text-center space-y-4">
                  <div className="text-xs uppercase tracking-wider text-emerald-400 font-semibold">
                    {social.callSession.direction === 'incoming' ? 'Incoming Voice Call' : 'Calling...'}
                  </div>
                  <div className="font-display text-xl font-bold text-slate-100">
                    {social.callSession.peerName}
                  </div>
                  <div className="text-xs font-mono-num text-slate-400">
                    {social.callSession.peerCode}
                  </div>
                  <div className="flex items-center justify-center gap-3 pt-2">
                    {social.callSession.direction === 'incoming' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => socialClient.acceptCall()}
                          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-2"
                        >
                          <Phone className="w-4 h-4" /> Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => socialClient.rejectCall()}
                          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2"
                        >
                          <PhoneOff className="w-4 h-4" /> Decline
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => socialClient.endCall()}
                        className="min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2"
                      >
                        <PhoneOff className="w-4 h-4" /> Cancel Call
                      </button>
                    )}
                  </div>
                </div>
              )}

              {social.callSession.phase === 'connected' && (
                <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl p-5 text-center space-y-4">
                  <div className="text-xs uppercase tracking-wider text-emerald-400 font-semibold">
                    Voice Call Connected
                  </div>
                  <div className="font-display text-xl font-bold text-slate-100">
                    {social.callSession.peerName}
                  </div>
                  <div className="text-lg font-mono-num text-emerald-300">
                    {formatCallTime(social.callSession.elapsedSec)}
                  </div>
                  <div className="flex items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => socialClient.toggleMute()}
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                        social.callSession.muted
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      {social.callSession.muted ? (
                        <>
                          <MicOff className="w-4 h-4" /> Muted
                        </>
                      ) : (
                        <>
                          <Mic className="w-4 h-4" /> Mic On
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => socialClient.endCall()}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2"
                    >
                      <PhoneOff className="w-4 h-4" /> End Call
                    </button>
                  </div>
                </div>
              )}

              {social.callSession.phase === 'ended' && (
                <div className="bg-slate-900 border border-white/10 rounded-xl p-4 text-center text-xs text-slate-300">
                  {social.callSession.errorMessage || 'Call ended'}
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-400">Dial Friends</div>
                {social.friends.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Add friends in Find Friends to place real-time voice calls.
                  </p>
                ) : (
                  social.friends.map((f) => (
                    <div
                      key={f.friendCode}
                      className="bg-slate-900/80 border border-white/10 rounded-xl p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-100 truncate">
                          {f.displayName}
                        </div>
                        <div className="text-[11px] font-mono-num text-slate-400">
                          {f.friendCode} ·{' '}
                          <span className={f.online ? 'text-emerald-400' : 'text-slate-500'}>
                            {f.online ? 'Online' : 'Offline'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => socialClient.startCall(f.friendCode, f.displayName)}
                        className="min-h-[44px] px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shrink-0"
                      >
                        <Phone className="w-3.5 h-3.5" /> Call
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {app === 'contacts' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-100">Contacts ({social.friends.length})</h3>
                <button
                  type="button"
                  onClick={() => socialClient.refreshFriendStatuses()}
                  className="min-h-[36px] px-2.5 py-1 rounded bg-slate-800 text-xs text-sky-300"
                >
                  Refresh
                </button>
              </div>
              {social.friends.length === 0 ? (
                <div className="bg-slate-900/80 border border-white/10 rounded-xl p-4 text-xs text-slate-400">
                  Your contacts list is empty. Use Find Friends to connect with players by Friend ID.
                </div>
              ) : (
                social.friends.map((f) => (
                  <div
                    key={f.friendCode}
                    className="bg-slate-900/80 border border-white/10 rounded-xl p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold text-slate-100">{f.displayName}</div>
                        <div className="text-[11px] font-mono-num text-slate-400">
                          {f.friendCode} · {f.online ? f.serverName || 'Online in City' : 'Offline'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => socialClient.removeFriend(f.friendCode)}
                        className="min-h-[36px] px-2 rounded bg-slate-800 text-xs text-rose-400"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActivePeerCode(f.friendCode);
                          setApp('messages');
                        }}
                        className="flex-1 min-h-[40px] rounded-lg bg-sky-500/20 border border-sky-400/30 text-sky-300 text-xs font-semibold"
                      >
                        Message
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          socialClient.startCall(f.friendCode, f.displayName);
                          setApp('phone');
                        }}
                        className="flex-1 min-h-[40px] rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold"
                      >
                        Voice Call
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {app === 'messages' && (
            <div className="flex flex-col h-full min-h-[420px] space-y-3">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {social.friends.length === 0 ? (
                  <span className="text-xs text-slate-400">Add a friend first to start messaging</span>
                ) : (
                  social.friends.map((f) => (
                    <button
                      key={f.friendCode}
                      type="button"
                      onClick={() => setActivePeerCode(f.friendCode)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                        activePeerCode === f.friendCode
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {f.displayName}
                    </button>
                  ))
                )}
              </div>

              <div className="flex-1 bg-slate-950/70 border border-white/10 rounded-xl p-3 overflow-y-auto space-y-2">
                {!activePeerCode ? (
                  <div className="text-xs text-slate-400">Select a contact above.</div>
                ) : activeThreadMessages.length === 0 ? (
                  <div className="text-xs text-slate-400">
                    No messages yet with {activePeer?.displayName || activePeerCode}.
                  </div>
                ) : (
                  activeThreadMessages.map((m) => {
                    const isSelf = m.fromCode === social.friendCode;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-xl px-3 py-2 text-xs ${
                            isSelf
                              ? 'bg-sky-500 text-slate-950 font-medium'
                              : 'bg-slate-800 text-slate-100'
                          }`}
                        >
                          {m.text}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {activePeerCode && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!dmText.trim()) return;
                    socialClient.sendDM(activePeerCode, dmText);
                    setDmText('');
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={dmText}
                    onChange={(e) => setDmText(e.target.value)}
                    placeholder={`Message ${activePeer?.displayName || activePeerCode}...`}
                    className="flex-1 min-h-[44px] bg-slate-900 border border-white/15 rounded-xl px-3 text-xs text-slate-100"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 flex items-center justify-center"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              )}
            </div>
          )}

          {app === 'friends' && (
            <div className="space-y-4">
              <form onSubmit={handleSearch} className="flex gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search online players by name or ID"
                  className="flex-1 min-h-[44px] bg-slate-900 border border-white/15 rounded-xl px-3 text-xs text-slate-100"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-sky-500 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                >
                  <Search className="w-4 h-4" /> {searching ? '...' : 'Find'}
                </button>
              </form>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const fc = manualFriendCode.trim().toUpperCase();
                  if (!fc) return;
                  socialClient.addFriend({ friendCode: fc, displayName: fc });
                  setManualFriendCode('');
                  onToast(`Added ${fc}`);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={manualFriendCode}
                  onChange={(e) => setManualFriendCode(e.target.value)}
                  placeholder="Add directly by Friend ID (MRD-...)"
                  className="flex-1 min-h-[44px] bg-slate-900 border border-white/15 rounded-xl px-3 text-xs text-slate-100"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
                >
                  Add ID
                </button>
              </form>

              <div className="space-y-2">
                {searchResults.map((u) => {
                  const already = social.friends.some((f) => f.friendCode === u.friendCode);
                  return (
                    <div
                      key={u.friendCode}
                      className="bg-slate-900/80 border border-white/10 rounded-xl p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-100 truncate">
                          {u.displayName}
                        </div>
                        <div className="text-[11px] font-mono-num text-slate-400">
                          {u.friendCode} · {u.online ? u.serverName || 'Online' : 'Offline'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={already}
                        onClick={() => {
                          socialClient.addFriend(u);
                          onToast(`Added ${u.displayName}`);
                        }}
                        className="min-h-[40px] px-3 rounded-lg bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-bold text-xs shrink-0"
                      >
                        {already ? 'Added' : 'Add'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {app === 'camera' && (
            <div className="space-y-4">
              <div className="bg-slate-900/90 border border-white/15 rounded-2xl p-4 space-y-3 text-center">
                {cameraPreviewUrl ? (
                  <>
                    <img
                      src={cameraPreviewUrl}
                      alt="Captured Meridian snapshot"
                      className="w-full h-44 object-cover rounded-xl border border-white/15"
                    />
                    <input
                      type="text"
                      value={photoCaption}
                      onChange={(e) => setPhotoCaption(e.target.value)}
                      placeholder={`Caption in ${hud.districtName}...`}
                      className="w-full min-h-[44px] bg-slate-950 border border-white/15 rounded-xl px-3 text-xs text-slate-100"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setCameraPreviewUrl(null)}
                        className="flex-1 min-h-[44px] rounded-xl bg-slate-800 text-xs font-semibold text-slate-200"
                      >
                        Retake
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveCapturedPhoto}
                        className="flex-1 min-h-[44px] rounded-xl bg-amber-500 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Check className="w-4 h-4" /> Save Photo
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <Camera className="w-10 h-10 text-amber-400 mx-auto" />
                    <div className="text-sm font-semibold text-slate-100">
                      Meridian 3D City Camera
                    </div>
                    <p className="text-xs text-slate-400">
                      Capture a real snapshot of your current 3D view in {hud.districtName}.
                    </p>
                    <button
                      type="button"
                      onClick={handleSnapPhoto}
                      className="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm"
                    >
                      Take Snapshot
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {app === 'gallery' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-100">
                  Saved Photos ({social.photos.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setApp('camera')}
                  className="min-h-[36px] px-3 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold"
                >
                  Open Camera
                </button>
              </div>
              {social.photos.length === 0 ? (
                <div className="bg-slate-900/80 border border-white/10 rounded-xl p-4 text-xs text-slate-400">
                  No photos taken yet. Open Camera to capture the city skyline, vehicles, or friends!
                </div>
              ) : (
                social.photos.map((p) => (
                  <div
                    key={p.id}
                    className="bg-slate-900/85 border border-white/10 rounded-xl overflow-hidden"
                  >
                    <img
                      src={p.dataUrl}
                      alt={p.caption}
                      className="w-full h-40 object-cover"
                    />
                    <div className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 truncate">
                          {p.caption}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {p.locationName} · {new Date(p.takenAt).toLocaleTimeString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => socialClient.deletePhoto(p.id)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-slate-800 text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {app === 'gps' && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-400">Quick City Waypoints</div>
              {QUICK_GPS_SPOTS.map((spot) => (
                <button
                  key={spot.label}
                  type="button"
                  onClick={() => {
                    onSetGps(spot.label, spot.x, spot.z);
                    onToast(`GPS route set to ${spot.label}`);
                    onClose();
                  }}
                  className="w-full min-h-[52px] text-left bg-slate-900/85 hover:bg-slate-800 border border-white/10 rounded-xl p-3 flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-100">{spot.label}</div>
                    <div className="text-[11px] text-slate-400">{spot.zone}</div>
                  </div>
                  <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {app === 'notifications' && (
            <div className="space-y-2">
              {social.notifications.length === 0 ? (
                <div className="bg-slate-900/80 border border-white/10 rounded-xl p-4 text-xs text-slate-400">
                  No alerts right now.
                </div>
              ) : (
                social.notifications.map((n) => (
                  <div
                    key={n.id}
                    className="bg-slate-900/85 border border-white/10 rounded-xl p-3"
                  >
                    <div className="text-xs font-semibold text-slate-100">{n.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{n.detail}</div>
                  </div>
                ))
              )}
            </div>
          )}

          {app === 'settings' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                socialClient.setIdentity(editName);
                onToast('Citizen display name updated');
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Display Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={28}
                  className="w-full min-h-[44px] bg-slate-900 border border-white/15 rounded-xl px-3 text-xs text-slate-100"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
              >
                Save Phone Profile
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
