"use client"

import { useState, useEffect } from "react"
import { TopHeader } from "@/components/top-header"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { CloudOff, RefreshCw, Sparkles } from "lucide-react"
import { BillingSettings } from "@/components/billing-settings"

export default function SettingsPage() {
  const [checking, setChecking] = useState(false)
  const [backendDown, setBackendDown] = useState(false)

  async function handleCheck() {
    setChecking(true)
    try {
      const { healthCheck } = await import("@/lib/api")
      const isUp = await healthCheck()
      setBackendDown(!isUp)
    } catch (e) {
      setBackendDown(true)
    }
    setChecking(false)
  }

  useEffect(() => { handleCheck() }, [])

  return (
    <>
      <TopHeader crumbs={[{ label: "Settings" }]} />
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Settings</h1>
            <p className="mt-1 text-sm text-muted-foreground">Workspace, data source, and demo configuration.</p>
          </div>

          <BillingSettings />

          <div className="rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Sparkles className="size-4 text-status-info" />
                <div>
                  <p className="text-sm font-medium text-foreground">Demo Mode</p>
                  <p className="text-xs text-muted-foreground">Preload realistic Bug Capsules for demonstration.</p>
                </div>
              </div>
              <span className="rounded-md border border-muted bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                Disabled
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-medium text-foreground">Live Backend Connection</p>
              <Button variant="outline" size="sm" onClick={handleCheck} disabled={checking}>
                <RefreshCw data-icon="inline-start" className={checking ? "animate-spin" : ""} />
                {checking ? "Checking" : "Check connection"}
              </Button>
            </div>

            {backendDown ? (
              <Alert variant="destructive">
                <CloudOff />
                <AlertTitle>Unable to load live data.</AlertTitle>
                <AlertDescription className="flex flex-col gap-1.5">
                  <span>The live API could not be reached. Please check if the backend is running.</span>
                  <Button
                    variant="link"
                    size="sm"
                    className="h-auto w-fit px-0"
                    onClick={() => setBackendDown(false)}
                  >
                    Demo Mode available
                  </Button>
                </AlertDescription>
              </Alert>
            ) : (
              <p className="text-sm text-status-success">Connected — serving live data from the backend.</p>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
