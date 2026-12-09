import './styles.css';
import './styles/acrylic.css';
import { UpdatePrompt } from './components/UpdatePrompt';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { localStore, requestPersistentStorage } from './services/localStore';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Failed to find the root element');

const root = ReactDOM.createRoot(rootElement);
const StorageFailure = ({ message }: { message: string }) => (
  <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
    <div style={{ maxWidth: 420 }}>
      <h1 style={{ fontSize: 20, marginBottom: 8 }}>Não foi possível abrir seus dados locais</h1>
      <p style={{ opacity: .75, marginBottom: 16 }}>{message} Seus dados não foram apagados.</p>
      <button onClick={() => location.reload()} style={{ padding: '10px 18px', borderRadius: 10, border: 0, background: '#2563eb', color: '#fff', fontWeight: 600 }}>Recarregar</button>
    </div>
  </div>
);

// Study data loads from IndexedDB (migrating localStorage once) before the first render.
localStore.init().then(
  () => {
    void requestPersistentStorage();
    root.render(
      <React.StrictMode>
        <App />
        <UpdatePrompt />
        <Analytics />
        <SpeedInsights />
      </React.StrictMode>
    );
  },
  error => root.render(<StorageFailure message={error instanceof Error ? error.message : 'Erro desconhecido.'} />),
);
