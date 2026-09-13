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

  
  const [createdApp, setCreatedApp] = useState<any>(null)

  const handleSubmit = async (e: React.FormEvent) => {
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
    const app = await addApplication({
      name,
      url,
      description,
      environment
    })
    
    setLoading(false)
    if (app) {
      setSuccess(true)
      setCreatedApp(app)
    }
  }

  const handleClose = () => {
    onOpenChange(false)
    setTimeout(() => {
      setSuccess(false)
      setCreatedApp(null)
      setName("")
      setUrl("")
      setDescription("")
      setEnvironment("development")
    }, 300)
  }


  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Add Application</DialogTitle>
          <DialogDescription>
            Connect an application to start capturing and investigating software failures.
          </DialogDescription>
        </DialogHeader>
        
        
        {success && createdApp ? (
          <div className="flex flex-col py-4">
            <div className="mb-4 flex flex-col items-center justify-center">
                <div className="mb-2 rounded-full bg-status-success/20 p-3 text-status-success">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <p className="text-lg font-medium text-foreground">Application Created</p>
            </div>
            
            <div className="text-sm space-y-4">
                <div className="grid grid-cols-[100px_1fr] gap-2">
                    <span className="text-muted-foreground font-semibold">Name:</span>
                    <span>{createdApp.name}</span>
                    <span className="text-muted-foreground font-semibold">URL:</span>
                    <span>{createdApp.url}</span>
                    <span className="text-muted-foreground font-semibold">Env:</span>
                    <span className="capitalize">{createdApp.environment}</span>
                </div>
                
                <div>
                    <span className="text-muted-foreground font-semibold block mb-1">API Key:</span>
                    <div className="flex gap-2">
                        <Input value={createdApp.apiKey} readOnly className="font-mono text-xs" />
                        <Button variant="secondary" onClick={() => navigator.clipboard.writeText(createdApp.apiKey)}>Copy</Button>
                    </div>
                    <p className="text-xs text-status-warning mt-1">Make sure to copy your API key now. It will not be shown again.</p>
                </div>
                
                <div>
                    <span className="text-muted-foreground font-semibold block mb-2">SDK Setup:</span>
                    <div className="bg-muted p-3 rounded-md border font-mono text-xs overflow-x-auto whitespace-pre">
{`npm install @ctrlplus/bug-replay-sdk

import { BugReplay } from '@ctrlplus/bug-replay-sdk';

BugReplay.init({
  apiKey: "${createdApp.apiKey}"
});`}
                    </div>
                </div>
            </div>
            
            <DialogFooter className="mt-6">
              <Button onClick={handleClose}>Done</Button>
            </DialogFooter>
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
              <Button type="button" variant="outline" onClick={handleClose}>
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
