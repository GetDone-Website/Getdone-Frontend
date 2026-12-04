/**
 * Komponen Skeleton UI ringan berbasis Tailwind CSS (kompatibel Light & Dark Mode).
 */
export function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-surface-container-high/80 dark:bg-surface-container-highest/70 ${className}`}
    />
  );
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="bg-surface-clean rounded-xl p-space-lg shadow-sm border border-border-subtle/50 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-5 w-24 rounded-full" />
        <Skeleton className="h-6 w-6 rounded-lg" />
      </div>
      <Skeleton className="h-6 w-3/4" />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={`h-4 ${i === lines - 1 ? "w-1/2" : "w-full"}`} />
      ))}
    </div>
  );
}

export function SkeletonTaskRow() {
  return (
    <div className="bg-surface-clean rounded-xl p-4 shadow-sm border border-border-subtle/50 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <Skeleton className="w-5 h-5 rounded-md flex-shrink-0" />
        <div className="flex-1 flex flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      <Skeleton className="h-6 w-20 rounded-full flex-shrink-0" />
    </div>
  );
}

export function SkeletonTable({ rows = 5 }) {
  return (
    <div className="bg-surface-clean rounded-2xl p-space-lg shadow-sm border border-border-subtle/50 flex flex-col gap-3">
      <Skeleton className="h-8 w-full rounded-lg" />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-12 w-full rounded-xl" />
      ))}
    </div>
  );
}

export function SkeletonChart() {
  return (
    <div className="bg-surface-clean rounded-xl p-space-lg shadow-sm border border-border-subtle/50 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-8 w-28 rounded-xl" />
      </div>
      <div className="h-52 flex items-end gap-3 pt-4">
        {[40, 75, 55, 90, 65, 80, 45].map((h, i) => (
          <div key={i} className="flex-1 flex flex-col justify-end h-full">
            <Skeleton className="w-full rounded-t-lg" style={{ height: `${h}%` }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonCalendar() {
  return (
    <div className="bg-surface-clean rounded-2xl p-space-lg shadow-sm border border-border-subtle/50 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-6 w-44" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-20 rounded-xl" />
          <Skeleton className="h-8 w-20 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 21 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full rounded-lg" />
        ))}
      </div>
    </div>
  );
}

export function PageSkeletonFallback() {
  return (
    <main className="relative w-full pt-20 bg-background px-margin py-gutter min-h-screen">
      <div className="flex flex-col w-full max-w-7xl mx-auto gap-space-lg">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
        <SkeletonTaskRow />
        <SkeletonTaskRow />
      </div>
    </main>
  );
}
