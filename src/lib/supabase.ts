import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const FLUTTERWAVE_PUBLIC_KEY = import.meta.env
  .VITE_FLUTTERWAVE_PUBLIC_KEY as string | undefined;

export const isSupabaseConfigured = (): boolean => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase: SupabaseClient | null = isSupabaseConfigured()
  ? createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'store.not_configured',
    );
  }
  return supabase;
}

/** Resolve additional client-side defaults for the admin first run. */
export function adminSeedGuard(): boolean {
  return Boolean(import.meta.env.DEV) || typeof window !== 'undefined';
}