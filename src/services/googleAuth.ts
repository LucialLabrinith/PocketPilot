import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut,
  User as FirebaseUser
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App with the provisioned Google Cloud/Firebase config
let app: any = null;
let authInstance: any = null;

try {
  const existingApps = getApps();
  const validApp = existingApps.find(a => a.options && a.options.apiKey && !a.options.apiKey.includes(':'));
  if (validApp) {
    app = validApp;
  } else if (existingApps.length === 0) {
    app = initializeApp(firebaseConfig);
  } else {
    // If an existing app was created without an API key, initialize a dedicated app for auth
    app = initializeApp(firebaseConfig, 'pocketpilot-google-auth');
  }
  authInstance = getAuth(app);
} catch (initErr) {
  console.warn('[GOOGLE AUTH INIT NOTICE]:', initErr);
}

export const auth = authInstance;

export const SCOPES = [
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/gmail.send',
];

let provider: GoogleAuthProvider | null = null;
try {
  provider = new GoogleAuthProvider();
  SCOPES.forEach(scope => provider?.addScope(scope));
  provider.setCustomParameters({
    prompt: 'select_account'
  });
} catch (e) {
  console.warn('[GOOGLE AUTH PROVIDER NOTICE]:', e);
}

// Flag to indicate if we are in the middle of a sign-in flow.
let isSigningIn = false;
// Cache the access token strictly in memory. Do NOT store in localStorage.
let cachedAccessToken: string | null = null;

// Initialize auth state listener
export const initAuth = (
  onAuthSuccess?: (user: FirebaseUser, token: string) => void,
  onAuthFailure?: () => void
) => {
  if (!auth) {
    if (onAuthFailure) onAuthFailure();
    return () => {};
  }
  return onAuthStateChanged(auth, async (user: FirebaseUser | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

/**
 * Sign in using Google Identity Services (GIS) OAuth 2.0 token client.
 * Connects directly to Google OAuth using the client_id with no Firebase dependency.
 */
const signInWithGoogleIdentityServices = async (): Promise<{
  user: any;
  accessToken: string;
  email: string;
  fullName: string;
  photoURL?: string;
}> => {
  const clientId = firebaseConfig?.oAuthClientId;
  if (!clientId) {
    throw new Error('Google OAuth Client ID is not configured.');
  }

  return new Promise((resolve, reject) => {
    if (!window.google?.accounts?.oauth2) {
      return reject(new Error('Google Identity Services library is still loading. Please try again.'));
    }

    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES.join(' '),
      prompt: 'select_account',
      callback: async (tokenResponse: any) => {
        if (tokenResponse.error) {
          return reject(new Error(tokenResponse.error_description || tokenResponse.error));
        }

        const accessToken = tokenResponse.access_token;
        if (!accessToken) {
          return reject(new Error('Failed to retrieve access token from Google.'));
        }

        try {
          // Fetch authenticated Google profile info
          const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${accessToken}` },
          });

          if (!userInfoRes.ok) {
            throw new Error('Failed to retrieve Google profile info.');
          }

          const userInfo = await userInfoRes.json();
          cachedAccessToken = accessToken;

          resolve({
            user: {
              uid: userInfo.sub,
              email: userInfo.email,
              displayName: userInfo.name,
              photoURL: userInfo.picture,
            },
            accessToken,
            email: userInfo.email || '',
            fullName: userInfo.name || userInfo.email?.split('@')[0] || 'User',
            photoURL: userInfo.picture,
          });
        } catch (fetchErr: any) {
          reject(fetchErr);
        }
      },
      error_callback: (err: any) => {
        reject(new Error(err?.message || 'Google OAuth prompt was closed.'));
      }
    });

    tokenClient.requestAccessToken();
  });
};

/**
 * Executes real Google Sign-In with Popup using Firebase Auth or Google Identity Services.
 * Connects directly to the user's authentic Google account with no fake bypass.
 */
export const googleSignIn = async (): Promise<{
  user: any;
  accessToken?: string;
  email: string;
  fullName: string;
  photoURL?: string;
}> => {
  try {
    isSigningIn = true;

    // Prefer Firebase Auth popup if auth & provider are initialized
    if (auth && provider) {
      try {
        const result = await signInWithPopup(auth, provider);
        const credential = GoogleAuthProvider.credentialFromResult(result);
        cachedAccessToken = credential?.accessToken || null;

        const email = result.user.email || '';
        const fullName = result.user.displayName || email.split('@')[0];
        const photoURL = result.user.photoURL || undefined;

        return {
          user: result.user,
          accessToken: cachedAccessToken || undefined,
          email,
          fullName,
          photoURL,
        };
      } catch (fbErr: any) {
        // If Firebase Auth throws invalid-api-key or service error, seamlessly fall back to Google Identity Services
        if (
          fbErr.code === 'auth/invalid-api-key' ||
          fbErr.code === 'auth/api-key-not-valid' ||
          fbErr.code === 'auth/configuration-not-found'
        ) {
          console.warn('[GOOGLE AUTH] Firebase Auth API key error. Falling back to Google Identity Services OAuth:', fbErr.message);
          return await signInWithGoogleIdentityServices();
        }

        // Standard user cancellations
        if (fbErr.code === 'auth/popup-closed-by-user') {
          throw new Error('Google sign-in popup was closed before completing authentication. Please try again.');
        } else if (fbErr.code === 'auth/cancelled-popup-request') {
          throw new Error('Another sign-in attempt was initiated. Please try again.');
        } else if (fbErr.code === 'auth/popup-blocked') {
          throw new Error('The Google sign-in popup was blocked by your browser. Please allow popups for this site.');
        }
        throw fbErr;
      }
    }

    // Direct Google Identity Services fallback
    return await signInWithGoogleIdentityServices();
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const setCachedAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};

export const logoutGoogle = async () => {
  try {
    await signOut(auth);
  } catch (err) {
    console.warn('[GOOGLE AUTH] Sign out error:', err);
  }
  cachedAccessToken = null;
};

/**
 * Send an email directly via the official Gmail API using the client's Bearer token
 */
export const sendEmailViaGmailApi = async (
  recipient: string,
  subject: string,
  htmlBody: string
): Promise<{ success: boolean; messageId?: string; error?: string }> => {
  const token = await getAccessToken();
  if (!token) {
    return { success: false, error: 'Gmail access token is not available. Please sign in with Google.' };
  }

  try {
    // Construct RFC 2822 email
    const emailLines = [
      `To: ${recipient}`,
      'Content-Type: text/html; charset=utf-8',
      'MIME-Version: 1.0',
      `Subject: =?utf-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`,
      '',
      htmlBody
    ];
    const emailRaw = emailLines.join('\r\n');
    const base64EncodedEmail = btoa(unescape(encodeURIComponent(emailRaw)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: base64EncodedEmail }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.error?.message || `Gmail API responded with status ${res.status}`);
    }

    const data = await res.json();
    return { success: true, messageId: data.id };
  } catch (err: any) {
    console.error('[GMAIL API] Failed to send email:', err);
    return { success: false, error: err.message };
  }
};

export { firebaseConfig };
