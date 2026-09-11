"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { BugStatusBadge, SourceBadge } from "@/components/bug-badges"
import { ReplayStatus } from "@/components/replay/replay-status"
import { ReplayApplication } from "@/components/replay/replay-application"
import { ReplayControls } from "@/components/replay/replay-controls"
import { ReplayTimeline } from "@/components/replay/replay-timeline"
import { ReplayEventDetails } from "@/components/replay/replay-event-details"
import type { BugCapsule, BugEventType } from "@/lib/types"
import { XCircle } from "lucide-react"

/** Playback delay in ms for each event type */
const EVENT_DELAY: Record<BugEventType, number> = {
  page_open: 800,
  input: 1000,
  click: 1000,
  network: 1000,
  network_error: 1000,
  js_error: 1200,
  state_change: 900,
}

type ReplayStatusValue = "ready" | "playing" | "paused" | "reproduced"

export function ReplayPanel({
  bug,
  open,
  onOpenChange,
}: {
  bug: BugCapsule
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const events = bug.events
  const totalEvents = events.length

  /** -1 = before any event; 0..N-1 = event at that index is active */
  const [eventIndex, setEventIndex] = useState(-1)
  const [isPlaying, setIsPlaying] = useState(false)

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const replayStatus = useMemo<ReplayStatusValue>(() => {
    if (isPlaying) return "playing"
    if (eventIndex === -1) return "ready"
    if (eventIndex >= totalEvents - 1) return "reproduced"
    return "paused"
  }, [isPlaying, eventIndex, totalEvents])

  /** Clear any pending timeout */
  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  /** Advance one event and schedule the next if still playing */
  useEffect(() => {
    if (!isPlaying) {
      clearTimer()
      return
    }

    const nextIndex = eventIndex + 1

    if (nextIndex >= totalEvents) {
      setIsPlaying(false)
      return
    }

    const currentType =
      nextIndex > 0 ? events[nextIndex - 1]?.type : "page_open"
    const delay = EVENT_DELAY[currentType ?? "page_open"] ?? 1000

    timerRef.current = setTimeout(() => {
      setEventIndex(nextIndex)
      // If we just landed on the last event, stop playing
      if (nextIndex >= totalEvents - 1) {
        setIsPlaying(false)
      }
    }, delay)

    return clearTimer
  }, [isPlaying, eventIndex, totalEvents, events, clearTimer])

  /** Reset when modal closes */
  useEffect(() => {
    if (!open) {
      clearTimer()
      setEventIndex(-1)
      setIsPlaying(false)
    }
  }, [open, clearTimer])

  function handleRestart() {
    clearTimer()
    setIsPlaying(false)
    setEventIndex(-1)
  }

  function handlePrev() {
    clearTimer()
    setIsPlaying(false)
    setEventIndex((i) => Math.max(-1, i - 1))
  }

  function handlePlayPause() {
    if (replayStatus === "reproduced") {
      // Restart + play on re-click at end
      setEventIndex(-1)
      setIsPlaying(true)
      return
    }
    setIsPlaying((p) => !p)
  }

  function handleNext() {
    clearTimer()
    setIsPlaying(false)
    setEventIndex((i) => Math.min(totalEvents - 1, i + 1))
  }

  function handleTimelineSelect(index: number) {
    clearTimer()
    setIsPlaying(false)
    setEventIndex(index)
  }

  const currentEvent = eventIndex >= 0 ? events[eventIndex] : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[92vh] w-full overflow-y-auto sm:max-w-4xl"
      >
        {/* ── Modal header ── */}
        <DialogHeader className="gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3 pr-8">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <ReplayStatus status={replayStatus} />
              </div>
              <DialogTitle className="text-base font-semibold">
                Replay {bug.id}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Reconstructing the failure from captured events and application state.
              </DialogDescription>
            </div>

            {/* Bug identity */}
            <div className="flex flex-col gap-1.5 text-right">
              <span className="font-mono text-xs font-medium text-muted-foreground">
                {bug.id}
              </span>
              <span className="text-sm font-medium text-foreground line-clamp-2 max-w-[260px]">
                {bug.error.name || bug.error.message}
              </span>
              <div className="flex items-center justify-end gap-2">
                <BugStatusBadge status={bug.status} />
                <SourceBadge source={bug.source} />
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* ── Main body ── */}
        <div className="flex flex-col gap-5">
          {/* Two-column: App viewport + Event details */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto]">
            {/* Left: simulated application */}
            <ReplayApplication eventIndex={eventIndex} />

            {/* Right: event details panel */}
            <div className="w-full sm:w-[220px]">
              <ReplayEventDetails event={currentEvent} index={eventIndex} />
            </div>
          </div>

          {/* Playback controls */}
          <ReplayControls
            eventIndex={eventIndex}
            totalEvents={totalEvents}
            isPlaying={isPlaying}
            status={replayStatus}
            onRestart={handleRestart}
            onPrev={handlePrev}
            onPlayPause={handlePlayPause}
            onNext={handleNext}
          />

          {/* Horizontal timeline */}
          <div className="rounded-lg border border-border bg-card p-4">
            <ReplayTimeline
              events={events}
              currentIndex={eventIndex}
              onSelect={handleTimelineSelect}
            />
          </div>

          {/* Failure Reproduced banner */}
          {replayStatus === "reproduced" && (
            <div className="rounded-lg border border-status-critical/40 bg-status-critical/[0.06] p-4">
              <div className="mb-2 flex items-center gap-2">
                <XCircle className="size-5 text-status-critical" />
                <span className="text-sm font-bold text-status-critical">
                  FAILURE REPRODUCED
                </span>
              </div>
              <p className="mb-3 text-xs text-muted-foreground">
                The captured sequence reproduced the failure state.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { label: "HTTP 500" },
                  { label: "TypeError" },
                  { label: "paymentAmount = undefined" },
                ].map(({ label }, i, arr) => (
                  <span key={label} className="flex items-center gap-2">
                    <span className="rounded border border-status-critical/30 bg-status-critical/10 px-2 py-0.5 font-mono text-xs font-medium text-status-critical">
                      {label}
                    </span>
                    {i < arr.length - 1 && (
                      <span className="text-muted-foreground/50">+</span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Footer disclaimer */}
          <p className="text-center text-[11px] text-muted-foreground/60">
            Replay reconstructed from captured events and application state.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
