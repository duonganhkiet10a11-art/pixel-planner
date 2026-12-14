import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../config/firebase';
import { getActiveTranslations } from '../i18n/I18nContext';
import { apiFetch } from '../lib/api';
import { reconnectAuthenticatedSocket } from '../lib/socket';
import { readApiError } from '../lib/apiErrors';
import { identifyAnalyticsUser, resetAnalyticsUser } from '../utils/analytics';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAuthInitializing: boolean;
  isConfigured: boolean;
  isAdmin: boolean;
  adminChecking: boolean;
  twoFactorPending: boolean;
  verifyLoginTwoFactor: (code: string) => Promise<void>;
  refreshAuthMe: (targetUser?: User | null) => Promise<boolean>;
  signInWithGoogle: (rememberMe?: boolean) => Promise<void>;
  signInWithEmail: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  signUpWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function mapFirebaseAuthError(err: unknown): string {
  const dict = getActiveTranslations().auth.firebaseErrors;
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = String((err as { code?: unknown }).code ?? '') as keyof typeof dict;
    if (dict[code]) return dict[code];
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return dict.default;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthInitializing, setIsAuthInitializing] = useState<boolean>(isFirebaseConfigured);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecking, setAdminChecking] = useState(false);
  const [twoFactorPending, setTwoFactorPending] = useState(false);
  const [sessionVer, setSessionVer] = useState<number>(1);

  const refreshAuthMe = useCallback(async (targetUser?: User | null): Promise<boolean> => {
    setAdminChecking(true);
    try {
      const current = targetUser ?? auth?.currentUser ?? null;
      const token = current ? await current.getIdToken().catch(() => null) : null;
      const res = await apiFetch('/api/auth/me', {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!res.ok) {
        setIsAdmin(false);
        return false;
      }
      const data = (await res.json().catch(() => ({}))) as { isAdmin?: boolean };
      const verified = data.isAdmin === true;
      setIsAdmin(verified);
      return verified;
    } catch {
      setIsAdmin(false);
      return false;
    } finally {
      setAdminChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setIsAuthInitializing(false);
      return;
    }
    let settled = false;
    const safetyTimer = window.setTimeout(() => {
      if (!settled) setIsAuthInitializing(false);
    }, 4000);
    let shouldPersist = true;
    try { shouldPersist = window.localStorage.getItem('pp_remember_me_v1') !== '0'; } catch { /* default true */ }
    void setPersistence(auth, shouldPersist ? browserLocalPersistence : browserSessionPersistence).catch(() => {});
    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        settled = true;
        window.clearTimeout(safetyTimer);
        setUser(nextUser);
        setIsAuthInitializing(false);
        reconnectAuthenticatedSocket();
        if (nextUser) {
          identifyAnalyticsUser(nextUser.uid, { email: nextUser.email, displayName: nextUser.displayName });
          void refreshAuthMe(nextUser);
          void apiFetch('/api/account/status')
            .then((r) => (r.ok ? r.json() : null))
            .then((st: { twoFactorEnabled?: boolean; sessionVersion?: number } | null) => {
              if (!st) return;
              const ver = st.sessionVersion || 1;
              setSessionVer(ver);
              const verifiedKey = `pp_2fa_ok_${nextUser.uid}_v${ver}`;
              const alreadyOk = window.sessionStorage.getItem(verifiedKey) === '1';
              setTwoFactorPending(Boolean(st.twoFactorEnabled && !alreadyOk));
            })
            .catch(() => {});
        } else {
          setIsAdmin(false);
          setAdminChecking(false);
          setTwoFactorPending(false);
          resetAnalyticsUser();
        }
      },
      () => {
        settled = true;
        window.clearTimeout(safetyTimer);
        setIsAuthInitializing(false);
      }
    );
    return () => {
      window.clearTimeout(safetyTimer);
      unsubscribe();
    };
  }, []);

  const requireAuth = useCallback(() => {
    if (!auth || !isFirebaseConfigured) {
      throw new Error('Firebase Auth chưa được cấu hình trong client/.env.');
    }
    return auth;
  }, []);

  const signInWithGoogle = useCallback(async (rememberMe = true) => {
    const instance = requireAuth();
    if (!googleProvider) {
      throw new Error('GoogleAuthProvider chưa sẵn sàng.');
    }
    await setPersistence(instance, rememberMe ? browserLocalPersistence : browserSessionPersistence);
    const cred = await signInWithPopup(instance, googleProvider);
    // Google OAuth is intrinsically verified — bypass Email OTP 100%
    if (cred.user?.providerData?.some((p) => p.providerId === 'google.com')) {
      setUser(cred.user);
      void refreshAuthMe(cred.user);
    }
  }, [refreshAuthMe, requireAuth]);

  const signInWithEmail = useCallback(
    async (email: string, password: string, rememberMe = true) => {
      const instance = requireAuth();
      await setPersistence(instance, rememberMe ? browserLocalPersistence : browserSessionPersistence);
      const cred = await signInWithEmailAndPassword(instance, email.trim(), password);
      if (cred.user) {
        setUser(cred.user);
        void refreshAuthMe(cred.user);
      }
    },
    [refreshAuthMe, requireAuth]
  );

  const signUpWithEmail = useCallback(
    async (fullName: string, email: string, password: string) => {
      const instance = requireAuth();
      await setPersistence(instance, browserLocalPersistence);
      const credential = await createUserWithEmailAndPassword(
        instance,
        email.trim(),
        password
      );
      const cleanName = fullName.trim();
      if (cleanName) {
        await updateProfile(credential.user, { displayName: cleanName });
        setUser({ ...credential.user, displayName: cleanName } as User);
      }
    },
    [requireAuth]
  );

  const resetPassword = useCallback(
    async (email: string) => {
      const instance = requireAuth();
      await sendPasswordResetEmail(instance, email.trim());
    },
    [requireAuth]
  );

  const logout = useCallback(async () => {
    setTwoFactorPending(false);
    setIsAdmin(false);
    if (!auth) return;
    await signOut(auth);
  }, []);

  const verifyLoginTwoFactor = useCallback(
    async (code: string) => {
      const res = await apiFetch('/api/account/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json().catch(() => ({}))) as { verified?: boolean; error?: string };
      if (!res.ok || !data.verified) {
        throw new Error(await readApiError(res, data.error || 'Mã xác thực 2FA không đúng.'));
      }
      if (user) {
        window.sessionStorage.setItem(`pp_2fa_ok_${user.uid}_v${sessionVer}`, '1');
      }
      setTwoFactorPending(false);
    },
    [sessionVer, user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading: isAuthInitializing,
      isAuthInitializing,
      isConfigured: isFirebaseConfigured,
      isAdmin,
      adminChecking,
      twoFactorPending,
      verifyLoginTwoFactor,
      refreshAuthMe,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      resetPassword,
      logout,
    }),
    [
      user,
      isAuthInitializing,
      isAdmin,
      adminChecking,
      twoFactorPending,
      verifyLoginTwoFactor,
      refreshAuthMe,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      resetPassword,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
