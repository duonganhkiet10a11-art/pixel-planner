import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { registerServiceWorker } from './utils/pushManager';
import { soundManager } from './utils/soundManager';
import { runStorageAndCacheMigration } from './utils/storageMigration';

runStorageAndCacheMigration();
void registerServiceWorker();
void soundManager.initFromSettings();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
