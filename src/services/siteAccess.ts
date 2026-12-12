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

export const DEFAULT_404_MESSAGE =
  "The page you're looking for doesn't exist or is temporarily unavailable.";

const SITE_ACCESS_COLLECTION = 'appConfig';
const SITE_ACCESS_DOC_ID = 'siteAccess';
const SITE_ACCESS_PATH = `${SITE_ACCESS_COLLECTION}/${SITE_ACCESS_DOC_ID}`;

export interface SiteAccessState {
  isLive: boolean;
  message: string;
  updatedAtIso: string | null;
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL;
}

function normalize404Message(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_404_MESSAGE;
  const trimmed = raw.trim().slice(0, 300);
  return trimmed || DEFAULT_404_MESSAGE;
}

/**
 * Subscribe in real time to the global Live vs 404 availability flag and custom 404 screen message.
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
        onUpdate({ isLive: true, message: DEFAULT_404_MESSAGE, updatedAtIso: null });
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const isLive = data.isLive !== false;
      const message = normalize404Message(data.message);
      const rawUpdated = data.updatedAt;
      const updatedAtIso =
        rawUpdated instanceof Timestamp
          ? rawUpdated.toDate().toISOString()
          : typeof rawUpdated === 'string'
          ? rawUpdated
          : null;
      onUpdate({ isLive, message, updatedAtIso });
    },
    (err) => {
      console.error('[HerbaRAJ siteAccess subscription]', err);
      onError?.(err);
      // Do not deadlock loading state if offline; Firestore rules still enforce server-side access.
      onUpdate({ isLive: true, message: DEFAULT_404_MESSAGE, updatedAtIso: null });
    }
  );
}

/**
 * Admin-only mutation to switch HerbaRAJ between Normal Mode (Live for all users)
 * and 404 Mode (Admin only), preserving the configured 404 screen message.
 * Enforced server-side by Firestore security rules.
 */
export async function setSiteAccessLiveCloud(
  isLive: boolean,
  adminUid: string,
  message?: string
): Promise<void> {
  const ref = doc(firestoreDb, SITE_ACCESS_COLLECTION, SITE_ACCESS_DOC_ID);
  const cleanMessage = normalize404Message(message);
  try {
    await setDoc(ref, {
      isLive: Boolean(isLive),
      message: cleanMessage,
      updatedByUid: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, SITE_ACCESS_PATH);
  }
}

/**
 * Admin-only mutation to save the custom 404 screen message without changing Live/404 status.
 * Updates all signed-in users immediately in real time.
 */
export async function saveSiteAccessMessageCloud(
  message: string,
  currentIsLive: boolean,
  adminUid: string
): Promise<string> {
  const ref = doc(firestoreDb, SITE_ACCESS_COLLECTION, SITE_ACCESS_DOC_ID);
  const cleanMessage = normalize404Message(message);
  try {
    await setDoc(ref, {
      isLive: Boolean(currentIsLive),
      message: cleanMessage,
      updatedByUid: adminUid,
      updatedAt: serverTimestamp(),
    });
    return cleanMessage;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, SITE_ACCESS_PATH);
    return cleanMessage;
  }
}
