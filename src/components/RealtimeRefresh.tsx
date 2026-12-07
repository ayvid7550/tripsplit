"use client";

// Subscribes to Supabase Realtime for this trip and refreshes the server
// components on any change. Falls back to a no-op when the public Supabase env
// vars are absent (the default in-memory backend), so it never crashes there.
//
// `@supabase/supabase-js` is imported lazily so it stays out of the initial
// client bundle; it only loads once a trip page mounts a subscription.
//
// Realtime must be enabled for these tables in the Supabase dashboard and
// `supabase/migrations/0004_realtime.sql` must be applied; otherwise the
// subscription simply never fires and pages fall back to refresh-based sync.

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const TRIP_TABLES = ["trip_members", "stops", "legs", "expenses"] as const;

type SupabaseClient = import("@supabase/supabase-js").SupabaseClient;

// One client per browser tab, created lazily.
let clientPromise: Promise<SupabaseClient> | null = null;

function getClient(): Promise<SupabaseClient> {
  if (!clientPromise) {
    clientPromise = import("@supabase/supabase-js").then(({ createClient }) =>
      createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
        auth: { persistSession: false },
      })
    );
  }
  return clientPromise;
}

export default function RealtimeRefresh({ tripId }: { tripId: string }) {
  const router = useRouter();

  useEffect(() => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;

    let cancelled = false;
    let cleanup: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | null = null;

    (async () => {
      const supabase = await getClient();
      if (cancelled) return;

      const refresh = () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => router.refresh(), 300);
      };

      const channel = supabase.channel(`trip-${tripId}`);
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trips", filter: `id=eq.${tripId}` },
        refresh
      );
      for (const table of TRIP_TABLES) {
        channel.on(
          "postgres_changes",
          { event: "*", schema: "public", table, filter: `trip_id=eq.${tripId}` },
          refresh
        );
      }
      channel.subscribe();

      cleanup = () => {
        if (timer) clearTimeout(timer);
        supabase.removeChannel(channel);
      };
    })();

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [router, tripId]);

  return null;
}
