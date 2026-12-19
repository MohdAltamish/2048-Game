# 2048 Studio Security Specification

## 1. Data Invariants
- `/users/{uid}` stores private user preferences and optional email (PII). Strictly owner-readable and owner-writable; never exposed in list queries or public reads.
- `/users/{uid}/runs/{runId}` stores individual completed games owned strictly by `uid`. Requires the parent `/users/{uid}` document to exist (Master Gate). Records are immutable once created and can only be read, created, or deleted by the owning verified user.
- `/players/{uid}` stores ONLY non-PII public leaderboard stats (`displayName`, `photoURL`, mode high scores, tile highs, total games/wins, daily streak). Never contains email, phone, or address. Publicly readable for leaderboard display so guests and signed-in users can view overall rankings, and strictly writable only by the owning verified user (`request.auth.uid == uid`).
- All timestamps (`createdAt`, `updatedAt`, `completedAt`) must equal `request.time`.
- All IDs must match `^[a-zA-Z0-9_\-]+$` with max length `128`.
- Every string has explicit `.size()` bounds; every numeric stat has explicit min/max range bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Player Create**: Signed-in user `alice` tries to create `/players/bob` with `uid: "bob"` -> `PERMISSION_DENIED`.
2. **Owner Field Poisoning on Run Create**: User `alice` creates `/users/alice/runs/r1` with `ownerId: "bob"` -> `PERMISSION_DENIED`.
3. **Shadow/Ghost Field Injection**: User `alice` writes `/players/alice` adding `isAdmin: true` -> `PERMISSION_DENIED` (`hasOnly` rejects).
4. **PII Leak into Public Profile**: User `alice` writes `/players/alice` with `email: "alice@example.com"` -> `PERMISSION_DENIED` (`hasOnly` rejects).
5. **Cross-User Private Read**: User `alice` attempts `get` on `/users/bob` -> `PERMISSION_DENIED`.
6. **Cross-User Private Run List**: User `alice` attempts `list` on `/users/bob/runs` -> `PERMISSION_DENIED`.
7. **Unverified Email Write**: User with `email_verified: false` attempts to write `/players/{uid}` -> `PERMISSION_DENIED`.
8. **Score Overflow / Negative Score**: User writes `bestScore: -50` or `bestScore: 999999999` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: User writes `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: User updates `/players/alice` changing `createdAt` or `uid` -> `PERMISSION_DENIED`.
11. **Malformed Document ID Poisoning**: User writes `/users/alice/runs/bad id with spaces!` or 200-char ID -> `PERMISSION_DENIED`.
12. **Invalid Game Mode Enum / Oversized Display Name**: User writes `mode: "hacked"` or 120-char `displayName` -> `PERMISSION_DENIED`.
