import { useEffect, useState } from 'react';
import { CopyOtpCard } from './components/auth/CopyOtpCard';
import { UpdateToastBanner } from './components/common/UpdateToastBanner';
import { QuickCaptureModal } from './components/dashboard/QuickCaptureModal';
import { AuthProvider } from './contexts/AuthContext';
import { I18nProvider } from './i18n/I18nContext';
import { Dashboard } from './pages/Dashboard';
import { installClientErrorTelemetry } from './utils/clientTelemetry';
import { DEFAULT_USER_SETTING } from './utils/professionPrompts';

function isQuickCaptureStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('view') === 'quick-capture';
}

function readInitialCopyOtpCode(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const action = params.get('action');
  const rawCode = params.get('code') || '';
  if (action === 'copy-otp' && /^\d{6}$/.test(rawCode)) {
    params.delete('code');
    const nextSearch = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`);
    return rawCode;
  }
  if (action === 'verify-otp' && /^\d{6}$/.test(rawCode)) {
    const email = (params.get('email') || '').trim().toLowerCase();
    const purpose = params.get('type') === 'reset' ? 'reset' : 'register';
    try {
      window.sessionStorage.setItem('pp_prefill_otp_v1', JSON.stringify({ purpose, email, code: rawCode }));
    } catch { /* ignore storage restrictions */ }
    params.delete('action');
    params.delete('type');
    params.delete('email');
    params.delete('code');
    const nextSearch = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`);
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('pp:open-auth-modal'));
    }, 120);
  }
  return null;
}

function App() {
  const [copyOtpCode] = useState<string | null>(() => readInitialCopyOtpCode());

  useEffect(() => {
    return installClientErrorTelemetry();
  }, []);

  if (copyOtpCode) {
    return (
      <I18nProvider>
        <CopyOtpCard code={copyOtpCode} />
      </I18nProvider>
    );
  }

  if (isQuickCaptureStandalone()) {
    return (
      <I18nProvider>
        <AuthProvider>
          <QuickCaptureModal
            open
            standalone
            settings={DEFAULT_USER_SETTING}
            onClose={() => {}}
          />
        </AuthProvider>
      </I18nProvider>
    );
  }

  return (
    <I18nProvider>
      <AuthProvider>
        <div className="min-h-dvh w-full max-w-full overflow-x-clip">
          <Dashboard />
          <UpdateToastBanner />
        </div>
      </AuthProvider>
    </I18nProvider>
  );
}

export default App;
