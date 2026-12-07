"use client";

import Link from "next/link";
import { useEffect } from "react";
import { buttonClasses } from "@/components/ui/Button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-24 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-cobalt-tint font-display text-xl text-cobalt">
        !
      </span>
      <h1 className="mt-4 font-display text-3xl tracking-tight text-ink">
        Something went wrong
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        We hit an unexpected error while loading this page. Your data is safe —
        try again, or head back to your trips.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={reset}
          className={buttonClasses()}
        >
          Try again
        </button>
        <Link
          href="/trips"
          className={buttonClasses({ variant: "secondary" })}
        >
          Back to trips
        </Link>
      </div>
    </div>
  );
}
