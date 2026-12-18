import "server-only";

import { createClient } from "@supabase/supabase-js";

export function createServerClient(url: string, secretKey: string) {
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
