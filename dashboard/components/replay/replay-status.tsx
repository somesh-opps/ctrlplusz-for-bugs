import { cn } from "@/lib/utils"
import { XCircle } from "lucide-react"

type ReplayStatusValue = "ready" | "playing" | "paused" | "reproduced"

interface ReplayStatusProps {
  status: ReplayStatusValue
}

export function ReplayStatus({ status }: ReplayStatusProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-widest uppercase",
        status === "ready" && "border-border bg-secondary/50 text-muted-foreground",
        status === "playing" && "border-status-success/40 bg-status-success/10 text-status-success",
        status === "paused" && "border-status-warning/40 bg-status-warning/10 text-status-warning",
        status === "reproduced" && "border-status-critical/40 bg-status-critical/10 text-status-critical",
      )}
    >
      {status === "ready" && (
        <>
          <span className="size-1.5 rounded-full bg-muted-foreground" />
          READY
        </>
      )}
      {status === "playing" && (
        <>
          <span className="relative flex size-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-status-success opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-status-success" />
          </span>
          REPLAYING
        </>
      )}
      {status === "paused" && (
        <>
          <span className="text-status-warning">&#x2161;</span>
          PAUSED
        </>
      )}
      {status === "reproduced" && (
        <>
          <XCircle className="size-3" />
          FAILURE REPRODUCED
        </>
      )}
    </span>
  )
}
