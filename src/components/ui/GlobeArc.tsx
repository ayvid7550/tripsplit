import { cn } from "./cn";

/** Sparse SVG globe with a dotted route arc — a quiet travel accent. */
export default function GlobeArc({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 260"
      fill="none"
      aria-hidden
      className={cn("text-cobalt", className)}
    >
      <circle
        cx="130"
        cy="130"
        r="104"
        stroke="currentColor"
        strokeOpacity="0.18"
        strokeWidth="1"
      />
      <ellipse
        cx="130"
        cy="130"
        rx="52"
        ry="104"
        stroke="currentColor"
        strokeOpacity="0.14"
        strokeWidth="1"
      />
      <ellipse
        cx="130"
        cy="130"
        rx="86"
        ry="104"
        stroke="currentColor"
        strokeOpacity="0.09"
        strokeWidth="1"
      />
      <path
        d="M26 130h208"
        stroke="currentColor"
        strokeOpacity="0.14"
        strokeWidth="1"
      />
      <path
        d="M45 78c34 16 136 16 170 0M45 182c34-16 136-16 170 0"
        stroke="currentColor"
        strokeOpacity="0.1"
        strokeWidth="1"
      />
      <path
        d="M42 176C78 116 132 78 206 62"
        stroke="currentColor"
        strokeOpacity="0.55"
        strokeWidth="1.5"
        strokeDasharray="2 7"
        strokeLinecap="round"
      />
      <circle cx="42" cy="176" r="5" fill="currentColor" />
      <circle cx="206" cy="62" r="6" fill="var(--lime)" />
      <circle
        cx="206"
        cy="62"
        r="11"
        stroke="var(--lime)"
        strokeOpacity="0.55"
        strokeWidth="1"
      />
      <path
        d="M198 58l14 4-9 9-2-6z"
        fill="currentColor"
        fillOpacity="0.9"
        transform="rotate(10 202 62)"
      />
    </svg>
  );
}
