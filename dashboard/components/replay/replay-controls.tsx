import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react"

interface ReplayControlsProps {
  eventIndex: number
  totalEvents: number
  isPlaying: boolean
  status: "ready" | "playing" | "paused" | "reproduced"
  onRestart: () => void
  onPrev: () => void
  onPlayPause: () => void
  onNext: () => void
}

export function ReplayControls({
  eventIndex,
  totalEvents,
  isPlaying,
  onRestart,
  onPrev,
  onPlayPause,
  onNext,
}: ReplayControlsProps) {
  const atStart = eventIndex <= -1
  const atEnd = eventIndex >= totalEvents - 1

  const eventLabel =
    eventIndex === -1 ? "—" : `Event ${eventIndex + 1} of ${totalEvents}`

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          onClick={onRestart}
          aria-label="Restart replay"
          title="Restart"
        >
          <RotateCcw />
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={onPrev}
          disabled={atStart}
          aria-label="Previous event"
          title="Previous"
        >
          <ChevronLeft />
        </Button>

        <Button
          size="icon"
          onClick={onPlayPause}
          aria-label={isPlaying ? "Pause replay" : "Play replay"}
          title={isPlaying ? "Pause" : "Play"}
          className={cn("size-10", isPlaying && "bg-primary/90")}
        >
          {isPlaying ? <Pause /> : <Play />}
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={onNext}
          disabled={atEnd}
          aria-label="Next event"
          title="Next"
        >
          <ChevronRight />
        </Button>
      </div>

      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
        {eventLabel}
      </span>
    </div>
  )
}
