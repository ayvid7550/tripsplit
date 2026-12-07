"use client";

// Subscribes to Supabase Realtime for this trip and refreshes the server
// components on changes made by *other* clients. The Supabase client is imported
// lazily so it stays out of the initial bundle. Falls back to a no-op without
// the public env vars (in-memory backend).
//
// Realtime must be enabled for these tables in the Supabase dashboard and
// `supabase/migrations/0004_realtime.sql` must be applied; otherwise the
// subscription simply never fires.

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const TRIP_TABLES = ["trip_members", "stops", "legs", "expenses"] as const;

type SupabaseClient = import("@supabase/supabase-js").SupabaseClient;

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

    // If this tab just submitted a form, the server action already re-rendered
    // the page — skip the redundant realtime refresh that trails it.
    let lastLocalSubmitAt = 0;
    const onSubmit = () => {
      lastLocalSubmitAt = Date.now();
    };
    document.addEventListener("submit", onSubmit, true);

    (async () => {
      const supabase = await getClient();
      if (cancelled) return;

      const refresh = () => {
        if (Date.now() - lastLocalSubmitAt < 1500) return;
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
      document.removeEventListener("submit", onSubmit, true);
      cleanup?.();
    };
  }, [router, tripId]);

  return null;
}
