import Link from "next/link";
import { IconPlus } from "@/components/ui/icons";

/**
 * Sticky mobile "Add expense" action for trip pages. Sits above the bottom tab
 * bar and respects the safe-area inset. Hidden from md up, where the inline
 * expense form is always visible.
 */
export default function TripFab({ tripId }: { tripId: string }) {
  return (
    <Link
      href={`/trips/${tripId}/expenses#expense-form`}
      prefetch={false}
      aria-label="Add an expense"
      className="fixed right-4 z-40 inline-flex min-h-14 items-center gap-2 rounded-full bg-cobalt px-5 text-sm font-semibold text-white shadow-[0_18px_40px_-18px_rgba(30,58,255,0.95)] transition duration-200 ease-out hover:bg-cobalt-hover active:translate-y-px motion-reduce:transform-none md:hidden"
      style={{ bottom: "calc(4.4rem + env(safe-area-inset-bottom))" }}
    >
      <IconPlus className="h-5 w-5" />
      Add expense
    </Link>
  );
}
