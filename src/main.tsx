import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/tokens.css';
import '@/styles/reset.css';
import '@/styles/layout.css';
import { App } from '@/app/App';
import { syncAndroidStandaloneDataset } from '@/app/platform/androidSafeArea';
import { initPwaInstallListener } from '@/hooks/usePwaInstall';

syncAndroidStandaloneDataset();
initPwaInstallListener();

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Elemento #root não encontrado no DOM.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
