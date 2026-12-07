/**
 * HerbaRAJ Firestore Rules Security Specification Tests (Phase 0 TDD)
 * Verifies the "Dirty Dozen" adversarial payloads documented in security_spec.md
 * against firestore.rules when executed with the Firebase Emulator Suite.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Cross-Coach PII Read',
    operation: 'get',
    path: '/coaches/coachA/customers/cust-1',
    auth: { uid: 'coachB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/coaches/coachA',
    auth: { uid: 'coachA', email_verified: false },
    payload: { ownerId: 'coachA', name: 'Coach A', email: 'a@example.com' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Identity Spoofing on Customer Create',
    operation: 'create',
    path: '/coaches/coachA/customers/cust-1',
    auth: { uid: 'coachA', email_verified: true },
    payload: { ownerId: 'coachB', name: 'Spoofed', status: 'new', consent_status: 'granted', intake_source: 'coach' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Ghost / Shadow Field Injection on Coach Update',
    operation: 'update',
    path: '/coaches/coachA',
    auth: { uid: 'coachA', email_verified: true },
    payload: { isAdmin: true, role: 'superadmin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'ID Poisoning with Invalid Characters',
    operation: 'create',
    path: '/coaches/coachA/customers/bad$id..injection',
    auth: { uid: 'coachA', email_verified: true },
    payload: { ownerId: 'coachA', name: 'Bad ID', status: 'new', consent_status: 'granted', intake_source: 'coach' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client Timestamp Forgery on Chat Message',
    operation: 'create',
    path: '/coaches/coachA/messages/msg-1',
    auth: { uid: 'coachA', email_verified: true },
    payload: { ownerId: 'coachA', role: 'user', text: 'Forged time', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immortal Field Tampering (createdAt / ownerId)',
    operation: 'update',
    path: '/coaches/coachA/customers/cust-1',
    auth: { uid: 'coachA', email_verified: true },
    payload: { ownerId: 'coachB', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphaned Body Reading referencing missing customer_id',
    operation: 'create',
    path: '/coaches/coachA/readings/read-1',
    auth: { uid: 'coachA', email_verified: true },
    payload: { ownerId: 'coachA', customer_id: 'nonexistent-cust', measured_at: '2026-12-07', source_type: 'manual' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Terminal Follow-Up Rollback from completed to pending',
    operation: 'update',
    path: '/coaches/coachA/followUps/fu-1',
    auth: { uid: 'coachA', email_verified: true },
    payload: { status: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Array Exhaustion & Type Poisoning on Herba Memory',
    operation: 'update',
    path: '/coaches/coachA/memory/primary',
    auth: { uid: 'coachA', email_verified: true },
    payload: { rememberedFacts: [12345, ...Array.from({ length: 30 }, (_, i) => `fact-${i}`)] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value Poisoning on Allowed Update Key (voiceName)',
    operation: 'update',
    path: '/coaches/coachA',
    auth: { uid: 'coachA', email_verified: true },
    payload: { voiceName: 'x'.repeat(500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Blanket Unscoped List Scrape on Root Coaches Collection',
    operation: 'list',
    path: '/coaches',
    auth: { uid: 'coachB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
