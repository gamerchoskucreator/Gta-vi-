# Meridian: Open Horizon — Firestore Security Spec

## Data Invariants
1. Public user profiles (`/usersPublic/{userId}`) never contain PII (no email/phone) and can only be written by the verified account owner (`request.auth.uid == userId`).
2. Private cloud saves and emails (`/users/{userId}/private/{docId}`) are readable and writable strictly by `request.auth.uid == userId` with verified auth tokens.
3. Friends (`/users/{userId}/friends/{friendUid}`) are readable and writable strictly by `request.auth.uid == userId`.
4. Multiplayer server entries (`/servers/{serverId}`) can only be created/modified/deleted by `hostUid == request.auth.uid`, and `list` queries strictly restrict private servers to their host.

## Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/users/u1/private/saveData`
2. Cross-user read on `/users/u2/private/saveData` while signed in as `u1`
3. Shadow field injection (`isAdmin: true`) in `/usersPublic/u1`
4. Spoofed `uid` (`uid: "u2"`) inside `/usersPublic/u1`
5. Oversized `displayName` (> 40 chars) in `/usersPublic/u1`
6. Invalid `userId` path containing special characters (`..` or >128 chars)
7. Unverified email account attempting write to `/users/u1/private/saveData`
8. Client-spoofed `createdAt` timestamp not equal to `request.time`
9. Mutating `createdAt` or `uid` during an update on `/usersPublic/u1`
10. Listing private servers where `isPrivate == true` and `hostUid != request.auth.uid`
11. Creating a server with `maxPlayers: 9999` or invalid `region: "Mars"`
12. Deleting another user's `/servers/{serverId}` document
