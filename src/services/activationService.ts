import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { firestoreDb, handleFirestoreError, OperationType } from '../firebase';
import { isAdminEmail } from './siteAccess';

export type UserRole = 'admin' | 'coach';
export type UserAccessStatus = 'pending' | 'active' | 'suspended';

export interface ActivationKeyRecord {
  code: string;
  role: UserRole;
  active: boolean;
  label: string;
  maxUses: number | null;
  usedCount: number;
  createdByUid: string;
  createdAtIso: string | null;
  updatedAtIso: string | null;
}

export interface UserAccessRecord {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserAccessStatus;
  activationKey: string | null;
  activatedAtIso: string | null;
  createdAtIso: string | null;
  updatedAtIso: string | null;
  businessName?: string;
  isLegacyOnly?: boolean;
}

export interface KeyValidationResult {
  valid: boolean;
  code: string;
  role?: UserRole;
  existsInFirestore?: boolean;
  currentUsedCount?: number;
  error?: string;
}

export const BUILTIN_ACTIVATION_KEYS: Record<
  string,
  { code: string; role: UserRole; label: string }
> = {
  UG3010: {
    code: 'UG3010',
    role: 'admin',
    label: 'Default Admin Key',
  },
  COACH0: {
    code: 'COACH0',
    role: 'coach',
    label: 'Default Coach Key',
  },
};

const ACTIVATION_KEYS_COL = 'activationKeys';
const USER_ACCESS_COL = 'userAccess';
const COACHES_COL = 'coaches';
const KEY_FORMAT_RE = /^[A-Z0-9]{6}$/;

function tsToIso(val: unknown): string | null {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val.trim()) return val;
  return null;
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

