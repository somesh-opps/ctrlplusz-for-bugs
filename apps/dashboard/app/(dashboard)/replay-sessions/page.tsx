"use client"
import { useEffect, useState } from "react"

import { getCapsules } from "@/lib/api"
import Link from "next/link"
import { TopHeader } from "@/components/top-header"
import { StatusDot } from "@/components/bug-badges"
import { PlaySquare } from "lucide-react"

export default function ReplaySessionsPage() {
  const [bugCapsules, setBugCapsules] = useState<any[]>([])
  
  useEffect(() => {
    getCapsules().then(setBugCapsules).catch(console.error)
  }, [])
  return (
    <>
      <TopHeader crumbs={[{ label: "Replay Sessions" }]} />
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 p-6">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Replay Sessions</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Reconstructed sessions available for step-by-step failure playback.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {bugCapsules.map((bug) => (
              <Link
                key={bug.id}
                href={`/bugs/${bug.id}`}
                className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-status-info/40"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-muted-foreground">{bug.id}</span>
                  <StatusDot status={bug.status} />
                </div>
                <span className="text-sm font-medium text-foreground">{(bug.error?.message || bug.id)}</span>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Session {bug.sessionId}</span>
                  <span>{bug.events.length} events</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-status-info">
                  <PlaySquare className="size-3.5" />
                  Replay available
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
