"use client"

import { Application } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { useState } from "react"
import { SDKIntegrationModal } from "./sdk-integration-modal"
import { cn } from "@/lib/utils"

export function SDKConnection({ application }: { application: Application }) {
  const [modalOpen, setModalOpen] = useState(false)
  const isConnected = application.status === "connected"

  return (
    <>
      <div className="rounded-lg border border-border bg-card p-6">
        <h3 className="mb-4 text-sm font-semibold text-foreground">SDK CONNECTION</h3>
        
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-muted-foreground">Status</p>
              <div className="mt-1 flex items-center gap-1.5">
                <span
                  className={cn(
                    "size-2 rounded-full",
                    isConnected ? "bg-status-success" : "bg-status-info"
                  )}
                />
                <span className="text-sm font-medium capitalize text-foreground">
                  {application.status.replace("_", " ")}
                </span>
              </div>
            </div>
            
            <div>
              <p className="text-xs text-muted-foreground">Application ID</p>
              <p className="mt-1 font-mono text-xs text-foreground">{application.id}</p>
            </div>

            {isConnected && (
              <>
                <div>
                  <p className="text-xs text-muted-foreground">SDK</p>
                  <p className="mt-1 text-sm text-foreground">BUG REPLAY JavaScript SDK</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">SDK Version</p>
                  <p className="mt-1 font-mono text-sm text-foreground">{application.sdkVersion}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Last Event</p>
                  <p className="mt-1 text-sm text-foreground">{application.lastEventAt ? new Date(application.lastEventAt).toLocaleDateString() : "Never"}</p>
                </div>
              </>
            )}
          </div>

          <div className="pt-2">
            <Button variant="outline" onClick={() => setModalOpen(true)}>
              {isConnected ? "View Integration" : "Connect SDK"}
            </Button>
          </div>
        </div>
      </div>
      <SDKIntegrationModal open={modalOpen} onOpenChange={setModalOpen} application={application} />
    </>
  )
}
