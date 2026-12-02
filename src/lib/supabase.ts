import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';

export const AVATAR_BUCKET = 'avatars';

export function isSupabaseConfigured(): boolean {
  return (
    Boolean(supabaseUrl) &&
    Boolean(supabaseAnonKey) &&
    supabaseUrl !== 'your_supabase_url' &&
    supabaseAnonKey !== 'your_supabase_anon_key'
  );
}

let clientInstance: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (clientInstance) {
    return clientInstance;
  }

  // Fallback placeholder prevents build-time crashes during Next.js static analysis
  const url = isSupabaseConfigured()
    ? supabaseUrl
    : 'https://placeholder.supabase.co';
  const key = isSupabaseConfigured()
    ? supabaseAnonKey
    : 'placeholder-anon-key';

  clientInstance = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return clientInstance;
}
