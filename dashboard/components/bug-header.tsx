import { BugStatusBadge, SeverityBadge, SourceBadge } from "@/components/bug-badges"
import type { BugCapsule } from "@/lib/types"
import { formatDistanceToNow } from "date-fns"
import { Hash, Monitor } from "lucide-react"

export function BugHeader({ bug }: { bug: BugCapsule }) {
  const severity = bug.status === "investigating" ? "critical" : bug.status === "fix_proposed" ? "high" : "low"
  const timestamp = formatDistanceToNow(bug.createdAt, { addSuffix: true })
  
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm text-muted-foreground">{bug.id}</span>
        <BugStatusBadge status={bug.status} />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">{bug.error.name || bug.error.message}</h1>
      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        <SeverityBadge severity={severity} />
        <span className="text-border">·</span>
        <SourceBadge source={bug.source} />
        <span className="text-border">·</span>
        <span className="flex items-center gap-1 text-muted-foreground">
          <Monitor className="size-3.5" />
          {bug.environment.userAgent}
        </span>
        <span className="text-border">·</span>
        <span className="flex items-center gap-1 font-mono text-muted-foreground">
          <Hash className="size-3" />
          Session {bug.sessionId}
        </span>
        <span className="text-border">·</span>
        <span className="text-muted-foreground">Detected {timestamp}</span>
      </div>
    </div>
  )
}
