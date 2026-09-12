"use client"

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Application } from "@/lib/types"
import { Copy } from "lucide-react"
import { useState } from "react"

export function SDKIntegrationModal({ open, onOpenChange, application }: { open: boolean, onOpenChange: (open: boolean) => void, application: Application }) {
  const [copiedStep, setCopiedStep] = useState<number | null>(null)

  const handleCopy = (text: string, step: number) => {
    navigator.clipboard.writeText(text)
    setCopiedStep(step)
    setTimeout(() => setCopiedStep(null), 2000)
  }

  const installCode = `npm install @ctrlplus/bug-replay-sdk`
  const initCode = `import { BugReplay } from "@ctrlplus/bug-replay-sdk"

BugReplay.init({
  apiKey: "${application.apiKey}",
  environment: "${application.environment}"
})`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle>Connect BUG REPLAY SDK</DialogTitle>
        </DialogHeader>
        
        <div className="flex flex-col gap-6 py-4">
          <div className="flex flex-col gap-2">
            <h4 className="text-sm font-semibold text-foreground">STEP 1: Install the SDK</h4>
            <div className="relative rounded-md border border-border bg-muted/50 p-3 font-mono text-xs text-foreground">
              {installCode}
              <Button 
                variant="ghost" 
                size="icon" 
                className="absolute right-2 top-1.5 h-6 w-6" 
                onClick={() => handleCopy(installCode, 1)}
              >
                {copiedStep === 1 ? <span className="text-[10px] text-status-success">✓</span> : <Copy className="size-3.5" />}
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <h4 className="text-sm font-semibold text-foreground">STEP 2: Initialize BUG REPLAY</h4>
            <div className="relative rounded-md border border-border bg-muted/50 p-3 font-mono text-xs text-foreground whitespace-pre">
              {initCode}
              <Button 
                variant="ghost" 
                size="icon" 
                className="absolute right-2 top-1.5 h-6 w-6" 
                onClick={() => handleCopy(initCode, 2)}
              >
                {copiedStep === 2 ? <span className="text-[10px] text-status-success">✓</span> : <Copy className="size-3.5" />}
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <h4 className="text-sm font-semibold text-foreground">STEP 3: Start capturing failures</h4>
            <p className="text-sm text-muted-foreground">
              Once installed, BUG REPLAY will begin capturing configured application events and failures.
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
