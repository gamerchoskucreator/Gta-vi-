import crypto from 'crypto';
import express from 'express';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import firebaseConfig from './firebase-applet-config.json';

type ServerRegion = 'Asia' | 'India' | 'Europe' | 'North America';
type EmoteId = 'wave' | 'cheer' | 'dance' | 'salute';
type PlayerAnimState =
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

interface PlayerAppearance {
  characterId?: 'jason' | 'lucia';
  skinTone?: string;
  shirtColor: string;
  jacketColor: string;
  hasJacket: boolean;
  pantsColor: string;
  shoeColor: string;
  hairStyle: 'short' | 'fade' | 'long' | 'cap';
  hairColor: string;
  accessory: 'none' | 'sunglasses' | 'watch' | 'backpack';
  hatStyle?: 'none' | 'cap' | 'fedora';
  necklace?: boolean;
}

interface ServerPlayer {
  id: string;
  uid: string | null;
  verified: boolean;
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
  lastUpdateMs: number;
}

interface SharedVehicle {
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

interface ChatMsg {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

interface GameRoom {
  id: string;
  name: string;
  region: ServerRegion;
  isPrivate: boolean;
  inviteCode?: string;
  hostUid: string | null;
  hostName: string;
  maxPlayers: number;
  timeOfDay: number;
  weather: 'clear' | 'cloudy' | 'rain' | 'heavy_rain' | 'fog' | 'thunderstorm';
  players: Map<string, { ws: WebSocket; state: ServerPlayer }>;
  vehicles: Map<string, SharedVehicle>;
  chatHistory: ChatMsg[];
  createdAt: number;
}

const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
let cachedCerts: Record<string, string> = {};
let certsExpiry = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiry && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) throw new Error('Failed to fetch Firebase public keys');
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await res.json()) as Record<string, string>;
  certsExpiry = now + maxAgeSec * 1000;
  return cachedCerts;
}

function base64UrlDecode(str: string): Buffer {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
}

async function verifyFirebaseIdToken(
  token: string
): Promise<{ uid: string; name: string; picture?: string } | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;
    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    const sigOk = verifier.verify(cert, base64UrlDecode(parts[2]));
    if (!sigOk) return null;

    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      name?: string;
      picture?: string;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (!payload.sub || typeof payload.sub !== 'string') return null;
    if (!payload.exp || payload.exp < nowSec) return null;

    return {
      uid: payload.sub,
      name: (payload.name || 'Citizen').slice(0, 32),
      picture: typeof payload.picture === 'string' ? payload.picture : undefined,
    };
  } catch {
    return null;
  }
}

function createInitialRoomVehicles(): Map<string, SharedVehicle> {
  const map = new Map<string, SharedVehicle>();
  const seeds: SharedVehicle[] = [
    { id: 'mp_veh_1', specId: 'veh_apex_sedan', x: -30, y: 0, z: 12, yaw: 0, speed: 0, driverId: null, passengerIds: [], headlights: false, siren: false },
    { id: 'mp_veh_2', specId: 'veh_vortex_coupe', x: -42, y: 0, z: -72, yaw: Math.PI / 2, speed: 0, driverId: null, passengerIds: [], headlights: false, siren: false },
    { id: 'mp_veh_3', specId: 'veh_metro_taxi', x: -132, y: 0, z: -16, yaw: 0, speed: 0, driverId: null, passengerIds: [], headlights: false, siren: false },
    { id: 'mp_veh_4', specId: 'veh_police_unit', x: 138, y: 0, z: -24, yaw: Math.PI, speed: 0, driverId: null, passengerIds: [], headlights: false, siren: false },
    { id: 'mp_veh_5', specId: 'veh_titan_suv', x: 18, y: 0, z: 148, yaw: -Math.PI / 2, speed: 0, driverId: null, passengerIds: [], headlights: false, siren: false },
    { id: 'mp_veh_6', specId: 'veh_spark_moto', x: -18, y: 0, z: 22, yaw: Math.PI / 4, speed: 0, driverId: null, passengerIds: [], headlights: false, siren: false },
  ];
  for (const v of seeds) map.set(v.id, v);
  return map;
}

