"use client"

import { useState } from "react"
import type { ApplicationState, BugError as ErrorInfo, NetworkEntry as NetworkEvent } from "@/lib/types"
import { cn } from "@/lib/utils"
import { ChevronDown, ChevronRight } from "lucide-react"

function InfoCard({
  title,
  icon,
  children,
}: {
  title: string
  icon?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 flex items-center gap-2">
        {icon}
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      </div>
      {children}
    </div>
  )
}

export function ErrorCard({ error }: { error: ErrorInfo }) {
  const [stackOpen, setStackOpen] = useState(false)
  return (
    <InfoCard title="Error">
      <p className="font-mono text-sm font-medium text-status-critical">{error.name}</p>
      <p className="mt-1 font-mono text-xs leading-relaxed text-muted-foreground">{error.message}</p>
      {error.stack && (
        <div className="mt-3 border-t border-border pt-3">
          <button
            type="button"
            onClick={() => setStackOpen((o) => !o)}
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            {stackOpen ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
            Stack Trace
          </button>
          {stackOpen && (
            <pre className="mt-2 overflow-x-auto rounded-md border border-border bg-background/60 p-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
              {error.stack.split("\n").map((line: string, i: number) => (
                <div
                  key={i}
                  className={cn(
                    "py-0.5",
                    i === 0 && "text-status-critical",
                  )}
                >
                  {line}
                </div>
              ))}
            </pre>
          )}
        </div>
      )}
    </InfoCard>
  )
}


export function EnvironmentCard({
  browser,
  os,
  environment,
  sessionId,
}: {
  browser: string
  os: string
  environment: string
  sessionId: string
}) {
  const rows = [
    ["Browser", browser],
    ["OS", os],
    ["Environment", environment],
    ["Session", sessionId],
  ]
  return (
    <InfoCard title="Environment">
      <dl className="flex flex-col gap-1.5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between text-xs">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-mono text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </InfoCard>
  )
}

export function NetworkCard({ network }: { network: NetworkEvent }) {
  const isError = (network.status || 0) >= 400
  return (
    <InfoCard title="Network">
      <div className="flex items-center gap-2">
        <span className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
          {network.method}
        </span>
        <span className="font-mono text-sm text-foreground">{network.url}</span>
      </div>
      <div className="mt-3 flex items-center gap-3 text-xs">
        <span className="text-muted-foreground">
          Status:{" "}
          <span
            className={cn(
              "rounded px-1.5 py-0.5 font-mono font-medium",
              isError
                ? "bg-status-critical/15 text-status-critical"
                : "bg-status-success/15 text-status-success",
            )}
          >
            {network.status}
          </span>
        </span>
        <span className="text-muted-foreground">
          Duration: <span className="font-mono text-foreground">{network.duration}ms</span>
        </span>
      </div>
      {isError && (
        <p className="mt-2 text-xs font-medium text-status-critical">Request failed</p>
      )}
    </InfoCard>
  )
}

export function StateCard({ state }: { state: ApplicationState }) {
  return (
    <InfoCard title="Application State">
      <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-muted-foreground">
        {Object.entries(state).map(([key, value]) => {
          const isUndefined = value === null || value === undefined
          return (
            <div
              key={key}
              className={cn(
                "flex gap-2 rounded px-1 py-0.5 -mx-1",
                isUndefined && "bg-status-critical/10",
              )}
            >
              <span className={cn("min-w-[140px]", isUndefined ? "text-status-critical" : "text-foreground")}>
                {key}
              </span>
              <span className={isUndefined ? "font-semibold text-status-critical" : ""}>
                {isUndefined ? "undefined" : String(value)}
              </span>
            </div>
          )
        })}
      </pre>
    </InfoCard>
  )
}
