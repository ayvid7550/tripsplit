// Backend selector. The default backend is in-memory. A Supabase backend is
// selected when DATA_BACKEND=supabase AND the required Supabase env vars are
// present; otherwise it falls back to memory.

import { getMemoryStore } from "./memory";
import { SupabaseBackend } from "./supabase";
import type { DataBackend } from "./types";

let supabaseBackend: SupabaseBackend | null = null;

function supabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function getBackend(): DataBackend {
  const backend = (process.env.DATA_BACKEND ?? "memory").toLowerCase();
  if (backend === "supabase" && supabaseConfigured()) {
    if (!supabaseBackend) supabaseBackend = new SupabaseBackend();
    return supabaseBackend;
  }
  return getMemoryStore();
}

export type { DataBackend } from "./types";
