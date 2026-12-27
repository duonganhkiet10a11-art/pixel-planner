import { useEffect } from 'react';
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

function App() {
  useEffect(() => {
    return installClientErrorTelemetry();
  }, []);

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
