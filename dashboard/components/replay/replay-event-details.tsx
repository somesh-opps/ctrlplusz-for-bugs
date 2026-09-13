import { cn } from "@/lib/utils"
import type { BugEvent } from "@/lib/types"

interface ReplayEventDetailsProps {
  event: BugEvent | null
  index: number
}

function DetailRow({ label, value, mono = true, critical = false }: {
  label: string
  value: string
  mono?: boolean
  critical?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-3 text-xs">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span
        className={cn(
          "text-right",
          mono && "font-mono",
          critical ? "text-status-critical" : "text-foreground",
        )}
      >
        {value}
      </span>
    </div>
  )
}

function getEventDetails(event: BugEvent): { label: string; value: string; critical?: boolean }[] {
  switch (event.type) {
    case "navigation":
      return [
        { label: "Path", value: (event.data ? JSON.stringify(event.data) : "") ?? "/payment" },
        { label: "Time", value: event.timestamp.toString() },
      ]
    case "custom":
      return [
        { label: "Field", value: "Amount" },
        { label: "Value", value: "₹500" },
        { label: "Time", value: event.timestamp.toString() },
      ]
    case "click":
      return [
        { label: "Element", value: (event.data ? JSON.stringify(event.data) : "") ?? "Pay Now" },
        { label: "Action", value: "Click" },
        { label: "Time", value: event.timestamp.toString() },
      ]
    case "network":
      return [
        { label: "Method", value: "POST" },
        { label: "Endpoint", value: "/payment" },
        { label: "Time", value: event.timestamp.toString() },
      ]
    case "error":
      return [
        { label: "Status", value: "500", critical: true },
        { label: "Duration", value: "842ms" },
        { label: "Time", value: event.timestamp.toString() },
      ]
    case "error":
      return [
        { label: "Type", value: "TypeError", critical: true },
        { label: "Message", value: "paymentAmount is undefined", critical: true },
        { label: "Time", value: event.timestamp.toString() },
      ]
    default:
      return [{ label: "Detail", value: (event.data ? JSON.stringify(event.data) : "") ?? "" }, { label: "Time", value: event.timestamp.toString() }]
  }
}

const eventTitles: Record<string, string> = {
  page_open: "Page Opened",
  input: "User Input",
  click: "User Interaction",
  network: "Network Request",
  network_error: "Network Error",
  js_error: "Application Error",
  state: "State Change",
}

export function ReplayEventDetails({ event, index }: ReplayEventDetailsProps) {
  const isError = event?.type === "error"

  if (!event) {
    return (
      <div className="flex flex-1 flex-col gap-3 rounded-lg border border-border bg-card p-4">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70">
          Event Details
        </p>
        <div className="flex flex-1 items-center justify-center">
          <p className="text-xs text-muted-foreground/50">
            Press Play or select an event
          </p>
        </div>
      </div>
    )
  }

  const details = getEventDetails(event)

  return (
    <div
      className={cn(
        "flex flex-1 flex-col gap-3 rounded-lg border p-4 transition-colors duration-300",
        isError
          ? "border-status-critical/30 bg-status-critical/[0.04]"
          : "border-border bg-card",
      )}
    >
      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70">
        Event Details
      </p>

      <div>
        <p
          className={cn(
            "font-mono text-[11px] font-semibold uppercase tracking-wider",
            isError ? "text-status-critical" : "text-status-info",
          )}
        >
          Event {index + 1}
        </p>
        <p
          className={cn(
            "mt-0.5 text-sm font-medium",
            isError ? "text-status-critical" : "text-foreground",
          )}
        >
          {eventTitles[event.type] ?? event.type}
        </p>
      </div>

      <div className="flex flex-col gap-2 rounded-md border border-border bg-background/40 p-3">
        {details.map(({ label, value, critical }) => (
          <DetailRow key={label} label={label} value={value} critical={critical} />
        ))}
      </div>

      {isError && (
        <p className="text-[11px] text-status-critical/70">
          ← This event caused the failure
        </p>
      )}
    </div>
  )
}
