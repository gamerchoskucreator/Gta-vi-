import { PlayerAppearance } from '../types/game';
import {
  ChatMessage,
  EmoteId,
  PlayerAnimState,
  RemotePlayerState,
  RoomWorldSync,
  ServerInfo,
  ServerRegion,
  SharedVehicleState,
} from '../types/multiplayer';
import { auth } from './firebase';
import { getBackendHttpOrigin, getBackendWsUrl } from './apiOrigin';

export interface MultiplayerEvents {
  onStatusChange?: (status: 'disconnected' | 'connecting' | 'connected' | 'error', detail?: string) => void;
  onRoomJoined?: (
    room: RoomWorldSync,
    selfId: string,
    players: RemotePlayerState[],
    vehicles: SharedVehicleState[],
    chat: ChatMessage[]
  ) => void;
  onPlayerJoined?: (player: RemotePlayerState) => void;
  onPlayerUpdated?: (player: RemotePlayerState) => void;
  onPlayerLeft?: (playerId: string) => void;
  onVehicleUpdated?: (vehicle: SharedVehicleState) => void;
  onChatMessage?: (msg: ChatMessage) => void;
  onEmote?: (playerId: string, emote: EmoteId) => void;
  onPingUpdate?: (pingMs: number) => void;
  onError?: (message: string) => void;
}

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private events: MultiplayerEvents = {};
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private lastPingSent = 0;
  private currentServerId: string | null = null;
  private currentInviteCode: string | undefined;
  private lastAppearance: PlayerAppearance | null = null;
  private selfId: string | null = null;
  private intentionalDisconnect = false;

  setListeners(events: MultiplayerEvents) {
    this.events = events;
  }

  getSelfId(): string | null {
    return this.selfId;
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN && !!this.currentServerId;
  }

  async listServers(): Promise<ServerInfo[]> {
    const start = performance.now();
    const res = await fetch(`${getBackendHttpOrigin()}/api/servers`);
    if (!res.ok) {
      throw new Error(`Server list unavailable (${res.status})`);
    }
    const rtt = Math.max(8, Math.round(performance.now() - start));
    const data = (await res.json()) as { servers: ServerInfo[] };
    // Estimate regional latency deltas transparently from measured RTT
    return data.servers.map((s) => ({
      ...s,
      pingMs:
        rtt +
        (s.region === 'Asia'
          ? 18
          : s.region === 'India'
          ? 24
          : s.region === 'Europe'
          ? 65
          : 82),
    }));
  }

  async createServer(opts: {
    name: string;
    region: ServerRegion;
    isPrivate: boolean;
    maxPlayers: number;
  }): Promise<{ server: ServerInfo; inviteCode: string }> {
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : undefined;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${getBackendHttpOrigin()}/api/servers`, {
      method: 'POST',
      headers,
      body: JSON.stringify(opts),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Failed to create server' }));
      throw new Error(err.error || 'Failed to create server');
    }
    return res.json();
  }

  async connectToServer(
    serverId: string,
    appearance: PlayerAppearance,
    opts?: { inviteCode?: string; guestName?: string; friendCode?: string }
  ): Promise<void> {
    this.intentionalDisconnect = false;
    this.currentServerId = serverId;
    this.currentInviteCode = opts?.inviteCode;
    this.lastAppearance = appearance;

    this.cleanupSocket();
    this.events.onStatusChange?.('connecting');

    const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : undefined;
    const wsUrl = getBackendWsUrl();

    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'room:join',
          serverId,
          inviteCode: opts?.inviteCode,
          idToken,
          guestName: opts?.guestName,
          friendCode: opts?.friendCode,
          appearance,
        })
      );
      this.startPingLoop();
    };

    ws.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }

      switch (msg.type) {
        case 'room:init': {
          this.selfId = String(msg.selfId);
          this.events.onStatusChange?.('connected');
          this.events.onRoomJoined?.(
            msg.room as RoomWorldSync,
            this.selfId,
            msg.players as RemotePlayerState[],
            msg.vehicles as SharedVehicleState[],
            msg.chat as ChatMessage[]
          );
          break;
        }
        case 'player:joined':
          this.events.onPlayerJoined?.(msg.player as RemotePlayerState);
          break;
        case 'player:state':
          this.events.onPlayerUpdated?.(msg.player as RemotePlayerState);
          break;
        case 'player:left':
          this.events.onPlayerLeft?.(String(msg.playerId));
          break;
        case 'vehicle:state':
          this.events.onVehicleUpdated?.(msg.vehicle as SharedVehicleState);
          break;
        case 'chat:msg':
          this.events.onChatMessage?.(msg.message as ChatMessage);
          break;
        case 'emote:trigger':
          this.events.onEmote?.(String(msg.playerId), msg.emote as EmoteId);
          break;
        case 'pong': {
          const rtt = Math.max(4, Math.round(performance.now() - this.lastPingSent));
          this.events.onPingUpdate?.(rtt);
          break;
        }
        case 'error': {
          const errMsg = String(msg.message || 'Multiplayer connection error');
          this.events.onError?.(errMsg);
          this.events.onStatusChange?.('error', errMsg);
          break;
        }
      }
    };

    ws.onclose = () => {
      this.stopPingLoop();
      if (!this.intentionalDisconnect && this.currentServerId && this.lastAppearance) {
        this.events.onStatusChange?.('error', 'Connection lost — attempting reconnect...');
        this.reconnectTimer = window.setTimeout(() => {
          if (this.currentServerId && this.lastAppearance && !this.intentionalDisconnect) {
            this.connectToServer(this.currentServerId, this.lastAppearance, {
              inviteCode: this.currentInviteCode,
            }).catch(() => {});
          }
        }, 3000);
      } else {
        this.events.onStatusChange?.('disconnected');
      }
    };

    ws.onerror = () => {
      this.events.onStatusChange?.('error', 'WebSocket connection failed');
    };
  }

  disconnect() {
    this.intentionalDisconnect = true;
    this.currentServerId = null;
    this.selfId = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.cleanupSocket();
    this.events.onStatusChange?.('disconnected');
  }

  private cleanupSocket() {
    this.stopPingLoop();
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.onmessage = null;
      this.ws.close();
      this.ws = null;
    }
  }

  private startPingLoop() {
    this.stopPingLoop();
    this.pingTimer = window.setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.lastPingSent = performance.now();
        this.ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, 3000);
  }

  private stopPingLoop() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  sendPlayerState(payload: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    animState: PlayerAnimState;
    appearance: PlayerAppearance;
    currentBuildingId: string | null;
    vehicleId: string | null;
    seat: 'driver' | 'passenger' | null;
  }) {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    this.lastAppearance = payload.appearance;
    this.ws.send(JSON.stringify({ type: 'player:update', ...payload }));
  }

  sendVehicleUpdate(vehicle: {
    id: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    speed: number;
    headlights: boolean;
    siren: boolean;
  }) {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'vehicle:update', ...vehicle }));
  }

  claimVehicle(vehicleId: string) {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'vehicle:claim', vehicleId }));
  }

  releaseVehicle(vehicleId: string) {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'vehicle:release', vehicleId }));
  }

  sendChat(text: string) {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    const trimmed = text.trim().slice(0, 180);
    if (!trimmed) return;
    this.ws.send(JSON.stringify({ type: 'chat:send', text: trimmed }));
  }

  sendEmote(emote: EmoteId) {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'emote:send', emote }));
  }
}

export const multiplayerClient = new MultiplayerClient();
