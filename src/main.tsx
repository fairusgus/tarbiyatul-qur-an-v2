import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { isSupabaseConfigured } from './lib/supabase.ts';

const rootEl = document.getElementById('root');
console.log('ENV CHECK:', {
  url: import.meta.env.VITE_SUPABASE_URL,
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY ? 'HIDDEN' : 'MISSING',
  isConfigured: isSupabaseConfigured
});

if (!isSupabaseConfigured) {
  console.error('Supabase configuration missing or invalid. Check Cloudflare Pages environment variables.');
}

if (rootEl) {
  createRoot(rootEl).render(<App />);
} else {
  console.error('Root element not found!');
}
