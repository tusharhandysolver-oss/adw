import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error(
    "❌ Supabase credentials missing! Check your .env file and restart the dev server.\n" +
    "Expected: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY"
  );
}

// If the URL is missing, we use a nullish value to ensure the app handles the error 
// gracefully rather than attempting to fetch from a non-existent placeholder domain.
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co', 
  supabaseAnonKey || 'placeholder-key'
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
