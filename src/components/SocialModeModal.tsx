import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  MessageSquare,
  Phone,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useControllerMenuNav } from '../hooks/useControllerMenuNav';
import { socialClient, SocialStoreSnapshot } from '../services/socialClient';
import { ControllerSettings } from '../types/game';
import { OnlineDirectoryUser } from '../types/multiplayer';

interface SocialModeModalProps {
  social: SocialStoreSnapshot;
  controllerSettings: ControllerSettings;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const SocialModeModal: React.FC<SocialModeModalProps> = ({
  social,
  controllerSettings,
  onClose,
  onToast,
}) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const [tab, setTab] = useState<'friends' | 'messages' | 'notifications' | 'gallery'>('friends');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<OnlineDirectoryUser[]>([]);
  const [manualCode, setManualCode] = useState('');
  const [activePeerCode, setActivePeerCode] = useState(social.friends[0]?.friendCode || '');
  const [dmText, setDmText] = useState('');

  useControllerMenuNav({
    enabled: true,
    containerRef: modalRef,
    controllerSettings,
    onBack: onClose,
  });

  const unreadCount = social.notifications.filter((n) => !n.read).length;

  const threadMessages = useMemo(() => {
    if (!activePeerCode) return [];
    return social.messages.filter(
      (m) =>
        (m.fromCode === social.friendCode && m.toCode === activePeerCode) ||
        (m.fromCode === activePeerCode && m.toCode === social.friendCode)
    );
  }, [social.messages, social.friendCode, activePeerCode]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const list = await socialClient.searchDirectory(query);
    setResults(list);
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3 sm:p-6">
      <div
        ref={modalRef}
        className="w-full max-w-4xl max-h-[88dvh] bg-[#0f172a] border border-white/15 rounded-xl flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="font-display font-bold text-lg text-slate-100">
                Meridian Social Hub
              </h2>
              <p className="text-xs text-slate-400">
                {social.displayName} · ID{' '}
                <span className="font-mono-num text-amber-400">{social.friendCode}</span> ·{' '}
                {social.connected ? 'Real-Time Network Online' : 'Offline Mode'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(social.friendCode).catch(() => {});
                onToast(`Copied Friend ID: ${social.friendCode}`);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" /> Copy ID
            </button>
            <a
              href="https://www.instagram.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Open Instagram
            </a>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-white/10 bg-[#0b0f17] overflow-x-auto">
          {(
            [
              { id: 'friends', label: `Friends (${social.friends.length})`, icon: Users },
              { id: 'messages', label: 'Direct Messages', icon: MessageSquare },
              {
                id: 'notifications',
                label: unreadCount > 0 ? `Notifications (${unreadCount})` : 'Notifications',
                icon: Bell,
              },
              { id: 'gallery', label: `Gallery (${social.photos.length})`, icon: ImageIcon },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  if (t.id === 'notifications') socialClient.markNotificationsRead();
                }}
                className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                  tab === t.id
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'friends' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <form onSubmit={handleSearch} className="flex gap-2">
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search online citizens by name or MRD-..."
                    className="flex-1 min-h-[44px] bg-slate-900 border border-white/15 rounded-lg px-3 text-xs text-slate-100"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 rounded-lg bg-sky-500 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                  >
                    <Search className="w-4 h-4" /> Search
                  </button>
                </form>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fc = manualCode.trim().toUpperCase();
                    if (!fc) return;
                    socialClient.addFriend({ friendCode: fc, displayName: fc });
                    setManualCode('');
                    onToast(`Added friend ${fc}`);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="Add Friend ID (MRD-XXXXXX)"
                    className="flex-1 min-h-[44px] bg-slate-900 border border-white/15 rounded-lg px-3 text-xs text-slate-100"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                  >
                    <UserPlus className="w-4 h-4" /> Add
                  </button>
                </form>
              </div>

              {results.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-sky-400">Online Directory Results</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {results.map((u) => {
                      const added = social.friends.some((f) => f.friendCode === u.friendCode);
                      return (
                        <div
                          key={u.friendCode}
                          className="bg-slate-900/85 border border-white/10 rounded-lg p-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-100 truncate">
                              {u.displayName}
                            </div>
                            <div className="text-xs font-mono-num text-slate-400">
                              {u.friendCode} · {u.online ? u.serverName || 'Online' : 'Offline'}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={added}
                            onClick={() => socialClient.addFriend(u)}
                            className="min-h-[38px] px-3 rounded bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-bold text-xs"
                          >
                            {added ? 'Added' : 'Add'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-slate-400">Your Friends</div>
                  <button
                    type="button"
                    onClick={() => socialClient.refreshFriendStatuses()}
                    className="text-xs text-sky-400 hover:underline"
                  >
                    Refresh Status
                  </button>
                </div>
                {social.friends.length === 0 ? (
                  <div className="bg-slate-900/75 border border-white/10 rounded-lg p-4 text-xs text-slate-400">
                    No friends added yet. Search online players or add a Friend ID above.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {social.friends.map((f) => (
                      <div
                        key={f.friendCode}
                        className="bg-slate-900/80 border border-white/10 rounded-lg p-3.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-100 truncate">
                            {f.displayName}
                          </div>
                          <div className="text-xs font-mono-num text-slate-400">
                            {f.friendCode} ·{' '}
                            <span className={f.online ? 'text-emerald-400' : 'text-slate-500'}>
                              {f.online ? f.serverName || 'Online' : 'Offline'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setActivePeerCode(f.friendCode);
                              setTab('messages');
                            }}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-sky-300"
                            title="Direct Message"
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => socialClient.startCall(f.friendCode, f.displayName)}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-emerald-400"
                            title="Voice Call"
                          >
                            <Phone className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => socialClient.removeFriend(f.friendCode)}
                            className="min-h-[38px] px-2.5 rounded bg-slate-800 text-xs text-rose-400"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'messages' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 min-h-[340px]">
              <div className="space-y-1.5 border-b md:border-b-0 md:border-r border-white/10 pb-3 md:pb-0 md:pr-3">
                <div className="text-xs font-semibold text-slate-400 mb-2">Conversations</div>
                {social.friends.length === 0 ? (
                  <div className="text-xs text-slate-400">Add a friend to start messaging.</div>
                ) : (
                  social.friends.map((f) => (
                    <button
                      key={f.friendCode}
                      type="button"
                      onClick={() => setActivePeerCode(f.friendCode)}
                      className={`w-full min-h-[44px] text-left px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                        activePeerCode === f.friendCode
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-slate-900 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <div className="truncate">{f.displayName}</div>
                      <div className="text-[10px] opacity-75 font-mono-num">{f.friendCode}</div>
                    </button>
                  ))
                )}
              </div>

              <div className="md:col-span-2 flex flex-col gap-3">
                <div className="flex-1 min-h-[240px] max-h-[340px] bg-slate-950/75 border border-white/10 rounded-lg p-3 overflow-y-auto space-y-2">
                  {!activePeerCode ? (
                    <div className="text-xs text-slate-400">Select a friend on the left.</div>
                  ) : threadMessages.length === 0 ? (
                    <div className="text-xs text-slate-400">No direct messages yet.</div>
                  ) : (
                    threadMessages.map((m) => {
                      const self = m.fromCode === social.friendCode;
                      return (
                        <div
                          key={m.id}
                          className={`flex ${self ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[78%] rounded-lg px-3 py-2 text-xs ${
                              self ? 'bg-sky-500 text-slate-950 font-medium' : 'bg-slate-800 text-slate-100'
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
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={dmText}
                      onChange={(e) => setDmText(e.target.value)}
                      placeholder="Write a message..."
                      className="flex-1 min-h-[44px] bg-slate-900 border border-white/15 rounded-lg px-3 text-xs text-slate-100"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] px-4 rounded-lg bg-sky-500 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                    >
                      <Send className="w-4 h-4" /> Send
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-2">
              {social.notifications.length === 0 ? (
                <div className="bg-slate-900/75 border border-white/10 rounded-lg p-4 text-xs text-slate-400">
                  No notifications yet.
                </div>
              ) : (
                social.notifications.map((n) => (
                  <div
                    key={n.id}
                    className="bg-slate-900/80 border border-white/10 rounded-lg p-3.5 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-100">{n.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{n.detail}</div>
                    </div>
                    <span className="text-[11px] font-mono-num text-slate-500">
                      {new Date(n.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'gallery' && (
            <div className="space-y-3">
              <div className="text-xs text-slate-400">
                Snapshots captured with your In-Game Smartphone Camera are saved locally on this device.
              </div>
              {social.photos.length === 0 ? (
                <div className="bg-slate-900/75 border border-white/10 rounded-lg p-4 text-xs text-slate-400">
                  No snapshots captured yet. Open the Smartphone in-game and tap Camera to shoot photos.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {social.photos.map((p) => (
                    <div
                      key={p.id}
                      className="bg-slate-900/85 border border-white/10 rounded-lg overflow-hidden"
                    >
                      <img src={p.dataUrl} alt={p.caption} className="w-full h-40 object-cover" />
                      <div className="p-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-100 truncate">
                            {p.caption}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {p.locationName}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => socialClient.deletePhoto(p.id)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded bg-slate-800 text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
