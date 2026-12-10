import "server-only";
import { createClient } from "@supabase/supabase-js";

// The secret key bypasses Row Level Security, so it must only ever be used on the
// server. "server-only" makes the build fail if a browser component imports this file.
let client;

export function db() {
  if (!client) {
    // Accept the "API URL" form too (https://<project>.supabase.co/rest/v1/): the client wants the base URL.
    const url = process.env.SUPABASE_URL?.trim().replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
    const key = process.env.SUPABASE_SECRET_KEY?.trim();
    if (!url || !key) {
      throw new Error(
        "Supabase is not configured. Copy .env.example to .env.local and fill in SUPABASE_URL and SUPABASE_SECRET_KEY, then restart the dev server.",
      );
    }
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}

// Supabase returns { data, error }. This throws on error so failures are never silent.
export function must({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}
