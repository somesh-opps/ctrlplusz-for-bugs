import type { ActivityItem } from "@/lib/types"
import { Activity } from "lucide-react"

export function ActivityPanel({ items }: { items: ActivityItem[] }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-4 flex items-center gap-2">
        <Activity className="size-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold text-foreground">Recent Activity</h3>
      </div>
      <ol className="flex flex-col gap-4">
        {items.map((item, i) => (
          <li key={item.id} className="relative flex gap-3 pl-1">
            <div className="flex flex-col items-center">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-status-info" />
              {i < items.length - 1 && <span className="mt-1 w-px flex-1 bg-border" />}
            </div>
            <div className="flex flex-col pb-1">
              <span className="text-sm text-foreground">{item.label}</span>
              <span className="text-xs text-muted-foreground">{item.timestamp}</span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
