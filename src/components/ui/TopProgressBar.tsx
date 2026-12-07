/**
 * Thin indeterminate progress bar shown at the very top while a route is
 * loading, so slow server renders never look frozen. Respects reduced motion
 * via the `.ts-progress-bar` CSS rule.
 */
export default function TopProgressBar({
  label = "Loading",
}: {
  label?: string;
}) {
  return (
    <div
      className="fixed inset-x-0 top-0 z-[70] h-0.5 overflow-hidden bg-cobalt/10"
      role="progressbar"
      aria-label={label}
      aria-valuetext="Loading"
    >
      <div className="ts-progress-bar h-full w-1/3 bg-cobalt" />
    </div>
  );
}
