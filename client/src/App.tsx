import { useEffect } from 'react';
import { UpdateToastBanner } from './components/common/UpdateToastBanner';
import { AuthProvider } from './contexts/AuthContext';
import { I18nProvider } from './i18n/I18nContext';
import { Dashboard } from './pages/Dashboard';
import { installClientErrorTelemetry } from './utils/clientTelemetry';

function App() {
  useEffect(() => {
    return installClientErrorTelemetry();
  }, []);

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