const rooms = new Map<string, GameRoom>();

interface SocialSocketEntry {
  ws: WebSocket;
  friendCode: string;
  displayName: string;
  serverId: string | null;
  serverName: string | null;
}

interface KnownSocialUser {
  friendCode: string;
  displayName: string;
  online: boolean;
  serverId: string | null;
  serverName: string | null;
}

const socialSockets = new Map<string, SocialSocketEntry>();
const knownUsers = new Map<string, KnownSocialUser>();

function sanitizeFriendCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 18);
}

function seedRegionalServers() {
  const presets: Array<{ id: string; name: string; region: ServerRegion; maxPlayers: number }> = [
    { id: 'in-mumbai-1', name: 'Mumbai Horizon #1', region: 'India', maxPlayers: 24 },
    { id: 'in-delhi-1', name: 'New Delhi Metro #2', region: 'India', maxPlayers: 24 },
    { id: 'asia-sg-1', name: 'Singapore Core #1', region: 'Asia', maxPlayers: 32 },
    { id: 'asia-tokyo-1', name: 'Tokyo Bay #1', region: 'Asia', maxPlayers: 24 },
    { id: 'eu-frankfurt-1', name: 'Frankfurt Central #1', region: 'Europe', maxPlayers: 32 },
    { id: 'eu-london-1', name: 'London Meridian #2', region: 'Europe', maxPlayers: 24 },
    { id: 'na-us-east-1', name: 'Virginia Harbor #1', region: 'North America', maxPlayers: 32 },
    { id: 'na-us-west-1', name: 'Pacific Coast #2', region: 'North America', maxPlayers: 24 },
  ];
  for (const p of presets) {
    rooms.set(p.id, {
      id: p.id,
      name: p.name,
      region: p.region,
      isPrivate: false,
      hostUid: null,
      hostName: 'Meridian Official',
      maxPlayers: p.maxPlayers,
      timeOfDay: 10.5,
      weather: 'clear',
      players: new Map(),
      vehicles: createInitialRoomVehicles(),
      chatHistory: [
        {
          id: `sys_${p.id}`,
          senderId: 'system',
          senderName: 'Meridian Dispatch',
          text: `Connected to ${p.name} (${p.region}). Welcome to Meridian City.`,
          timestamp: Date.now(),
          system: true,
        },
      ],
      createdAt: Date.now(),
    });
  }
}

seedRegionalServers();

// Authoritative shared world clock tick across online rooms
setInterval(() => {
  for (const room of rooms.values()) {
    room.timeOfDay = (room.timeOfDay + 0.012) % 24;
  }
}, 1000);

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, maxLen);
}

function clampCoord(v: unknown, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(min, Math.min(max, n));
}

