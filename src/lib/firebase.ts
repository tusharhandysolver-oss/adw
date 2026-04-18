import { supabase } from './supabase';

type TestAuthUser = {
  id?: string;
  email?: string;
  displayName?: string;
};

type TestAuthConfig = {
  currentUser?: TestAuthUser | null;
};

const globalScope = globalThis as typeof globalThis & {
  __ADW_TEST_AUTH__?: TestAuthConfig;
};

const getTestAuthConfig = () => globalScope.__ADW_TEST_AUTH__;

// compatibility exports to replace Firebase logic
export const auth = supabase.auth;

export const signOut = async (_auth?: any) => {
  const testAuth = getTestAuthConfig();
  if (testAuth) {
    testAuth.currentUser = null;
    return;
  }
  await supabase.auth.signOut();
};

export const onAuthStateChanged = (authOrCallback: any, maybeCallback?: (user: any) => void) => {
  // Handle both onAuthStateChanged(callback) and onAuthStateChanged(auth, callback)
  const callback = typeof authOrCallback === 'function' ? authOrCallback : maybeCallback;
  
  if (!callback) return () => {};
  const testAuth = getTestAuthConfig();
  if (testAuth) {
    callback(testAuth.currentUser ?? null);
    return () => {};
  }

  const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null);
  });
  
  // Return the unsubscribe function
  return () => subscription.unsubscribe();
};
