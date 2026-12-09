# HerbaRAJ Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. **Strict Coach Isolation (PII Protection):** All coach profiles, customer PII (`email`, `phone`, `notes`), body composition readings, follow-ups, reports, custom products, chat messages, and Herba memory live under `/coaches/{coachId}/...` and are readable/writable ONLY when `request.auth.uid == coachId` and `request.auth.token.email_verified == true`.
2. **Master Gate Relational Sync:** No subcollection document (`/memory`, `/messages`, `/customers`, `/readings`, `/followUps`, `/customProducts`, `/savedReports`) may be read or written unless the parent `/coaches/{coachId}` document exists.
3. **Referential Integrity:** Readings, follow-ups, and saved reports cannot be created with an orphaned `customer_id` — the referenced `/coaches/{coachId}/customers/{customer_id}` document MUST exist.
4. **Immutability & Temporal Integrity:** `ownerId` and `createdAt` are immutable after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create/update.
5. **Terminal State Locking:** Follow-ups with `status == 'completed'` cannot be mutated back to `'pending'` or modified further.
6. **Strict Schema & Bounds:** Every string field has an explicit `.size()` bound, every array has a `.size()` ceiling and element type check, every document ID is validated with `^[a-zA-Z0-9_\-]+$` (<= 128 chars), and unknown ("ghost") keys are rejected via `hasOnly`.
7. **Admin Live / 404 Gate (`/appConfig/siteAccess`):** Singleton document contains zero PII (`isLive`, `updatedByUid`, `updatedAt`). Public `get` allows clients to observe live status; `list` and `delete` are forbidden; `create`/`update` require `isAdmin()` (bootstrap `test@test.com` OR active `userAccess/{uid}` with `role == 'admin'`). When `isLive == false`, all `/coaches/{coachId}/**` reads and writes are denied for non-admin users while admin access continues uninterrupted.
8. **Activation Keys (`/activationKeys/{keyCode}`):** Exact 6-char uppercase alphanumeric ID (`^[A-Z0-9]{6}$`). Public exact-ID `get` supports pre-signup validation without exposing the catalog (`list`, `create`, `delete` are strictly Admin-only). Non-admins may only increment `usedCount` by `+1` atomically alongside activating their own `/userAccess/{uid}` document (`getAfter` verification). Built-in fallback keys (`UG3010` → admin, `COACH0` → coach) only apply when those docs do not exist yet; disabling them in Firestore overrides immediately.
9. **User Access Control (`/userAccess/{uid}`):** Every non-bootstrap user must have `status == 'active'` before reading/writing `/coaches/{coachId}/**`. Self-activation or role upgrade requires a valid active key matching the target `role` (`isValidKeyForRole`). Suspended users (`status == 'suspended'`) cannot self-reactivate with any key and lose all `/coaches/{coachId}/**` access immediately. Only Admins can `list` all users, change roles arbitrarily, or suspend/reactivate accounts (and bootstrap `test@test.com` cannot be stripped of admin access).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-Coach PII Read:** Authenticated Coach B requests `get` on `/coaches/coachA/customers/cust-1`.
2. **Unverified Email Write:** Authenticated user with `email_verified: false` (non-password provider) tries to create `/coaches/{uid}`.
3. **Identity Spoofing:** Coach A tries to create `/coaches/coachA/customers/cust-1` with `ownerId: "coachB"`.
4. **Ghost / Shadow Field Injection:** Coach A updates `/coaches/coachA` with an extra undeclared field `{ isAdmin: true }`.
5. **ID Poisoning:** Coach A writes to `/coaches/coachA/customers/invalid$id!with..spaces` or a 200-char ID.
6. **Client Timestamp Forgery:** Coach A creates `/coaches/coachA/messages/msg-1` with a forged client date instead of `request.time`.
7. **Immortal Field Tampering:** Coach A updates `/coaches/coachA/customers/cust-1` attempting to modify `createdAt` or `ownerId`.
8. **Orphaned Body Reading:** Coach A creates `/coaches/coachA/readings/read-1` pointing to `customer_id: "nonexistent-cust"`.
9. **Terminal Follow-Up Rollback:** Coach A updates a follow-up whose `existing().status == 'completed'` back to `status: 'pending'`.
10. **Array Exhaustion / Type Poisoning:** Coach A writes 30 items or a numeric element into `/coaches/coachA/memory/primary` `rememberedFacts`.
11. **Value Poisoning on Allowed Update Key:** Coach A updates `voiceName` on `/coaches/coachA` with a 500-char string or boolean.
12. **Blanket Unscoped List Scrape:** Non-admin attempts to `list` `/coaches/coachA/customers`, `/coaches`, `/appConfig`, `/activationKeys`, or `/userAccess`.
13. **Non-Admin Live/404 Toggle Attempt:** Regular coach writes `{ isLive: true }` to `/appConfig/siteAccess`.
14. **Non-Admin Access During 404 Mode:** Regular coach reads or writes `/coaches/{uid}/customers` while `/appConfig/siteAccess.isLive == false`.
15. **Self-Promotion Without Admin Key:** Coach updates `/userAccess/{uid}` to `{ role: 'admin', activationKey: 'COACH0' }` or `{ role: 'admin', activationKey: 'FAKE99' }`.
16. **Unactivated / Suspended Workspace Access:** User with `status == 'pending'` or `status == 'suspended'` attempts to read or write `/coaches/{uid}/customers`.
17. **Suspended Self-Reactivation:** Suspended user attempts to update `/userAccess/{uid}` back to `status: 'active'` using a valid key.
18. **Non-Admin Key Forgery:** Coach attempts to create, disable, or delete a document in `/activationKeys/{code}`.

