import { cn } from "./cn";

export default function Coin({
  className,
  glyph = "₹",
}: {
  className?: string;
  glyph?: string;
}) {
  return (
    <div
      role="img"
      aria-label="A slowly spinning rupee coin"
      className={cn("coin-scene aspect-square", className)}
    >
      <div className="coin">
        <div className="coin__face">
          <span className="coin__glyph text-[clamp(2.5rem,17vw,5.5rem)]">
            {glyph}
          </span>
        </div>
        <div className="coin__face coin__face--back">
          <span aria-hidden className="coin__ring" />
          <span className="coin__glyph text-[clamp(2.5rem,17vw,5.5rem)]">
            {glyph}
          </span>
        </div>
      </div>
    </div>
  );
}
