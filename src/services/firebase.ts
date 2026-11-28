import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  FacebookAuthProvider,
  getAuth,
  GoogleAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  unlink,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { SaveSlotData } from '../types/game';
import { FriendEntry, ServerRegion } from '../types/multiplayer';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Persist session locally across restarts
setPersistence(auth, browserLocalPersistence).catch(() => {});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Mandatory startup connectivity check
export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      return false;
    }
    return true;
  }
}

export interface AccountProfile {
  uid: string;
  displayName: string;
  email: string | null;
  photoURL: string | null;
  friendCode: string;
  googleLinked: boolean;
  facebookLinked: boolean;
  emailVerified: boolean;
}

function deriveFriendCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const part = clean.slice(0, 6).padEnd(6, 'X');
  return `MRD-${part}`;
}

export function mapUserToProfile(user: User): AccountProfile {
  const providers = user.providerData.map((p) => p.providerId);
  return {
    uid: user.uid,
    displayName: (user.displayName || 'Citizen').slice(0, 40),
    email: user.email,
    photoURL: user.photoURL,
    friendCode: deriveFriendCode(user.uid),
    googleLinked: providers.includes('google.com'),
    facebookLinked: providers.includes('facebook.com'),
    emailVerified: user.emailVerified,
  };
}

export async function syncPublicProfile(
  user: User,
  onlineServerId = ''
): Promise<AccountProfile> {
  const profile = mapUserToProfile(user);
  const pubRef = doc(db, 'usersPublic', user.uid);
  const codeRef = doc(db, 'friendCodes', profile.friendCode);

  try {
    const existing = await getDoc(pubRef);
    if (!existing.exists()) {
      await setDoc(pubRef, {
        uid: user.uid,
        displayName: profile.displayName,
        photoURL: profile.photoURL || '',
        friendCode: profile.friendCode,
        googleLinked: profile.googleLinked,
        facebookLinked: profile.facebookLinked,
        onlineServerId: onlineServerId.slice(0, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        pubRef,
        {
          displayName: profile.displayName,
          photoURL: profile.photoURL || '',
          friendCode: profile.friendCode,
          googleLinked: profile.googleLinked,
          facebookLinked: profile.facebookLinked,
          onlineServerId: onlineServerId.slice(0, 64),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    await setDoc(codeRef, {
      uid: user.uid,
      displayName: profile.displayName,
      friendCode: profile.friendCode,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `usersPublic/${user.uid}`);
  }

  return profile;
}

export async function signInWithGoogleAccount(): Promise<AccountProfile> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return syncPublicProfile(cred.user);
}

export async function signInWithFacebookAccount(): Promise<AccountProfile> {
  const provider = new FacebookAuthProvider();
  provider.addScope('public_profile');
  provider.addScope('email');
  const cred = await signInWithPopup(auth, provider);
  return syncPublicProfile(cred.user);
}

export async function linkGoogleToAccount(): Promise<AccountProfile> {
  if (!auth.currentUser) throw new Error('Sign in first before linking an account.');
  const provider = new GoogleAuthProvider();
  const cred = await linkWithPopup(auth.currentUser, provider);
  return syncPublicProfile(cred.user);
}

export async function linkFacebookToAccount(): Promise<AccountProfile> {
  if (!auth.currentUser) throw new Error('Sign in first before linking an account.');
  const provider = new FacebookAuthProvider();
  provider.addScope('public_profile');
  const cred = await linkWithPopup(auth.currentUser, provider);
  return syncPublicProfile(cred.user);
}

export async function unlinkProviderFromAccount(
  providerId: 'google.com' | 'facebook.com'
): Promise<AccountProfile> {
  if (!auth.currentUser) throw new Error('No active session.');
  if (auth.currentUser.providerData.length <= 1) {
    throw new Error('Cannot unlink your only remaining sign-in method.');
  }
  const updated = await unlink(auth.currentUser, providerId);
  return syncPublicProfile(updated);
}

export async function signOutAccount(): Promise<void> {
  if (auth.currentUser) {
    try {
      await setDoc(
        doc(db, 'usersPublic', auth.currentUser.uid),
        { onlineServerId: '', updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch {
      // Best-effort clear
    }
  }
  await signOut(auth);
}

export async function saveCloudProgress(save: SaveSlotData): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `users/${user.uid}/private/saveData`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'private', 'saveData'), {
      uid: user.uid,
      email: user.email || '',
      cash: Math.max(0, Math.min(99999999, Math.round(save.cash))),
      health: Math.max(0, Math.min(100, Math.round(save.health))),
      armor: Math.max(0, Math.min(100, Math.round(save.armor ?? 50))),
      stamina: Math.max(0, Math.min(100, Math.round(save.stamina))),
      timeOfDay: save.timeOfDay,
      dayCount: save.dayCount,
      weather: save.weather,
      playerPos: save.playerPos,
      appearance: save.appearance,
      ownedVehicles: save.ownedVehicles.slice(0, 30),
      activeVehicleId: save.activeVehicleId.slice(0, 64),
      ownedClothingIds: (save.ownedClothingIds || []).slice(0, 150),
      savedOutfits: (save.savedOutfits || []).slice(0, 16),
      inventory: save.inventory.slice(0, 60),
      purchaseHistory: save.purchaseHistory.slice(0, 60),
      completedMissions: save.completedMissions.slice(0, 50),
      discoveredLocations: save.discoveredLocations.slice(0, 80),
      collectedOrbIds: save.collectedOrbIds.slice(0, 20),
      stats: save.stats,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadCloudProgress(): Promise<Partial<SaveSlotData> | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const path = `users/${user.uid}/private/saveData`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid, 'private', 'saveData'));
    if (!snap.exists()) return null;
    return snap.data() as Partial<SaveSlotData>;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function addFriendByCode(codeRaw: string): Promise<FriendEntry> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in with Google or Facebook to add friends.');
  const code = codeRaw.trim().toUpperCase();
  if (!/^[A-Z0-9-]+$/.test(code) || code.length < 4 || code.length > 16) {
    throw new Error('Invalid friend code format.');
  }

  const codeSnap = await getDoc(doc(db, 'friendCodes', code));
  if (!codeSnap.exists()) {
    throw new Error(`No citizen found with friend code ${code}.`);
  }
  const target = codeSnap.data() as { uid: string; displayName: string; friendCode: string };
  if (target.uid === user.uid) {
    throw new Error('You cannot add yourself as a friend.');
  }

  await setDoc(doc(db, 'users', user.uid, 'friends', target.uid), {
    friendUid: target.uid,
    displayName: target.displayName,
    friendCode: target.friendCode,
    addedAt: serverTimestamp(),
  });

  return {
    friendUid: target.uid,
    displayName: target.displayName,
    friendCode: target.friendCode,
  };
}

export async function fetchFriendsList(): Promise<FriendEntry[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const path = `users/${user.uid}/friends`;
  try {
    const snap = await getDocs(collection(db, 'users', user.uid, 'friends'));
    const results: FriendEntry[] = [];
    for (const d of snap.docs) {
      const data = d.data() as { friendUid: string; displayName: string; friendCode: string };
      let onlineServerId = '';
      try {
        const pub = await getDoc(doc(db, 'usersPublic', data.friendUid));
        if (pub.exists()) {
          onlineServerId = (pub.data().onlineServerId as string) || '';
        }
      } catch {
        // Ignore individual lookup errors
      }
      results.push({
        friendUid: data.friendUid,
        displayName: data.displayName,
        friendCode: data.friendCode,
        onlineServerId: onlineServerId || undefined,
      });
    }
    return results;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function removeFriend(friendUid: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'friends', friendUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/friends/${friendUid}`);
  }
}

export async function registerCloudServer(
  serverId: string,
  name: string,
  region: ServerRegion,
  isPrivate: boolean,
  maxPlayers: number
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await setDoc(doc(db, 'servers', serverId), {
      serverId,
      name: name.slice(0, 48),
      region,
      hostUid: user.uid,
      hostName: (user.displayName || 'Citizen').slice(0, 40),
      isPrivate,
      maxPlayers,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `servers/${serverId}`);
  }
}

export async function fetchPublicCloudServers(): Promise<
  Array<{ serverId: string; name: string; region: ServerRegion; hostName: string }>
> {
  const user = auth.currentUser;
  if (!user) return [];
  try {
    const q = query(collection(db, 'servers'), where('isPrivate', '==', false));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as { serverId: string; name: string; region: ServerRegion; hostName: string });
  } catch {
    return [];
  }
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}
