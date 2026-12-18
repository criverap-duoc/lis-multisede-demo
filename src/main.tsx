import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'primereact/resources/themes/lara-light-cyan/theme.css';
import 'primereact/resources/primereact.min.css';
import 'primeicons/primeicons.css';
import './index.css';
import { enableFakeApiFallback } from './api/client';
import App from './App';

async function enableMocking(): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    enableFakeApiFallback();
    return;
  }

  try {
    const { worker } = await import('./mocks/browser');
    await worker.start({
      onUnhandledRequest: 'bypass',
      serviceWorker: {
        url: '/mockServiceWorker.js',
      },
    });
  } catch (error) {
    console.warn('[LIS Demo] MSW no pudo iniciarse; activando respaldo fakeApi.ts:', error);
    enableFakeApiFallback();
  }
}

void enableMocking().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
