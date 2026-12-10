import { Navigate, Route, Routes } from 'react-router-dom';
import Home from './pages/Home';
import PlayerView from './pages/PlayerView';
import Screen from './pages/Screen';
import { isConfigured } from './lib/supabase';
import { Page } from './components/ui';

export default function App() {
  if (!isConfigured) {
    return (
      <Page>
        <div className="mx-auto max-w-md pt-16">
          <h1 className="text-3xl font-extrabold">🔥 Almost there</h1>
          <p className="mt-4 text-muted">
            Set <code className="text-ember">VITE_SUPABASE_URL</code> and{' '}
            <code className="text-ember">VITE_SUPABASE_ANON_KEY</code> (in <code>.env.local</code> locally, or in
            Vercel → Settings → Environment Variables) and reload.
          </p>
        </div>
      </Page>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/r/:code" element={<PlayerView />} />
      <Route path="/r/:code/screen" element={<Screen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
