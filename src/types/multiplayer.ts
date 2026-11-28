import { PlayerAppearance, WeatherType } from './game';

export type ServerRegion = 'Asia' | 'India' | 'Europe' | 'North America';

export interface ServerInfo {
  id: string;
  name: string;
  region: ServerRegion;
  playerCount: number;
  maxPlayers: number;
  isPrivate: boolean;
  hostName: string;
  pingMs?: number;
  status: 'online' | 'full';
}

export type PlayerAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'crouch'
  | 'sit'
  | 'swim'
  | 'drive'
  | 'ride_moto'
  | 'aim'
  | 'fight';

export type EmoteId = 'wave' | 'cheer' | 'dance' | 'salute';

export interface RemotePlayerState {
  id: string;
  name: string;
  friendCode?: string;
  photoURL?: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  animState: PlayerAnimState;
  appearance: PlayerAppearance;
  currentBuildingId: string | null;
  vehicleId: string | null;
  seat: 'driver' | 'passenger' | null;
  emote: EmoteId | null;
  emoteUntil: number;
}

export interface SharedVehicleState {
  id: string;
  specId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  driverId: string | null;
  passengerIds: string[];
  headlights: boolean;
  siren: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface FriendEntry {
  friendUid: string;
  displayName: string;
  friendCode: string;
  online?: boolean;
  onlineServerId?: string;
  onlineServerName?: string;
  serverId?: string | null;
  serverName?: string | null;
  addedAt?: number;
}

export interface OnlineDirectoryUser {
  playerId: string;
  displayName: string;
  friendCode: string;
  online: boolean;
  serverId?: string | null;
  serverName?: string | null;
}

export interface DirectMessage {
  id: string;
  fromCode: string;
  fromName: string;
  toCode: string;
  text: string;
  timestamp: number;
}

export type CallPhase = 'idle' | 'calling' | 'ringing' | 'connected' | 'ended';

export interface CallSessionState {
  callId: string | null;
  peerCode: string | null;
  peerName: string | null;
  direction: 'outgoing' | 'incoming' | null;
  phase: CallPhase;
  startedAt: number | null;
  elapsedSec: number;
  muted: boolean;
  audioActive?: boolean;
  errorMessage?: string;
}

export interface SocialNotification {
  id: string;
  type: 'dm' | 'call' | 'friend' | 'city';
  title: string;
  detail: string;
  timestamp: number;
  read: boolean;
}

export interface RoomWorldSync {
  serverId: string;
  serverName: string;
  region: ServerRegion;
  inviteCode?: string;
  timeOfDay: number;
  weather: WeatherType;
}
