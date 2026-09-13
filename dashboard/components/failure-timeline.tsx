"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import type { BugEvent, BugEventType } from "@/lib/types"
import { Globe, Keyboard, MousePointerClick, Network, OctagonAlert, Zap } from "lucide-react"

const eventIcon: Record<BugEventType, typeof Globe> = {
  navigation: Globe,
  custom: Keyboard,
  click: MousePointerClick,
  input: Keyboard,
  network: Network,
  error: Globe,
  state: Zap,
  init: Zap,
  terminal_command: Keyboard,
  terminal_output: Globe,
  source_context: Globe,
  git_state: Globe,
  environment: Globe,
  ai_analysis: Zap,
  user_action: MousePointerClick,
  console: Globe,
}

export function FailureTimeline({ events }: { events: BugEvent[] | undefined | null }) {
  const safeEvents = events || []
  const [expanded, setExpanded] = useState<string | null>(safeEvents.at(-1)?.id ?? null)

  return (
    <ol className="flex flex-col">
      {safeEvents.map((event, i) => {
        const Icon = eventIcon[event.type]
        const isError = event.type === "error"
        const isOpen = expanded === event.id
        return (
          <li key={event.id} className="relative flex gap-3">
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-md border",
                  isError
                    ? "border-status-critical/40 bg-status-critical/10 text-status-critical"
                    : "border-border bg-secondary text-muted-foreground",
                )}
              >
                <Icon className="size-3.5" />
              </div>
              {i < safeEvents.length - 1 && <div className="my-0.5 w-px flex-1 bg-border" />}
            </div>
            <button
              type="button"
              onClick={() => setExpanded(isOpen ? null : event.id)}
              className={cn(
                "mb-4 flex-1 rounded-md border px-3 py-2 text-left transition-colors",
                isError ? "border-status-critical/30 bg-status-critical/[0.06]" : "border-transparent hover:border-border hover:bg-secondary/40",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={cn("text-sm font-medium", isError ? "text-status-critical" : "text-foreground")}>
                  {event.type}
                </span>
                <span className="font-mono text-[11px] tabular text-muted-foreground">{event.timestamp}</span>
              </div>
              {(event.data ? JSON.stringify(event.data) : "No details") && (
                <p className={cn("mt-0.5 font-mono text-xs", isError ? "text-status-critical/90" : "text-muted-foreground")}>
                  {(event.data ? JSON.stringify(event.data) : "No details")}
                </p>
              )}
              {isOpen && (
                <div className="mt-2 rounded-md bg-background/40 p-2 font-mono text-[11px] text-muted-foreground">
                  event_id: {event.id} · type: {event.type}
                </div>
              )}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
