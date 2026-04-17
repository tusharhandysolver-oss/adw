import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Supabase Initialization Error: Missing VITE_SUPABASE_URL or key in environment variables.');
  throw new Error('Supabase configuration is incomplete. Check your .env file.');
}

console.log('🚀 Supabase Client Initialized with:', supabaseUrl);

export const supabase = createClient(supabaseUrl, supabaseKey);
