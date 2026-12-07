export default function PageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-5xl animate-pulse px-4 py-8">
      <div className="h-8 w-64 rounded-lg bg-line" />
      <div className="mt-4 h-4 w-40 rounded bg-line" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-32 rounded-3xl bg-line" />
        ))}
      </div>
    </div>
  );
}
