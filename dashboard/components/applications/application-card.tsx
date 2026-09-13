"use client"

import { Application } from "@/lib/types"
import { AppWindow, Bug, AlertCircle, Clock } from "lucide-react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { ApplicationMenu } from "./application-menu"

export function ApplicationCard({ application }: { application: Application }) {
  return (
    <div className="group flex flex-col rounded-lg border border-border bg-card transition-colors hover:border-border/80">
      <div className="flex items-start justify-between border-b border-border p-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-md bg-secondary text-foreground">
            <AppWindow className="size-4" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground">{application.name}</h3>
            {application.description && (
              <p className="text-sm text-muted-foreground line-clamp-1">{application.description}</p>
            )}
          </div>
        </div>
        <ApplicationMenu application={application} />
      </div>
      
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="font-mono text-xs text-muted-foreground truncate">{application.url}</div>
        
        <div className="flex items-center gap-2 mt-1">
          <span className="text-xs text-muted-foreground">Environment:</span>
          <span className="text-xs capitalize text-foreground">{application.environment}</span>
        </div>
        
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Status:</span>
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                "size-2 rounded-full",
                application.status === "connected" ? "bg-status-success" : 
                application.status === "setup_required" ? "bg-status-info" : "bg-muted-foreground"
              )}
            />
            <span className="text-xs font-medium capitalize text-foreground">
              {application.status.replace("_", " ")}
            </span>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-4 border-t border-border pt-3">
          <div className="flex items-center gap-1.5">
            <Bug className="size-3.5 text-muted-foreground" />
            <span className="text-xs font-medium text-foreground">{application.bugCount || 0} Bug Capsules</span>
          </div>
          <div className="flex items-center gap-1.5">
            <AlertCircle className="size-3.5 text-status-critical" />
            <span className="text-xs font-medium text-foreground">{(application as any).criticalCount || 0} Critical</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 mt-1">
          <Clock className="size-3.5 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">Last event: {application.lastEventAt ? new Date(application.lastEventAt).toLocaleDateString() : "Never"}</span>
        </div>
      </div>
      
      <div className="border-t border-border p-3">
        <Link 
          href={`/applications/${application.id}`}
          className="flex w-full items-center justify-center rounded-md bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground transition-colors hover:bg-secondary/80"
        >
          View Application
        </Link>
      </div>
    </div>
  )
}
