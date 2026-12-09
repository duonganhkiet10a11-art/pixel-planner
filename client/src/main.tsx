import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { initAnalytics } from './utils/analytics';
import { initNativeBridge } from './utils/nativeBridge';
import { registerServiceWorker } from './utils/pushManager';
import { soundManager } from './utils/soundManager';
import { runStorageAndCacheMigration } from './utils/storageMigration';
import { applyThemeToDocument, readStoredTheme } from './styles/themes';

applyThemeToDocument(readStoredTheme(), false);
initAnalytics();
runStorageAndCacheMigration();
void initNativeBridge();
void registerServiceWorker();
window.addEventListener('vite:preloadError', () => {
  window.location.reload();
});
void soundManager.initFromSettings();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
