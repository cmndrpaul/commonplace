import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { cache } from "react";
import { authCookieOptions, fetchWithTimeout } from "@/lib/supabase/options";
import type { Database } from "@/types/database";

export function getSupabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && anonKey ? { url, anonKey } : null;
}

// The default client retries failed reads after 1s, 2s and 4s, which turns an outage into a 7s page load.
const db = { retry: false };

export const createServerSupabaseClient = cache(async () => {
  const config = getSupabasePublicConfig();
  if (!config) return null;

  const cookieStore = await cookies();
  return createServerClient<Database>(config.url, config.anonKey, {
    db,
    global: { fetch: fetchWithTimeout },
    cookieOptions: authCookieOptions,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components cannot mutate response cookies; the proxy refreshes sessions.
        }
      },
    },
  });
});

let publicClient: SupabaseClient<Database> | null = null;

/** Signed-out client: it only ever sees public rows, so its results are safe to share between visitors. */
export function getPublicSupabaseClient() {
  const config = getSupabasePublicConfig();
  if (!config) return null;
  publicClient ??= createClient<Database>(config.url, config.anonKey, {
    db,
    global: { fetch: fetchWithTimeout },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return publicClient;
}
