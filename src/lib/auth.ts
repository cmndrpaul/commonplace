import "server-only";
import { cache } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { withDeadline } from "@/lib/supabase/options";

/** For mutations: asks the Auth server, so revoked sessions are rejected immediately. */
export async function getAuthenticatedContext() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { supabase: null, user: null };
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

/**
 * For rendering: verifies the session token's signature, without a network call when the project
 * uses asymmetric signing keys. Runs once per request. RLS still guards every query.
 */
export const getViewer = cache(async () => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { supabase: null, user: null };
  const claims = await withDeadline(supabase.auth.getClaims().then(({ data }) => data?.claims ?? null), null);
  return { supabase, user: claims ? { id: claims.sub, email: claims.email ?? "" } : null };
});
