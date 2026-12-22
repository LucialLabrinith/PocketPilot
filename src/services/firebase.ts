import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  collection,
  setDoc,
  getDocs,
  getDoc,
  deleteDoc,
  updateDoc,
  Firestore
} from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import type { BankReference } from '../types';

import firebaseConfig from '../../firebase-applet-config.json';

let appInstance: any = null;
let firestoreInstance: Firestore | null = null;
let authInstance: any = null;

try {
  if (firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId) {
    appInstance = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    try {
      firestoreInstance = getFirestore(appInstance);
    } catch (fsErr) {
      console.warn('[FIREBASE INIT] Firestore init notice:', fsErr);
    }
    try {
      authInstance = getAuth(appInstance);
    } catch (authErr) {
      console.warn('[FIREBASE INIT] Auth init notice:', authErr);
    }
  }
} catch (err) {
  console.warn('[FIREBASE INIT] Firebase initialization notice:', err);
}

export const db = firestoreInstance;
export const auth = authInstance;

// Standard Error Handling conforming to Firebase Integration Architecture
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

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid || null,
      email: auth?.currentUser?.email || null,
      emailVerified: auth?.currentUser?.emailVerified || null,
      isAnonymous: auth?.currentUser?.isAnonymous || null,
      tenantId: auth?.currentUser?.tenantId || null,
      providerInfo: auth?.currentUser?.providerData?.map((provider: any) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.warn('[FIRESTORE OPERATION NOTICE]:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Memory / Local Storage Fallback Cache to ensure non-blocking UX across offline or restricted iframe contexts
const LOCAL_STORAGE_KEY_PREFIX = 'pocketpilot_bank_refs_';

function getLocalFallbackReferences(userId: string): BankReference[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_STORAGE_KEY_PREFIX}${userId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function setLocalFallbackReferences(userId: string, refs: BankReference[]): void {
  try {
    localStorage.setItem(`${LOCAL_STORAGE_KEY_PREFIX}${userId}`, JSON.stringify(refs));
  } catch {}
}

/**
 * Save an encrypted bank reference to Firestore under:
 * /users/{userId}/bank_references/{referenceId}
 */
export async function saveBankReferenceToFirestore(userId: string, refData: BankReference): Promise<void> {
  const path = `users/${userId}/bank_references/${refData.id}`;
  
  // Always update local cache
  const localList = getLocalFallbackReferences(userId).filter(r => r.id !== refData.id);
  localList.unshift(refData);
  setLocalFallbackReferences(userId, localList);

  if (!db) {
    console.info(`[FIRESTORE BRIDGE] Saved to local vault for user ${userId}. Cloud sync standby.`);
    return;
  }

  try {
    const docRef = doc(db, 'users', userId, 'bank_references', refData.id);
    await setDoc(docRef, {
      ...refData,
      cloud_synced_at: new Date().toISOString(),
    }, { merge: true });
    console.info(`[FIRESTORE BRIDGE] Encrypted bank reference ${refData.id} successfully written to Firestore.`);
  } catch (err: any) {
    console.warn(`[FIRESTORE BRIDGE] Cloud write note:`, err.message);
    // Do not throw if local fallback already cached it, but log standardized error
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch {}
  }
}

/**
 * Fetch all encrypted bank references for a user from Firestore
 */
export async function getBankReferencesFromFirestore(userId: string): Promise<BankReference[]> {
  const path = `users/${userId}/bank_references`;
  const localList = getLocalFallbackReferences(userId);

  if (!db) {
    return localList;
  }

  try {
    const colRef = collection(db, 'users', userId, 'bank_references');
    const snapshot = await getDocs(colRef);
    if (!snapshot.empty) {
      const remoteList: BankReference[] = [];
      snapshot.forEach(docSnap => {
        remoteList.push(docSnap.data() as BankReference);
      });
      // Merge with local list for complete continuity
      const mergedMap = new Map<string, BankReference>();
      localList.forEach(item => mergedMap.set(item.id, item));
      remoteList.forEach(item => mergedMap.set(item.id, item));
      const merged = Array.from(mergedMap.values());
      setLocalFallbackReferences(userId, merged);
      return merged;
    }
    return localList;
  } catch (err: any) {
    console.warn(`[FIRESTORE BRIDGE] Cloud read note:`, err.message);
    return localList;
  }
}

/**
 * Delete an encrypted bank reference from Firestore
 */
export async function deleteBankReferenceFromFirestore(userId: string, refId: string): Promise<void> {
  const path = `users/${userId}/bank_references/${refId}`;
  
  // Remove from local cache
  const localList = getLocalFallbackReferences(userId).filter(r => r.id !== refId);
  setLocalFallbackReferences(userId, localList);

  if (!db) return;

  try {
    const docRef = doc(db, 'users', userId, 'bank_references', refId);
    await deleteDoc(docRef);
    console.info(`[FIRESTORE BRIDGE] Encrypted reference ${refId} removed from Firestore.`);
  } catch (err: any) {
    console.warn(`[FIRESTORE BRIDGE] Cloud delete note:`, err.message);
  }
}
