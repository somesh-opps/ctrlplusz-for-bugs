
"use client"
import { useState, useEffect } from "react"
import type { BugEvent } from "@/lib/types"

export function ReplayPanel({ bugId, events }: { bugId: string, events: BugEvent[] | undefined | null }) {
  const safeEvents = events || []
  const [replayData, setReplayData] = useState<any>(null)
  const [authError, setAuthError] = useState(false)
  
  useEffect(() => {
    import("@/lib/api").then(({ getReplay }) => {
      getReplay(bugId).then(setReplayData).catch((e) => {
        console.error(e)
        if (e.message === "401") {
          setAuthError(true)
        }
      })
    })
  }, [bugId])

  return (
    <div className="border p-4 rounded-lg mt-6">
      <h2 className="text-xl font-semibold mb-4">Replay</h2>
      {replayData ? (
        <div className="space-y-2">
          {safeEvents.map(ev => (
            <div key={ev.id} className="text-sm font-mono border-l-2 pl-2">
              <span className="font-bold">{ev.type}</span> {JSON.stringify(ev.data)}
            </div>
          ))}
        </div>
      ) : authError ? (
        <div className="text-red-500 font-medium">Your session has expired. Please sign in again.</div>
      ) : (
        <div>Loading replay...</div>
      )}
    </div>
  )
}
