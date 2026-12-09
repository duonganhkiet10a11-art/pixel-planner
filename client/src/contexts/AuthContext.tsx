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
import { identifyAnalyticsUser, resetAnalyticsUser } from '../utils/analytics';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAuthInitializing: boolean;
  isConfigured: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Email hoặc mật khẩu chưa chính xác.',
  'auth/wrong-password': 'Mật khẩu không đúng. Vui lòng thử lại.',
  'auth/user-not-found': 'Không tìm thấy tài khoản với email này.',
  'auth/email-already-in-use': 'Email này đã được đăng ký trước đó.',
  'auth/weak-password': 'Mật khẩu quá yếu (tối thiểu 6 ký tự).',
  'auth/invalid-email': 'Định dạng email không hợp lệ.',
  'auth/too-many-requests': 'Thử lại quá nhiều lần. Vui lòng đợi ít phút.',
  'auth/popup-closed-by-user': 'Bạn đã đóng cửa sổ đăng nhập Google.',
  'auth/popup-blocked': 'Trình duyệt đang chặn cửa sổ bật lên (popup).',
  'auth/operation-not-allowed':
    'Phương thức đăng nhập này chưa được bật trong Firebase Console.',
  'auth/network-request-failed': 'Lỗi kết nối mạng. Vui lòng kiểm tra Internet.',
};

export function mapFirebaseAuthError(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = String((err as { code?: unknown }).code ?? '');
    if (ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Đã xảy ra lỗi xác thực. Vui lòng thử lại.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthInitializing, setIsAuthInitializing] = useState<boolean>(isFirebaseConfigured);

  useEffect(() => {
    if (!auth) {
      setIsAuthInitializing(false);
      return;
    }
    let settled = false;
    const safetyTimer = window.setTimeout(() => {
      if (!settled) setIsAuthInitializing(false);
    }, 4000);
    void setPersistence(auth, browserLocalPersistence).catch(() => {});
    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        settled = true;
        window.clearTimeout(safetyTimer);
        setUser(nextUser);
        setIsAuthInitializing(false);
        if (nextUser) {
          identifyAnalyticsUser(nextUser.uid, { email: nextUser.email, displayName: nextUser.displayName });
        } else {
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

  const signInWithGoogle = useCallback(async () => {
    const instance = requireAuth();
    if (!googleProvider) {
      throw new Error('GoogleAuthProvider chưa sẵn sàng.');
    }
    await setPersistence(instance, browserLocalPersistence);
    await signInWithPopup(instance, googleProvider);
  }, [requireAuth]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const instance = requireAuth();
      await setPersistence(instance, browserLocalPersistence);
      await signInWithEmailAndPassword(instance, email.trim(), password);
    },
    [requireAuth]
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
    if (!auth) return;
    await signOut(auth);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading: isAuthInitializing,
      isAuthInitializing,
      isConfigured: isFirebaseConfigured,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      resetPassword,
      logout,
    }),
    [
      user,
      isAuthInitializing,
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
