import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types'; // Assuming you generate types or use existing ones

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('❌ Supabase Initialization Error: Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in environment variables.');
  throw new Error('Supabase configuration is incomplete. Check your .env file.');
}

// Safety check to ensure we aren't using the management API URL by mistake
if (supabaseUrl.includes('api.supabase.com')) {
  console.warn('⚠️ Warning: Your VITE_SUPABASE_URL seems to point to the Management API (api.supabase.com) instead of your project-specific URL (<project-id>.supabase.co).');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);