import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signOut,
  updatePassword,
  verifyBeforeUpdateEmail,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'rrrinas44@gmail.com';

const app = getApps().some((a) => a.name === '[DEFAULT]')
  ? getApp()
  : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function parseFriendlyError(error: unknown): string {
  if (!(error instanceof Error)) return 'An unexpected error occurred. Please try again.';
  const raw = error.message || '';

  // Auth errors
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
    return 'Invalid email or password. Please verify your credentials and try again.';
  }
  if (raw.includes('auth/invalid-email')) {
    return 'Please enter a valid corporate email address.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Too many failed attempts. Please wait a moment and try again or reset your password.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in Firebase Console. Sign in with Google, or enable Email/Password under Authentication → Sign-in method.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email address already exists.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password is too weak. Please use at least 8 characters including letters and numbers.';
  }
  if (raw.includes('auth/requires-recent-login')) {
    return 'For security, please re-enter your current password or sign out and sign back in before retrying.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in window was closed before finishing.';
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Network connection error. Please check your internet connection and retry.';
  }
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'You do not have permission to perform this action.';
  }
  if (raw.includes('Quota exceeded')) {
    return 'Daily database quota has been reached. Please try again after midnight Pacific.';
  }
  // Unwrap structured JSON errors from handleFirestoreError
  if (raw.startsWith('{') && raw.includes('"operationType"')) {
    try {
      const parsed = JSON.parse(raw) as FirestoreErrorInfo;
      if (parsed.error.includes('permission-denied') || parsed.error.includes('Missing or insufficient permissions')) {
        return 'Access denied by database security rules.';
      }
      return parsed.error;
    } catch {
      return 'Database operation failed. Please try again.';
    }
  }
  return raw || 'Operation failed. Please try again.';
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<{ ok: boolean; offline: boolean }> {
  if (connectionTested) return { ok: true, offline: false };
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true, offline: false };
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return { ok: false, offline: true };
    }
    return { ok: true, offline: false };
  }
}

export interface ProvisionResult {
  uid: string;
  resetEmailSent: boolean;
  error?: string;
}

/**
 * Generates a cryptographically random temporary password so no static secret is ever used.
 * The employee receives a password-reset email to set their own private password.
 */
function generateEphemeralPassword(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('') + 'A1!';
}

/**
 * Attempts to provision a Firebase Auth user using an isolated secondary app instance
 * so the currently signed-in Admin session is never interrupted or logged out.
 * Note: Requires Email/Password provider enabled in Firebase Console.
 */
export async function provisionEmployeeAuthAccount(email: string): Promise<ProvisionResult> {
  const secondaryName = 'oms-employee-provisioner';
  const secondaryApp = getApps().some((a) => a.name === secondaryName)
    ? getApp(secondaryName)
    : initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);

  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      email.trim().toLowerCase(),
      generateEphemeralPassword()
    );
    let resetEmailSent = false;
    try {
      await sendPasswordResetEmail(secondaryAuth, email.trim().toLowerCase());
      resetEmailSent = true;
    } catch {
      resetEmailSent = false;
    }
    await signOut(secondaryAuth);
    return { uid: cred.user.uid, resetEmailSent };
  } catch (error) {
    try {
      await signOut(secondaryAuth);
    } catch {
      // ignore cleanup failure
    }
    return {
      uid: '',
      resetEmailSent: false,
      error: parseFriendlyError(error),
    };
  }
}

/**
 * Attempts to provision a Firebase Auth user using an isolated secondary app instance
 * so the currently signed-in Super Admin session is never interrupted.
 * Note: Requires Email/Password provider enabled in Firebase Console.
 */
export async function provisionAdminAuthAccount(email: string): Promise<ProvisionResult> {
  const secondaryName = 'oms-admin-provisioner';
  const secondaryApp = getApps().some((a) => a.name === secondaryName)
    ? getApp(secondaryName)
    : initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);
  const normalizedEmail = email.trim().toLowerCase();

  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      normalizedEmail,
      generateEphemeralPassword()
    );
    let resetEmailSent = false;
    try {
      await sendPasswordResetEmail(secondaryAuth, normalizedEmail);
      resetEmailSent = true;
    } catch {
      resetEmailSent = false;
    }
    await signOut(secondaryAuth);
    return { uid: cred.user.uid, resetEmailSent };
  } catch (error) {
    try {
      await signOut(secondaryAuth);
    } catch {
      // ignore cleanup failure
    }
    return {
      uid: '',
      resetEmailSent: false,
      error: parseFriendlyError(error),
    };
  }
}

export function getCurrentAuthProviders(): string[] {
  return auth.currentUser?.providerData?.map((p) => p.providerId) ?? [];
}

export async function sendOwnPasswordReset(email?: string): Promise<void> {
  const target = (email ?? auth.currentUser?.email ?? '').trim().toLowerCase();
  if (!target) {
    throw new Error('No email address is associated with this account.');
  }
  await sendPasswordResetEmail(auth, target);
}

export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('No authenticated email account found.');
  }
  const providers = user.providerData.map((p) => p.providerId);
  if (!providers.includes('password')) {
    throw new Error(
      'Your account currently uses Google Sign-In. Use "Send Password Reset Email" to set a password, or manage your password in your Google Account.'
    );
  }
  if (!currentPassword) {
    throw new Error('Please enter your current password.');
  }
  if (newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters long.');
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

export async function changeOwnEmail(
  currentPassword: string,
  newEmail: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('No authenticated email account found.');
  }
  const trimmed = newEmail.trim().toLowerCase();
  if (!trimmed || !trimmed.includes('@')) {
    throw new Error('Please enter a valid new email address.');
  }
  if (trimmed === user.email.toLowerCase()) {
    throw new Error('The new email address must be different from your current email.');
  }
  const providers = user.providerData.map((p) => p.providerId);
  if (providers.includes('password')) {
    if (!currentPassword) {
      throw new Error('Please enter your current password to confirm your email change.');
    }
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
  } else if (providers.includes('google.com')) {
    await reauthenticateWithPopup(user, googleProvider);
  }
  await verifyBeforeUpdateEmail(user, trimmed);
}

export { firebaseConfig };
