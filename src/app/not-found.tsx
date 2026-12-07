import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-24 text-center">
      <p className="font-display text-[clamp(5rem,18vw,9rem)] leading-none tracking-tight text-ink">
        4<span className="italic text-cobalt">0</span>4
      </p>
      <h1 className="mt-2 font-display text-2xl tracking-tight text-ink">
        This trip isn&apos;t on the itinerary
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
        The page you&apos;re looking for doesn&apos;t exist, or the trip was not
        found.
      </p>
      <Link
        href="/trips"
        className={buttonClasses({ className: "mt-6" })}
      >
        Back to trips
      </Link>
    </div>
  );
}
