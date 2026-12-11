import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import { warmWorker } from './dsp/client';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    // fetch the analysis worker once the service worker controls the page, so it is cached for offline use
    navigator.serviceWorker.ready.then(() => warmWorker()).catch(() => undefined);
  });
}