function broadcast(room: GameRoom, payload: Record<string, unknown>, excludeId?: string) {
  const data = JSON.stringify(payload);
  for (const [pid, client] of room.players.entries()) {
    if (excludeId && pid === excludeId) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(data);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  // Server Browser Endpoint
  app.get('/api/servers', (_req, res) => {
    const list = Array.from(rooms.values())
      .filter((r) => !r.isPrivate)
      .map((r) => ({
        id: r.id,
        name: r.name,
        region: r.region,
        playerCount: r.players.size,
        maxPlayers: r.maxPlayers,
        isPrivate: r.isPrivate,
        hostName: r.hostName,
        status: r.players.size >= r.maxPlayers ? 'full' : 'online',
      }));
    res.json({ servers: list });
  });

  // Authoritative Server Creation Endpoint
  app.post('/api/servers', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    const verifiedUser = bearer ? await verifyFirebaseIdToken(bearer) : null;

    const name = sanitizeText(req.body?.name, 42);
    const region = req.body?.region as ServerRegion;
    const isPrivate = Boolean(req.body?.isPrivate);
    const maxPlayers = Math.max(2, Math.min(32, Number(req.body?.maxPlayers) || 16));

    if (name.length < 2) {
      res.status(400).json({ error: 'Server name must be at least 2 characters.' });
      return;
    }
    if (!['Asia', 'India', 'Europe', 'North America'].includes(region)) {
      res.status(400).json({ error: 'Invalid server region.' });
      return;
    }

    const id = `srv_${crypto.randomBytes(4).toString('hex')}`;
    const inviteCode = crypto.randomBytes(3).toString('hex').toUpperCase();
    const room: GameRoom = {
      id,
      name,
      region,
      isPrivate,
      inviteCode,
      hostUid: verifiedUser?.uid || null,
      hostName: verifiedUser?.name || 'Community Host',
      maxPlayers,
      timeOfDay: 11.0,
      weather: 'clear',
      players: new Map(),
      vehicles: createInitialRoomVehicles(),
      chatHistory: [
        {
          id: `sys_${id}`,
          senderId: 'system',
          senderName: 'Meridian Dispatch',
          text: `${name} (${region}) created. Invite code: ${inviteCode}`,
          timestamp: Date.now(),
          system: true,
        },
      ],
      createdAt: Date.now(),
    };
    rooms.set(id, room);

    res.json({
      server: {
        id: room.id,
        name: room.name,
        region: room.region,
        playerCount: 0,
        maxPlayers: room.maxPlayers,
        isPrivate: room.isPrivate,
        hostName: room.hostName,
        status: 'online',
      },
      inviteCode,
    });
  });

  // Lookup private server by invite code
  app.get('/api/servers/invite/:code', (req, res) => {
    const code = sanitizeText(req.params.code, 12).toUpperCase();
    for (const r of rooms.values()) {
      if (r.inviteCode === code) {
        res.json({
          server: {
            id: r.id,
            name: r.name,
            region: r.region,
            playerCount: r.players.size,
            maxPlayers: r.maxPlayers,
            isPrivate: r.isPrivate,
            hostName: r.hostName,
            status: r.players.size >= r.maxPlayers ? 'full' : 'online',
          },
        });
        return;
      }
    }
    res.status(404).json({ error: 'Invite code not found.' });
  });

  // Social Citizen Directory Search & Online Status Endpoints
  app.get('/api/social/search', (req, res) => {
    const q = sanitizeText(req.query.q, 32).toLowerCase();
    const list = Array.from(knownUsers.values())
      .filter((u) => {
        if (!q) return u.online;
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.friendCode.toLowerCase().includes(q)
        );
      })
      .slice(0, 20);
    res.json({ users: list });
  });

  app.get('/api/social/status', (req, res) => {
    const raw = typeof req.query.codes === 'string' ? req.query.codes : '';
    const codes = raw
      .split(',')
      .map((c) => sanitizeFriendCode(c))
      .filter(Boolean)
      .slice(0, 30);
    const users = codes
      .map((code) => knownUsers.get(code))
      .filter((u): u is KnownSocialUser => Boolean(u));
    res.json({ users });
  });

  // WebSocket Multiplayer + Real-Time Social & Call Signaling
  wss.on('connection', (ws) => {
    let activeRoom: GameRoom | null = null;
    let playerId: string | null = null;
    let registeredFriendCode: string | null = null;

    ws.on('message', async (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString('utf8'));
      } catch {
        return;
      }

      if (msg.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
        return;
      }

      if (msg.type === 'social:register') {
        const fc = sanitizeFriendCode(msg.friendCode);
        const dn = sanitizeText(msg.displayName, 28) || 'Citizen';
        if (!fc) return;
        registeredFriendCode = fc;
        const serverId = typeof msg.serverId === 'string' ? sanitizeText(msg.serverId, 64) : activeRoom?.id || null;
        const serverName = typeof msg.serverName === 'string' ? sanitizeText(msg.serverName, 64) : activeRoom?.name || null;

        socialSockets.set(fc, {
          ws,
          friendCode: fc,
          displayName: dn,
          serverId,
          serverName,
        });
        knownUsers.set(fc, {
          friendCode: fc,
          displayName: dn,
          online: true,
          serverId,
          serverName,
        });
        ws.send(JSON.stringify({ type: 'social:registered', friendCode: fc }));
        return;
      }

      if (msg.type === 'dm:send') {
        if (!registeredFriendCode) return;
        const sender = socialSockets.get(registeredFriendCode);
        const toCode = sanitizeFriendCode(msg.toCode);
        const text = sanitizeText(msg.text, 300);
        if (!toCode || !text) return;

        const dmPayload = {
          id: `dm_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
          fromCode: registeredFriendCode,
          fromName: sender?.displayName || 'Citizen',
          toCode,
          text,
          timestamp: Date.now(),
        };
        const target = socialSockets.get(toCode);
        if (target && target.ws.readyState === WebSocket.OPEN) {
          target.ws.send(JSON.stringify({ type: 'dm:msg', message: dmPayload }));
        }
        ws.send(JSON.stringify({ type: 'dm:sent', message: dmPayload }));
        return;
      }

      if (msg.type === 'call:invite') {
        if (!registeredFriendCode) return;
        const sender = socialSockets.get(registeredFriendCode);
        const toCode = sanitizeFriendCode(msg.toCode);
        const callId = sanitizeText(msg.callId, 48) || `call_${Date.now()}`;
        if (!toCode) return;
        const target = socialSockets.get(toCode);
        if (!target || target.ws.readyState !== WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'call:unavailable', callId, toCode }));
          return;
        }
        target.ws.send(
          JSON.stringify({
            type: 'call:incoming',
            callId,
            fromCode: registeredFriendCode,
            fromName: sender?.displayName || 'Citizen',
          })
        );
        return;
      }

      if (msg.type === 'call:accept' || msg.type === 'call:reject' || msg.type === 'call:end') {
        if (!registeredFriendCode) return;
        const toCode = sanitizeFriendCode(msg.toCode);
        const callId = sanitizeText(msg.callId, 48);
        const target = socialSockets.get(toCode);
        if (target && target.ws.readyState === WebSocket.OPEN) {
          const outType =
            msg.type === 'call:accept'
              ? 'call:accepted'
              : msg.type === 'call:reject'
              ? 'call:rejected'
              : 'call:ended';
          target.ws.send(
            JSON.stringify({
              type: outType,
              callId,
              fromCode: registeredFriendCode,
            })
          );
        }
        return;
      }

      if (msg.type === 'call:signal') {
        if (!registeredFriendCode) return;
        const toCode = sanitizeFriendCode(msg.toCode);
        const callId = sanitizeText(msg.callId, 48);
        const target = socialSockets.get(toCode);
        if (target && target.ws.readyState === WebSocket.OPEN && msg.signal) {
          target.ws.send(
            JSON.stringify({
              type: 'call:signal',
              callId,
              fromCode: registeredFriendCode,
              signal: msg.signal,
            })
          );
        }
        return;
      }

      if (msg.type === 'room:join') {
        const serverId = sanitizeText(msg.serverId, 64);
        const room = rooms.get(serverId);
        if (!room) {
          ws.send(JSON.stringify({ type: 'error', message: 'Server not found or expired.' }));
          return;
        }
        if (room.players.size >= room.maxPlayers) {
          ws.send(JSON.stringify({ type: 'error', message: 'Server is currently full.' }));
          return;
        }
        if (room.isPrivate) {
          const invite = sanitizeText(msg.inviteCode, 16).toUpperCase();
          if (room.inviteCode && invite !== room.inviteCode) {
            ws.send(JSON.stringify({ type: 'error', message: 'Invalid private server invite code.' }));
            return;
          }
        }

        // Authoritative identity verification
        const token = typeof msg.idToken === 'string' ? msg.idToken : '';
        const verified = token ? await verifyFirebaseIdToken(token) : null;
        const pId = verified ? verified.uid : `guest_${crypto.randomBytes(5).toString('hex')}`;
        const pName = verified
          ? verified.name
          : sanitizeText(msg.guestName, 24) || `Guest-${pId.slice(-4).toUpperCase()}`;

        // Clean up duplicate session if reconnecting
        if (room.players.has(pId)) {
          room.players.get(pId)?.ws.close();
          room.players.delete(pId);
        }

        const rawApp = (msg.appearance || {}) as Partial<PlayerAppearance>;
        const appearance: PlayerAppearance = {
          characterId: rawApp.characterId === 'lucia' ? 'lucia' : 'jason',
          skinTone: typeof rawApp.skinTone === 'string' ? rawApp.skinTone.slice(0, 16) : '#d9a484',
          shirtColor: typeof rawApp.shirtColor === 'string' ? rawApp.shirtColor.slice(0, 16) : '#f8fafc',
          jacketColor: typeof rawApp.jacketColor === 'string' ? rawApp.jacketColor.slice(0, 16) : '#1e3a5f',
          hasJacket: Boolean(rawApp.hasJacket ?? true),
          pantsColor: typeof rawApp.pantsColor === 'string' ? rawApp.pantsColor.slice(0, 16) : '#1e293b',
          shoeColor: typeof rawApp.shoeColor === 'string' ? rawApp.shoeColor.slice(0, 16) : '#0f172a',
          hairStyle: ['short', 'fade', 'long', 'cap'].includes(String(rawApp.hairStyle))
            ? (rawApp.hairStyle as PlayerAppearance['hairStyle'])
            : 'fade',
          hairColor: typeof rawApp.hairColor === 'string' ? rawApp.hairColor.slice(0, 16) : '#1c1917',
          accessory: ['none', 'sunglasses', 'watch', 'backpack'].includes(String(rawApp.accessory))
            ? (rawApp.accessory as PlayerAppearance['accessory'])
            : 'watch',
          hatStyle: ['none', 'cap', 'fedora'].includes(String(rawApp.hatStyle))
            ? (rawApp.hatStyle as PlayerAppearance['hatStyle'])
            : 'none',
          necklace: Boolean(rawApp.necklace ?? false),
        };

        const friendCode = sanitizeFriendCode(msg.friendCode);
        const playerState: ServerPlayer = {
          id: pId,
          uid: verified?.uid || null,
          verified: Boolean(verified),
          name: pName,
          friendCode: friendCode || undefined,
          photoURL: verified?.picture,
          x: -24,
          y: 0,
          z: 18,
          yaw: 0,
          animState: 'idle',
          appearance,
          currentBuildingId: null,
          vehicleId: null,
          seat: null,
          emote: null,
          emoteUntil: 0,
          lastUpdateMs: Date.now(),
        };

        activeRoom = room;
        playerId = pId;
        room.players.set(pId, { ws, state: playerState });
        if (friendCode) {
          const cur = knownUsers.get(friendCode);
          knownUsers.set(friendCode, {
            friendCode,
            displayName: cur?.displayName || pName,
            online: true,
            serverId: room.id,
            serverName: room.name,
          });
        }

        ws.send(
          JSON.stringify({
            type: 'room:init',
            selfId: pId,
            room: {
              serverId: room.id,
              serverName: room.name,
              region: room.region,
              inviteCode: room.inviteCode,
              timeOfDay: room.timeOfDay,
              weather: room.weather,
            },
            players: Array.from(room.players.values()).map((p) => p.state),
            vehicles: Array.from(room.vehicles.values()),
            chat: room.chatHistory.slice(-30),
          })
        );

        broadcast(room, { type: 'player:joined', player: playerState }, pId);
        const sysJoin: ChatMsg = {
          id: `sys_${Date.now()}_${pId}`,
          senderId: 'system',
          senderName: 'Dispatch',
          text: `${pName} joined the city.`,
          timestamp: Date.now(),
          system: true,
        };
        room.chatHistory.push(sysJoin);
        if (room.chatHistory.length > 50) room.chatHistory.shift();
        broadcast(room, { type: 'chat:msg', message: sysJoin });
        return;
      }

      if (!activeRoom || !playerId) return;
      const entry = activeRoom.players.get(playerId);
      if (!entry) return;

      if (msg.type === 'player:update') {
        const now = Date.now();
        const nx = clampCoord(msg.x, -415, 415);
        const ny = clampCoord(msg.y, -5, 120);
        const nz = clampCoord(msg.z, -415, 415);

        // Authoritative anti-teleport speed sanity check
        const dt = Math.max(0.05, (now - entry.state.lastUpdateMs) / 1000);
        const dist = Math.hypot(nx - entry.state.x, nz - entry.state.z);
        if (dist <= 95 * dt + 12) {
          entry.state.x = nx;
          entry.state.y = ny;
          entry.state.z = nz;
        }
        entry.state.yaw = Number.isFinite(Number(msg.yaw)) ? Number(msg.yaw) : 0;
        const allowedAnim: PlayerAnimState[] = [
          'idle',
          'walk',
          'run',
          'sprint',
          'jump',
          'crouch',
          'sit',
          'swim',
          'drive',
          'ride_moto',
          'aim',
          'fight',
        ];
        if (allowedAnim.includes(msg.animState as PlayerAnimState)) {
          entry.state.animState = msg.animState as PlayerAnimState;
        }
        entry.state.currentBuildingId =
          typeof msg.currentBuildingId === 'string' ? sanitizeText(msg.currentBuildingId, 48) : null;
        if (msg.appearance && typeof msg.appearance === 'object') {
          const ap = msg.appearance as Partial<PlayerAppearance>;
          if (ap.characterId === 'jason' || ap.characterId === 'lucia') entry.state.appearance.characterId = ap.characterId;
          if (typeof ap.skinTone === 'string') entry.state.appearance.skinTone = ap.skinTone.slice(0, 16);
          if (typeof ap.jacketColor === 'string') entry.state.appearance.jacketColor = ap.jacketColor.slice(0, 16);
          if (typeof ap.shirtColor === 'string') entry.state.appearance.shirtColor = ap.shirtColor.slice(0, 16);
          if (typeof ap.pantsColor === 'string') entry.state.appearance.pantsColor = ap.pantsColor.slice(0, 16);
          if (typeof ap.hasJacket === 'boolean') entry.state.appearance.hasJacket = ap.hasJacket;
          if (ap.accessory) entry.state.appearance.accessory = ap.accessory;
          if (ap.hairStyle) entry.state.appearance.hairStyle = ap.hairStyle;
          if (ap.hatStyle && ['none', 'cap', 'fedora'].includes(ap.hatStyle)) entry.state.appearance.hatStyle = ap.hatStyle;
          if (typeof ap.necklace === 'boolean') entry.state.appearance.necklace = ap.necklace;
        }
        entry.state.lastUpdateMs = now;
        if (entry.state.emote && now > entry.state.emoteUntil) {
          entry.state.emote = null;
        }

        broadcast(activeRoom, { type: 'player:state', player: entry.state }, playerId);
        return;
      }

      if (msg.type === 'vehicle:claim') {
        const vid = sanitizeText(msg.vehicleId, 48);
        const veh = activeRoom.vehicles.get(vid);
        if (!veh) return;
        // Authoritative seat assignment: driver if empty, otherwise passenger!
        if (!veh.driverId) {
          veh.driverId = playerId;
          entry.state.vehicleId = vid;
          entry.state.seat = 'driver';
        } else if (veh.driverId !== playerId && !veh.passengerIds.includes(playerId)) {
          veh.passengerIds.push(playerId);
          entry.state.vehicleId = vid;
          entry.state.seat = 'passenger';
        }
        broadcast(activeRoom, { type: 'vehicle:state', vehicle: veh });
        broadcast(activeRoom, { type: 'player:state', player: entry.state });
        return;
      }

      if (msg.type === 'vehicle:release') {
        const vid = sanitizeText(msg.vehicleId, 48);
        const veh = activeRoom.vehicles.get(vid);
        if (veh) {
          if (veh.driverId === playerId) veh.driverId = null;
          veh.passengerIds = veh.passengerIds.filter((id) => id !== playerId);
          broadcast(activeRoom, { type: 'vehicle:state', vehicle: veh });
        }
        entry.state.vehicleId = null;
        entry.state.seat = null;
        broadcast(activeRoom, { type: 'player:state', player: entry.state });
        return;
      }

      if (msg.type === 'vehicle:update') {
        const vid = sanitizeText(msg.id, 48);
        const veh = activeRoom.vehicles.get(vid);
        // Authoritative check: only current driver can update vehicle transform!
        if (!veh || veh.driverId !== playerId) return;
        veh.x = clampCoord(msg.x, -415, 415);
        veh.y = clampCoord(msg.y, -5, 40);
        veh.z = clampCoord(msg.z, -415, 415);
        veh.yaw = Number.isFinite(Number(msg.yaw)) ? Number(msg.yaw) : 0;
        veh.speed = clampCoord(msg.speed, -30, 65);
        veh.headlights = Boolean(msg.headlights);
        veh.siren = Boolean(msg.siren);
        broadcast(activeRoom, { type: 'vehicle:state', vehicle: veh }, playerId);
        return;
      }

      if (msg.type === 'chat:send') {
        const text = sanitizeText(msg.text, 180);
        if (!text) return;
        const chatMsg: ChatMsg = {
          id: `c_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
          senderId: playerId,
          senderName: entry.state.name,
          text,
          timestamp: Date.now(),
        };
        activeRoom.chatHistory.push(chatMsg);
        if (activeRoom.chatHistory.length > 50) activeRoom.chatHistory.shift();
        broadcast(activeRoom, { type: 'chat:msg', message: chatMsg });
        return;
      }

      if (msg.type === 'emote:send') {
        const emote = msg.emote as EmoteId;
        if (!['wave', 'cheer', 'dance', 'salute'].includes(emote)) return;
        entry.state.emote = emote;
        entry.state.emoteUntil = Date.now() + 2600;
        broadcast(activeRoom, { type: 'emote:trigger', playerId, emote });
      }
    });

    ws.on('close', () => {
      if (registeredFriendCode) {
        const curSoc = socialSockets.get(registeredFriendCode);
        if (curSoc?.ws === ws) {
          socialSockets.delete(registeredFriendCode);
          const ku = knownUsers.get(registeredFriendCode);
          if (ku) {
            knownUsers.set(registeredFriendCode, {
              ...ku,
              online: false,
              serverId: null,
              serverName: null,
            });
          }
        }
      }
      if (!activeRoom || !playerId) return;
      const leaving = activeRoom.players.get(playerId);
      // Release any claimed vehicles
      for (const veh of activeRoom.vehicles.values()) {
        if (veh.driverId === playerId || veh.passengerIds.includes(playerId)) {
          if (veh.driverId === playerId) veh.driverId = null;
          veh.passengerIds = veh.passengerIds.filter((id) => id !== playerId);
          broadcast(activeRoom, { type: 'vehicle:state', vehicle: veh });
        }
      }
      activeRoom.players.delete(playerId);
      broadcast(activeRoom, { type: 'player:left', playerId });
      if (leaving) {
        const sysLeave: ChatMsg = {
          id: `sys_${Date.now()}_${playerId}`,
          senderId: 'system',
          senderName: 'Dispatch',
          text: `${leaving.state.name} left the city.`,
          timestamp: Date.now(),
          system: true,
        };
        activeRoom.chatHistory.push(sysLeave);
        if (activeRoom.chatHistory.length > 50) activeRoom.chatHistory.shift();
        broadcast(activeRoom, { type: 'chat:msg', message: sysLeave });
      }
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(3000, '0.0.0.0', () => {
    console.log('Meridian: Open Horizon server listening on http://0.0.0.0:3000');
  });
}

startServer();
