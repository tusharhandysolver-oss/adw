import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error(
    "❌ Supabase credentials missing! Check your .env file and restart the dev server.\n" +
    `Expected: VITE_SUPABASE_URL (Found: ${!!supabaseUrl}) and VITE_SUPABASE_ANON_KEY (Found: ${!!supabaseAnonKey})`
  );
}

console.log("🚀 Supabase Client Initialized with:", supabaseUrl);

// We use a fallback that clearly indicates a configuration error in the network tab
// while preventing the SDK from crashing the entire app initialization.
export const supabase = createClient(
  supabaseUrl || 'https://config-error-missing-url.supabase.co', 
  supabaseAnonKey || 'config-error-missing-key'
);

// compatibility exports to replace Firebase logic
export const auth = supabase.auth;

export const signOut = async (_auth?: any) => {
  await supabase.auth.signOut();
};

export const onAuthStateChanged = (authOrCallback: any, maybeCallback?: (user: any) => void) => {
  // Handle both onAuthStateChanged(callback) and onAuthStateChanged(auth, callback)
  const callback = typeof authOrCallback === 'function' ? authOrCallback : maybeCallback;
  
  if (!callback) return () => {};

  const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null);
  });
  
  // Return the unsubscribe function
  return () => subscription.unsubscribe();
};
