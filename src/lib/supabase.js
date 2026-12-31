import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// A failed magic-link redirect comes back with the reason in the URL hash. Read it before
// supabase-js consumes the hash, then tidy the address bar.
function takeAuthRedirectError() {
  if (typeof window === 'undefined' || !window.location.hash) return '';
  const params = new URLSearchParams(window.location.hash.slice(1));
  const description = params.get('error_description') ?? params.get('error');
  if (!description) return '';
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  return description;
}

export const authRedirectError = takeAuthRedirectError();

// The publishable key is public by design; RLS on the server is what protects each user's rows.
export const isCloudConfigured = Boolean(url && key);

export const supabase = isCloudConfigured
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
