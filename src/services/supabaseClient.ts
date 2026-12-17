import { createClient } from '@supabase/supabase-js';

const PLACEHOLDER_URL = 'MASUKKAN_PROJECT_URL_ANDA';
const PLACEHOLDER_KEY = 'MASUKKAN_ANON_KEY_ANDA';
const SAFE_FALLBACK_URL = 'https://placeholder.supabase.co';
const SAFE_FALLBACK_KEY = 'placeholder-anon-key';

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const rawEnvUrl =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL
    ? String(import.meta.env.VITE_SUPABASE_URL).trim()
    : '';

const rawEnvKey =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY
    ? String(import.meta.env.VITE_SUPABASE_ANON_KEY).trim()
    : '';

export const isSupabaseConfigured =
  Boolean(rawEnvUrl) &&
  Boolean(rawEnvKey) &&
  rawEnvUrl !== PLACEHOLDER_URL &&
  rawEnvKey !== PLACEHOLDER_KEY &&
  isValidHttpUrl(rawEnvUrl);

const supabaseUrl = isSupabaseConfigured ? rawEnvUrl : SAFE_FALLBACK_URL;
const supabaseAnonKey = isSupabaseConfigured ? rawEnvKey : SAFE_FALLBACK_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});
