import PageSkeleton from "@/components/PageSkeleton";
import TopProgressBar from "@/components/ui/TopProgressBar";

/** Shared route-loading state: top progress bar + pulsing page skeleton. */
export default function RouteLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <TopProgressBar />
      <PageSkeleton />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
