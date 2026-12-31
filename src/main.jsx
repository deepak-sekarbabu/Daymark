import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource-variable/bricolage-grotesque';
import './index.css';
import App from './App';
import { AppProvider } from './state/AppContext';
import { SyncProvider } from './state/SyncContext';

registerSW({ immediate: true });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppProvider>
      <SyncProvider>
        <App />
      </SyncProvider>
    </AppProvider>
  </StrictMode>,
);
