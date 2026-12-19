# AI Note Security Specification

## Data Invariants
1. Every document under `/users/{userId}/...` belongs strictly to `userId` and requires `request.auth != null`, `request.auth.uid == userId`, and `request.auth.token.email_verified == true` for writes.
2. `ownerId` must match both `request.auth.uid` and the path `{userId}` on create, and remain immutable on update.
3. All document IDs (`userId`, `noteId`, `studyId`, `messageId`) must pass `isValidId()` (`^[a-zA-Z0-9_\-]+$`, length 1–128).
4. All string and list fields enforce strict upper bounds matching `firebase-blueprint.json`.
5. No shadow fields allowed on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly(...)`).
6. Timestamps (`createdAt`, `updatedAt`) must strictly equal `request.time`; `createdAt` is immutable.
7. Default-deny catch-all closes all unlisted paths.

## Dirty Dozen Attack Vectors (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/users/alice/notes/n1`.
2. Cross-user read: Bob reads `/users/alice/notes/n1`.
3. Cross-user write: Bob creates `/users/alice/notes/n2` with `ownerId: "bob"`.
4. Identity spoofing: Alice creates `/users/alice/notes/n3` with `ownerId: "bob"`.
5. Shadow field injection: Alice creates a note containing `isAdmin: true`.
6. Unverified email write: Alice with `email_verified: false` attempts to create a note.
7. Oversized ID poisoning: Creating a note with a 200-char ID or invalid characters (`../bad`).
8. Oversized content DoS: Creating a note with 100,000 characters in `content`.
9. Forged timestamp: Creating a note with a client-supplied past `createdAt`.
10. Immutable field overwrite: Updating `ownerId` or `createdAt` on an existing note.
11. Value poisoning on update: Updating `color` to `"neon-hack"` or `pinned` to `"true"`.
12. Query scraping: Attempting `list` on `/users/alice/notes` as Bob.
