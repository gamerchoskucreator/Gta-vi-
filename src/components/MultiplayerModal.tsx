import React, { useEffect, useRef, useState } from 'react';
import {
  Globe,
  Link2,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useControllerMenuNav } from '../hooks/useControllerMenuNav';
import {
  AccountProfile,
  addFriendByCode,
  fetchFriendsList,
  linkFacebookToAccount,
  linkGoogleToAccount,
  removeFriend,
  signInWithFacebookAccount,
  signInWithGoogleAccount,
  signOutAccount,
  unlinkProviderFromAccount,
} from '../services/firebase';
import { multiplayerClient } from '../services/multiplayerClient';
import { ControllerSettings, PlayerAppearance } from '../types/game';
import { FriendEntry, ServerInfo, ServerRegion } from '../types/multiplayer';

interface MultiplayerModalProps {
  profile: AccountProfile | null;
  friendCode: string;
  appearance: PlayerAppearance;
  controllerSettings: ControllerSettings;
  isConnected: boolean;
  currentServerName: string | null;
  inviteCode: string | undefined;
  onProfileChange: (p: AccountProfile | null) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  profile,
  friendCode,
  appearance,
  controllerSettings,
  isConnected,
  currentServerName,
  inviteCode,
  onProfileChange,
  onClose,
  onToast,
}) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const [tab, setTab] = useState<'servers' | 'create' | 'friends' | 'account'>('servers');
  const [regionFilter, setRegionFilter] = useState<'All' | ServerRegion>('All');
  const [servers, setServers] = useState<ServerInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');

  // Create server form
  const [newName, setNewName] = useState('Meridian Squad Session');
  const [newRegion, setNewRegion] = useState<ServerRegion>('India');
  const [newPrivate, setNewPrivate] = useState(false);
  const [newMax, setNewMax] = useState(16);

  // Friends
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [friendCodeInput, setFriendCodeInput] = useState('');

  useControllerMenuNav({
    enabled: true,
    containerRef: modalRef,
    controllerSettings,
    onBack: onClose,
  });

  const refreshServers = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await multiplayerClient.listServers();
      setServers(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach server browser.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshServers();
  }, []);

  useEffect(() => {
    if (tab === 'friends' && profile) {
      fetchFriendsList().then(setFriends).catch(() => {});
    }
  }, [tab, profile]);

  const handleJoin = async (serverId: string, code?: string) => {
    setErrorMsg(null);
    try {
      await multiplayerClient.connectToServer(serverId, appearance, {
        inviteCode: code,
        guestName: profile?.displayName,
        friendCode: profile?.friendCode || friendCode,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to connect');
    }
  };

  const handleQuickJoin = () => {
    const available = servers
      .filter((s) => !s.isPrivate && s.status !== 'full')
      .sort((a, b) => (a.pingMs || 99) - (b.pingMs || 99));
    if (available.length > 0) {
      handleJoin(available[0].id);
    } else {
      setErrorMsg('No public servers currently available.');
    }
  };

  const handleCreateServer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res = await multiplayerClient.createServer({
        name: newName,
        region: newRegion,
        isPrivate: newPrivate,
        maxPlayers: newMax,
      });
      onToast(`Created ${res.server.name} · Invite Code: ${res.inviteCode}`);
      await handleJoin(res.server.id, res.inviteCode);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create server');
    }
  };

  const handleJoinByInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    try {
      const res = await fetch(`/api/servers/invite/${encodeURIComponent(code)}`);
      if (!res.ok) throw new Error('Private invite code not found.');
      const data = (await res.json()) as { server: ServerInfo };
      await handleJoin(data.server.id, code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid invite code');
    }
  };

  const handleAuthAction = async (fn: () => Promise<AccountProfile>, label: string) => {
    setErrorMsg(null);
    try {
      const p = await fn();
      onProfileChange(p);
      onToast(`${label} successful (${p.displayName})`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : `${label} failed`;
      if (msg.includes('operation-not-allowed') || msg.includes('auth/configuration-not-found')) {
        setErrorMsg(
          'Facebook provider is not yet enabled in Firebase Console (sanguine-arcana-ldrm3 → Authentication → Sign-in method → Facebook with your Meta App ID & Secret).'
        );
      } else {
        setErrorMsg(msg);
      }
    }
  };

  const filteredServers =
    regionFilter === 'All' ? servers : servers.filter((s) => s.region === regionFilter);

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3 sm:p-6">
      <div
        ref={modalRef}
        className="w-full max-w-4xl max-h-[88dvh] bg-[#0f172a] border border-white/15 rounded-xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="font-display font-bold text-lg text-slate-100">
                Online Multiplayer & Account Hub
              </h2>
              <p className="text-xs text-slate-400">
                {isConnected
                  ? `Connected to ${currentServerName}${inviteCode ? ` · Invite: ${inviteCode}` : ''}`
                  : 'Offline Single-Player Active — Join any regional server or play offline anytime'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isConnected && (
              <button
                onClick={() => {
                  multiplayerClient.disconnect();
                  onToast('Switched to Offline Single-Player Mode');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white"
              >
                <WifiOff className="w-3.5 h-3.5" /> Leave Server
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-white/10 bg-[#0b0f17] overflow-x-auto">
          {(
            [
              ['servers', 'Server Browser'],
              ['create', 'Create Server'],
              ['friends', 'Friends'],
              ['account', 'Google & Facebook Account'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                tab === id ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="mx-5 mt-3 px-3.5 py-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'servers' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {(['All', 'India', 'Asia', 'Europe', 'North America'] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => setRegionFilter(r)}
                      className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap ${
                        regionFilter === r
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={refreshServers}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
                  </button>
                  <button
                    onClick={handleQuickJoin}
                    className="flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
                  >
                    <Wifi className="w-3.5 h-3.5" /> Quick Join
                  </button>
                </div>
              </div>

              {/* Join Private Server by Code */}
              <form onSubmit={handleJoinByInvite} className="flex items-center gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="Enter Private Server Invite Code (e.g. A4F9B2)"
                  className="flex-1 bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-100"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-400 border border-amber-400/30"
                >
                  Join Private
                </button>
              </form>

              {/* Server List */}
              <div className="space-y-2">
                {filteredServers.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between bg-slate-900/80 border border-white/10 rounded-lg px-4 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                        {s.isPrivate && <Lock className="w-3.5 h-3.5 text-amber-400" />}
                        <span>{s.name}</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                        <span>{s.region}</span>
                        <span>·</span>
                        <span>Host: {s.hostName}</span>
                        <span>·</span>
                        <span className="font-mono-num text-emerald-400">{s.pingMs ?? 24} ms</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono-num text-slate-300">
                        {s.playerCount}/{s.maxPlayers} Players
                      </span>
                      <button
                        disabled={s.status === 'full'}
                        onClick={() => handleJoin(s.id)}
                        className="px-4 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-xs font-bold text-slate-950"
                      >
                        {s.status === 'full' ? 'Full' : 'Join'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'create' && (
            <form onSubmit={handleCreateServer} className="max-w-lg space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Server Name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={42}
                  required
                  className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-sm text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Region</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['India', 'Asia', 'Europe', 'North America'] as ServerRegion[]).map((r) => (
                    <button
                      type="button"
                      key={r}
                      onClick={() => setNewRegion(r)}
                      className={`py-2 rounded-lg text-xs font-semibold border ${
                        newRegion === r
                          ? 'bg-sky-500 text-slate-950 border-sky-400'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Max Capacity</label>
                  <input
                    type="number"
                    min={2}
                    max={32}
                    value={newMax}
                    onChange={(e) => setNewMax(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-sm text-slate-100"
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <button
                    type="button"
                    onClick={() => setNewPrivate((v) => !v)}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border ${
                      newPrivate
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-900 text-slate-300 border-white/10'
                    }`}
                  >
                    {newPrivate ? 'Private (Invite Only)' : 'Public Server'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
              >
                <Plus className="w-4 h-4" /> Create & Join Server
              </button>
            </form>
          )}

          {tab === 'friends' && (
            <div className="space-y-4">
              {!profile ? (
                <div className="bg-slate-900/80 border border-white/10 rounded-lg p-4 text-xs text-slate-300">
                  Sign in with Google or Facebook in the Account tab to sync your Friend Code and join friends' servers.
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between bg-slate-900/80 border border-white/10 rounded-lg p-3.5">
                    <div>
                      <div className="text-xs text-slate-400">Your Friend Code</div>
                      <div className="text-base font-mono-num font-bold text-amber-400">
                        {profile.friendCode}
                      </div>
                    </div>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setErrorMsg(null);
                        try {
                          const entry = await addFriendByCode(friendCodeInput);
                          setFriends((prev) => [...prev, entry]);
                          setFriendCodeInput('');
                          onToast(`Added ${entry.displayName} to friends`);
                        } catch (err) {
                          setErrorMsg(err instanceof Error ? err.message : 'Could not add friend');
                        }
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={friendCodeInput}
                        onChange={(e) => setFriendCodeInput(e.target.value)}
                        placeholder="Friend Code (MRD-...)"
                        className="bg-slate-950 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-slate-100"
                      />
                      <button
                        type="submit"
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-bold"
                      >
                        <UserPlus className="w-3.5 h-3.5" /> Add
                      </button>
                    </form>
                  </div>

                  <div className="space-y-2">
                    {friends.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        No friends added yet. Share your Friend Code above to squad up!
                      </p>
                    ) : (
                      friends.map((f) => (
                        <div
                          key={f.friendUid}
                          className="flex items-center justify-between bg-slate-900/70 border border-white/10 rounded-lg px-4 py-2.5"
                        >
                          <div>
                            <div className="text-sm font-semibold text-slate-100">{f.displayName}</div>
                            <div className="text-xs font-mono-num text-slate-400">
                              {f.friendCode} · {f.onlineServerId ? `Online (${f.onlineServerId})` : 'Offline'}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {f.onlineServerId && (
                              <button
                                onClick={() => handleJoin(f.onlineServerId!)}
                                className="px-3 py-1 rounded bg-emerald-500 text-slate-950 text-xs font-bold"
                              >
                                Join Friend
                              </button>
                            )}
                            <button
                              onClick={async () => {
                                await removeFriend(f.friendUid);
                                setFriends((prev) => prev.filter((x) => x.friendUid !== f.friendUid));
                              }}
                              className="px-2.5 py-1 rounded bg-slate-800 text-xs text-rose-400"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'account' && (
            <div className="space-y-4">
              {profile ? (
                <div className="bg-slate-900/80 border border-white/15 rounded-xl p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {profile.photoURL ? (
                        <img
                          src={profile.photoURL}
                          alt={profile.displayName}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-full object-cover border border-white/20"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center font-bold text-amber-300">
                          {profile.displayName.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-1.5 font-semibold text-slate-100">
                          <span>{profile.displayName}</span>
                          <ShieldCheck className="w-4 h-4 text-emerald-400" />
                        </div>
                        <div className="text-xs text-slate-400">
                          {profile.email || 'Verified Account'} · Friend Code:{' '}
                          <span className="font-mono-num text-amber-400">{profile.friendCode}</span>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        signOutAccount().then(() => {
                          onProfileChange(null);
                          onToast('Signed out');
                        })
                      }
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-rose-300"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sign Out
                    </button>
                  </div>

                  {/* Account Linking Section */}
                  <div className="border-t border-white/10 pt-3">
                    <div className="text-xs text-slate-400 mb-2 flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5" /> Linked Sign-In Providers
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="bg-slate-950 border border-white/10 rounded-lg p-3 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-semibold text-slate-200">Google Account</div>
                          <div className="text-[11px] text-slate-400">
                            {profile.googleLinked ? 'Linked & Verified' : 'Not linked'}
                          </div>
                        </div>
                        {profile.googleLinked ? (
                          <button
                            disabled={!profile.facebookLinked}
                            onClick={() =>
                              handleAuthAction(
                                () => unlinkProviderFromAccount('google.com'),
                                'Unlink Google'
                              )
                            }
                            className="px-2.5 py-1 rounded bg-slate-800 disabled:opacity-40 text-xs text-slate-300"
                          >
                            Unlink
                          </button>
                        ) : (
                          <button
                            onClick={() => handleAuthAction(linkGoogleToAccount, 'Link Google')}
                            className="px-3 py-1 rounded bg-sky-500 text-slate-950 text-xs font-bold"
                          >
                            Link Google
                          </button>
                        )}
                      </div>

                      <div className="bg-slate-950 border border-white/10 rounded-lg p-3 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-semibold text-slate-200">Facebook Account</div>
                          <div className="text-[11px] text-slate-400">
                            {profile.facebookLinked ? 'Linked & Verified' : 'Not linked'}
                          </div>
                        </div>
                        {profile.facebookLinked ? (
                          <button
                            disabled={!profile.googleLinked}
                            onClick={() =>
                              handleAuthAction(
                                () => unlinkProviderFromAccount('facebook.com'),
                                'Unlink Facebook'
                              )
                            }
                            className="px-2.5 py-1 rounded bg-slate-800 disabled:opacity-40 text-xs text-slate-300"
                          >
                            Unlink
                          </button>
                        ) : (
                          <button
                            onClick={() => handleAuthAction(linkFacebookToAccount, 'Link Facebook')}
                            className="px-3 py-1 rounded bg-blue-600 text-white text-xs font-bold"
                          >
                            Link Facebook
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-900/80 border border-white/15 rounded-xl p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <Users className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-semibold text-slate-100">
                        Optional Cloud Account & Friend Sync
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Offline mode and local saves work without signing in. Sign in with official Google or Facebook OAuth to sync cloud progress, link accounts, and manage friends.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={() => handleAuthAction(signInWithGoogleAccount, 'Google Sign-In')}
                      className="px-4 py-2.5 rounded-lg bg-white text-slate-950 font-semibold text-xs hover:bg-slate-100 transition-colors"
                    >
                      Sign in with Google
                    </button>
                    <button
                      onClick={() =>
                        handleAuthAction(signInWithFacebookAccount, 'Facebook Sign-In')
                      }
                      className="px-4 py-2.5 rounded-lg bg-[#1877F2] text-white font-semibold text-xs hover:bg-[#166fe5] transition-colors"
                    >
                      Continue with Facebook
                    </button>
                  </div>

                  <div className="text-[11px] text-slate-400">
                    Need account recovery?{' '}
                    <a
                      href="https://accounts.google.com/signin/recovery"
                      target="_blank"
                      rel="noreferrer"
                      className="text-sky-400 underline"
                    >
                      Google Account Recovery
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
