# Security Specification — FINANCIAL INTELLIGENCE (Firestore)

## 1. Data Invariants
1. Every business workspace lives strictly under `/users/{userId}` where `userId == request.auth.uid`.
2. No user can read, list, create, update, or delete another user's workspace, ERP records, or AI threads.
3. All read and write operations require `request.auth != null && request.auth.uid == userId` (cryptographic Firebase Auth UID; email strings are never trusted for authorization).
4. `/users/{userId}` cannot be listed (`allow list: if false;`) to prevent account enumeration or PII leaks.
5. Every subcollection document (`records`, `aiThreads`) enforces the Master Gate (`exists(/databases/$(database)/documents/users/$(userId))`).
6. Every document ID path variable (`userId`, `recordKey`, `companyId`) is validated with `isValidId()`.
7. All `entityType` values must match the strict allowlist of 35 ERP entity names.
8. `ownerId`, `recordId`, `entityType`, `companyId`, and `createdAt` are immutable after creation.
9. `createdAt` and `updatedAt` must equal `request.time` (server timestamps only).
10. Unknown ("shadow") keys are rejected on create via `hasOnly` and on update via `affectedKeys().hasOnly(...)`.
11. `data` in `records` must be a native Firestore map with `data.size() <= 80` keys (never JSON-stringified blobs).
12. `messages` in `aiThreads` must be a bounded list with `messages.size() <= 100`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Cross-Tenant Read**: User B executes `get(/users/userA/records/products__p1)`.
2. **Cross-Tenant List**: User B executes `list(/users/userA/records)` without owning `userA`.
3. **Owner Spoofing on Create**: User A writes `/users/userA/records/products__p1` with `ownerId: "userB"`.
4. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/users/userA`.
5. **User Enumeration**: Authenticated user attempts `list(/users)`.
6. **Shadow Field Injection**: User A creates `/users/userA` with extra field `isAdmin: true`.
7. **Shadow Field Update**: User A updates `/users/userA/records/products__p1` adding `extraHack: 1`.
8. **ID Poisoning**: User A writes `/users/userA/records/` with a 200-char ID or spaces/slashes.
9. **Invalid Entity Type**: User A writes `/users/userA/records/hack__1` with `entityType: "secrets"`.
10. **Immutable Field Mutation**: User A updates `/users/userA/records/products__p1` changing `ownerId` or `createdAt`.
11. **Client Timestamp Forgery**: User A creates `/users/userA` with `createdAt: "2020-01-01T00:00:00Z"`.
12. **Unbounded AI Thread**: User A writes `/users/userA/aiThreads/cmp1` with 150 messages (`> 100`).
