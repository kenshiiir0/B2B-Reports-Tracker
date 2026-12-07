/** Grey placeholder blocks shown instantly while a page or section loads. */
import { Card } from "./ui";

function Bar({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-slate-200 ${className}`} />;
}

export function CardSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Card>
      <div className="border-b border-slate-100 px-5 py-4"><Bar className="h-4 w-48" /></div>
      <div className="space-y-3 p-5">
        {Array.from({ length: rows }, (_, i) => <Bar key={i} className="h-4 w-full" />)}
      </div>
    </Card>
  );
}

/** Whole-page skeleton: title, four KPI tiles, two cards. Used by every loading.tsx. */
export default function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="flex items-end justify-between">
        <div className="space-y-2"><Bar className="h-7 w-56" /><Bar className="h-4 w-32" /></div>
        <Bar className="h-9 w-40" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} className="space-y-3 p-5"><Bar className="h-4 w-24" /><Bar className="h-7 w-32" /><Bar className="h-2 w-full" /></Card>
        ))}
      </div>
      <CardSkeleton rows={6} />
      <CardSkeleton rows={4} />
    </div>
  );
}
