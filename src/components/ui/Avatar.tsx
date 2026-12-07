import { cn } from "./cn";

const TONES = [
  "bg-cobalt text-white",
  "bg-cobalt-tint text-cobalt",
  "bg-ink text-canvas",
  "bg-lime text-lime-ink",
];

const SIZES = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-[11px]",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
} as const;

export type AvatarSize = keyof typeof SIZES;

function toneFor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return TONES[Math.abs(hash) % TONES.length];
}

export default function Avatar({
  name,
  size = "md",
  className,
  ring = false,
}: {
  name: string;
  size?: AvatarSize;
  className?: string;
  ring?: boolean;
}) {
  const initial = name.trim().slice(0, 1).toUpperCase() || "?";
  return (
    <span
      aria-hidden
      title={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold uppercase leading-none",
        SIZES[size],
        toneFor(name),
        ring && "ring-2 ring-surface",
        className
      )}
    >
      {initial}
    </span>
  );
}

export function AvatarStack({
  members,
  max = 5,
  size = "sm",
  className,
}: {
  members: { id: string; name: string }[];
  max?: number;
  size?: AvatarSize;
  className?: string;
}) {
  const shown = members.slice(0, max);
  const remaining = members.length - shown.length;

  return (
    <span className={cn("flex items-center", className)}>
      {shown.map((member, index) => (
        <Avatar
          key={member.id}
          name={member.name}
          size={size}
          ring
          className={index > 0 ? "-ml-2" : undefined}
        />
      ))}
      {remaining > 0 ? (
        <span
          className={cn(
            "-ml-2 inline-flex shrink-0 items-center justify-center rounded-full border border-line bg-canvas font-semibold text-muted ring-2 ring-surface",
            SIZES[size]
          )}
          title={`${remaining} more ${remaining === 1 ? "member" : "members"}`}
        >
          +{remaining}
        </span>
      ) : null}
    </span>
  );
}
