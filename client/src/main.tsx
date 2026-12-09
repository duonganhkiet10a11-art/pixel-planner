import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { initAnalytics } from './utils/analytics';
import { registerServiceWorker } from './utils/pushManager';
import { soundManager } from './utils/soundManager';
import { runStorageAndCacheMigration } from './utils/storageMigration';

initAnalytics();
runStorageAndCacheMigration();
void registerServiceWorker();
void soundManager.initFromSettings();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
