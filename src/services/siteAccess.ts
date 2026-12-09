import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { firestoreDb, handleFirestoreError, OperationType } from '../firebase';

/** Designated admin account with global Live / 404 control privileges. */
export const ADMIN_EMAIL = 'test@test.com';

const SITE_ACCESS_COLLECTION = 'appConfig';
const SITE_ACCESS_DOC_ID = 'siteAccess';
const SITE_ACCESS_PATH = `${SITE_ACCESS_COLLECTION}/${SITE_ACCESS_DOC_ID}`;

export interface SiteAccessState {
  isLive: boolean;
  updatedAtIso: string | null;
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL;
}

/**
 * Subscribe in real time to the global Live vs 404 availability flag.
 * Defaults to Live (`true`) if the singleton config document has not been created yet.
 */
export function subscribeSiteAccess(
  onUpdate: (state: SiteAccessState) => void,
  onError?: (err: unknown) => void
): () => void {
  const ref = doc(firestoreDb, SITE_ACCESS_COLLECTION, SITE_ACCESS_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate({ isLive: true, updatedAtIso: null });
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const isLive = data.isLive !== false;
      const rawUpdated = data.updatedAt;
      const updatedAtIso =
        rawUpdated instanceof Timestamp
          ? rawUpdated.toDate().toISOString()
          : typeof rawUpdated === 'string'
          ? rawUpdated
          : null;
      onUpdate({ isLive, updatedAtIso });
    },
    (err) => {
      console.error('[HerbaRAJ siteAccess subscription]', err);
      onError?.(err);
      // Do not deadlock loading state if offline; Firestore rules still enforce server-side access.
      onUpdate({ isLive: true, updatedAtIso: null });
    }
  );
}

/**
 * Admin-only mutation to switch HerbaRAJ between Live (all users) and 404 (admin only).
 * Enforced server-side by Firestore security rules.
 */
export async function setSiteAccessLiveCloud(isLive: boolean, adminUid: string): Promise<void> {
  const ref = doc(firestoreDb, SITE_ACCESS_COLLECTION, SITE_ACCESS_DOC_ID);
  try {
    await setDoc(ref, {
      isLive: Boolean(isLive),
      updatedByUid: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, SITE_ACCESS_PATH);
  }
}
