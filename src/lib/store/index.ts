// Backend selector. The default backend is in-memory. A Supabase backend is
// wired in env-gated (see store/supabase.ts) and only activates when the
// required environment variables are present.

import { getMemoryStore } from "./memory";
import type { DataBackend } from "./types";

export function getBackend(): DataBackend {
  return getMemoryStore();
}

export type { DataBackend } from "./types";
