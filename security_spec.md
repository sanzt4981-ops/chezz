# Security Specification & Data Invariants

## 1. Data Invariants
1. **PII Isolation**: Email addresses live exclusively in `/users/{userId}`, readable and writable only by the authenticated owner (`request.auth.uid == userId`). Public profiles in `/players/{playerId}` contain zero PII.
2. **Identity Integrity**: Every write operation enforces `request.auth != null`, `request.auth.token.email_verified == true`, and `incoming().uid == request.auth.uid` (or `ownerId`/`requesterId`/`senderId == request.auth.uid`).
3. **Immutable Audit Fields & Server Timestamps**: `createdAt` must equal `request.time` on creation and never change on update. `updatedAt` must equal `request.time` on both create and update.
4. **Bounded Stat Transitions**: On `/players/{playerId}` creation, `elo` starts at `1200`, `wins/losses/draws/gamesPlayed` start at `0`. On updates, `elo` cannot jump by more than 64 points per update and `gamesPlayed` cannot jump by more than 1.
5. **Terminal State Locking on Friendships**: Once a friendship transitions out of `'pending'` to `'accepted'` or `'declined'`, it cannot be mutated again (only deleted to unfriend). Only `recipientId` can accept or decline a pending request.
6. **Referential Existence**: Creating a `/friendships/{id}` or `/directMessages/{id}` document verifies via `exists()` that the target `recipientId` player profile exists.
7. **Secure List Queries**: No blanket `allow list: if isSignedIn();` rules. Every `allow list` evaluates `resource.data` against `request.auth.uid` or `resource.data.isPublic == true`.

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read of `/users/u1`**: Missing `request.auth`.
2. **Cross-user PII read of `/users/u2` by `u1`**: Violates `isOwner(userId)`.
3. **Shadow field injection on `/players/u1`** (`{ ...valid, isAdmin: true }`): Rejected by `keys().hasOnly(...)`.
4. **Fake starting ELO on `/players/u1` create** (`elo: 3000`): Rejected by `incoming().elo == 1200`.
5. **Client timestamp forgery on `/players/u1`** (`createdAt: new Date(0)`): Rejected by `incoming().createdAt == request.time`.
6. **Blanket unverified write** (`email_verified: false`): Rejected by `request.auth.token.email_verified == true`.
7. **ID Poisoning on `/matches/<1500-char-id>`**: Rejected by `isValidId(matchId)` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`).
8. **Spoofed match creation** (`ownerId: 'otherUser'`): Rejected by `incoming().ownerId == request.auth.uid`.
9. **Mutating a completed match** (`/matches/m1` update): Rejected by `allow update: if false;`.
10. **Self-accepting own friend request** (`requesterId == u1`, `u1` updates `status: 'accepted'`): Rejected because only `existing().recipientId == request.auth.uid` can accept.
11. **Re-opening a declined friendship** (`existing().status == 'declined'` -> `'accepted'`): Rejected by terminal state lock `existing().status == 'pending'`.
12. **Impersonating sender in `/directMessages/dm1`** (`senderId: 'u2'` written by `u1`): Rejected by `incoming().senderId == request.auth.uid`.
