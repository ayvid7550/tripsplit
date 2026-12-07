import type { SVGProps } from "react";
import type { TravelMode } from "@/lib/types";

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
};

export default function TravelModeIcon({
  mode,
  ...props
}: SVGProps<SVGSVGElement> & { mode: TravelMode }) {
  switch (mode) {
    case "car":
      return (
        <svg {...base} {...props}>
          <path d="M5 14.5 6.8 8h10.4l1.8 6.5" />
          <path d="M3.5 14.5h17v4h-17z" />
          <circle cx="7" cy="18.5" r="1.6" />
          <circle cx="17" cy="18.5" r="1.6" />
        </svg>
      );
    case "bus":
      return (
        <svg {...base} {...props}>
          <rect x="5" y="3.5" width="14" height="13" rx="3" />
          <path d="M5 9.5h14M8 20.5v-2M16 20.5v-2" />
          <path d="M8.5 16.5h.01M15.5 16.5h.01" />
        </svg>
      );
    case "train":
      return (
        <svg {...base} {...props}>
          <rect x="6" y="3" width="12" height="13" rx="3" />
          <path d="M6 9h12M9 20l-2 2M15 20l2 2M9 20h6" />
          <path d="M9.5 6h5" />
        </svg>
      );
    case "flight":
      return (
        <svg {...base} {...props}>
          <path d="M3 13.5 21 5l-6.5 15-3.2-6.2z" />
          <path d="m11.3 13.8 3.2-3.3" />
        </svg>
      );
    case "bike":
      return (
        <svg {...base} {...props}>
          <circle cx="6" cy="17" r="3.2" />
          <circle cx="18" cy="17" r="3.2" />
          <path d="m6 17 4-6h5l3 6M10 11h5M12 8h3" />
        </svg>
      );
    case "walking":
      return (
        <svg {...base} {...props}>
          <circle cx="13" cy="4.5" r="1.8" />
          <path d="m11 21 2-5 1-3-2-2-2 3-2 1M14 13l1 3 3 3M12 9l3 1 2-2" />
        </svg>
      );
  }
}
