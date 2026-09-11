"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useApplications } from "@/lib/applications-context"
import { ApplicationEnvironment, Framework } from "@/lib/types"

export function AddApplicationModal({ open, onOpenChange }: { open: boolean, onOpenChange: (open: boolean) => void }) {
  const { addApplication } = useApplications()
  const [name, setName] = useState("")
  const [url, setUrl] = useState("")
  const [description, setDescription] = useState("")
  const [environment, setEnvironment] = useState<ApplicationEnvironment>("production")
  const [framework, setFramework] = useState<Framework | "">("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)

  const isValidUrl = (string: string) => {
    try {
      new URL(string)
      return true
    } catch (_) {
      return false
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (!name.trim()) {
      setError("Please enter a valid application name.")
      return
    }

    if (!isValidUrl(url)) {
      setError("Please enter a valid application URL.")
      return
    }

    setLoading(true)
    
    // Simulate API call
    setTimeout(() => {
      addApplication({
        name,
        url,
        description,
        environment,
        framework: framework || undefined
      })
      setLoading(false)
      setSuccess(true)
      
      setTimeout(() => {
        setSuccess(false)
        onOpenChange(false)
        // Reset form
        setName("")
        setUrl("")
        setDescription("")
        setEnvironment("production")
        setFramework("")
      }, 1000)
    }, 800)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Add Application</DialogTitle>
          <DialogDescription>
            Connect an application to start capturing and investigating software failures.
          </DialogDescription>
        </DialogHeader>
        
        {success ? (
          <div className="flex flex-col items-center justify-center py-10">
            <div className="mb-4 rounded-full bg-status-success/20 p-3 text-status-success">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="text-lg font-medium text-foreground">Application added successfully</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid gap-4 py-4">
            <div className="grid gap-2">
              <label htmlFor="name">APPLICATION NAME <span className="text-status-critical">*</span></label>
              <Input
                id="name"
                placeholder="My Payment App"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <label htmlFor="url">APPLICATION URL <span className="text-status-critical">*</span></label>
              <Input
                id="url"
                placeholder="https://myapp.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
              {error && <p className="text-sm text-status-critical">{error}</p>}
            </div>
            <div className="grid gap-2">
              <label htmlFor="description">DESCRIPTION</label>
              <Input
                id="description"
                placeholder="What does this application do?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <label htmlFor="environment">ENVIRONMENT <span className="text-status-critical">*</span></label>
              <select
                id="environment"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                value={environment}
                onChange={(e) => setEnvironment(e.target.value as ApplicationEnvironment)}
              >
                <option value="development">Development</option>
                <option value="staging">Staging</option>
                <option value="production">Production</option>
              </select>
            </div>
            <div className="grid gap-2">
              <label htmlFor="framework">FRAMEWORK</label>
              <select
                id="framework"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                value={framework}
                onChange={(e) => setFramework(e.target.value as Framework)}
              >
                <option value="">Select a framework (Optional)</option>
                <option value="React">React</option>
                <option value="Next.js">Next.js</option>
                <option value="Vue">Vue</option>
                <option value="Angular">Angular</option>
                <option value="Vanilla JavaScript">Vanilla JavaScript</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "Adding application..." : "Add Application"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
