"use client"

import { cn } from "@/lib/utils"
import type { BugEvent, BugEventType } from "@/lib/types"
import { Check, Globe, Keyboard, MousePointerClick, Network, OctagonAlert, Zap } from "lucide-react"

const iconMap: Record<BugEventType, typeof Globe> = {
  navigation: Globe,
  custom: Keyboard,
  click: MousePointerClick,
  input: Keyboard,
  network: Network,
  error: Zap,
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

const shortLabel: Record<BugEventType, string> = {
  navigation: "Page",
  custom: "Input",
  click: "Click",
  input: "Input",
  network: "Request",
  error: "Error",
  state: "State",
  init: "Init",
  terminal_command: "Command",
  terminal_output: "Output",
  source_context: "Source",
  git_state: "Git",
  environment: "Env",
  ai_analysis: "AI",
  user_action: "Action",
  console: "Console",
}

interface ReplayTimelineProps {
  events: BugEvent[]
  currentIndex: number
  onSelect: (index: number) => void
}

export function ReplayTimeline({ events, currentIndex, onSelect }: ReplayTimelineProps) {
  return (
    <div className="flex items-start">
      {events.map((event, i) => {
        const isPast = i < currentIndex
        const isCurrent = i === currentIndex
        const isFuture = i > currentIndex
        const isError = event.type === "error"
        const isCurrentError = isCurrent && isError
        const isPastError = isPast && isError && i === events.length - 1

        const Icon = iconMap[event.type]

        return (
          <div key={event.id} className="flex flex-1 flex-col items-center">
            {/* Dot + connector row */}
            <div className="flex w-full items-center">
              {/* Left connector */}
              {i > 0 && (
                <div
                  className={cn(
                    "h-px flex-1 transition-colors duration-500",
                    isPast || isCurrent ? "bg-status-info" : "bg-border",
                    (isPastError || isCurrentError) && i === events.length - 1
                      ? "bg-status-critical"
                      : "",
                  )}
                />
              )}

              {/* Dot button */}
              <button
                type="button"
                onClick={() => onSelect(i)}
                className={cn(
                  "relative flex size-7 shrink-0 items-center justify-center rounded-full border text-[10px] font-medium transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isFuture &&
                    "border-border bg-secondary text-muted-foreground hover:border-muted-foreground/50",
                  isPast &&
                    !isPastError &&
                    "border-status-success/60 bg-status-success/15 text-status-success",
                  isPastError &&
                    "border-status-critical/60 bg-status-critical/15 text-status-critical",
                  isCurrent &&
                    !isCurrentError &&
                    "border-status-info bg-status-info/20 text-status-info shadow-[0_0_0_3px_oklch(0.62_0.16_255_/_0.15)]",
                  isCurrentError &&
                    "border-status-critical bg-status-critical/20 text-status-critical shadow-[0_0_0_3px_oklch(0.65_0.21_25_/_0.2)]",
                )}
              >
                {isPast && !isPastError ? (
                  <Check className="size-3.5" />
                ) : (
                  <Icon className="size-3.5" />
                )}
              </button>

              {/* Right connector */}
              {i < events.length - 1 && (
                <div
                  className={cn(
                    "h-px flex-1 transition-colors duration-500",
                    isPast ? "bg-status-info" : "bg-border",
                  )}
                />
              )}
            </div>

            {/* Label */}
            <span
              className={cn(
                "mt-1.5 text-center text-[10px] transition-colors duration-300",
                isCurrent && !isCurrentError && "font-medium text-foreground",
                isCurrentError && "font-medium text-status-critical",
                isPast && !isPastError && "text-muted-foreground",
                isPastError && "text-status-critical",
                isFuture && "text-muted-foreground/50",
              )}
            >
              {shortLabel[event.type]}
            </span>
          </div>
        )
      })}
    </div>
  )
}