/** Normalize input to max 6 uppercase alphanumeric characters. */
export function normalizeActivationKey(raw: string): string {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function isValidKeyFormat(code: string): boolean {
  return KEY_FORMAT_RE.test(code);
}

/** Generate a readable 6-character uppercase key avoiding ambiguous 0/O/1/I characters. */
export function generateRandomKeyCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const buf = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
    for (let i = 0; i < 6; i += 1) {
      out += alphabet[buf[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 6; i += 1) {
      out += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return out;
}

/**
 * Validate a 6-character activation key BEFORE account creation or activation.
 * Checks Firestore /activationKeys/{code} first; falls back to UG3010/COACH0 ONLY
 * if those docs have not been seeded in Firestore yet (so disabling them in Firestore
 * immediately overrides the fallback).
 */
export async function validateActivationKeyCloud(rawCode: string): Promise<KeyValidationResult> {
  const code = normalizeActivationKey(rawCode);
  if (!isValidKeyFormat(code)) {
    return {
      valid: false,
      code,
      error: 'Enter a valid 6-character activation key (letters and numbers).',
    };
  }

  const keyRef = doc(firestoreDb, ACTIVATION_KEYS_COL, code);
  try {
    let snap;
    try {
      snap = await getDocFromServer(keyRef);
    } catch {
      snap = await getDoc(keyRef);
    }
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      const active = data.active === true;
      const role: UserRole = data.role === 'admin' ? 'admin' : 'coach';
      const maxUses = typeof data.maxUses === 'number' ? data.maxUses : null;
      const usedCount = typeof data.usedCount === 'number' ? data.usedCount : 0;

      if (!active) {
        return {
          valid: false,
          code,
          error: 'This activation key has been disabled. Contact your administrator for a valid key.',
        };
      }
      if (maxUses !== null && usedCount >= maxUses) {
        return {
          valid: false,
          code,
          error: 'This activation key has reached its maximum uses. Contact your administrator.',
        };
      }
      return {
        valid: true,
        code,
        role,
        existsInFirestore: true,
        currentUsedCount: usedCount,
      };
    }

    const builtin = BUILTIN_ACTIVATION_KEYS[code];
    if (builtin) {
      return {
        valid: true,
        code: builtin.code,
        role: builtin.role,
        existsInFirestore: false,
        currentUsedCount: 0,
      };
    }

    return {
      valid: false,
      code,
      error: 'Invalid activation key. Please check your 6-character code and try again.',
    };
  } catch (err) {
    console.error('[HerbaRAJ validateActivationKeyCloud]', err);
    return {
      valid: false,
      code,
      error: 'Unable to verify activation key right now. Please check your connection and try again.',
    };
  }
}

async function hasExistingCoachWorkspace(uid: string): Promise<boolean> {
  try {
    const coachRef = doc(firestoreDb, 'coaches', uid);
    const snap = await getDocFromServer(coachRef);
    return snap.exists();
  } catch {
    return false;
  }
}

/**
 * Ensure a /userAccess/{uid} document exists on sign-in:
 * - Bootstrap admin (test@test.com) -> active admin (BOOTSTRAP)
 * - Existing pre-activation coach (already has /coaches/{uid} doc) -> active coach (LEGACY)
 * - Brand-new account signed in without a key -> pending coach awaiting 6-char key
 * Never reactivates a suspended account.
 */
export async function ensureUserAccessRecordCloud(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<void> {
  const { uid, email, displayName } = params;
  const userRef = doc(firestoreDb, USER_ACCESS_COL, uid);
  const path = `${USER_ACCESS_COL}/${uid}`;

  try {
    let snap;
    try {
      snap = await getDocFromServer(userRef);
    } catch {
      snap = await getDoc(userRef);
    }
    const cleanEmail = clampStr(email, 200);
    const cleanName = clampStr(displayName || email.split('@')[0] || 'Coach', 120);

    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      // Never modify or reactivate an account disabled by an administrator
      if (data.status === 'suspended' && !isAdminEmail(cleanEmail)) {
        return;
      }
      // If a legacy coach was previously recorded as pending, promote them cleanly to active (LEGACY)
      if (data.status === 'pending' && !isAdminEmail(cleanEmail)) {
        const legacy = await hasExistingCoachWorkspace(uid);
        if (legacy) {
          await updateDoc(userRef, {
            role: 'coach',
            status: 'active',
            activationKey: 'LEGACY',
            activatedAt: serverTimestamp(),
            displayName: cleanName,
            email: cleanEmail,
            updatedAt: serverTimestamp(),
          });
          return;
        }
      }
      if (
        (cleanName && data.displayName !== cleanName) ||
        (cleanEmail && data.email !== cleanEmail)
      ) {
        await updateDoc(userRef, {
          displayName: cleanName,
          email: cleanEmail,
          updatedAt: serverTimestamp(),
        });
      }
      return;
    }

    if (isAdminEmail(cleanEmail)) {
      await setDoc(userRef, {
        uid,
        email: cleanEmail,
        displayName: cleanName,
        role: 'admin',
        status: 'active',
        activationKey: 'BOOTSTRAP',
        activatedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const legacy = await hasExistingCoachWorkspace(uid);
    if (legacy) {
      await setDoc(userRef, {
        uid,
        email: cleanEmail,
        displayName: cleanName,
        role: 'coach',
        status: 'active',
        activationKey: 'LEGACY',
        activatedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await setDoc(userRef, {
      uid,
      email: cleanEmail,
      displayName: cleanName,
      role: 'coach',
      status: 'pending',
      activationKey: null,
      activatedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Activate (or upgrade) the signed-in user's account with a valid 6-character key.
 * Atomically updates /userAccess/{uid} and increments /activationKeys/{code}.usedCount
 * when the key doc exists in Firestore. Server-side Firestore rules enforce key validity and role match.
 */
export async function activateUserWithKeyCloud(params: {
  uid: string;
  email: string;
  displayName: string;
  rawKey: string;
}): Promise<{ role: UserRole; code: string }> {
  const { uid, email, displayName, rawKey } = params;
  const check = await validateActivationKeyCloud(rawKey);
  if (!check.valid || !check.role) {
    throw new Error(check.error || 'Invalid activation key.');
  }

  const userRef = doc(firestoreDb, USER_ACCESS_COL, uid);
  const keyRef = doc(firestoreDb, ACTIVATION_KEYS_COL, check.code);
  let existingSnap;
  try {
    existingSnap = await getDocFromServer(userRef);
  } catch {
    existingSnap = await getDoc(userRef);
  }

  if (existingSnap.exists()) {
    const existingData = existingSnap.data() as Record<string, unknown>;
    if (existingData.status === 'suspended') {
      throw new Error(
        'Your account has been suspended by an administrator. Contact your administrator to restore access.'
      );
    }
  }

  const cleanEmail = clampStr(email, 200);
  const cleanName = clampStr(displayName || email.split('@')[0] || 'Coach', 120);
  const batch = writeBatch(firestoreDb);

  if (existingSnap.exists()) {
    batch.update(userRef, {
      role: check.role,
      status: 'active',
      activationKey: check.code,
      activatedAt: serverTimestamp(),
      displayName: cleanName,
      email: cleanEmail,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(userRef, {
      uid,
      email: cleanEmail,
      displayName: cleanName,
      role: check.role,
      status: 'active',
      activationKey: check.code,
      activatedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (check.existsInFirestore) {
    batch.update(keyRef, {
      usedCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[HerbaRAJ activateUserWithKeyCloud]', err);
    if (msg.toLowerCase().includes('permission')) {
      throw new Error(
        'Could not activate with this key. Please verify the key is still active and has remaining uses, then try again.'
      );
    }
    handleFirestoreError(err, OperationType.WRITE, `${USER_ACCESS_COL}/${uid}`);
  }

  return { role: check.role, code: check.code };
}

function mapUserAccessDoc(
  uid: string,
  fallbackEmail: string,
  fallbackName: string,
  d: Record<string, unknown>
): UserAccessRecord {
  const isBoot = isAdminEmail(String(d.email || fallbackEmail));
  return {
    uid: String(d.uid || uid),
    email: String(d.email || fallbackEmail),
    displayName: String(d.displayName || fallbackName || 'Coach'),
    role: isBoot || d.role === 'admin' ? 'admin' : 'coach',
    status: isBoot
      ? 'active'
      : d.status === 'active' || d.status === 'suspended'
      ? d.status
      : 'pending',
    activationKey: typeof d.activationKey === 'string' ? d.activationKey : null,
    activatedAtIso: tsToIso(d.activatedAt),
    createdAtIso: tsToIso(d.createdAt),
    updatedAtIso: tsToIso(d.updatedAt),
  };
}

/** Authoritative server read of the signed-in user's /userAccess/{uid} document. */
export async function fetchUserAccessFromServer(
  uid: string,
  fallbackEmail: string,
  fallbackName: string
): Promise<UserAccessRecord | null> {
  if (isAdminEmail(fallbackEmail)) {
    return {
      uid,
      email: fallbackEmail,
      displayName: fallbackName || 'Admin',
      role: 'admin',
      status: 'active',
      activationKey: 'BOOTSTRAP',
      activatedAtIso: null,
      createdAtIso: null,
      updatedAtIso: null,
    };
  }
  const userRef = doc(firestoreDb, USER_ACCESS_COL, uid);
  try {
    const snap = await getDocFromServer(userRef);
    if (!snap.exists()) return null;
    return mapUserAccessDoc(uid, fallbackEmail, fallbackName, snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

/** Real-time listener for the signed-in user's own access/role/suspension state. */
export function subscribeUserAccess(
  uid: string,
  fallbackEmail: string,
  fallbackName: string,
  onUpdate: (record: UserAccessRecord | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const userRef = doc(firestoreDb, USER_ACCESS_COL, uid);
  return onSnapshot(
    userRef,
    (snap) => {
      if (!snap.exists()) {
        if (isAdminEmail(fallbackEmail)) {
          onUpdate({
            uid,
            email: fallbackEmail,
            displayName: fallbackName || 'Admin',
            role: 'admin',
            status: 'active',
            activationKey: 'BOOTSTRAP',
            activatedAtIso: null,
            createdAtIso: null,
            updatedAtIso: null,
          });
        } else {
          onUpdate(null);
        }
        return;
      }
      const mapped = mapUserAccessDoc(
        uid,
        fallbackEmail,
        fallbackName,
        snap.data() as Record<string, unknown>
      );
      // Do not unlock workspace on unconfirmed optimistic local write before Firestore commits it
      if (snap.metadata.hasPendingWrites && mapped.status === 'active' && !isAdminEmail(fallbackEmail)) {
        return;
      }
      onUpdate(mapped);
    },
    (err) => {
      console.error('[HerbaRAJ subscribeUserAccess]', err);
      onError?.(err);
    }
  );
}

/** Admin-only: auto-seed UG3010 and COACH0 into /activationKeys if missing. */
export async function seedDefaultActivationKeysIfMissing(adminUid: string): Promise<void> {
  const defaults = Object.values(BUILTIN_ACTIVATION_KEYS);
  for (const def of defaults) {
    const ref = doc(firestoreDb, ACTIVATION_KEYS_COL, def.code);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          code: def.code,
          role: def.role,
          active: true,
          label: def.label,
          maxUses: null,
          usedCount: 0,
          createdByUid: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.error(`[HerbaRAJ seedDefaultActivationKeys ${def.code}]`, err);
    }
  }
}

/** Admin-only real-time listener for all activation keys (bounded to 100 docs). */
export function subscribeAllActivationKeys(
  onUpdate: (keys: ActivationKeyRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(firestoreDb, ACTIVATION_KEYS_COL), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: ActivationKeyRecord[] = snap.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        return {
          code: String(d.code || docSnap.id),
          role: d.role === 'admin' ? 'admin' : 'coach',
          active: d.active === true,
          label: String(d.label || ''),
          maxUses: typeof d.maxUses === 'number' ? d.maxUses : null,
          usedCount: typeof d.usedCount === 'number' ? d.usedCount : 0,
          createdByUid: String(d.createdByUid || ''),
          createdAtIso: tsToIso(d.createdAt),
          updatedAtIso: tsToIso(d.updatedAt),
        };
      });
      list.sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
        return a.code.localeCompare(b.code);
      });
      onUpdate(list);
    },
    (err) => {
      console.error('[HerbaRAJ subscribeAllActivationKeys]', err);
      onError?.(err);
    }
  );
}

/**
 * Admin-only real-time listener for ALL HerbaRAJ users:
 * merges /userAccess records with any pre-existing /coaches workspaces so no user is ever hidden.
 */
export function subscribeAllUserAccess(
  onUpdate: (users: UserAccessRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const accessMap = new Map<string, UserAccessRecord>();
  const coachMap = new Map<
    string,
    {
      uid: string;
      email: string;
      displayName: string;
      businessName: string;
      createdAtIso: string | null;
      updatedAtIso: string | null;
    }
  >();
  let accessLoaded = false;
  let coachesLoaded = false;

  const emitMerged = () => {
    if (!accessLoaded && !coachesLoaded) return;
    const merged = new Map<string, UserAccessRecord>();

    for (const [uid, rec] of accessMap.entries()) {
      const coach = coachMap.get(uid);
      merged.set(uid, {
        ...rec,
        displayName:
          rec.displayName && rec.displayName !== 'Coach'
            ? rec.displayName
            : coach?.displayName || rec.displayName || 'Coach',
        email: rec.email || coach?.email || '',
        businessName: coach?.businessName || undefined,
        isLegacyOnly: false,
      });
    }

    for (const [uid, coach] of coachMap.entries()) {
      if (merged.has(uid)) continue;
      const isBoot = isAdminEmail(coach.email);
      merged.set(uid, {
        uid,
        email: coach.email,
        displayName: coach.displayName || coach.email.split('@')[0] || 'Coach',
        role: isBoot ? 'admin' : 'coach',
        status: 'active',
        activationKey: isBoot ? 'BOOTSTRAP' : 'LEGACY',
        activatedAtIso: coach.createdAtIso,
        createdAtIso: coach.createdAtIso,
        updatedAtIso: coach.updatedAtIso,
        businessName: coach.businessName || undefined,
        isLegacyOnly: true,
      });
    }

    const list = Array.from(merged.values());
    list.sort((a, b) => {
      if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
      const order = { active: 0, pending: 1, suspended: 2 };
      if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
      return a.displayName.localeCompare(b.displayName);
    });
    onUpdate(list);
  };

  const accessQuery = query(collection(firestoreDb, USER_ACCESS_COL), limit(500));
  const unsubAccess = onSnapshot(
    accessQuery,
    (snap) => {
      accessMap.clear();
      for (const docSnap of snap.docs) {
        const d = docSnap.data() as Record<string, unknown>;
        const uid = String(d.uid || docSnap.id);
        const email = String(d.email || '');
        const isBoot = isAdminEmail(email);
        accessMap.set(uid, {
          uid,
          email,
          displayName: String(d.displayName || 'Coach'),
          role: isBoot || d.role === 'admin' ? 'admin' : 'coach',
          status: isBoot
            ? 'active'
            : d.status === 'active' || d.status === 'suspended'
            ? d.status
            : 'pending',
          activationKey: typeof d.activationKey === 'string' ? d.activationKey : null,
          activatedAtIso: tsToIso(d.activatedAt),
          createdAtIso: tsToIso(d.createdAt),
          updatedAtIso: tsToIso(d.updatedAt),
        });
      }
      accessLoaded = true;
      emitMerged();
    },
    (err) => {
      console.error('[HerbaRAJ subscribeAllUserAccess]', err);
      onError?.(err);
    }
  );

  const coachesQuery = query(collection(firestoreDb, COACHES_COL), limit(500));
  const unsubCoaches = onSnapshot(
    coachesQuery,
    (snap) => {
      coachMap.clear();
      for (const docSnap of snap.docs) {
        const d = docSnap.data() as Record<string, unknown>;
        const uid = String(d.ownerId || docSnap.id);
        coachMap.set(uid, {
          uid,
          email: String(d.email || ''),
          displayName: String(d.name || 'Coach'),
          businessName: String(d.businessName || ''),
          createdAtIso: tsToIso(d.createdAt),
          updatedAtIso: tsToIso(d.updatedAt),
        });
      }
      coachesLoaded = true;
      emitMerged();
    },
    (err) => {
      // Non-fatal fallback: still render /userAccess directory even if /coaches list isn't readable yet
      console.warn('[HerbaRAJ subscribeAllUserAccess coaches merge]', err);
      coachesLoaded = true;
      emitMerged();
    }
  );

  return () => {
    unsubAccess();
    unsubCoaches();
  };
}

/** Admin-only: create a new 6-character activation key. */
export async function createActivationKeyCloud(params: {
  code: string;
  role: UserRole;
  label: string;
  maxUses: number | null;
  adminUid: string;
}): Promise<void> {
  const code = normalizeActivationKey(params.code);
  if (!isValidKeyFormat(code)) {
    throw new Error('Activation key must be exactly 6 uppercase letters or digits.');
  }

  const ref = doc(firestoreDb, ACTIVATION_KEYS_COL, code);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    throw new Error(`Activation key "${code}" already exists.`);
  }

  const cleanMaxUses =
    params.maxUses !== null && Number.isFinite(params.maxUses) && params.maxUses >= 1
      ? Math.min(100000, Math.round(params.maxUses))
      : null;

  try {
    await setDoc(ref, {
      code,
      role: params.role === 'admin' ? 'admin' : 'coach',
      active: true,
      label: clampStr(params.label, 120),
      maxUses: cleanMaxUses,
      usedCount: 0,
      createdByUid: params.adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${ACTIVATION_KEYS_COL}/${code}`);
  }
}

/** Admin-only: toggle active status, label, role, or usage cap on an existing key. */
export async function updateActivationKeyCloud(
  code: string,
  patch: Partial<Pick<ActivationKeyRecord, 'active' | 'label' | 'maxUses' | 'role'>>
): Promise<void> {
  const cleanCode = normalizeActivationKey(code);
  const ref = doc(firestoreDb, ACTIVATION_KEYS_COL, cleanCode);
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.active !== undefined) payload.active = Boolean(patch.active);
  if (patch.label !== undefined) payload.label = clampStr(patch.label, 120);
  if (patch.role !== undefined) payload.role = patch.role === 'admin' ? 'admin' : 'coach';
  if (patch.maxUses !== undefined) {
    payload.maxUses =
      patch.maxUses !== null && Number.isFinite(patch.maxUses) && patch.maxUses >= 1
        ? Math.min(100000, Math.round(patch.maxUses))
        : null;
  }

  try {
    await updateDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${ACTIVATION_KEYS_COL}/${cleanCode}`);
  }
}

/** Admin-only: permanently delete an activation key. */
export async function deleteActivationKeyCloud(code: string): Promise<void> {
  const cleanCode = normalizeActivationKey(code);
  const ref = doc(firestoreDb, ACTIVATION_KEYS_COL, cleanCode);
  try {
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${ACTIVATION_KEYS_COL}/${cleanCode}`);
  }
}

/**
 * Admin-only: enable/disable access or change role for any registered or legacy user.
 * Automatically creates /userAccess/{uid} for pre-existing legacy coaches when needed,
 * and grants direct admin approval when enabling pending users.
 */
export async function updateUserAccessAdminCloud(
  targetUser: UserAccessRecord,
  patch: Partial<Pick<UserAccessRecord, 'role' | 'status'>>
): Promise<void> {
  const targetUid = targetUser.uid;
  const ref = doc(firestoreDb, USER_ACCESS_COL, targetUid);

  let snap;
  try {
    snap = await getDocFromServer(ref);
  } catch {
    snap = await getDoc(ref);
  }

  try {
    if (!snap.exists()) {
      const nextRole: UserRole =
        patch.role !== undefined ? (patch.role === 'admin' ? 'admin' : 'coach') : targetUser.role;
      const nextStatus: 'active' | 'suspended' =
        patch.status === 'suspended' ? 'suspended' : 'active';
      const cleanEmail = clampStr(targetUser.email, 200);
      const cleanName = clampStr(
        targetUser.displayName || cleanEmail.split('@')[0] || 'Coach',
        120
      );

      await setDoc(ref, {
        uid: targetUid,
        email: cleanEmail,
        displayName: cleanName,
        role: nextRole,
        status: nextStatus,
        activationKey: nextStatus === 'active' ? 'LEGACY' : 'ADMIN',
        activatedAt: nextStatus === 'active' ? serverTimestamp() : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const existingData = snap.data() as Record<string, unknown>;
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.role !== undefined) {
      payload.role = patch.role === 'admin' ? 'admin' : 'coach';
    }
    if (patch.status !== undefined) {
      payload.status = patch.status;
      // When enabling a pending/unkeyed user directly from Admin panel, mark activated by ADMIN
      if (patch.status === 'active' && !existingData.activationKey) {
        payload.activationKey = 'ADMIN';
        payload.activatedAt = serverTimestamp();
      }
    }

    await updateDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${USER_ACCESS_COL}/${targetUid}`);
  }
}
