import { cn } from "@/lib/utils"
import type { BugSeverity, BugSource, BugStatus } from "@/lib/types"
import { CircleDot, Hammer, Search, ShieldCheck, Wrench } from "lucide-react"

const statusConfig: Record<
  BugStatus,
  { label: string; dot: string; text: string; icon: typeof CircleDot }
> = {
  detected: { label: "Detected", dot: "bg-status-critical", text: "text-status-critical", icon: CircleDot },
  investigating: { label: "Investigating", dot: "bg-status-warning", text: "text-status-warning", icon: Search },
  fix_proposed: { label: "Fix Proposed", dot: "bg-status-info", text: "text-status-info", icon: Wrench },
  fixed: { label: "Fixed", dot: "bg-status-success", text: "text-status-success", icon: Hammer },
  verified: { label: "Verified", dot: "bg-status-success", text: "text-status-success", icon: ShieldCheck },
}

export function statusLabel(status: BugStatus) {
  return statusConfig[status].label
}

export function BugStatusBadge({ status, className }: { status: BugStatus; className?: string }) {
  const cfg = statusConfig[status]
  const Icon = cfg.icon
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/50 px-2 py-1 text-xs font-medium",
        cfg.text,
        className,
      )}
    >
      <Icon className="size-3" />
      {cfg.label}
    </span>
  )
}

export function StatusDot({ status, className }: { status: BugStatus; className?: string }) {
  const cfg = statusConfig[status]
  return <span className={cn("status-dot", cfg.dot, className)} />
}

const severityConfig: Record<BugSeverity, { label: string; text: string; dot: string }> = {
  critical: { label: "Critical", text: "text-status-critical", dot: "bg-status-critical" },
  high: { label: "High", text: "text-status-warning", dot: "bg-status-warning" },
  medium: { label: "Medium", text: "text-status-info", dot: "bg-status-info" },
  low: { label: "Low", text: "text-status-neutral", dot: "bg-status-neutral" },
}

export function SeverityBadge({ severity, className }: { severity: BugSeverity; className?: string }) {
  const cfg = severityConfig[severity]
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", cfg.text, className)}>
      <span className={cn("status-dot", cfg.dot)} />
      {cfg.label}
    </span>
  )
}

export function SourceBadge({ source, className }: { source: BugSource; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border border-border px-2 py-0.5 text-xs font-medium capitalize text-muted-foreground",
        source === "production" && "border-status-critical/30 text-status-critical",
        source === "development" && "border-status-info/30 text-status-info",
        className,
      )}
    >
      {source}
    </span>
  )
}
