import { LocalPhotoEntry } from '../types/game';
import {
  CallSessionState,
  DirectMessage,
  FriendEntry,
  OnlineDirectoryUser,
  SocialNotification,
} from '../types/multiplayer';
import { getBackendHttpOrigin, getBackendWsUrl } from './apiOrigin';

const FRIENDS_KEY = 'meridian_social_friends_v1';
const DM_KEY = 'meridian_social_dms_v1';
const PHOTOS_KEY = 'meridian_social_photos_v1';
const NOTIF_KEY = 'meridian_social_notifs_v1';
const PROFILE_KEY = 'meridian_social_profile_v1';

export interface SocialStoreSnapshot {
  friendCode: string;
  displayName: string;
  connected: boolean;
  friends: FriendEntry[];
  messages: DirectMessage[];
  notifications: SocialNotification[];
  photos: LocalPhotoEntry[];
  callSession: CallSessionState;
}

function generateLocalFriendCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'MRD-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

class SocialClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pollTimer: number | null = null;
  private callTimer: number | null = null;
  private ringOsc: OscillatorNode | null = null;
  private ringCtx: AudioContext | null = null;
  private pc: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteAudio: HTMLAudioElement | null = null;
  private listeners = new Set<(snap: SocialStoreSnapshot) => void>();

  private friendCode: string;
  private displayName: string;
  private connected = false;
  private currentServerId: string | null = null;
  private currentServerName: string | null = null;
  private friends: FriendEntry[];
  private messages: DirectMessage[];
  private notifications: SocialNotification[];
  private photos: LocalPhotoEntry[];
  private callSession: CallSessionState = {
    callId: null,
    peerCode: null,
    peerName: null,
    direction: null,
    phase: 'idle',
    muted: false,
    startedAt: null,
    elapsedSec: 0,
  };

  constructor() {
    const savedProfile = readJson<{ friendCode?: string; displayName?: string }>(PROFILE_KEY, {});
    this.friendCode = savedProfile.friendCode || generateLocalFriendCode();
    this.displayName = savedProfile.displayName || 'Meridian Citizen';
    writeJson(PROFILE_KEY, { friendCode: this.friendCode, displayName: this.displayName });

    this.friends = readJson<FriendEntry[]>(FRIENDS_KEY, []);
    this.messages = readJson<DirectMessage[]>(DM_KEY, []);
    this.notifications = readJson<SocialNotification[]>(NOTIF_KEY, []);
    this.photos = readJson<LocalPhotoEntry[]>(PHOTOS_KEY, []);
  }

  getSnapshot(): SocialStoreSnapshot {
    return {
      friendCode: this.friendCode,
      displayName: this.displayName,
      connected: this.connected,
      friends: [...this.friends],
      messages: [...this.messages],
      notifications: [...this.notifications],
      photos: [...this.photos],
      callSession: { ...this.callSession },
    };
  }

  subscribe(cb: (snap: SocialStoreSnapshot) => void): () => void {
    this.listeners.add(cb);
    cb(this.getSnapshot());
    return () => this.listeners.delete(cb);
  }

  private emit() {
    const snap = this.getSnapshot();
    for (const cb of this.listeners) cb(snap);
  }

  setIdentity(displayName: string, friendCode?: string, serverInfo?: { id: string | null; name: string | null }) {
    const cleanName = displayName.trim().slice(0, 28) || this.displayName;
    this.displayName = cleanName;
    if (friendCode && friendCode.trim()) {
      this.friendCode = friendCode.trim().toUpperCase().slice(0, 18);
    }
    if (serverInfo !== undefined) {
      this.currentServerId = serverInfo.id;
      this.currentServerName = serverInfo.name;
    }
    writeJson(PROFILE_KEY, { friendCode: this.friendCode, displayName: this.displayName });
    this.registerPresence();
    this.emit();
  }

  connect() {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const ws = new WebSocket(getBackendWsUrl());
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      this.registerPresence();
      this.refreshFriendStatuses();
      if (this.pollTimer) clearInterval(this.pollTimer);
      this.pollTimer = window.setInterval(() => this.refreshFriendStatuses(), 12000);
      this.emit();
    };

    ws.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      this.handleWsMessage(msg);
    };

    ws.onclose = () => {
      this.connected = false;
      if (this.pollTimer) {
        clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
      this.emit();
      if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
      this.reconnectTimer = window.setTimeout(() => this.connect(), 4000);
    };
  }

  private registerPresence() {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        type: 'social:register',
        friendCode: this.friendCode,
        displayName: this.displayName,
        serverId: this.currentServerId,
        serverName: this.currentServerName,
      })
    );
  }

  private handleWsMessage(msg: Record<string, unknown>) {
    switch (msg.type) {
      case 'dm:msg':
      case 'dm:sent': {
        const m = msg.message as DirectMessage | undefined;
        if (!m) return;
        if (!this.messages.some((x) => x.id === m.id)) {
          this.messages.push(m);
          if (this.messages.length > 150) this.messages.shift();
          writeJson(DM_KEY, this.messages);
        }
        if (msg.type === 'dm:msg') {
          this.pushNotification('dm', m.fromName, m.text.slice(0, 72));
        }
        this.emit();
        break;
      }
      case 'call:incoming': {
        const callId = String(msg.callId || '');
        const fromCode = String(msg.fromCode || '');
        const fromName = String(msg.fromName || 'Citizen');
        if (this.callSession.phase !== 'idle') {
          this.ws?.send(JSON.stringify({ type: 'call:reject', callId, toCode: fromCode }));
          return;
        }
        this.callSession = {
          callId,
          peerCode: fromCode,
          peerName: fromName,
          direction: 'incoming',
          phase: 'ringing',
          muted: false,
          startedAt: null,
          elapsedSec: 0,
        };
        this.startRingtone();
        this.pushNotification('call', `Incoming Call · ${fromName}`, 'Tap Phone to answer or decline');
        this.emit();
        break;
      }
      case 'call:accepted': {
        if (this.callSession.phase !== 'ringing') return;
        this.stopRingtone();
        this.callSession.phase = 'connected';
        this.callSession.startedAt = Date.now();
        this.startCallElapsedLoop();
        this.startWebRtcPeer(true);
        this.emit();
        break;
      }
      case 'call:rejected':
      case 'call:unavailable': {
        const label = msg.type === 'call:unavailable' ? 'User is offline or unreachable' : 'Call declined';
        this.stopRingtone();
        this.teardownWebRtc();
        this.callSession = {
          callId: null,
          peerCode: this.callSession.peerCode,
          peerName: this.callSession.peerName,
          direction: this.callSession.direction,
          phase: 'ended',
          muted: false,
          startedAt: null,
          elapsedSec: 0,
          errorMessage: label,
        };
        this.emit();
        window.setTimeout(() => {
          if (this.callSession.phase === 'ended') {
            this.resetCallToIdle();
          }
        }, 2500);
        break;
      }
      case 'call:ended': {
        this.stopRingtone();
        this.teardownWebRtc();
        this.callSession = {
          ...this.callSession,
          phase: 'ended',
        };
        this.emit();
        window.setTimeout(() => {
          if (this.callSession.phase === 'ended') {
            this.resetCallToIdle();
          }
        }, 1800);
        break;
      }
      case 'call:signal': {
        this.handleWebRtcSignal(String(msg.fromCode || ''), msg.signal as Record<string, unknown>);
        break;
      }
    }
  }

  private pushNotification(type: SocialNotification['type'], title: string, detail: string) {
    this.notifications.unshift({
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      title,
      detail,
      timestamp: Date.now(),
      read: false,
    });
    if (this.notifications.length > 40) this.notifications.length = 40;
    writeJson(NOTIF_KEY, this.notifications);
  }

  markNotificationsRead() {
    this.notifications = this.notifications.map((n) => ({ ...n, read: true }));
    writeJson(NOTIF_KEY, this.notifications);
    this.emit();
  }

  async searchDirectory(query: string): Promise<OnlineDirectoryUser[]> {
    try {
      const res = await fetch(`${getBackendHttpOrigin()}/api/social/search?q=${encodeURIComponent(query)}`);
      if (!res.ok) return [];
      const data = (await res.json()) as { users: OnlineDirectoryUser[] };
      return (data.users || []).filter((u) => u.friendCode !== this.friendCode);
    } catch {
      return [];
    }
  }

  async refreshFriendStatuses() {
    if (this.friends.length === 0) return;
    try {
      const codes = this.friends.map((f) => f.friendCode).join(',');
      const res = await fetch(`${getBackendHttpOrigin()}/api/social/status?codes=${encodeURIComponent(codes)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { users: OnlineDirectoryUser[] };
      const map = new Map(data.users.map((u) => [u.friendCode, u]));
      let changed = false;
      this.friends = this.friends.map((f) => {
        const live = map.get(f.friendCode);
        const online = Boolean(live?.online);
        const serverId = live?.serverId || null;
        const serverName = live?.serverName || null;
        if (f.online !== online || f.serverId !== serverId) changed = true;
        return {
          ...f,
          displayName: live?.displayName || f.displayName,
          online,
          serverId,
          serverName,
        };
      });
      if (changed) {
        writeJson(FRIENDS_KEY, this.friends);
        this.emit();
      }
    } catch {
      // Offline / unreachable gracefully ignored
    }
  }

  addFriend(user: { friendCode: string; displayName: string; online?: boolean; serverId?: string | null; serverName?: string | null }) {
    const fc = user.friendCode.trim().toUpperCase();
    if (!fc || fc === this.friendCode) return;
    if (this.friends.some((f) => f.friendCode === fc)) return;
    this.friends.unshift({
      friendUid: fc,
      friendCode: fc,
      displayName: user.displayName || fc,
      online: Boolean(user.online),
      serverId: user.serverId || null,
      serverName: user.serverName || null,
      addedAt: Date.now(),
    });
    writeJson(FRIENDS_KEY, this.friends);
    this.pushNotification('friend', `Added ${user.displayName || fc}`, `Friend ID: ${fc}`);
    this.emit();
    this.refreshFriendStatuses();
  }

  removeFriend(friendCode: string) {
    this.friends = this.friends.filter((f) => f.friendCode !== friendCode);
    writeJson(FRIENDS_KEY, this.friends);
    this.emit();
  }

  sendDM(toCode: string, text: string): boolean {
    const clean = text.trim().slice(0, 300);
    if (!clean) return false;
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'dm:send', toCode, text: clean }));
      return true;
    }
    // Offline local outbox fallback so message still appears cleanly in thread
    const localMsg: DirectMessage = {
      id: `dm_loc_${Date.now()}`,
      fromCode: this.friendCode,
      fromName: this.displayName,
      toCode,
      text: `${clean} (saved locally — offline)`,
      timestamp: Date.now(),
    };
    this.messages.push(localMsg);
    writeJson(DM_KEY, this.messages);
    this.emit();
    return false;
  }

  startCall(peerCode: string, peerName: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.callSession = {
        callId: null,
        peerCode,
        peerName,
        direction: 'outgoing',
        phase: 'ended',
        muted: false,
        startedAt: null,
        elapsedSec: 0,
        errorMessage: 'Online connection required to place calls',
      };
      this.emit();
      window.setTimeout(() => this.resetCallToIdle(), 2400);
      return;
    }

    const callId = `call_${Date.now()}`;
    this.callSession = {
      callId,
      peerCode,
      peerName,
      direction: 'outgoing',
      phase: 'ringing',
      muted: false,
      startedAt: null,
      elapsedSec: 0,
    };
    this.ws.send(JSON.stringify({ type: 'call:invite', callId, toCode: peerCode }));
    this.startRingtone();
    this.emit();
  }

  acceptCall() {
    if (this.callSession.phase !== 'ringing' || !this.callSession.peerCode || !this.callSession.callId) {
      return;
    }
    this.stopRingtone();
    this.ws?.send(
      JSON.stringify({
        type: 'call:accept',
        callId: this.callSession.callId,
        toCode: this.callSession.peerCode,
      })
    );
    this.callSession.phase = 'connected';
    this.callSession.startedAt = Date.now();
    this.startCallElapsedLoop();
    this.startWebRtcPeer(false);
    this.emit();
  }

  rejectCall() {
    if (!this.callSession.peerCode || !this.callSession.callId) {
      this.resetCallToIdle();
      return;
    }
    this.stopRingtone();
    this.ws?.send(
      JSON.stringify({
        type: 'call:reject',
        callId: this.callSession.callId,
        toCode: this.callSession.peerCode,
      })
    );
    this.resetCallToIdle();
  }

  endCall() {
    this.stopRingtone();
    this.teardownWebRtc();
    if (this.callSession.peerCode && this.callSession.callId && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'call:end',
          callId: this.callSession.callId,
          toCode: this.callSession.peerCode,
        })
      );
    }
    this.resetCallToIdle();
  }

  toggleMute() {
    this.callSession.muted = !this.callSession.muted;
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((t) => {
        t.enabled = !this.callSession.muted;
      });
    }
    this.emit();
  }

  addPhoto(dataUrl: string, caption: string, locationName: string): LocalPhotoEntry {
    const entry: LocalPhotoEntry = {
      id: `pho_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      dataUrl,
      caption: caption.trim() || `View from ${locationName}`,
      locationName,
      takenAt: new Date().toISOString(),
      authorName: this.displayName,
    };
    this.photos.unshift(entry);
    if (this.photos.length > 12) this.photos.length = 12;
    writeJson(PHOTOS_KEY, this.photos);
    this.emit();
    return entry;
  }

  deletePhoto(id: string) {
    this.photos = this.photos.filter((p) => p.id !== id);
    writeJson(PHOTOS_KEY, this.photos);
    this.emit();
  }

  private resetCallToIdle() {
    if (this.callTimer) {
      clearInterval(this.callTimer);
      this.callTimer = null;
    }
    this.callSession = {
      callId: null,
      peerCode: null,
      peerName: null,
      direction: null,
      phase: 'idle',
      muted: false,
      startedAt: null,
      elapsedSec: 0,
    };
    this.emit();
  }

  private startCallElapsedLoop() {
    if (this.callTimer) clearInterval(this.callTimer);
    this.callTimer = window.setInterval(() => {
      if (this.callSession.phase === 'connected' && this.callSession.startedAt) {
        this.callSession.elapsedSec = Math.floor((Date.now() - this.callSession.startedAt) / 1000);
        this.emit();
      }
    }, 1000);
  }

  private startRingtone() {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ringCtx = new AC();
      const osc = this.ringCtx.createOscillator();
      const gain = this.ringCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 440;
      gain.gain.value = 0.04;
      osc.connect(gain);
      gain.connect(this.ringCtx.destination);
      osc.start();
      this.ringOsc = osc;
    } catch {
      // Audio autoplay blocked gracefully ignored
    }
  }

  private stopRingtone() {
    try {
      this.ringOsc?.stop();
      this.ringOsc = null;
      this.ringCtx?.close();
      this.ringCtx = null;
    } catch {
      // Ignore cleanup errors
    }
  }

  private async startWebRtcPeer(isInitiator: boolean) {
    try {
      this.pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      this.pc.onicecandidate = (ev) => {
        if (ev.candidate && this.callSession.peerCode && this.callSession.callId) {
          this.ws?.send(
            JSON.stringify({
              type: 'call:signal',
              callId: this.callSession.callId,
              toCode: this.callSession.peerCode,
              signal: { candidate: ev.candidate },
            })
          );
        }
      };
      this.pc.ontrack = (ev) => {
        if (!this.remoteAudio) {
          this.remoteAudio = new Audio();
          this.remoteAudio.autoplay = true;
        }
        this.remoteAudio.srcObject = ev.streams[0];
        this.remoteAudio.play().catch(() => {});
      };

      try {
        this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.localStream.getTracks().forEach((track) => this.pc?.addTrack(track, this.localStream!));
      } catch {
        // Microphone unavailable on headless/device; call remains active cleanly
      }

      if (isInitiator) {
        const offer = await this.pc.createOffer({ offerToReceiveAudio: true });
        await this.pc.setLocalDescription(offer);
        this.ws?.send(
          JSON.stringify({
            type: 'call:signal',
            callId: this.callSession.callId,
            toCode: this.callSession.peerCode,
            signal: { sdp: offer },
          })
        );
      }
    } catch {
      // Graceful WebRTC fallback
    }
  }

  private async handleWebRtcSignal(fromCode: string, signal: Record<string, unknown>) {
    if (!this.pc) await this.startWebRtcPeer(false);
    if (!this.pc) return;
    try {
      if (signal.sdp) {
        const sdp = signal.sdp as RTCSessionDescriptionInit;
        await this.pc.setRemoteDescription(new RTCSessionDescription(sdp));
        if (sdp.type === 'offer') {
          const ans = await this.pc.createAnswer();
          await this.pc.setLocalDescription(ans);
          this.ws?.send(
            JSON.stringify({
              type: 'call:signal',
              callId: this.callSession.callId,
              toCode: fromCode,
              signal: { sdp: ans },
            })
          );
        }
      } else if (signal.candidate) {
        await this.pc.addIceCandidate(new RTCIceCandidate(signal.candidate as RTCIceCandidateInit));
      }
    } catch {
      // Ignore race during hangup
    }
  }

  private teardownWebRtc() {
    this.pc?.close();
    this.pc = null;
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.localStream = null;
    if (this.remoteAudio) {
      this.remoteAudio.srcObject = null;
    }
  }
}

export const socialClient = new SocialClient();
