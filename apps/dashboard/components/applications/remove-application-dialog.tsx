"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { useApplications } from "@/lib/applications-context"
import { Application } from "@/lib/types"
import { useRouter } from "next/navigation"

export function RemoveApplicationDialog({ open, onOpenChange, application, navigateHome }: { open: boolean, onOpenChange: (open: boolean) => void, application: Application, navigateHome?: boolean }) {
  const { removeApplication } = useApplications()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  const handleRemove = () => {
    setLoading(true)
    setTimeout(() => {
      removeApplication(application.id)
      setLoading(false)
      setSuccess(true)
      
      setTimeout(() => {
        setSuccess(false)
        onOpenChange(false)
        if (navigateHome) {
          router.push("/applications")
        }
      }, 1000)
    }, 800)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        {success ? (
          <div className="flex flex-col items-center justify-center py-10">
            <div className="mb-4 rounded-full bg-status-success/20 p-3 text-status-success">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="text-lg font-medium text-foreground">Application removed</p>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Remove {application.name}?</DialogTitle>
              <DialogDescription>
                This will disconnect the application from BUG REPLAY. You will no longer capture new failures for this application.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="button" variant="destructive" onClick={handleRemove} disabled={loading}>
                {loading ? "Removing..." : "Remove Application"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
