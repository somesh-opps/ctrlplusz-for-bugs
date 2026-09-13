import { cn } from "@/lib/utils"
import type { LucideIcon } from "lucide-react"

export function StatCard({
  label,
  value,
  delta,
  icon: Icon,
  tone = "neutral",
}: {
  label: string
  value: string | number
  delta: string
  icon: LucideIcon
  tone?: "neutral" | "critical" | "info" | "success"
}) {
  const toneText = {
    neutral: "text-foreground",
    critical: "text-status-critical",
    info: "text-status-info",
    success: "text-status-success",
  }[tone]

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <Icon className={cn("size-3.5", toneText)} />
      </div>
      <div className="flex items-baseline gap-2">
        <span className="font-mono text-2xl font-semibold tabular tracking-tight text-foreground">{value}</span>
      </div>
      <span className="text-xs text-muted-foreground">{delta}</span>
    </div>
  )
}
