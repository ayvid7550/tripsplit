"use client";

// Subscribes to Supabase Realtime for this trip and refreshes the server
// components on any change. Falls back to a no-op when the public Supabase env
// vars are absent (the default in-memory backend), so it never crashes there.
//
// Realtime must be enabled for these tables in the Supabase dashboard and
// `supabase/migrations/0004_realtime.sql` must be applied; otherwise the
// subscription simply never fires and pages fall back to refresh-based sync.

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const TRIP_TABLES = ["trip_members", "stops", "legs", "expenses"] as const;

// One client per browser tab: creating a client per mount spawns duplicate
// GoTrue instances (Supabase warns about this) and unnecessary sockets.
let client: ReturnType<typeof createClient> | null = null;

export default function RealtimeRefresh({ tripId }: { tripId: string }) {
  const router = useRouter();

  useEffect(() => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;

    if (!client) {
      client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false },
      });
    }
    const supabase = client;

    let timer: ReturnType<typeof setTimeout> | null = null;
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

    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [router, tripId]);

  return null;
}
