"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { CodeContext, GitContext } from "@/lib/types"
import { cn } from "@/lib/utils"
import { GitCommitHorizontal } from "lucide-react"
import { forwardRef } from "react"

export const CodeViewer = forwardRef<HTMLDivElement, { code: CodeContext | null | undefined; git: GitContext | null | undefined }>(function CodeViewer(
  { code, git },
  ref,
) {
  if (!code) return (
    <div ref={ref} className="rounded-lg border border-border bg-card p-4 flex flex-col gap-1.5">
      <span className="text-sm font-medium text-foreground">No code context available for this production capture.</span>
      <span className="text-xs text-muted-foreground">Capture a development-side failure with the VS Code extension to include source context.</span>
    </div>
  )
  const lines = code.code ? code.code.split("\n") : []

  return (
    <div ref={ref} className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Relevant Code</h3>
        <span className="font-mono text-xs text-muted-foreground">
          {code.file} · Line {code.line}
        </span>
      </div>

      <Tabs defaultValue="source">
        <TabsList>
          <TabsTrigger value="source">Source</TabsTrigger>
          <TabsTrigger value="git">Git Changes</TabsTrigger>
        </TabsList>
        <TabsContent value="source">
          <pre className="overflow-x-auto rounded-md border border-border bg-background/60 p-3 font-mono text-xs leading-relaxed">
            {lines.map((line: string, i: number) => (
              <div
                key={i}
                className={cn(
                  "flex gap-4 px-2 -mx-2 rounded-sm",
                  i === code.highlightLine && "bg-status-critical/15",
                )}
              >
                <span className="w-4 shrink-0 select-none text-right text-muted-foreground/40">{i + 1}</span>
                <span className={cn("flex-1", i === code.highlightLine ? "text-status-critical" : "text-foreground")}>
                  {line || "\u00A0"}
                </span>
                {i === code.highlightLine && (
                  <span className="shrink-0 select-none text-[10px] font-medium text-status-critical/70">
                    ← Possible failure point
                  </span>
                )}
              </div>
            ))}
          </pre>
        </TabsContent>
        <TabsContent value="git">
          {!git ? (
            <div className="rounded-md border border-border bg-background/60 p-3 text-sm text-muted-foreground">
              No git context available
            </div>
          ) : (
            <div className="rounded-md border border-border bg-background/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GitCommitHorizontal className="size-3.5 text-muted-foreground" />
                  <span className="font-mono text-xs text-foreground">{git.commit}</span>
                  <span className="rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {git.branch}
                  </span>
                </div>
                {(git.linesAdded !== undefined || git.linesRemoved !== undefined) && (
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    {git.linesAdded !== undefined && (
                      <span className="text-status-success">+{git.linesAdded}</span>
                    )}
                    {git.linesRemoved !== undefined && (
                      <span className="text-status-critical">-{git.linesRemoved}</span>
                    )}
                  </div>
                )}
              </div>
              <p className="mt-1.5 text-sm text-foreground">{git.message}</p>
              <p className="mt-1 text-xs text-muted-foreground">by {git.author}</p>
              <div className="mt-3 flex flex-col gap-1">
                <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                  {git.changedFiles?.length} file{git.changedFiles?.length !== 1 ? "s" : ""} changed
                </p>
                {git.changedFiles?.map((f) => (
                  <span key={f} className="font-mono text-xs text-muted-foreground">
                    {f}
                  </span>
                ))}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
})
