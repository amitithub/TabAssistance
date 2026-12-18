# Security Specification — TabTriage Live Firestore Rules

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document in `userWorkspaces/{userId}` and `supportNotes/{noteId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid` matches `ownerId` (and `userId` for `userWorkspaces`). No cross-user reads, lists, updates, or deletes are permitted.
2. **Zero PII Storage**: Neither `userWorkspaces` nor `supportNotes` stores user email addresses, phone numbers, or sensitive profile data.
3. **Bounded Payloads & Anti-DoW**: All strings enforce explicit `.size()` bounds matching `firebase-blueprint.json` (`title <= 120`, `body <= 4000`, IDs `<= 128` matching `^[a-zA-Z0-9_\-]+$`), and all arrays enforce hard upper bounds (`bookmarkedProcessIds <= 30`, `completedChecklistIds <= 200`) plus first-element type verification.
4. **Immutable Ownership & Server Timestamps**: `ownerId` and `createdAt` are immutable after document creation. `createdAt` (on create) and `updatedAt` (on create and update) MUST equal `request.time`.
5. **Action-Based Updates & Strict Keys**: No shadow/ghost fields are accepted. Updates use explicit action branches with `affectedKeys().hasOnly(...)` wrapped by `isValidUserWorkspace()` or `isValidSupportNote()`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /userWorkspaces/uid_alice` with `auth == null`.
2. **Cross-User Workspace Read**: `GET /userWorkspaces/uid_alice` as `uid_bob`.
3. **Unverified Email Write**: `CREATE /userWorkspaces/uid_alice` where `auth.token.email_verified == false`.
4. **Identity Spoofing on Create**: `CREATE /supportNotes/note_1` as `uid_alice` with `ownerId: "uid_bob"`.
5. **Shadow Field Injection**: `CREATE /supportNotes/note_2` with extra field `isAdmin: true`.
6. **ID Poisoning**: `CREATE /supportNotes/bad..id$with%spaces` or 200-char document ID.
7. **Timestamp Forgery**: `CREATE /supportNotes/note_3` with client-supplied `createdAt` != `request.time`.
8. **Immutable Field Tampering**: `UPDATE /supportNotes/note_1` attempting to modify `createdAt` or `ownerId`.
9. **Value Poisoning / Oversized Body**: `UPDATE /supportNotes/note_1` with `body` > 4000 chars or `title: 12345`.
10. **Array Exhaustion**: `UPDATE /userWorkspaces/uid_alice` with 31 items in `bookmarkedProcessIds` or non-string element `[123]`.
11. **Enum Bypass**: `CREATE /supportNotes/note_4` with `environment: "unknown-cloud"` or `osPreference: "macos"`.
12. **Cross-User List Scrape**: `LIST /supportNotes` without `where('ownerId', '==', auth.uid)` or querying `ownerId == 'uid_bob'`.
